import { prisma } from "@/lib/prisma";

export interface LineAttachmentItem {
  lineMessageId?: string | null;
  fileUrl: string;
  fileName: string;
  fileType: string;
  mediaType: "image" | "video" | "file" | "link";
  createdAt: string;
}

export interface LineLogAttachmentSource {
  lineMessageId?: string | null;
  messageType?: string | null;
  fileUrl?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  attachmentsJson?: string | null;
  createdAt?: Date | string | null;
}

const DEFAULT_BURST_WINDOW_MINUTES = 1;

export function getLineBurstWindowMs(overrideMinutes?: number): number {
  const envVal = Number(process.env.LINE_BURST_WINDOW_MINUTES);
  const mins =
    typeof overrideMinutes === "number" && overrideMinutes > 0
      ? overrideMinutes
      : Number.isFinite(envVal) && envVal > 0
      ? envVal
      : DEFAULT_BURST_WINDOW_MINUTES;
  return mins * 60 * 1000;
}

export function normalizeMediaType(
  messageType?: string | null,
  fileType?: string | null,
  fileUrl?: string | null
): "image" | "video" | "file" | "link" {
  const ft = (fileType || "").toLowerCase();
  if (messageType === "image" || ft.startsWith("image/")) return "image";
  if (messageType === "video" || ft.startsWith("video/")) return "video";
  if (
    ft.startsWith("link/") ||
    (fileUrl && /^https?:\/\//i.test(fileUrl) && !fileUrl.startsWith("/uploads/"))
  ) {
    return "link";
  }
  return "file";
}

export function parseLineAttachments(
  log: LineLogAttachmentSource
): LineAttachmentItem[] {
  const items: LineAttachmentItem[] = [];
  const seenUrls = new Set<string>();

  if (log.attachmentsJson) {
    try {
      const parsed = JSON.parse(log.attachmentsJson);
      if (Array.isArray(parsed)) {
        for (const raw of parsed) {
          if (!raw || typeof raw !== "object" || !raw.fileUrl) continue;
          const url = String(raw.fileUrl);
          if (seenUrls.has(url)) continue;
          seenUrls.add(url);
          items.push({
            lineMessageId: raw.lineMessageId ? String(raw.lineMessageId) : null,
            fileUrl: url,
            fileName: String(raw.fileName || "ไฟล์แนบจาก LINE"),
            fileType: String(raw.fileType || "application/octet-stream"),
            mediaType: normalizeMediaType(raw.mediaType, raw.fileType, url),
            createdAt: raw.createdAt
              ? String(raw.createdAt)
              : log.createdAt
              ? new Date(log.createdAt).toISOString()
              : new Date().toISOString(),
          });
        }
      }
    } catch {
      // ignore malformed JSON and fall back to primary fileUrl
    }
  }

  if (items.length === 0 && log.fileUrl) {
    items.push({
      lineMessageId: log.lineMessageId || null,
      fileUrl: log.fileUrl,
      fileName: log.fileName || "ไฟล์แนบจาก LINE",
      fileType: log.fileType || "application/octet-stream",
      mediaType: normalizeMediaType(log.messageType, log.fileType, log.fileUrl),
      createdAt: log.createdAt
        ? new Date(log.createdAt).toISOString()
        : new Date().toISOString(),
    });
  }

  return items;
}

export function serializeLineAttachments(
  items: LineAttachmentItem[]
): string | null {
  if (!items || items.length === 0) return null;
  return JSON.stringify(items);
}

export function appendLineAttachment(
  existing: LineAttachmentItem[],
  incoming: LineAttachmentItem
): LineAttachmentItem[] {
  const result = [...existing];
  const exists = result.some(
    (item) =>
      item.fileUrl === incoming.fileUrl ||
      (incoming.lineMessageId && item.lineMessageId === incoming.lineMessageId)
  );
  if (!exists) {
    result.push(incoming);
  }
  return result;
}

export function parseMergedMessageIds(
  raw?: string | null,
  primaryId?: string | null
): string[] {
  const ids = new Set<string>();
  if (primaryId) ids.add(primaryId);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          if (typeof id === "string" && id.trim()) ids.add(id.trim());
        }
      }
    } catch {
      // ignore malformed json
    }
  }
  return Array.from(ids);
}

export function appendMergedMessageId(
  raw: string | null | undefined,
  primaryId: string | null | undefined,
  newId: string | null | undefined
): string | null {
  const ids = new Set(parseMergedMessageIds(raw, primaryId));
  if (newId && newId.trim()) ids.add(newId.trim());
  if (ids.size === 0) return null;
  return JSON.stringify(Array.from(ids));
}

