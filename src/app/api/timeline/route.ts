import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  calculateCommitteeProgress,
  calculateProjectProgress,
} from "@/lib/scoring";
import { LineAttachmentItem, parseLineAttachments } from "@/lib/line-burst";

export interface TimelineEventItem {
  id: string;
  eventType: "line_media" | "line_text" | "evidence" | "meeting";
  timestamp: string;
  title: string;
  description: string | null;
  actorName: string;
  department: string | null;
  committeeId: string | null;
  committeeColor: string | null;
  taskId: string | null;
  taskTitle: string | null;
  taskProgress: number | null;
  fileUrl: string | null;
  fileName: string | null;
  fileType: string | null;
  attachments?: LineAttachmentItem[];
  meetingLocation?: string | null;
  meetingNumber?: string | null;
  meetingAgendaCount?: number;
  matchMethod?: string | null;
}

export async function GET(req: NextRequest) {
  try {
    const includeArchived =
      req.nextUrl.searchParams.get("includeArchived") === "1";

    const [committees, lineLogs, evidences, meetings] = await Promise.all([
      prisma.committee.findMany({
        include: {
          tasks: {
            select: {
              id: true,
              progress: true,
              weightInCommittee: true,
              status: true,
            },
          },
        },
        orderBy: { id: "asc" },
      }),
      prisma.lineMessageLog.findMany({
        where: includeArchived ? {} : { isArchived: false },
        orderBy: { createdAt: "desc" },
        take: 250,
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
              committeeId: true,
            },
          },
        },
      }),
      prisma.evidence.findMany({
        orderBy: { createdAt: "desc" },
        take: 120,
        include: {
          task: {
            select: {
              id: true,
              title: true,
              department: true,
              progress: true,
              committeeId: true,
            },
          },
        },
      }),
      prisma.meeting.findMany({
        orderBy: { meetingDate: "desc" },
        take: 50,
        include: {
          _count: {
            select: { agendas: true },
          },
        },
      }),
    ]);

    const committeeMap = new Map(committees.map((c) => [c.id, c]));

    const enrichedCommittees = committees.map((c) => ({
      id: c.id,
      name: c.name,
      weight: c.weight,
      color: c.color,
      progress: calculateCommitteeProgress(c.tasks),
      totalTasks: c.tasks.length,
    }));
    const overallProgress = calculateProjectProgress(enrichedCommittees);

    const events: TimelineEventItem[] = [];
    const seenFileUrls = new Set<string>();

    // 1. LINE logs (media + text — รวมแกลเลอรีหลายรูป/หลายไฟล์ในเรคคอร์ดเดียว)
    for (const log of lineLogs) {
      const attachments = parseLineAttachments(log);
      if (log.fileUrl) seenFileUrls.add(log.fileUrl);
      for (const att of attachments) {
        if (att.fileUrl) seenFileUrls.add(att.fileUrl);
      }
      const cId = log.matchedTask?.committeeId || null;
      const comm = cId ? committeeMap.get(cId) : null;
      const isMedia = Boolean(log.fileUrl) || attachments.length > 0;

      events.push({
        id: `line-${log.id}`,
        eventType: isMedia ? "line_media" : "line_text",
        timestamp: log.createdAt.toISOString(),
        title: isMedia
          ? attachments.length > 1
            ? `${log.fileName || "แกลเลอรีสื่อจาก LINE"} (+${attachments.length - 1} รายการ)`
            : log.fileName || "สื่อ/ไฟล์จากกลุ่ม LINE"
          : "รายงานข้อความจากกลุ่ม LINE",
        description: log.textContent || null,
        actorName: log.senderPerson?.fullName || log.senderName || "สมาชิก LINE",
        department:
          log.senderDepartment || log.matchedTask?.department || null,
        committeeId: cId,
        committeeColor: comm?.color || null,
        taskId: log.matchedTask?.id || null,
        taskTitle: log.matchedTask?.title || null,
        taskProgress: log.matchedTask?.progress ?? null,
        fileUrl: log.fileUrl || attachments[0]?.fileUrl || null,
        fileName: log.fileName || attachments[0]?.fileName || null,
        fileType: log.fileType || attachments[0]?.fileType || null,
        attachments,
        matchMethod: log.matchMethod,
      });
    }

    // 2. Direct Evidence uploads (exclude duplicates already logged from LINE)
    for (const ev of evidences) {
      if (ev.fileUrl && seenFileUrls.has(ev.fileUrl)) continue;
      const cId = ev.task?.committeeId || null;
      const comm = cId ? committeeMap.get(cId) : null;

      events.push({
        id: `ev-${ev.id}`,
        eventType: "evidence",
        timestamp: ev.createdAt.toISOString(),
        title: ev.fileName || "อัปโหลดหลักฐานการดำเนินงาน",
        description: ev.note || null,
        actorName: ev.uploadedBy || "คณะทำงาน",
        department: ev.task?.department || null,
        committeeId: cId,
        committeeColor: comm?.color || null,
        taskId: ev.task?.id || null,
        taskTitle: ev.task?.title || null,
        taskProgress: ev.task?.progress ?? null,
        fileUrl: ev.fileUrl || null,
        fileName: ev.fileName || null,
        fileType: ev.fileType || null,
      });
    }

    // 3. Meetings
    for (const m of meetings) {
      events.push({
        id: `meeting-${m.id}`,
        eventType: "meeting",
        timestamp: m.meetingDate.toISOString(),
        title: m.title,
        description: m.summary || null,
        actorName: m.chairperson || "คณะกรรมการอำนวยการ",
        department: "การประชุมคณะกรรมการ",
        committeeId: "C1",
        committeeColor: committeeMap.get("C1")?.color || "#d97706",
        taskId: null,
        taskTitle: null,
        taskProgress: null,
        fileUrl: null,
        fileName: null,
        fileType: null,
        meetingLocation: m.location || null,
        meetingNumber: m.meetingNo || null,
        meetingAgendaCount: m._count.agendas,
      });
    }

    // เรียงลำดับเวลาแบบ Stack: มาทีหลัง (ล่าสุด) อยู่ข้างบน -> มาก่อน (เก่ากว่า) อยู่ข้างล่าง
    events.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    const mediaCount = events.filter((e) => Boolean(e.fileUrl)).length;
    const textCount = events.filter((e) => e.eventType === "line_text").length;
    const meetingCount = events.filter((e) => e.eventType === "meeting").length;

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      overallProgress,
      committees: enrichedCommittees,
      stats: {
        totalEvents: events.length,
        mediaCount,
        textCount,
        meetingCount,
      },
      events,
    });
  } catch (error) {
    console.error("GET /api/timeline error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดข้อมูลไทม์ไลน์ได้" },
      { status: 500 }
    );
  }
}
