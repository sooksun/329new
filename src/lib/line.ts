import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import {
  calculateCommitteeProgress,
  calculateProjectProgress,
} from "@/lib/scoring";
import { parseLineAttachments } from "@/lib/line-burst";

export interface SimpleTaskRef {
  id: string;
  title: string;
  department: string;
}

export interface ClassificationResult {
  taskId: string | null;
  method: "code" | "gemini" | "keyword" | "unmatched";
  confidence: number;
}

/**
 * ตรวจสอบลายเซ็น Webhook จาก LINE Messaging API (HMAC-SHA256)
 */
export function verifyLineSignature(
  rawBody: string,
  signature: string | null
): boolean {
  const secret = process.env.LINE_CHANNEL_SECRET;
  if (!secret || !signature) return false;
  const hash = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("base64");
  const a = Buffer.from(hash);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * ตอบกลับข้อความผ่าน LINE Reply API
 */
export async function replyLineMessage(replyToken: string, text: string) {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token || !replyToken) return;

  await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      replyToken,
      messages: [{ type: "text", text: text.slice(0, 4900) }],
    }),
  }).catch((err) => console.error("LINE reply error:", err));
}

/**
 * ส่งข้อความ Push ไปยังกลุ่มหรือผู้ใช้ LINE
 */
export async function pushLineMessage(to: string, text: string) {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) {
    throw new Error("ยังไม่ได้ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN ในไฟล์ .env");
  }

  const res = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      to,
      messages: [{ type: "text", text: text.slice(0, 4900) }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`LINE Push API error (${res.status}): ${errText}`);
  }
}

/**
 * ดึงชื่อผู้ส่ง (Display Name) จาก LINE Profile API
 */
export async function getLineDisplayName(
  sourceType: string,
  sourceId: string,
  userId?: string
): Promise<string> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token || !userId) return "สมาชิก LINE";

  let url = `https://api.line.me/v2/bot/profile/${userId}`;
  if (sourceType === "group" && sourceId) {
    url = `https://api.line.me/v2/bot/group/${sourceId}/member/${userId}`;
  } else if (sourceType === "room" && sourceId) {
    url = `https://api.line.me/v2/bot/room/${sourceId}/member/${userId}`;
  }

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return "สมาชิก LINE";
    const json = (await res.json()) as { displayName?: string };
    return json.displayName || "สมาชิก LINE";
  } catch {
    return "สมาชิก LINE";
  }
}

/**
 * ดาวน์โหลดรูปภาพหรือไฟล์จาก LINE Content API
 */
export async function downloadLineContent(messageId: string): Promise<{
  buffer: Buffer;
  contentType: string;
} | null> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) return null;

  try {
    const res = await fetch(
      `https://api-data.line.me/v2/bot/message/${messageId}/content`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuffer),
      contentType: res.headers.get("content-type") || "application/octet-stream",
    };
  } catch (err) {
    console.error("downloadLineContent error:", err);
    return null;
  }
}