export function mergeLineText(
  existingText: string | null | undefined,
  incomingText: string | null | undefined
): string | null {
  const a = (existingText || "").trim();
  const b = (incomingText || "").trim();
  if (!a && !b) return null;
  if (!a) return b;
  if (!b) return a;
  if (a === b) return a;

  const existingLines = a
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (existingLines.includes(b)) return a;

  return `${a}\n${b}`;
}

/**
 * ตรวจสอบว่า lineMessageId นี้เคยถูกบันทึกแล้วหรือไม่ (ทั้งแบบเรคคอร์ดหลักและแบบรวมใน burst)
 */
export async function isLineMessageDuplicate(
  lineMessageId?: string | null
): Promise<boolean> {
  if (!lineMessageId) return false;
  const direct = await prisma.lineMessageLog.findUnique({
    where: { lineMessageId },
    select: { id: true },
  });
  if (direct) return true;

  const merged = await prisma.lineMessageLog.findFirst({
    where: {
      mergedMessageIds: {
        contains: `"${lineMessageId}"`,
      },
    },
    select: { id: true },
  });
  return Boolean(merged);
}

/**
 * ค้นหาเรคคอร์ดล่าสุดของผู้ส่งคนเดียวกันในแชทเดียวกันภายในช่วงเวลาที่กำหนด (ค่าเริ่มต้น 1 นาที)
 * โดยนับช่วงห่างจากเวลาโพสต์ครั้งสุดท้าย (lastActivityAt ?? createdAt)
 * หากพบและไม่ได้ขัดแย้งกับรหัสภารกิจที่ระบุชัดเจน จะถือว่าเป็นงานเดียวกันและรวมลงเรคคอร์ดเดียว
 */
export async function findActiveBurstLog(params: {
  sourceId: string;
  lineUserId?: string | null;
  senderName: string;
  incomingTaskId?: string | null;
  incomingTaskMethod?: string | null;
  now?: Date;
  windowMinutes?: number;
}) {
  const now = params.now ?? new Date();
  const windowMs = getLineBurstWindowMs(params.windowMinutes);
  const windowStart = new Date(now.getTime() - windowMs);

  const candidate = await prisma.lineMessageLog.findFirst({
    where: {
      sourceId: params.sourceId,
      isArchived: false,
      ...(params.lineUserId
        ? { lineUserId: params.lineUserId }
        : { senderName: params.senderName }),
      OR: [
        { lastActivityAt: { gte: windowStart } },
        { lastActivityAt: null, createdAt: { gte: windowStart } },
      ],
    },
    orderBy: [{ lastActivityAt: "desc" }, { createdAt: "desc" }],
  });

  if (!candidate) return null;

  // ตรวจสอบช่วงห่างจากเวลาโพสต์ครั้งสุดท้ายของเรคคอร์ดนี้
  const lastPostTime = (candidate.lastActivityAt ?? candidate.createdAt).getTime();
  if (now.getTime() - lastPostTime > windowMs) {
    return null;
  }

  // หากผู้ส่งระบุรหัสภารกิจใหม่ที่ชัดเจน (เช่น พิมพ์ P2-05) และต่างจากภารกิจเดิมของเรคคอร์ดล่าสุด
  // ให้แยกเป็นเรคคอร์ดใหม่เพราะเป็นคนละงานอย่างชัดเจน
  if (
    params.incomingTaskId &&
    candidate.matchedTaskId &&
    params.incomingTaskId !== candidate.matchedTaskId &&
    params.incomingTaskMethod === "code"
  ) {
    return null;
  }

  return candidate;
}

/**
 * รวมเรคคอร์ดย้อนหลังที่มีอยู่ในฐานข้อมูล (กรณีส่งติดกันในช่วงเวลาใกล้กันโดยคนคนเดียวกัน)
 * ให้ยุบรวมเหลือ 1 เรคคอร์ด พร้อมรวมรูปภาพ/เอกสารเป็นแกลเลอรีเดียวกัน
 */
