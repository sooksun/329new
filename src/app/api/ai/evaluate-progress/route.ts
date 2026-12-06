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

    // ขั้นที่ 1: จัดกลุ่มข้อความ/ไฟล์จาก LINE ที่ยังไม่ผูกภารกิจ (matchedTaskId == null)
    const unmatchedLogs = await prisma.lineMessageLog.findMany({
      where: {
        isArchived: false,
        matchedTaskId: null,
      },
      orderBy: { createdAt: "desc" },
      take: 80,
    });

    let groupedLogsCount = 0;

    for (const log of unmatchedLogs) {
      const textToClassify = [log.textContent, log.fileName, log.senderDepartment]
        .filter(Boolean)
        .join(" ")
        .trim();
      if (textToClassify.length < 2) continue;

      const classified = await classifyMessageToTask(textToClassify, allTasks);
      if (!classified.taskId) continue;

      await prisma.lineMessageLog.update({
        where: { id: log.id },
        data: {
          matchedTaskId: classified.taskId,
          matchMethod: classified.method,
          matchConfidence: classified.confidence,
        },
      });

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

    // ขั้นที่ 2: ค้นหาทุกภารกิจที่มีหลักฐานหรือรายงานจาก LINE แล้วให้ AI ประเมิน % ความคืบหน้า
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
        chunk.map((t) => evaluateTaskProgressWithAI(t.id))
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
    const updatedResults = results.filter((r) => r.updated);

    return NextResponse.json({
      ok: true,
      groupedLogsCount,
      evaluatedTasksCount: results.length,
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
