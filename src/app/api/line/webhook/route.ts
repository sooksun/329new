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
  resolveSenderInfo,
  verifyLineSignature,
} from "@/lib/line";
import { detectLinkInfo, extractUrls } from "@/lib/media";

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
  if (contentType.includes("mp4")) return ".mp4";
  if (contentType.includes("quicktime")) return ".mov";
  if (contentType.includes("webm")) return ".webm";
  if (contentType.includes("pdf")) return ".pdf";
  if (contentType.includes("wordprocessingml")) return ".docx";
  if (contentType.includes("msword")) return ".doc";
  if (contentType.includes("spreadsheetml")) return ".xlsx";
  if (contentType.includes("ms-excel")) return ".xls";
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
    const taskMap = new Map(allTasks.map((t) => [t.id, t]));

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

        // คำสั่งลงทะเบียนฝ่ายของผู้ส่งใน LINE เช่น "ลงทะเบียน ฝ่ายสถานที่"
        if (text.startsWith("ลงทะเบียน ") && userId) {
          const deptText = text.replace(/^ลงทะเบียน\s+/, "").trim();
          if (deptText) {
            await prisma.lineMessageLog.updateMany({
              where: { lineUserId: userId },
              data: { senderDepartment: deptText },
            });
            await prisma.lineMessageLog.create({
              data: {
                lineMessageId: msg.id,
                sourceType,
                sourceId,
                lineUserId: userId,
                senderName,
                senderDepartment: deptText,
                messageType: "text",
                textContent: text,
                matchMethod: "unmatched",
                matchConfidence: 0,
              },
            });
            if (replyToken) {
              await replyLineMessage(
                replyToken,
                `✅ บันทึกสังกัดฝ่ายของ ${senderName} เป็น "${deptText}" เรียบร้อยแล้วครับ`
              );
            }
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
                "3) พิมพ์ \"ลงทะเบียน ฝ่ายสถานที่\" เพื่อบันทึกว่าคุณสังกัดฝ่ายไหน",
                "4) พิมพ์ \"สรุปวันนี้\" เพื่อดูรายงานความเคลื่อนไหวประจำวัน",
                "5) พิมพ์ \"รหัสกลุ่ม\" เพื่อดู Group ID สำหรับตั้งค่าส่งสรุปรายวันอัตโนมัติ",
              ].join("\n")
            );
          }
          continue;
        }

        // จัดแยกแยะภารกิจอัตโนมัติ (รองรับลิงก์ YouTube / TikTok / Google Drive ในข้อความด้วย)
        const urlsInText = extractUrls(text);
        const primaryLink = urlsInText.length > 0 ? detectLinkInfo(urlsInText[0]) : null;
        let classified = await classifyMessageToTask(text, allTasks);

        // หากส่งมาเป็นลิงก์อย่างเดียวและยังไม่เข้าภารกิจ ให้ยึดภารกิจล่าสุดในแชทภายใน 15 นาที
        if (!classified.taskId && primaryLink) {
          const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
          const recent = await prisma.lineMessageLog.findFirst({
            where: {
              sourceId,
              matchedTaskId: { not: null },
              createdAt: { gte: fifteenMinsAgo },
            },
            orderBy: { createdAt: "desc" },
          });
          if (recent?.matchedTaskId) {
            classified = {
              taskId: recent.matchedTaskId,
              method: "keyword",
              confidence: 0.8,
            };
          }
        }

        const matchedTaskInfo = classified.taskId
          ? taskMap.get(classified.taskId)
          : undefined;
        const senderInfo = await resolveSenderInfo(
          userId,
          senderName,
          matchedTaskInfo?.department
        );

        await prisma.lineMessageLog.create({
          data: {
            lineMessageId: msg.id,
            sourceType,
            sourceId,
            lineUserId: userId,
            senderName,
            senderPersonId: senderInfo.senderPersonId,
            senderDepartment: senderInfo.senderDepartment,
            messageType: primaryLink ? "file" : "text",
            textContent: text,
            fileName: primaryLink ? primaryLink.label : null,
            fileUrl: primaryLink ? primaryLink.url : null,
            fileType: primaryLink ? primaryLink.fileType : null,
            matchedTaskId: classified.taskId,
            matchMethod: classified.method,
            matchConfidence: classified.confidence,
          },
        });

        if (classified.taskId) {
          const deptLabel = senderInfo.senderDepartment
            ? ` - ${senderInfo.senderDepartment}`
            : "";

          // หากมีลิงก์ YouTube / TikTok / Google Drive ให้บันทึกเป็น Evidence ของภารกิจนั้นด้วย
          if (urlsInText.length > 0) {
            for (const u of urlsInText) {
              const linkInfo = detectLinkInfo(u);
              await prisma.evidence.create({
                data: {
                  taskId: classified.taskId,
                  fileName: linkInfo.label,
                  fileUrl: linkInfo.url,
                  fileType: linkInfo.fileType,
                  note: text.slice(0, 180),
                  uploadedBy: `${senderInfo.resolvedName || senderName}${deptLabel} (LINE)`,
                },
              });
            }
          }

          // หากมีรูปภาพ/วิดีโอ/ไฟล์ที่ผู้ส่งเพิ่งส่งมาก่อนหน้านี้ภายใน 5 นาที (ยังไม่มีภารกิจ) ให้ผูกเข้าภารกิจนี้ให้อัตโนมัติ
          const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
          const pendingMedia = await prisma.lineMessageLog.findMany({
            where: {
              sourceId,
              matchedTaskId: null,
              fileUrl: { not: null },
              createdAt: { gte: fiveMinsAgo },
              ...(userId ? { lineUserId: userId } : {}),
            },
          });

          for (const pm of pendingMedia) {
            await prisma.lineMessageLog.update({
              where: { id: pm.id },
              data: {
                matchedTaskId: classified.taskId,
                matchMethod: "context",
                matchConfidence: 0.85,
                senderPersonId: pm.senderPersonId || senderInfo.senderPersonId,
                senderDepartment:
                  pm.senderDepartment || senderInfo.senderDepartment,
              },
            });
            if (pm.fileUrl) {
              await prisma.evidence.create({
                data: {
                  taskId: classified.taskId,
                  fileName: pm.fileName || "สื่อจากLINE",
                  fileUrl: pm.fileUrl,
                  fileType: pm.fileType || "application/octet-stream",
                  note: `แนบอัตโนมัติจาก LINE โดย ${senderInfo.resolvedName || senderName}${deptLabel}`,
                  uploadedBy: `${senderInfo.resolvedName || senderName}${deptLabel} (LINE)`,
                },
              });
            }
          }

          await prisma.task.update({
            where: { id: classified.taskId },
            data: { lastRecordedAt: new Date() },
          });

          if (replyToken) {
            const deptLine = senderInfo.senderDepartment
              ? ` (${senderInfo.senderDepartment})`
              : "";
            const attachedPendingNote =
              pendingMedia.length > 0
                ? `\n📎 ผูกสื่อ/วิดีโอที่เพิ่งส่งมาก่อนหน้านี้เพิ่มอีก ${pendingMedia.length} รายการเข้าภารกิจนี้แล้ว`
                : "";
            const linkNote = primaryLink
              ? `\n🔗 บันทึกลิงก์ ${primaryLink.label} เข้าหลักฐานเรียบร้อยแล้ว`
              : `\n📷 หากมีรูปภาพ วิดีโอ ไฟล์ PDF/Word/Excel หรือลิงก์ YouTube/TikTok/Drive สามารถส่งต่อในแชทนี้ได้เลยครับ`;
            await replyLineMessage(
              replyToken,
              `✅ บันทึกรายงานเข้าภารกิจ [${classified.taskId}] ${matchedTaskInfo?.title || ""}\n👤 ผู้รายงาน: ${senderInfo.resolvedName || senderName}${deptLine}${attachedPendingNote}${linkNote}`
            );
          }
        }
        continue;
      }

      // ========================================================
      // 2. รูปภาพ (IMAGE), วิดีโอ (VIDEO) หรือ ไฟล์เอกสาร (FILE)
      // ========================================================
      if (msg.type === "image" || msg.type === "video" || msg.type === "file") {
        const downloaded = await downloadLineContent(msg.id);
        let fileUrl: string | null = null;
        let fileName =
          msg.fileName ||
          (msg.type === "image"
            ? `line-photo-${msg.id}.jpg`
            : msg.type === "video"
            ? `line-video-${msg.id}.mp4`
            : `line-file-${msg.id}`);
        let fileType =
          msg.type === "image"
            ? "image/jpeg"
            : msg.type === "video"
            ? "video/mp4"
            : "application/octet-stream";

        if (downloaded) {
          fileType = downloaded.contentType;
          const ext = extFromContentType(
            fileType,
            msg.fileName || (msg.type === "video" ? "video.mp4" : undefined)
          );
          const safeName = `line-${Date.now()}-${msg.id}${ext}`;
          const uploadDir = path.join(process.cwd(), "public", "uploads");
          await mkdir(uploadDir, { recursive: true });
          await writeFile(path.join(uploadDir, safeName), downloaded.buffer);
          fileUrl = `/uploads/${safeName}`;
          if (!msg.fileName) {
            const prefix =
              msg.type === "video"
                ? "วิดีโอจากLINE"
                : msg.type === "image"
                ? "รูปจากLINE"
                : "ไฟล์จากLINE";
            fileName = `${prefix}-${new Date().toLocaleDateString("th-TH")}${ext}`;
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
        const matchedTaskInfo = matchedTaskId
          ? taskMap.get(matchedTaskId)
          : undefined;
        const senderInfo = await resolveSenderInfo(
          userId,
          senderName,
          matchedTaskInfo?.department
        );

        await prisma.lineMessageLog.create({
          data: {
            lineMessageId: msg.id,
            sourceType,
            sourceId,
            lineUserId: userId,
            senderName,
            senderPersonId: senderInfo.senderPersonId,
            senderDepartment: senderInfo.senderDepartment,
            messageType: msg.type,
            fileName,
            fileUrl,
            fileType,
            matchedTaskId,
            matchMethod: matchedTaskId ? "context" : "unmatched",
            matchConfidence: matchedTaskId ? 0.85 : 0,
          },
        });

        const mediaEmoji =
          msg.type === "video" ? "🎬" : msg.type === "image" ? "📷" : "📎";
        const mediaThai =
          msg.type === "video"
            ? "วิดีโอ"
            : msg.type === "image"
            ? "รูปภาพ"
            : "ไฟล์เอกสาร";

        if (matchedTaskId && fileUrl) {
          const deptLabel = senderInfo.senderDepartment
            ? ` - ${senderInfo.senderDepartment}`
            : "";
          await prisma.$transaction([
            prisma.evidence.create({
              data: {
                taskId: matchedTaskId,
                fileName,
                fileUrl,
                fileType,
                note: `แนบอัตโนมัติจาก LINE โดย ${senderInfo.resolvedName || senderName}${deptLabel}`,
                uploadedBy: `${senderInfo.resolvedName || senderName}${deptLabel} (LINE)`,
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
              `${mediaEmoji} แนบ${mediaThai}เข้าภารกิจ [${matchedTaskId}] ${matchedTaskInfo?.title || ""} เรียบร้อยแล้วครับ`
            );
          }
        } else if (replyToken) {
          await replyLineMessage(
            replyToken,
            `${mediaEmoji} รับ${mediaThai}และบันทึกลงระบบแล้วครับ\n💡 พิมพ์บอกชื่องานหรือรหัสภารกิจตามมาได้เลย (เช่น "P1-18 สร้างห้องน้ำ" หรือ "พิธีเปิด") ระบบจะผูก${mediaThai}นี้เข้าภารกิจให้อัตโนมัติทันทีครับ`
          );
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/line/webhook error:", error);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
