import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireEditorUser } from "@/lib/auth";
import { classifyMessageToTask } from "@/lib/line";
import {
  evaluateTaskProgressWithAI,
  TaskEvaluationResult,
} from "@/lib/ai-progress";
import {
  calculateCommitteeProgress,
  calculateProjectProgress,
} from "@/lib/scoring";

export async function POST() {
  try {
    const auth = await requireEditorUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const allTasks = await prisma.task.findMany({
      select: { id: true, title: true, department: true },
    });

    // ขั้นที่ 1: จัดกลุ่มเฉพาะข้อความ/ไฟล์จาก LINE ที่ "ยังไม่เคยผ่านการตรวจจัดกลุ่มโดย AI" (aiGroupedAt == null)
    const [unmatchedLogs, skippedLogsCount] = await Promise.all([
      prisma.lineMessageLog.findMany({
        where: {
          isArchived: false,
          matchedTaskId: null,
          aiGroupedAt: null,
        },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
      prisma.lineMessageLog.count({
        where: {
          isArchived: false,
          matchedTaskId: null,
          aiGroupedAt: { not: null },
        },
      }),
    ]);

    let groupedLogsCount = 0;
    const newlyTouchedTaskIds = new Set<string>();

    for (const log of unmatchedLogs) {
      const textToClassify = [log.textContent, log.fileName, log.senderDepartment]
        .filter(Boolean)
        .join(" ")
        .trim();

      const now = new Date();
      if (textToClassify.length < 2) {
        await prisma.lineMessageLog.update({
          where: { id: log.id },
          data: { aiGroupedAt: now },
        });
        continue;
      }

      const classified = await classifyMessageToTask(textToClassify, allTasks);

      await prisma.lineMessageLog.update({
        where: { id: log.id },
        data: {
          aiGroupedAt: now,
          ...(classified.taskId
            ? {
                matchedTaskId: classified.taskId,
                matchMethod: classified.method,
                matchConfidence: classified.confidence,
              }
            : {}),
        },
      });

      if (!classified.taskId) continue;
      newlyTouchedTaskIds.add(classified.taskId);

      if (log.fileUrl) {
        const existingEv = await prisma.evidence.findFirst({
          where: { taskId: classified.taskId, fileUrl: log.fileUrl },
        });
        if (!existingEv) {
          await prisma.evidence.create({
            data: {
              taskId: classified.taskId,
              fileName: log.fileName || "LINE-file",
              fileUrl: log.fileUrl,
              fileType: log.fileType || "application/octet-stream",
              note:
                log.textContent ||
                `จัดกลุ่มอัตโนมัติจาก LINE (ผู้ส่ง: ${log.senderName})`,
              uploadedBy: `${log.senderName} (LINE)`,
            },
          });
        }
      }

      groupedLogsCount++;
    }

    // ขั้นที่ 2: ค้นหาทุกภารกิจที่มีหลักฐานหรือรายงาน แล้วประเมินแบบ Incremental (ข้ามงานที่ไม่มีข้อมูลใหม่)
    const activeTasks = await prisma.task.findMany({
      where: {
        status: { notIn: ["CANCELLED", "VERIFIED"] },
        OR: [
          { evidences: { some: {} } },
          { lineLogs: { some: { isArchived: false } } },
        ],
      },
      select: { id: true },
    });

    const results: TaskEvaluationResult[] = [];
    const CONCURRENCY = 4;

    for (let i = 0; i < activeTasks.length; i += CONCURRENCY) {
      const chunk = activeTasks.slice(i, i + CONCURRENCY);
      const settled = await Promise.all(
        chunk.map((t) =>
          evaluateTaskProgressWithAI(t.id, {
            force: newlyTouchedTaskIds.has(t.id),
          })
        )
      );
      for (const r of settled) {
        if (r) results.push(r);
      }
    }

    // ขั้นที่ 3: คำนวณความพร้อมรวมใหม่ของทั้งโครงการและแต่ละคณะทำงาน
    const committees = await prisma.committee.findMany({
      include: {
        tasks: {
          select: {
            progress: true,
            weightInCommittee: true,
            status: true,
          },
        },
      },
      orderBy: { id: "asc" },
    });

    const enrichedCommittees = committees.map((c) => ({
      id: c.id,
      name: c.name,
      weight: c.weight,
      progress: calculateCommitteeProgress(c.tasks),
    }));

    const overallProgress = calculateProjectProgress(enrichedCommittees);
    const evaluatedResults = results.filter((r) => !r.skipped);
    const skippedTasksCount = results.filter((r) => r.skipped).length;
    const updatedResults = results.filter((r) => r.updated);

    return NextResponse.json({
      ok: true,
      groupedLogsCount,
      skippedLogsCount,
      evaluatedTasksCount: evaluatedResults.length,
      skippedTasksCount,
      updatedTasksCount: updatedResults.length,
      usedAI: Boolean(process.env.OPENAI_API_KEY),
      overallProgress,
      committees: enrichedCommittees,
      details: updatedResults,
    });
  } catch (error) {
    console.error("POST /api/ai/evaluate-progress error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถประเมินความคืบหน้าด้วย AI ได้" },
      { status: 500 }
    );
  }
}
