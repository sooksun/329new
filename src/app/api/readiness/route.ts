import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  calculateCommitteeProgress,
  calculateProjectProgress,
} from "@/lib/scoring";
import { parseLineAttachments } from "@/lib/line-burst";

/**
 * ข้อมูลสำหรับหน้าเพจแสดงความพร้อมการเตรียมงานกีฬา 329 จาก LINE (/readiness)
 */
export async function GET() {
  try {
    const [committees, recentLogs] = await Promise.all([
      prisma.committee.findMany({
        include: {
          tasks: {
            orderBy: [{ lastRecordedAt: "desc" }, { dueDate: "asc" }],
            include: {
              evidences: { orderBy: { createdAt: "desc" } },
              assignments: {
                include: { person: true },
                orderBy: [{ assignmentType: "asc" }, { personId: "asc" }],
              },
              lineLogs: {
                orderBy: { createdAt: "desc" },
                include: {
                  senderPerson: {
                    select: { id: true, fullName: true, position: true },
                  },
                },
                take: 15,
              },
            },
          },
        },
        orderBy: { id: "asc" },
      }),
      prisma.lineMessageLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 120,
        include: {
          senderPerson: {
            select: { id: true, fullName: true, position: true },
          },
          matchedTask: {
            select: {
              id: true,
              title: true,
              department: true,
              progress: true,
              status: true,
              committeeId: true,
            },
          },
        },
      }),
    ]);

    const enrichedCommittees = committees.map((c) => ({
      id: c.id,
      name: c.name,
      weight: c.weight,
      color: c.color,
      progress: calculateCommitteeProgress(c.tasks),
      totalTasks: c.tasks.length,
      completedTasks: c.tasks.filter(
        (t) => t.status === "COMPLETED" || t.status === "VERIFIED"
      ).length,
    }));

    const overallProgress = calculateProjectProgress(enrichedCommittees);

    // สรุปจำนวนรายงานจาก LINE แยกตามฝ่ายของผู้ส่ง
    const deptMap = new Map<
      string,
      {
        department: string;
        totalLogs: number;
        textCount: number;
        mediaCount: number;
        senders: Set<string>;
        lastAt: string;
      }
    >();

    for (const log of recentLogs) {
      const dept =
        log.senderDepartment ||
        log.matchedTask?.department ||
        "ยังไม่ระบุฝ่าย";
      if (!deptMap.has(dept)) {
        deptMap.set(dept, {
          department: dept,
          totalLogs: 0,
          textCount: 0,
          mediaCount: 0,
          senders: new Set(),
          lastAt: log.createdAt.toISOString(),
        });
      }
      const entry = deptMap.get(dept)!;
      entry.totalLogs++;
      if (log.messageType === "text") entry.textCount++;
      else entry.mediaCount++;
      entry.senders.add(log.senderPerson?.fullName || log.senderName);
    }

    const departmentBreakdown = Array.from(deptMap.values())
      .map((d) => ({
        department: d.department,
        totalLogs: d.totalLogs,
        textCount: d.textCount,
        mediaCount: d.mediaCount,
        senders: Array.from(d.senders),
        lastAt: d.lastAt,
      }))
      .sort((a, b) => b.totalLogs - a.totalLogs);

    // ภารกิจที่มีความเคลื่อนไหว (มี LINE log หรือรูปหลักฐาน หรือความคืบหน้า > 0)
    const allTasks = committees.flatMap((c) =>
      c.tasks.map((t) => ({
        id: t.id,
        committeeId: c.id,
        committeeName: c.name,
        committeeColor: c.color,
        title: t.title,
        department: t.department,
        progress: t.progress,
        status: t.status,
        dueDate: t.dueDate,
        lastRecordedAt: t.lastRecordedAt,
        evidences: t.evidences,
        lineLogs: t.lineLogs.map((l) => ({
          ...l,
          attachments: parseLineAttachments(l),
        })),
        heads: t.assignments
          .filter((a) => a.assignmentType === "COMMITTEE_HEAD")
          .map((a) => a.person.fullName),
        teachers: t.assignments
          .filter((a) => a.assignmentType === "TEACHER")
          .map((a) => a.person.fullName),
      }))
    );

    const activeTasks = allTasks.filter(
      (t) =>
        t.lineLogs.length > 0 || t.evidences.length > 0 || t.progress > 0
    );

    const enrichedRecentLogs = recentLogs.map((l) => ({
      ...l,
      attachments: parseLineAttachments(l),
    }));

    const mediaItems = enrichedRecentLogs.filter(
      (l) => Boolean(l.fileUrl) || l.attachments.length > 0
    );
    const photos = enrichedRecentLogs.filter(
      (l) =>
        (l.fileUrl && l.fileType?.startsWith("image/")) ||
        l.attachments.some((a) => a.mediaType === "image")
    );
    const totalAttachmentFiles = mediaItems.reduce(
      (sum, l) => sum + Math.max(1, l.attachments.length),
      0
    );

    const allTaskOptions = committees.flatMap((c) =>
      c.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        department: t.department,
        committeeId: c.id,
        committeeName: c.name,
      }))
    );

    return NextResponse.json({
      overallProgress,
      committees: enrichedCommittees,
      stats: {
        totalLineLogs: enrichedRecentLogs.length,
        totalPhotos: totalAttachmentFiles,
        totalMediaRecords: mediaItems.length,
        activeTasksCount: activeTasks.length,
        totalDepartmentsReporting: departmentBreakdown.length,
      },
      departmentBreakdown,
      activeTasks,
      recentLogs: enrichedRecentLogs,
      photos,
      mediaItems,
      allTaskOptions,
    });
  } catch (error) {
    console.error("GET /api/readiness error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดข้อมูลหน้าความพร้อมได้" },
      { status: 500 }
    );
  }
}