// พจนานุกรมคำสำคัญภาษาไทยสำหรับจัดหมวดหมู่ข้อความเข้าภารกิจ 45 งานอัตโนมัติ
const TASK_KEYWORDS: Record<string, string[]> = {
  "P0-01": ["ขอบเขต", "concept note", "วัตถุประสงค์", "ชื่อโครงการ"],
  "P0-02": ["โครงสร้างคณะกรรมการ", "แต่งตั้งหัวหน้า", "คำสั่งแต่งตั้ง"],
  "P0-03": ["บทบาทหน้าที่", "แบ่งหน้าที่", "แบ่งงาน"],
  "P0-04": ["งบประมาณรวม", "ประมาณการรายจ่าย", "งบสำรอง", "ตั้งงบ"],
  "P0-05": ["แหล่งงบ", "แหล่งทุน", "ระบบบริจาค", "ใบเสร็จรับเงิน", "ผู้สนับสนุน"],
  "P0-10": ["ชุมชนเจ้าภาพ", "ประชุมหมู่บ้าน", "4 หมู่บ้าน", "ขอใช้สถานที่"],
  "P1-17": ["ระดมทุน", "ขายเสื้อ", "เสื้อที่ระลึก", "จำหน่ายเสื้อ", "สวัสดีปีใหม่", "บริจาค"],
  "P3-02": ["ปิดงบ", "สรุปรายรับ", "รายจ่ายจริง", "รายงานการเงิน"],
  "P0-06": ["ตรวจสอบพื้นที่", "สำรวจสนาม", "พื้นสนาม", "จุดเสี่ยงสนาม"],
  "P0-07": ["ผังพื้นที่", "แผนผัง", "จุดจอดรถ", "ผังงาน"],
  "P0-08": ["แผนความปลอดภัย", "อปพร", "จุดคัดกรอง", "ตำรวจ", "เวรยาม"],
  "P0-09": ["ปฐมพยาบาล", "รพ.สต", "รถฉุกเฉิน", "ชุดยา", "พยาบาล", "แพทย์"],
  "P1-01": ["ประเภทกีฬา", "รุ่นกีฬา", "อาวุโส", "กีฬาพื้นบ้าน"],
  "P1-02": ["ระเบียบการแข่งขัน", "กติกา", "คุณสมบัติผู้เล่น", "ประท้วง"],
  "P1-03": ["ลงทะเบียนทีม", "ลงทะเบียนนักกีฬา", "รายชื่อนักกีฬา", "แผงรูป", "รหัสทีม"],
  "P1-04": ["ตารางแข่ง", "ตารางการแข่งขัน", "จับสลาก", "แบ่งสาย", "ประกบคู่"],
  "P1-05": ["กรรมการตัดสิน", "ผู้ตัดสิน", "ค่าตอบแทนกรรมการ", "นกหวีด"],
  "P1-18": ["ห้องน้ำ", "ห้องส้วม", "ที่พัก", "ที่พักนักกีฬา", "เข้าที่พัก", "น้ำสำรอง", "บ้านพัก"],
  "P1-20": ["สัญญาณโทรศัพท์", "ais", "true", "ปรับถนน", "เส้นทาง", "อบต.เทอดไทย", "เคลียร์ถนน"],
  "P2-01": ["เต็นท์", "โต๊ะ", "เก้าอี้", "รื้อถอน"],
  "P2-02": ["ไฟฟ้า", "เครื่องเสียง", "สายไฟ", "ไมค์", "ลำโพง", "เครื่องปั่นไฟ", "สำรองไฟ"],
  "P2-06": ["อุปกรณ์กีฬา", "ลูกบอล", "ตาข่าย", "สกอร์บอร์ด", "ป้ายเปลี่ยนตัว", "ยืมคืนอุปกรณ์"],
  "P2-12": ["ควบคุมการแข่งขัน", "เปิดสนาม", "ผลการแข่งขัน", "สกอร์", "คู่แข่ง"],
  "P2-14": ["ความปลอดภัยวันงาน", "จราจร", "เวรจราจร", "อุบัติเหตุ"],
  "P1-06": ["ออกแบบพิธีเปิด", "ขบวนพาเหรด", "คำกล่าวเปิด", "ซ้อมพิธีเปิด", "คบเพลิง"],
  "P1-07": ["พิธีปิด", "มอบรางวัล", "ผู้มอบรางวัล"],
  "P1-08": ["การแสดง", "วัฒนธรรม", "รำ", "นักแสดง", "ซ้อมการแสดง"],
  "P1-09": ["วางแผนอาหาร", "เมนูอาหาร", "แม่ครัว", "คูปองอาหาร", "วัตถุดิบ"],
  "P1-10": ["น้ำดื่ม", "น้ำแข็ง", "แก้วน้ำ", "เติมน้ำ", "จุดบริการน้ำ"],
  "P1-11": ["ประชาสัมพันธ์", "ป้ายไวนิล", "ติดป้าย", "แบนเนอร์", "โพสต์เพจ"],
  "P1-12": ["สื่อสารภายใน", "กลุ่มไลน์", "ช่องทางรายงาน"],
  "P1-19": ["ถ่ายทอดสด", "ไลฟ์", "live", "facebook", "เพจกีฬา", "บันทึกภาพ", "วิดีโอ"],
  "P2-04": ["จุดลงทะเบียน", "บัตรทีม", "qr code", "โต๊ะลงทะเบียน"],
  "P2-07": ["ถ้วยรางวัล", "เหรียญรางวัล", "เกียรติบัตร", "จัดเตรียมรางวัล"],
  "P2-11": ["ควบคุมพิธีเปิด", "เวทีพิธีเปิด", "พิธีกร"],
  "P2-13": ["อาหารวันงาน", "แจกอาหาร", "อาหารไม่พอ", "เก็บขยะ"],
  "P1-13": ["timeline", "ไทม์ไลน์", "milestone", "gantt"],
  "P1-14": ["งานล่าช้า", "ติดตามงาน", "แจ้งเตือน", "เร่งรัด"],
  "P1-15": ["ความเสี่ยง", "วิเคราะห์ความเสี่ยง"],
  "P1-16": ["แผนสำรอง", "เหตุฉุกเฉิน", "ฝนตก", "ไฟดับ"],
  "P2-09": ["ระบบ mis", "mis", "dashboard", "บันทึกข้อมูลระบบ"],
  "P2-10": ["ศูนย์ประสานงาน", "วิทยุสื่อสาร", "กองอำนวยการ"],
  "P3-01": ["รายงานผลกีฬา", "ตารางเหรียญ", "ทีมชนะเลิศ", "สรุปเหรียญ"],
  "P3-03": ["รายงานสรุปโครงการ", "powerpoint", "คลังความรู้"],
  "P3-04": ["after action review", "aar", "ถอดบทเรียน", "ประชุมสรุปบทเรียน"],
};

