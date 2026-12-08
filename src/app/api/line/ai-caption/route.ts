import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireEditorUser } from "@/lib/auth";
import { classifyMessageToTask, generateMediaCaption } from "@/lib/line";

export async function POST() {
  try {
    const auth = await requireEditorUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const [mediaLogs, skippedCount, textLogs, allTasks] = await Promise.all([
      prisma.lineMessageLog.findMany({
        where: {
          isArchived: false,
          fileUrl: { not: null },
          aiCaptionedAt: null,
          OR: [{ textContent: null }, { textContent: "" }, { matchedTaskId: null }],
        },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
      prisma.lineMessageLog.count({
        where: {
          isArchived: false,
          fileUrl: { not: null },
          aiCaptionedAt: { not: null },
        },
      }),
      prisma.lineMessageLog.findMany({
        where: {
          messageType: "text",
          textContent: { not: null },
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.task.findMany({
        select: { id: true, title: true, department: true },
      }),
    ]);

    const taskMap = new Map(allTasks.map((t) => [t.id, t]));
    const WINDOW_MS = 20 * 60 * 1000; // ±20 นาที

    let captionedCount = 0;
    let taskLinkedCount = 0;

    for (const media of mediaLogs) {
      const mediaTime = media.createdAt.getTime();

      // หาข้อความจากผู้ส่งคนเดียวกันในแชทเดียวกันภายใน ±20 นาที
      const sameUserTexts = textLogs
        .filter((t) => {
          if (t.sourceId !== media.sourceId) return false;
          const sameSender =
            (media.lineUserId && t.lineUserId === media.lineUserId) ||
            t.senderName === media.senderName;
          if (!sameSender) return false;
          return Math.abs(t.createdAt.getTime() - mediaTime) <= WINDOW_MS;
        })
        .sort(
          (a, b) =>
            Math.abs(a.createdAt.getTime() - mediaTime) -
            Math.abs(b.createdAt.getTime() - mediaTime)
        );

      const now = new Date();
      if (sameUserTexts.length === 0) {
        // บันทึกจุดตรวจสอบไว้ว่าตรวจแล้ว ไม่ต้องส่งเข้า AI ซ้ำในรอบถัดไป
        await prisma.lineMessageLog.update({
          where: { id: media.id },
          data: { aiCaptionedAt: now },
        });
        continue;
      }

      const nearbyStrings = sameUserTexts
        .map((t) => t.textContent || "")
        .filter(Boolean);

      let targetTaskId =
        media.matchedTaskId ||
        sameUserTexts.find((t) => t.matchedTaskId)?.matchedTaskId ||
        null;

      if (!targetTaskId && nearbyStrings.length > 0) {
        const classified = await classifyMessageToTask(
          nearbyStrings.join(" "),
          allTasks
        );
        if (classified.taskId) targetTaskId = classified.taskId;
      }

      const taskTitle = targetTaskId ? taskMap.get(targetTaskId)?.title : null;
      const newCaption =
        media.textContent?.trim() ||
        (await generateMediaCaption({
          nearbyTexts: nearbyStrings,
          fileName: media.fileName,
          mediaType: media.messageType,
          taskTitle,
        }));

      if (!newCaption && !targetTaskId) {
        await prisma.lineMessageLog.update({
          where: { id: media.id },
          data: { aiCaptionedAt: now },
        });
        continue;
      }

      await prisma.lineMessageLog.update({
        where: { id: media.id },
        data: {
          aiCaptionedAt: now,
          ...(newCaption && !media.textContent ? { textContent: newCaption } : {}),
          ...(targetTaskId && !media.matchedTaskId
            ? {
                matchedTaskId: targetTaskId,
                matchMethod: "context",
                matchConfidence: 0.85,
              }
            : {}),
        },
      });

      if (newCaption && !media.textContent) captionedCount++;
      if (targetTaskId && !media.matchedTaskId) taskLinkedCount++;

      // อัปเดตคำบรรยาย (note) ใน Evidence ด้วย
      if (media.fileUrl && targetTaskId) {
        const existingEv = await prisma.evidence.findFirst({
          where: { taskId: targetTaskId, fileUrl: media.fileUrl },
        });
        if (existingEv && newCaption) {
          await prisma.evidence.update({
            where: { id: existingEv.id },
            data: { note: newCaption },
          });
        } else if (!existingEv) {
          await prisma.evidence.create({
            data: {
              taskId: targetTaskId,
              fileName: media.fileName || "สื่อจากLINE",
              fileUrl: media.fileUrl,
              fileType: media.fileType || "application/octet-stream",
              note: newCaption || `แนบอัตโนมัติจาก LINE โดย ${media.senderName}`,
              uploadedBy: `${media.senderName} (LINE)`,
            },
          });
        }
      }
    }

    return NextResponse.json({
      ok: true,
      scanned: mediaLogs.length,
      skippedCount,
      captionedCount,
      taskLinkedCount,
    });
  } catch (error) {
    console.error("POST /api/line/ai-caption error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถประมวลผลจับคู่คำบรรยายด้วย AI ได้" },
      { status: 500 }
    );
  }
}