export async function consolidateExistingLineBurstLogs(options?: {
  windowMinutes?: number;
}) {
  const windowMs = getLineBurstWindowMs(options?.windowMinutes);

  const logs = await prisma.lineMessageLog.findMany({
    where: { isArchived: false },
    orderBy: { createdAt: "asc" },
  });

  let groupsMerged = 0;
  let recordsRemoved = 0;
  let totalAttachmentsGrouped = 0;

  // เก็บเรคคอร์ดหลักล่าสุดของแต่ละ (sourceId + senderKey)
  type ActiveBucket = {
    primaryId: string;
    lastTimestamp: number;
    matchedTaskId: string | null;
    matchMethod: string;
    matchConfidence: number;
    senderPersonId: string | null;
    senderDepartment: string | null;
    messageType: string;
    textContent: string | null;
    fileUrl: string | null;
    fileName: string | null;
    fileType: string | null;
    attachments: LineAttachmentItem[];
    mergedIds: Set<string>;
    mergedChildIds: string[];
  };

  const buckets = new Map<string, ActiveBucket>();
  const finalBuckets: ActiveBucket[] = [];

  for (const log of logs) {
    const senderKey = log.lineUserId
      ? `uid:${log.lineUserId}`
      : `name:${log.senderName.trim().toLowerCase()}`;
    const bucketKey = `${log.sourceId}::${senderKey}`;
    const logTime = log.createdAt.getTime();
    const logAttachments = parseLineAttachments(log);

    const active = buckets.get(bucketKey);
    const withinWindow = active && logTime - active.lastTimestamp <= windowMs;
    const taskConflict =
      active &&
      active.matchedTaskId &&
      log.matchedTaskId &&
      active.matchedTaskId !== log.matchedTaskId;

    if (active && withinWindow && !taskConflict) {
      active.lastTimestamp = logTime;
      active.textContent = mergeLineText(active.textContent, log.textContent);

      if (!active.matchedTaskId && log.matchedTaskId) {
        active.matchedTaskId = log.matchedTaskId;
        active.matchMethod = log.matchMethod;
        active.matchConfidence = log.matchConfidence;
      }
      if (!active.senderPersonId && log.senderPersonId) {
        active.senderPersonId = log.senderPersonId;
      }
      if (!active.senderDepartment && log.senderDepartment) {
        active.senderDepartment = log.senderDepartment;
      }

      for (const att of logAttachments) {
        active.attachments = appendLineAttachment(active.attachments, att);
      }

      if (!active.fileUrl && active.attachments.length > 0) {
        active.fileUrl = active.attachments[0].fileUrl;
        active.fileName = active.attachments[0].fileName;
        active.fileType = active.attachments[0].fileType;
      }

      if (active.messageType === "text" && log.messageType !== "text") {
        active.messageType = log.messageType;
      }

      for (const mid of parseMergedMessageIds(
        log.mergedMessageIds,
        log.lineMessageId
      )) {
        active.mergedIds.add(mid);
      }

      active.mergedChildIds.push(log.id);
    } else {
      const mergedIds = new Set(
        parseMergedMessageIds(log.mergedMessageIds, log.lineMessageId)
      );
      const newBucket: ActiveBucket = {
        primaryId: log.id,
        lastTimestamp: logTime,
        matchedTaskId: log.matchedTaskId,
        matchMethod: log.matchMethod,
        matchConfidence: log.matchConfidence,
        senderPersonId: log.senderPersonId,
        senderDepartment: log.senderDepartment,
        messageType: log.messageType,
        textContent: log.textContent,
        fileUrl: log.fileUrl || logAttachments[0]?.fileUrl || null,
        fileName: log.fileName || logAttachments[0]?.fileName || null,
        fileType: log.fileType || logAttachments[0]?.fileType || null,
        attachments: logAttachments,
        mergedIds,
        mergedChildIds: [],
      };
      buckets.set(bucketKey, newBucket);
      finalBuckets.push(newBucket);
    }
  }

  for (const bucket of finalBuckets) {
    if (bucket.mergedChildIds.length === 0) continue;

    groupsMerged++;
    recordsRemoved += bucket.mergedChildIds.length;
    totalAttachmentsGrouped += bucket.attachments.length;

    await prisma.$transaction([
      prisma.lineMessageLog.update({
        where: { id: bucket.primaryId },
        data: {
          messageType: bucket.messageType,
          textContent: bucket.textContent,
          fileUrl: bucket.fileUrl,
          fileName: bucket.fileName,
          fileType: bucket.fileType,
          attachmentsJson: serializeLineAttachments(bucket.attachments),
          mergedMessageIds:
            bucket.mergedIds.size > 0
              ? JSON.stringify(Array.from(bucket.mergedIds))
              : null,
          matchedTaskId: bucket.matchedTaskId,
          matchMethod: bucket.matchMethod,
          matchConfidence: bucket.matchConfidence,
          senderPersonId: bucket.senderPersonId,
          senderDepartment: bucket.senderDepartment,
          lastActivityAt: new Date(bucket.lastTimestamp),
        },
      }),
      prisma.lineMessageLog.deleteMany({
        where: { id: { in: bucket.mergedChildIds } },
      }),
    ]);
  }

  return {
    scanned: logs.length,
    groupsMerged,
    recordsRemoved,
    totalAttachmentsGrouped,
    windowMinutes: Math.round(windowMs / 60000),
  };
}