/**
 * จัดแยกแยะข้อความจาก LINE เข้าสู่ภารกิจที่ตรงที่สุด (Code -> Gemini AI -> Thai Keyword)
 */
export async function classifyMessageToTask(
  text: string,
  allTasks: SimpleTaskRef[]
): Promise<ClassificationResult> {
  const cleaned = text.trim();
  if (!cleaned) {
    return { taskId: null, method: "unmatched", confidence: 0 };
  }

  const taskSet = new Set(allTasks.map((t) => t.id.toUpperCase()));

  // 1. ตรวจจับรหัสภารกิจตรงๆ เช่น P1-18, p0-01
  const codeMatch = cleaned.match(/\b(P[0-3]-\d{2})\b/i);
  if (codeMatch) {
    const code = codeMatch[1].toUpperCase();
    if (taskSet.has(code)) {
      return { taskId: code, method: "code", confidence: 1.0 };
    }
  }

  // 2. ใช้ OpenAI (ถ้าตั้งค่า OPENAI_API_KEY ใน .env)
  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    try {
      const taskListText = allTasks
        .map((t) => `${t.id}: ${t.title} (${t.department})`)
        .join("\n");
      const prompt = `คุณคือระบบจัดหมวดหมู่ข้อความรายงานงานของโครงการกีฬา 329 พญาไพรเกมส์ 2027
จงเลือก "รหัสภารกิจ" ที่ตรงกับข้อความนี้มากที่สุดเพียง 1 รหัส (หรือตอบ NONE หากเป็นแค่การทักทาย/ไม่เกี่ยวกับงานใดเลย)
ตอบเป็น JSON เท่านั้น รูปแบบ: {"taskId":"P1-18","confidence":0.9}

รายการภารกิจ:
${taskListText}

ข้อความจากทีมงาน:
"""${cleaned}"""`;

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const raw = data.choices?.[0]?.message?.content || "";
        const parsed = JSON.parse(raw) as {
          taskId?: string;
          confidence?: number;
        };
        const candidateId = parsed.taskId?.toUpperCase();
        if (
          candidateId &&
          candidateId !== "NONE" &&
          taskSet.has(candidateId) &&
          (parsed.confidence ?? 0) >= 0.55
        ) {
          return {
            taskId: candidateId,
            method: "gemini",
            confidence: Math.min(1, Math.max(0.55, parsed.confidence ?? 0.85)),
          };
        }
      }
    } catch (err) {
      console.warn("OpenAI classification fallback to keyword:", err);
    }
  }

  // 3. Built-in Thai Keyword Classifier (ทำงานได้ทันทีโดยไม่ต้องใช้ API Key)
  const lower = cleaned.toLowerCase();
  let bestTaskId: string | null = null;
  let bestScore = 0;

  for (const task of allTasks) {
    let score = 0;
    const keywords = TASK_KEYWORDS[task.id] || [];
    for (const kw of keywords) {
      if (lower.includes(kw.toLowerCase())) {
        score += kw.length >= 6 ? 3 : 2;
      }
    }
    // ตรวจสอบคำจากชื่อภารกิจตรงๆ
    const titleWords = task.title
      .split(/[\s/()]+/)
      .filter((w) => w.length >= 3);
    for (const w of titleWords) {
      if (lower.includes(w.toLowerCase())) {
        score += 1.5;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestTaskId = task.id;
    }
  }

  if (bestTaskId && bestScore >= 2) {
    const confidence = Math.min(0.95, 0.5 + bestScore * 0.1);
    return {
      taskId: bestTaskId,
      method: "keyword",
      confidence: Math.round(confidence * 100) / 100,
    };
  }

  return { taskId: null, method: "unmatched", confidence: 0 };
}

