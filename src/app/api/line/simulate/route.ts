import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireEditorUser } from "@/lib/auth";
import { classifyMessageToTask, resolveSenderInfo } from "@/lib/line";
import { detectLinkInfo, extractUrls } from "@/lib/media";

/**
 * จำลองข้อความจาก LINE เพื่อทดสอบระบบจัดแยกแยะภารกิจอัตโนมัติและสรุปรายวัน
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireEditorUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await req.json()) as {
      senderName?: string;
      senderDepartment?: string;
      text?: string;
    };

    const text = (body.text || "").trim();
    const senderName = (body.senderName || "").trim() || "ทีมเยาวชน (ทดสอบ)";

    if (!text) {
      return NextResponse.json(
        { error: "กรุณากรอกข้อความที่ต้องการทดสอบ" },
        { status: 400 }
      );
    }

    const allTasks = await prisma.task.findMany({
      select: { id: true, title: true, department: true },
    });

    const urlsInText = extractUrls(text);
    const primaryLink =
      urlsInText.length > 0 ? detectLinkInfo(urlsInText[0]) : null;
    const classified = await classifyMessageToTask(text, allTasks);
    const matchedTask = allTasks.find((t) => t.id === classified.taskId);
    const senderInfo = await resolveSenderInfo(
      null,
      senderName,
      body.senderDepartment?.trim() || matchedTask?.department
    );

    const log = await prisma.lineMessageLog.create({
      data: {
        sourceType: "simulator",
        sourceId: "web-simulator",
        senderName,
        senderPersonId: senderInfo.senderPersonId,
        senderDepartment:
          body.senderDepartment?.trim() || senderInfo.senderDepartment,
        messageType: primaryLink ? "file" : "text",
        textContent: text,
        fileName: primaryLink ? primaryLink.label : null,
        fileUrl: primaryLink ? primaryLink.url : null,
        fileType: primaryLink ? primaryLink.fileType : null,
        matchedTaskId: classified.taskId,
        matchMethod: classified.method,
        matchConfidence: classified.confidence,
      },
      include: {
        senderPerson: {
          select: { id: true, fullName: true, position: true },
        },
        matchedTask: {
          select: { id: true, title: true, department: true, progress: true },
        },
      },
    });

    if (classified.taskId) {
      if (urlsInText.length > 0) {
        for (const u of urlsInText) {
          const info = detectLinkInfo(u);
          await prisma.evidence.create({
            data: {
              taskId: classified.taskId,
              fileName: info.label,
              fileUrl: info.url,
              fileType: info.fileType,
              note: text.slice(0, 180),
              uploadedBy: `${senderName} (LINE)`,
            },
          });
        }
      }
      await prisma.task.update({
        where: { id: classified.taskId },
        data: { lastRecordedAt: new Date() },
      });
    }

    return NextResponse.json({ log, classified }, { status: 201 });
  } catch (error) {
    console.error("POST /api/line/simulate error:", error);
    return NextResponse.json(
      { error: "จำลองข้อความไม่สำเร็จ" },
      { status: 500 }
    );
  }
}
