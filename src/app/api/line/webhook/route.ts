import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import {
  buildDailyLineReport,
  classifyMessageToTask,
  downloadLineContent,
  getLineDisplayName,
  replyLineMessage,
  verifyLineSignature,
} from "@/lib/line";

interface LineEvent {
  type: string;
  replyToken?: string;
  source?: {
    type: "user" | "group" | "room";
    userId?: string;
    groupId?: string;
    roomId?: string;
  };
  message?: {
    id: string;
    type: string;
    text?: string;
    fileName?: string;
  };
}

function extFromContentType(contentType: string, fallbackName?: string): string {
  if (fallbackName && path.extname(fallbackName)) {
    return path.extname(fallbackName).replace(/[^a-zA-Z0-9.]/g, "");
  }
  if (contentType.includes("jpeg") || contentType.includes("jpg")) return ".jpg";
  if (contentType.includes("png")) return ".png";
  if (contentType.includes("webp")) return ".webp";
  if (contentType.includes("gif")) return ".gif";
  if (contentType.includes("pdf")) return ".pdf";
  return ".bin";
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "LINE Bot Webhook - กีฬา 329 พญาไพรเกมส์ 2027",
    configured: Boolean(
      process.env.LINE_CHANNEL_SECRET && process.env.LINE_CHANNEL_ACCESS_TOKEN
    ),
  });
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-line-signature");

    if (!verifyLineSignature(rawBody, signature)) {
      return NextResponse.json(
        { error: "Invalid LINE signature" },
        { status: 401 }
      );
    }

    const body = JSON.parse(rawBody) as { events?: LineEvent[] };
    const events = body.events ?? [];

    // LINE Webhook Verify ส่ง events ว่าง [] มาทดสอบ
    if (events.length === 0) {
      return NextResponse.json({ ok: true });
    }

    const allTasks = await prisma.task.findMany({
      select: { id: true, title: true, department: true },
    });
    const taskTitleMap = new Map(allTasks.map((t) => [t.id, t.title]));

    for (const event of events) {
      if (event.type !== "message" || !event.message) continue;

      const sourceType = event.source?.type || "user";
      const sourceId =
        event.source?.groupId ||
        event.source?.roomId ||
        event.source?.userId ||
        "default";
      const userId = event.source?.userId;
      const msg = event.message;
      const replyToken = event.replyToken;

      const senderName = await getLineDisplayName(sourceType, sourceId, userId);

      // ========================================================
      // 1. ข้อความ (TEXT)
      // ========================================================
      if (msg.type === "text" && msg.text) {
        const text = msg.text.trim();
        const lower = text.toLowerCase();

        // คำสั่งดูรหัสกลุ่ม (สำหรับนำไปใส่ LINE_SUMMARY_TARGET_ID)
        if (lower === "group id" || lower === "groupid" || text === "รหัสกลุ่ม") {
          if (replyToken) {
            await replyLineMessage(
              replyToken,
              `🔑 รหัสแชทนี้ (${sourceType}):\n${sourceId}\n\nนำรหัสนี้ไปใส่ใน LINE_SUMMARY_TARGET_ID ในไฟล์ .env เพื่อรับสรุปรายวันอัตโนมัติครับ`
            );
          }
          continue;
        }

        // คำสั่งดูสรุปประจำวัน
        if (
          text === "สรุปวันนี้" ||
          text === "รายงานวันนี้" ||
          text === "สรุปโครงการ" ||
          text === "สถานะ"
        ) {
          const report = await buildDailyLineReport();
          if (replyToken) {
            await replyLineMessage(replyToken, report.summaryText);
          }
          continue;
        }

        // คำสั่งดูวิธีใช้งาน
        if (text === "วิธีใช้" || lower === "help") {
          if (replyToken) {
            await replyLineMessage(
              replyToken,
              [
                "🤖 วิธีใช้งานบอทติดตามงานกีฬา 329 พญาไพรเกมส์ 2027",
                "1) พิมพ์รายงานงานได้เลย เช่น \"ติดตั้งห้องน้ำจุดที่ 2 เสร็จแล้ว\" หรือระบุรหัสงาน เช่น \"P1-18 สร้างห้องน้ำเสร็จ 3 จุด\"",
                "2) ส่งรูปภาพหรือไฟล์เอกสารตามมาภายใน 15 นาที ระบบจะแนบเข้าภารกิจเดียวกันให้อัตโนมัติ",
                "3) พิมพ์ \"สรุปวันนี้\" เพื่อดูรายงานความเคลื่อนไหวประจำวัน",
                "4) พิมพ์ \"รหัสกลุ่ม\" เพื่อดู Group ID สำหรับตั้งค่าส่งสรุปรายวันอัตโนมัติ",
              ].join("\n")
            );
          }
          continue;
        }

        // จัดแยกแยะภารกิจอัตโนมัติ
        const classified = await classifyMessageToTask(text, allTasks);

        await prisma.lineMessageLog.create({
          data: {
            lineMessageId: msg.id,
            sourceType,
            sourceId,
            lineUserId: userId,
            senderName,
            messageType: "text",
            textContent: text,
            matchedTaskId: classified.taskId,
            matchMethod: classified.method,
            matchConfidence: classified.confidence,
          },
        });

        if (classified.taskId) {
          await prisma.task.update({
            where: { id: classified.taskId },
            data: { lastRecordedAt: new Date() },
          });

          if (replyToken) {
            await replyLineMessage(
              replyToken,
              `✅ บันทึกรายงานเข้าภารกิจ [${classified.taskId}] ${taskTitleMap.get(classified.taskId) || ""}\n👤 ผู้รายงาน: ${senderName}\n📷 หากมีรูปภาพหรือไฟล์ยืนยัน สามารถส่งต่อในแชทนี้ได้เลยครับ ระบบจะแนบเข้าภารกิจนี้ให้อัตโนมัติ`
            );
          }
        }
        continue;
      }

      // ========================================================
      // 2. รูปภาพ (IMAGE) หรือ ไฟล์เอกสาร (FILE)
      // ========================================================
      if (msg.type === "image" || msg.type === "file") {
        const downloaded = await downloadLineContent(msg.id);
        let fileUrl: string | null = null;
        let fileName =
          msg.fileName ||
          (msg.type === "image" ? `line-photo-${msg.id}.jpg` : `line-file-${msg.id}`);
        let fileType =
          msg.type === "image" ? "image/jpeg" : "application/octet-stream";

        if (downloaded) {
          fileType = downloaded.contentType;
          const ext = extFromContentType(fileType, msg.fileName);
          const safeName = `line-${Date.now()}-${msg.id}${ext}`;
          const uploadDir = path.join(process.cwd(), "public", "uploads");
          await mkdir(uploadDir, { recursive: true });
          await writeFile(path.join(uploadDir, safeName), downloaded.buffer);
          fileUrl = `/uploads/${safeName}`;
          if (!msg.fileName) {
            fileName = `รูปจากLINE-${new Date().toLocaleDateString("th-TH")}${ext}`;
          }
        }

        // หาภารกิจล่าสุดที่ผู้ส่ง (หรือกลุ่มนี้) เพิ่งรายงานภายใน 15 นาทีที่ผ่านมา
        const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
        const recentLog = await prisma.lineMessageLog.findFirst({
          where: {
            sourceId,
            matchedTaskId: { not: null },
            createdAt: { gte: fifteenMinsAgo },
            ...(userId ? { lineUserId: userId } : {}),
          },
          orderBy: { createdAt: "desc" },
        });

        const fallbackGroupLog =
          recentLog ??
          (await prisma.lineMessageLog.findFirst({
            where: {
              sourceId,
              matchedTaskId: { not: null },
              createdAt: { gte: fifteenMinsAgo },
            },
            orderBy: { createdAt: "desc" },
          }));

        const matchedTaskId = fallbackGroupLog?.matchedTaskId ?? null;

        await prisma.lineMessageLog.create({
          data: {
            lineMessageId: msg.id,
            sourceType,
            sourceId,
            lineUserId: userId,
            senderName,
            messageType: msg.type,
            fileName,
            fileUrl,
            fileType,
            matchedTaskId,
            matchMethod: matchedTaskId ? "context" : "unmatched",
            matchConfidence: matchedTaskId ? 0.85 : 0,
          },
        });

        if (matchedTaskId && fileUrl) {
          await prisma.$transaction([
            prisma.evidence.create({
              data: {
                taskId: matchedTaskId,
                fileName,
                fileUrl,
                fileType,
                note: `แนบอัตโนมัติจาก LINE โดย ${senderName}`,
                uploadedBy: `${senderName} (LINE)`,
              },
            }),
            prisma.task.update({
              where: { id: matchedTaskId },
              data: { lastRecordedAt: new Date() },
            }),
          ]);

          if (replyToken) {
            await replyLineMessage(
              replyToken,
              `📎 แนบหลักฐานเข้าภารกิจ [${matchedTaskId}] ${taskTitleMap.get(matchedTaskId) || ""} เรียบร้อยแล้วครับ`
            );
          }
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/line/webhook error:", error);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