/**
 * สร้างคำบรรยายใต้รูป/วิดีโอ/เอกสารอัตโนมัติจากข้อความที่ผู้ส่งคนเดียวกันโพสต์ในเวลาใกล้เคียงกัน
 * ใช้ OpenAI (หากมี OPENAI_API_KEY) และมี Fallback ใช้ข้อความใกล้เคียงโดยตรง
 */
export async function generateMediaCaption(params: {
  nearbyTexts: string[];
  fileName?: string | null;
  mediaType: string;
  taskTitle?: string | null;
}): Promise<string | null> {
  const cleanTexts = params.nearbyTexts
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  if (cleanTexts.length === 0) return null;

  const combined = cleanTexts.slice(0, 4).join(" | ").slice(0, 600);
  const apiKey = process.env.OPENAI_API_KEY;

  if (apiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          temperature: 0.2,
          max_tokens: 180,
          messages: [
            {
              role: "system",
              content:
                "คุณคือผู้ช่วยเขียนคำบรรยายใต้ภาพ/วิดีโอ/เอกสาร (Caption) สั้นกระชับ ชัดเจน เป็นภาษาไทยสุภาพ สำหรับรายงานการเตรียมงานกีฬา 329 พญาไพรเกมส์ 2027 โดยสรุปจากข้อความที่ผู้ส่งคนเดียวกันพิมพ์มาในเวลาใกล้เคียงกัน ตอบเฉพาะข้อความคำบรรยาย 1-2 ประโยค ไม่ต้องใส่เครื่องหมายคำพูด",
            },
            {
              role: "user",
              content: `ชนิดสื่อ: ${params.mediaType}\nชื่อไฟล์: ${params.fileName || "-"}\nภารกิจที่เกี่ยวข้อง: ${params.taskTitle || "ยังไม่ระบุ"}\nข้อความของผู้ส่งในเวลาใกล้เคียงกัน:\n${combined}`,
            },
          ],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const caption = data.choices?.[0]?.message?.content?.trim();
        if (caption) return caption.slice(0, 300);
      }
    } catch (err) {
      console.warn("OpenAI caption generation fallback:", err);
    }
  }

  // Fallback: ใช้ข้อความล่าสุดของผู้ส่งคนเดียวกันโดยตรง
  return cleanTexts[0].slice(0, 220);
}

