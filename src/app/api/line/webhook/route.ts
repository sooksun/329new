import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { evaluateTaskProgressWithAI } from "@/lib/ai-progress";
import {
  buildDailyLineReport,
  classifyMessageToTask,
  downloadLineContent,
  generateMediaCaption,
  getLineDisplayName,
  replyLineMessage,
  resolveSenderInfo,
  verifyLineSignature,
} from "@/lib/line";
import { detectLinkInfo, extractUrls } from "@/lib/media";
import {
  appendLineAttachment,
  appendMergedMessageId,
  findActiveBurstLog,
  isLineMessageDuplicate,
  LineAttachmentItem,
  mergeLineText,
  normalizeMediaType,
  parseLineAttachments,
  serializeLineAttachments,
} from "@/lib/line-burst";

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
      try {
        if (event.type !== "message" || !event.message) continue;

        // ป้องกันการบันทึกซ้ำหาก LINE ส่ง Webhook redelivery (ตรวจทั้งเรคคอร์ดหลักและที่ถูกรวมแล้ว)
        if (event.message.id && (await isLineMessageDuplicate(event.message.id))) {
          continue;
        }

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

        // ตรวจสอบว่าผู้ส่งคนเดียวกันเพิ่งส่งข้อความ/รูป/ไฟล์มาในช่วงเวลาใกล้กันหรือไม่ (ถือเป็นงานเดียวกัน -> รวมลง 1 เรคคอร์ด)
        const activeBurst = await findActiveBurstLog({
          sourceId,
          lineUserId: userId,
          senderName,
          incomingTaskId: classified.taskId,
          incomingTaskMethod: classified.method,
        });

        const linkAttachments: LineAttachmentItem[] = urlsInText.map((u) => {
          const info = detectLinkInfo(u);
          return {
            lineMessageId: msg.id,
            fileUrl: info.url,
            fileName: info.label,
            fileType: info.fileType,
            mediaType: "link",
            createdAt: new Date().toISOString(),
          };
        });

        if (activeBurst) {
          const effectiveTaskId =
            classified.taskId || activeBurst.matchedTaskId || null;
          const mergedText = mergeLineText(activeBurst.textContent, text);
          let mergedAttachments = parseLineAttachments(activeBurst);
          for (const att of linkAttachments) {
            mergedAttachments = appendLineAttachment(mergedAttachments, att);
          }

          await prisma.lineMessageLog.update({
            where: { id: activeBurst.id },
            data: {
              textContent: mergedText,
              messageType:
                activeBurst.messageType === "text" && primaryLink
                  ? "file"
                  : activeBurst.messageType,
              fileName: activeBurst.fileName || (primaryLink ? primaryLink.label : null),
              fileUrl: activeBurst.fileUrl || (primaryLink ? primaryLink.url : null),
              fileType: activeBurst.fileType || (primaryLink ? primaryLink.fileType : null),
              attachmentsJson: serializeLineAttachments(mergedAttachments),
              mergedMessageIds: appendMergedMessageId(
                activeBurst.mergedMessageIds,
                activeBurst.lineMessageId,
                msg.id
              ),
              senderPersonId:
                activeBurst.senderPersonId || senderInfo.senderPersonId,
              senderDepartment:
                activeBurst.senderDepartment || senderInfo.senderDepartment,
              ...(effectiveTaskId && !activeBurst.matchedTaskId
                ? {
                    matchedTaskId: effectiveTaskId,
                    matchMethod: classified.method,
                    matchConfidence: classified.confidence,
                  }
                : {}),
              aiCaptionedAt: new Date(),
              lastActivityAt: new Date(),
            },
          });

          // อัปเดตคำบรรยายให้ Evidence เดิมของเรคคอร์ดนี้ (หากมีรูป/ไฟล์อยู่ก่อนแล้ว)
          if (effectiveTaskId && mergedAttachments.length > 0) {
            const deptLabel = senderInfo.senderDepartment
              ? ` - ${senderInfo.senderDepartment}`
              : "";
            for (const att of mergedAttachments) {
              const existingEv = await prisma.evidence.findFirst({
                where: { taskId: effectiveTaskId, fileUrl: att.fileUrl },
              });
              if (existingEv) {
                await prisma.evidence.update({
                  where: { id: existingEv.id },
                  data: { note: (mergedText || text).slice(0, 220) },
                });
              } else {
                await prisma.evidence.create({
                  data: {
                    taskId: effectiveTaskId,
                    fileName: att.fileName,
                    fileUrl: att.fileUrl,
                    fileType: att.fileType,
                    note: (mergedText || text).slice(0, 220),
                    uploadedBy: `${senderInfo.resolvedName || senderName}${deptLabel} (LINE)`,
                  },
                });
              }
            }
          }

          if (effectiveTaskId) {
            await prisma.task.update({
              where: { id: effectiveTaskId },
              data: { lastRecordedAt: new Date() },
            });
            try {
              await evaluateTaskProgressWithAI(effectiveTaskId);
            } catch (evalErr) {
              console.warn("LINE burst text auto-evaluate failed:", evalErr);
            }
          }
          continue;
        }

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
            attachmentsJson: serializeLineAttachments(linkAttachments),
            mergedMessageIds: msg.id ? JSON.stringify([msg.id]) : null,
            matchedTaskId: classified.taskId,
            matchMethod: classified.method,
            matchConfidence: classified.confidence,
            lastActivityAt: new Date(),
          },
        });

        // หากผู้ส่งคนเดียวกันเพิ่งส่งรูปภาพ/วิดีโอ/ไฟล์มาก่อนหน้านี้ภายใน 10 นาที (ยังไม่มีคำบรรยาย)
        // ให้ใช้ AI สร้างคำบรรยาย (Caption) จากข้อความนี้ใส่ใต้รูป/ไฟล์เหล่านั้น และผูกภารกิจให้ด้วย
        const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000);
        const recentSameUserMedia = await prisma.lineMessageLog.findMany({
          where: {
            sourceId,
            fileUrl: { not: null },
            createdAt: { gte: tenMinsAgo },
            ...(userId ? { lineUserId: userId } : { senderName }),
            OR: [{ textContent: null }, { matchedTaskId: null }],
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        });

        if (recentSameUserMedia.length > 0) {
          const autoCaption = await generateMediaCaption({
            nearbyTexts: [text],
            fileName: recentSameUserMedia[0].fileName,
            mediaType: recentSameUserMedia[0].messageType,
            taskTitle: matchedTaskInfo?.title,
          });
          const deptLabel = senderInfo.senderDepartment
            ? ` - ${senderInfo.senderDepartment}`
            : "";

          for (const pm of recentSameUserMedia) {
            const targetTaskId = pm.matchedTaskId || classified.taskId;
            await prisma.lineMessageLog.update({
              where: { id: pm.id },
              data: {
                ...(pm.textContent ? {} : { textContent: autoCaption || text }),
                aiCaptionedAt: new Date(),
                ...(targetTaskId && !pm.matchedTaskId
                  ? {
                      matchedTaskId: targetTaskId,
                      matchMethod: "context",
                      matchConfidence: 0.85,
                    }
                  : {}),
                senderPersonId: pm.senderPersonId || senderInfo.senderPersonId,
                senderDepartment:
                  pm.senderDepartment || senderInfo.senderDepartment,
              },
            });

            if (pm.fileUrl && targetTaskId) {
              const existingEv = await prisma.evidence.findFirst({
                where: { taskId: targetTaskId, fileUrl: pm.fileUrl },
              });
              if (existingEv) {
                await prisma.evidence.update({
                  where: { id: existingEv.id },
                  data: { note: autoCaption || text.slice(0, 220) },
                });
              } else {
                await prisma.evidence.create({
                  data: {
                    taskId: targetTaskId,
                    fileName: pm.fileName || "สื่อจากLINE",
                    fileUrl: pm.fileUrl,
                    fileType: pm.fileType || "application/octet-stream",
                    note: autoCaption || text.slice(0, 220),
                    uploadedBy: `${senderInfo.resolvedName || senderName}${deptLabel} (LINE)`,
                  },
                });
              }
            }
          }
        }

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
                  note: text.slice(0, 220),
                  uploadedBy: `${senderInfo.resolvedName || senderName}${deptLabel} (LINE)`,
                },
              });
            }
          }

          await prisma.task.update({
            where: { id: classified.taskId },
            data: { lastRecordedAt: new Date() },
          });
          try {
            await evaluateTaskProgressWithAI(classified.taskId);
          } catch (evalErr) {
            console.warn("LINE text auto-evaluate failed:", evalErr);
          }
        }
        // โหมดบันทึกเงียบ (Silent Mode): ไม่ตอบกลับรบกวนในกลุ่ม LINE ยกเว้นเมื่อพิมพ์คำสั่งขอสรุป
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

        // หาข้อความล่าสุดของผู้ส่งคนเดียวกันในเวลาใกล้เคียงกัน (15 นาที) เพื่อนำมาสร้างคำบรรยายใต้รูป/ไฟล์ (AI Caption)
        const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
        const recentSameUserTexts = await prisma.lineMessageLog.findMany({
          where: {
            sourceId,
            messageType: "text",
            textContent: { not: null },
            createdAt: { gte: fifteenMinsAgo },
            ...(userId ? { lineUserId: userId } : { senderName }),
          },
          orderBy: { createdAt: "desc" },
          take: 3,
        });

        const recentLog =
          recentSameUserTexts.find((r) => r.matchedTaskId) ??
          (await prisma.lineMessageLog.findFirst({
            where: {
              sourceId,
              matchedTaskId: { not: null },
              createdAt: { gte: fifteenMinsAgo },
              ...(userId ? { lineUserId: userId } : {}),
            },
            orderBy: { createdAt: "desc" },
          }));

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

        const autoCaption = await generateMediaCaption({
          nearbyTexts: recentSameUserTexts
            .map((r) => r.textContent || "")
            .filter(Boolean),
          fileName,
          mediaType: msg.type,
          taskTitle: matchedTaskInfo?.title,
        });

        const newAttachment: LineAttachmentItem | null = fileUrl
          ? {
              lineMessageId: msg.id,
              fileUrl,
              fileName,
              fileType,
              mediaType: normalizeMediaType(msg.type, fileType, fileUrl),
              createdAt: new Date().toISOString(),
            }
          : null;

        // ตรวจสอบว่าผู้ส่งคนเดียวกันเพิ่งส่งข้อความ/รูป/ไฟล์มาในช่วงเวลาใกล้กันหรือไม่
        // หากใช่ -> บันทึกลงเรคคอร์ดเดียวกัน และรวมรูป/เอกสารไว้ในแกลเลอรีเดียวกัน
        const activeMediaBurst = await findActiveBurstLog({
          sourceId,
          lineUserId: userId,
          senderName,
        });

        if (activeMediaBurst) {
          const existingAttachments = parseLineAttachments(activeMediaBurst);
          const mergedAttachments = newAttachment
            ? appendLineAttachment(existingAttachments, newAttachment)
            : existingAttachments;

          const effectiveTaskId =
            activeMediaBurst.matchedTaskId || matchedTaskId || null;
          const nextText =
            activeMediaBurst.textContent || autoCaption || null;

          await prisma.lineMessageLog.update({
            where: { id: activeMediaBurst.id },
            data: {
              messageType:
                activeMediaBurst.messageType === "text"
                  ? msg.type
                  : activeMediaBurst.messageType,
              textContent: nextText,
              fileName: activeMediaBurst.fileName || fileName,
              fileUrl: activeMediaBurst.fileUrl || fileUrl,
              fileType: activeMediaBurst.fileType || fileType,
              attachmentsJson: serializeLineAttachments(mergedAttachments),
              mergedMessageIds: appendMergedMessageId(
                activeMediaBurst.mergedMessageIds,
                activeMediaBurst.lineMessageId,
                msg.id
              ),
              senderPersonId:
                activeMediaBurst.senderPersonId || senderInfo.senderPersonId,
              senderDepartment:
                activeMediaBurst.senderDepartment || senderInfo.senderDepartment,
              ...(effectiveTaskId && !activeMediaBurst.matchedTaskId
                ? {
                    matchedTaskId: effectiveTaskId,
                    matchMethod: "context",
                    matchConfidence: 0.85,
                  }
                : {}),
              ...(nextText && !activeMediaBurst.aiCaptionedAt
                ? { aiCaptionedAt: new Date() }
                : {}),
              lastActivityAt: new Date(),
            },
          });

          if (effectiveTaskId && fileUrl) {
            const deptLabel = senderInfo.senderDepartment
              ? ` - ${senderInfo.senderDepartment}`
              : "";
            await prisma.$transaction([
              prisma.evidence.create({
                data: {
                  taskId: effectiveTaskId,
                  fileName,
                  fileUrl,
                  fileType,
                  note:
                    nextText ||
                    `แนบอัตโนมัติจาก LINE โดย ${senderInfo.resolvedName || senderName}${deptLabel}`,
                  uploadedBy: `${senderInfo.resolvedName || senderName}${deptLabel} (LINE)`,
                },
              }),
              prisma.task.update({
                where: { id: effectiveTaskId },
                data: { lastRecordedAt: new Date() },
              }),
            ]);
          }
          continue;
        }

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
            textContent: autoCaption,
            fileName,
            fileUrl,
            fileType,
            attachmentsJson: newAttachment
              ? serializeLineAttachments([newAttachment])
              : null,
            mergedMessageIds: msg.id ? JSON.stringify([msg.id]) : null,
            matchedTaskId,
            matchMethod: matchedTaskId ? "context" : "unmatched",
            matchConfidence: matchedTaskId ? 0.85 : 0,
            ...(autoCaption ? { aiCaptionedAt: new Date() } : {}),
            lastActivityAt: new Date(),
          },
        });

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
                note:
                  autoCaption ||
                  `แนบอัตโนมัติจาก LINE โดย ${senderInfo.resolvedName || senderName}${deptLabel}`,
                uploadedBy: `${senderInfo.resolvedName || senderName}${deptLabel} (LINE)`,
              },
            }),
            prisma.task.update({
              where: { id: matchedTaskId },
              data: { lastRecordedAt: new Date() },
            }),
          ]);
          try {
            await evaluateTaskProgressWithAI(matchedTaskId);
          } catch (evalErr) {
            console.warn("LINE media auto-evaluate failed:", evalErr);
          }
        }
        // โหมดบันทึกเงียบ (Silent Mode): เก็บลงฐานข้อมูลเรียบร้อยโดยไม่โพสต์ตอบกลับในกลุ่ม LINE
      }
      } catch (eventErr) {
        console.error("LINE webhook event processing error:", eventErr);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/line/webhook error:", error);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