/**
 * แปลงช่วงวันที่ของประเทศไทย (UTC+7) สำหรับ Query รายวัน
 */
export function getBangkokDateRange(dateStr?: string) {
  // default = วันนี้ตามเวลาไทย (UTC+7)
  const nowBangkok = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const targetDateStr =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? dateStr
      : nowBangkok.toISOString().slice(0, 10);

  const startUtc = new Date(`${targetDateStr}T00:00:00+07:00`);
  const endUtc = new Date(`${targetDateStr}T23:59:59.999+07:00`);

  const [y, m, d] = targetDateStr.split("-").map(Number);
  const thaiMonths = [
    "ม.ค.",
    "ก.พ.",
    "มี.ค.",
    "เม.ย.",
    "พ.ค.",
    "มิ.ย.",
    "ก.ค.",
    "ส.ค.",
    "ก.ย.",
    "ต.ค.",
    "พ.ย.",
    "ธ.ค.",
  ];
  const thaiDateLabel = `${d} ${thaiMonths[m - 1]} ${y + 543}`;

  return { targetDateStr, thaiDateLabel, startUtc, endUtc };
}

export interface ResolvedSender {
  senderPersonId: string | null;
  senderDepartment: string | null;
  resolvedName: string | null;
}

/**
 * ตรวจสอบว่าผู้ส่ง LINE คือบุคลากร/คณะกรรมการท่านใด และสังกัดฝ่ายใด
 * ลำดับการจับคู่: 1) lineUserId -> 2) lineDisplayName (ชื่อใน LINE ที่ผูกไว้) -> 3) ชื่อ-นามสกุลจริง
 */
export async function resolveSenderInfo(
  lineUserId?: string | null,
  senderName?: string | null,
  fallbackDepartment?: string | null
): Promise<ResolvedSender> {
  // 1. ค้นหาจาก lineUserId ที่ผูกไว้แล้ว
  if (lineUserId) {
    const byLine = await prisma.person.findFirst({
      where: { lineUserId },
      include: {
        assignments: {
          include: { task: { select: { department: true } } },
          take: 5,
        },
      },
    });
    if (byLine) {
      if (senderName && senderName !== "สมาชิก LINE" && !byLine.lineDisplayName) {
        await prisma.person
          .update({
            where: { id: byLine.id },
            data: { lineDisplayName: senderName },
          })
          .catch(() => {});
      }
      const depts = Array.from(
        new Set(byLine.assignments.map((a) => a.task.department))
      );
      return {
        senderPersonId: byLine.id,
        senderDepartment: byLine.department || depts[0] || byLine.position,
        resolvedName: byLine.fullName,
      };
    }
  }

  // 2. ค้นหาจากช่อง "ชื่อที่อยู่ใน LINE" (lineDisplayName) ที่ผูกไว้ในระบบ
  if (senderName && senderName !== "สมาชิก LINE") {
    const trimmedName = senderName.trim();
    const allPeople = await prisma.person.findMany({
      include: {
        assignments: {
          include: { task: { select: { department: true } } },
          take: 3,
        },
      },
    });

    const exactLineNameMatch = allPeople.find(
      (p) =>
        p.lineDisplayName &&
        p.lineDisplayName.trim().toLowerCase() === trimmedName.toLowerCase()
    );

    if (exactLineNameMatch) {
      // บันทึก lineUserId ลง Person อัตโนมัติ เพื่อให้จำได้ถาวรแม้ภายหลังเปลี่ยนชื่อใน LINE
      if (lineUserId && !exactLineNameMatch.lineUserId) {
        await prisma.person
          .update({
            where: { id: exactLineNameMatch.id },
            data: { lineUserId },
          })
          .catch(() => {});
      }
      const depts = Array.from(
        new Set(exactLineNameMatch.assignments.map((a) => a.task.department))
      );
      return {
        senderPersonId: exactLineNameMatch.id,
        senderDepartment:
          exactLineNameMatch.department || depts[0] || exactLineNameMatch.position,
        resolvedName: exactLineNameMatch.fullName,
      };
    }

    // 3. ลองจับคู่ชื่อ Display Name กับชื่อ-นามสกุลจริงในรายชื่อบุคลากร/คณะกรรมการ
    const clean = trimmedName
      .replace(/^(นาย|นางสาว|นาง|ครู|ว่าที่\s*ร\.ต\.หญิง)\s*/g, "")
      .trim()
      .toLowerCase();
    if (clean.length >= 2) {
      const matched = allPeople.find((p) => {
        const pClean = p.fullName
          .replace(/^(นาย|นางสาว|นาง|ครู|ว่าที่\s*ร\.ต\.หญิง)\s*/g, "")
          .trim()
          .toLowerCase();
        const firstToken = pClean.split(/\s+/)[0];
        return (
          pClean.includes(clean) ||
          clean.includes(pClean) ||
          (firstToken.length >= 3 && clean.includes(firstToken))
        );
      });
      if (matched) {
        if (lineUserId && !matched.lineUserId) {
          await prisma.person
            .update({
              where: { id: matched.id },
              data: { lineUserId, lineDisplayName: matched.lineDisplayName || trimmedName },
            })
            .catch(() => {});
        }
        const depts = Array.from(
          new Set(matched.assignments.map((a) => a.task.department))
        );
        return {
          senderPersonId: matched.id,
          senderDepartment: matched.department || depts[0] || matched.position,
          resolvedName: matched.fullName,
        };
      }
    }
  }

  // 4. ตรวจสอบประวัติเดิมของ lineUserId นี้เผื่อเคยระบุฝ่ายไว้แล้ว
  if (lineUserId) {
    const prevLog = await prisma.lineMessageLog.findFirst({
      where: { lineUserId, senderDepartment: { not: null } },
      orderBy: { createdAt: "desc" },
      select: { senderPersonId: true, senderDepartment: true },
    });
    if (prevLog?.senderDepartment) {
      return {
        senderPersonId: prevLog.senderPersonId,
        senderDepartment: prevLog.senderDepartment,
        resolvedName: null,
      };
    }
  }

  return {
    senderPersonId: null,
    senderDepartment: fallbackDepartment || null,
    resolvedName: null,
  };
}

/**
 * ประมวลผลรายงานความเคลื่อนไหวจาก LINE ประจำวัน + สร้างข้อความสรุปสำหรับส่งกลับเข้า LINE
 */
export async function buildDailyLineReport(dateStr?: string) {
  const { targetDateStr, thaiDateLabel, startUtc, endUtc } =
    getBangkokDateRange(dateStr);

  const [logs, committees] = await Promise.all([
    prisma.lineMessageLog.findMany({
      where: {
        createdAt: { gte: startUtc, lte: endUtc },
      },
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
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.committee.findMany({
      include: {
        tasks: {
          select: { progress: true, weightInCommittee: true, status: true },
        },
      },
      orderBy: { id: "asc" },
    }),
  ]);

  const enrichedCommittees = committees.map((c) => ({
    id: c.id,
    name: c.name,
    weight: c.weight,
    progress: calculateCommitteeProgress(c.tasks),
  }));
  const overallProgress = calculateProjectProgress(enrichedCommittees);

  const enrichedLogs = logs.map((l) => ({
    ...l,
    attachments: parseLineAttachments(l),
  }));

  // จัดกลุ่มตามภารกิจ
  const groupedMap = new Map<
    string,
    {
      taskId: string;
      taskTitle: string;
      department: string;
      progress: number;
      textCount: number;
      mediaCount: number;
      reporters: Set<string>;
      items: typeof enrichedLogs;
    }
  >();

  const unmatchedLogs: typeof enrichedLogs = [];

  for (const log of enrichedLogs) {
    if (!log.matchedTask) {
      unmatchedLogs.push(log);
      continue;
    }
    const key = log.matchedTask.id;
    if (!groupedMap.has(key)) {
      groupedMap.set(key, {
        taskId: log.matchedTask.id,
        taskTitle: log.matchedTask.title,
        department: log.matchedTask.department,
        progress: log.matchedTask.progress,
        textCount: 0,
        mediaCount: 0,
        reporters: new Set(),
        items: [],
      });
    }
    const group = groupedMap.get(key)!;
    if (log.messageType === "text") group.textCount++;
    else group.mediaCount++;
    group.reporters.add(log.senderName);
    group.items.push(log);
  }

  const groupedTasks = Array.from(groupedMap.values()).map((g) => ({
    taskId: g.taskId,
    taskTitle: g.taskTitle,
    department: g.department,
    progress: g.progress,
    textCount: g.textCount,
    mediaCount: g.mediaCount,
    reporters: Array.from(g.reporters),
    items: g.items,
  }));

  // สร้างข้อความสรุปรายวันสำหรับส่งเข้ากลุ่ม LINE
  const lines: string[] = [];
  lines.push(`📊 สรุปความเคลื่อนไหวกีฬา 329 พญาไพรเกมส์ 2027`);
  lines.push(`📅 ประจำวันที่ ${thaiDateLabel}`);
  lines.push(`🏆 ความคืบหน้าโครงการรวม: ${overallProgress.toFixed(1)}%`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━`);

  if (logs.length === 0) {
    lines.push(`วันนี้ยังไม่มีรายงานความเคลื่อนไหวเข้ามาทาง LINE ครับ`);
  } else {
    lines.push(
      `📌 อัปเดตวันนี้ ${logs.length} รายการ (แยกเข้าภารกิจแล้ว ${groupedTasks.length} งาน)`
    );
    lines.push(``);
    groupedTasks.forEach((g, idx) => {
      lines.push(
        `${idx + 1}. [${g.taskId}] ${g.taskTitle} (${g.progress}%)`
      );
      const latestText = g.items.find((i) => i.textContent)?.textContent;
      if (latestText) {
        lines.push(`   📝 "${latestText.slice(0, 90)}"`);
      }
      lines.push(
        `   👤 โดย: ${g.reporters.join(", ")} | ข้อความ ${g.textCount} • รูป/ไฟล์ ${g.mediaCount}`
      );
    });

    if (unmatchedLogs.length > 0) {
      lines.push(``);
      lines.push(
        `📥 ข้อความ/รูปที่รอจัดหมวดหมู่: ${unmatchedLogs.length} รายการ (จัดการได้ในหน้าเว็บแท็บ LINE รายวัน)`
      );
    }
  }

  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`📈 สรุป 4 คณะทำงาน:`);
  for (const c of enrichedCommittees) {
    lines.push(`• ${c.id} ${c.name.replace("คณะ", "")}: ${c.progress.toFixed(1)}%`);
  }

  return {
    date: targetDateStr,
    thaiDateLabel,
    overallProgress,
    committees: enrichedCommittees,
    totalLogs: logs.length,
    textCount: logs.filter((l) => l.messageType === "text").length,
    mediaCount: logs.filter((l) => l.messageType !== "text").length,
    groupedTasks,
    unmatchedLogs,
    logs,
    summaryText: lines.join("\n"),
    lineConfigured: Boolean(
      process.env.LINE_CHANNEL_SECRET && process.env.LINE_CHANNEL_ACCESS_TOKEN
    ),
    defaultTargetId: process.env.LINE_SUMMARY_TARGET_ID || "",
  };
}
