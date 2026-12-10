import { NextRequest, NextResponse } from "next/server";
import mammoth from "mammoth";
import { prisma } from "@/lib/prisma";
import { requireEditorUser } from "@/lib/auth";
import { classifyMessageToTask, SimpleTaskRef } from "@/lib/line";

interface GeneratedAgenda {
  agendaNo: number;
  title: string;
  detail: string;
  resolution: string;
  responsibleDept: string;
  linkedTaskId: string;
}

interface GeneratedMeeting {
  meetingNo: string;
  title: string;
  location: string;
  chairperson: string;
  secretary: string;
  attendees: string;
  summary: string;
  agendas: GeneratedAgenda[];
}

/**
 * แยกข้อความดิบจากไฟล์ .docx / .txt / .md
 */
async function extractTextFromFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  if (name.endsWith(".docx")) {
    const result = await mammoth.extractRawText({ buffer });
    return result.value || "";
  }
  if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".markdown")) {
    return buffer.toString("utf-8");
  }
  throw new Error("รองรับเฉพาะไฟล์ Word (.docx), Text (.txt) และ Markdown (.md)");
}

/**
 * ประมวลผลด้วย OpenAI API (gpt-4o-mini / กำหนดรุ่นได้ผ่าน OPENAI_MODEL)
 * เพื่อจัดโครงสร้างรายงานการประชุมราชการภาษาไทยแบบละเอียด
 */
async function generateWithOpenAI(
  rawText: string,
  allTasks: SimpleTaskRef[],
  allPeople: { fullName: string; department: string | null; position: string }[]
): Promise<GeneratedMeeting | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const taskCatalog = allTasks
    .map((t) => `${t.id}: ${t.title} (${t.department})`)
    .join("\n");
  const peopleCatalog = allPeople
    .map((p) => `- ${p.fullName} (${p.department || p.position})`)
    .join("\n");

  const systemPrompt = `คุณคือเลขานุการฝ่ายอำนวยการมืออาชีพ โครงการจัดการแข่งขันกีฬา 329 ชาวจีนยูนนาน พญาไพรเกมส์ 2027
หน้าที่ของคุณคือวิเคราะห์บันทึก/ข้อความดิบ/บทสนทนาจากการประชุม แล้วเรียบเรียงเป็น "รายงานการประชุมภาษาไทยแบบเป็นทางการและละเอียดครบถ้วน" โดยต้องไม่ตัดทอนสาระสำคัญ ตัวเลข งบประมาณ วันเวลา ชื่อผู้พูด หรือประเด็นที่ถกเถียง

ข้อกำหนดสำคัญของแต่ละส่วน:
1. ในแต่ละวาระ (agendas[].detail):
   - เขียนสรุป "รายละเอียดการสนทนาและการอภิปราย" อย่างละเอียดเป็นข้อๆ (1. 2. 3. ...) ระบุประเด็นที่ประธาน/ผู้เข้าร่วมประชุมเสนอ ปัญหาอุปสรรค ตัวเลขสำคัญ และข้อมูลประกอบที่พูดถึงจริงในข้อความต้นฉบับ
2. ในแต่ละวาระ (agendas[].resolution):
   - เขียนแบ่งหัวข้อย่อยชัดเจน 3 ส่วน:
     • มติที่ประชุม: ...
     • การมอบหมายงาน (ใครทำอะไร): ระบุเป็นข้อๆ ว่ามอบหมายงานอะไร ให้ใคร (ชื่อบุคคล/ฝ่าย) ต้องทำอะไร และกำหนดส่ง/เป้าหมายเมื่อไหร่
     • ข้อเสนอแนะเพิ่มเติม: ให้ข้อเสนอแนะเชิงปฏิบัติเพื่อให้งานสำเร็จราบรื่นและลดความเสี่ยง
3. ในส่วนสรุปภาพรวม (summary):
   - ต้องสรุปครบทั้ง 3 หัวข้อใหญ่โดยเขียนเป็นรายข้อเรียงลำดับ 1. 2. 3. 4. 5. ... ชัดเจน:
     [สรุปการมอบหมายงานสำคัญในการประชุมครั้งนี้]
     1. ... (ผู้รับผิดชอบ: ... | สิ่งที่ต้องดำเนินการ: ...)
     2. ...
     [ข้อเสนอแนะเชิงบริหารและข้อควรระวัง]
     1. ...
     2. ...
     [แนวทางการดำเนินงานขั้นต่อไป (Next Steps)]
     1. ...
     2. ...
     3. ...
     4. ...
     5. ...
4. จับคู่รหัสภารกิจ (linkedTaskId) จากรายการภารกิจ 45 งานที่ให้ไว้ (ถ้าวาระใดไม่ตรงให้ใส่ค่าว่าง "") และใช้ชื่อบุคคล/ฝ่ายให้สอดคล้องกับรายชื่อคณะกรรมการในระบบ

ตอบกลับเป็น JSON object เท่านั้น ตามโครงสร้างนี้:
{
  "meetingNo": "ครั้งที่ .../2569",
  "title": "ชื่อเรื่องการประชุม",
  "location": "สถานที่ประชุม (ถ้าไม่ระบุใส่ ห้องประชุมโรงเรียนบ้านพญาไพร)",
  "chairperson": "ชื่อประธานในที่ประชุม (ถ้าไม่ระบุใส่ นายสุขสันต์ สอนนวล)",
  "secretary": "ชื่อเลขานุการผู้บันทึก (ถ้าไม่ระบุใส่ นายเอกพงศ์ ใจต๊ะ)",
  "attendees": "รายชื่อผู้เข้าร่วมประชุมทั้งหมดที่ปรากฏในข้อความ",
  "summary": "สรุปการมอบหมายงาน + ข้อเสนอแนะ + แนวทางดำเนินงานขั้นต่อไป เขียนเป็นรายข้อ 1. 2. 3. 4. 5.",
  "agendas": [
    {
      "agendaNo": 1,
      "title": "หัวข้อวาระ",
      "detail": "รายละเอียดการสนทนาและการอภิปรายอย่างละเอียดเป็นข้อๆ",
      "resolution": "มติที่ประชุม + การมอบหมายงาน (มอบหมายงานอะไร ให้ใคร ทำอะไร) + ข้อเสนอแนะ",
      "responsibleDept": "ฝ่ายและชื่อผู้รับผิดชอบหลัก",
      "linkedTaskId": "รหัสภารกิจ เช่น P1-18 หรือค่าว่าง"
    }
  ]
}`;

  const userPrompt = `รายชื่อคณะกรรมการและบุคลากรในระบบ (ใช้อ้างอิงชื่อและฝ่ายให้ถูกต้อง):
${peopleCatalog}

รายการภารกิจทั้งหมดของโครงการ (สำหรับจับคู่ linkedTaskId):
${taskCatalog}

ข้อมูลดิบจากการประชุม:
"""
${rawText.slice(0, 32000)}
"""`;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.25,
        max_tokens: 4096,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.warn(`OpenAI API error (${res.status}):`, errText);
      return null;
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const rawJson = data.choices?.[0]?.message?.content;
    if (!rawJson) return null;

    const parsed = JSON.parse(rawJson) as Partial<GeneratedMeeting>;
    const validTaskIds = new Set(allTasks.map((t) => t.id));

    return {
      meetingNo: parsed.meetingNo?.trim() || "ครั้งที่ 1/2569",
      title:
        parsed.title?.trim() ||
        "ประชุมคณะกรรมการอำนวยการและดำเนินงาน กีฬา 329 พญาไพรเกมส์ 2027",
      location: parsed.location?.trim() || "ห้องประชุมโรงเรียนบ้านพญาไพร",
      chairperson: parsed.chairperson?.trim() || "นายสุขสันต์ สอนนวล",
      secretary: parsed.secretary?.trim() || "นายเอกพงศ์ ใจต๊ะ",
      attendees: parsed.attendees?.trim() || "",
      summary: parsed.summary?.trim() || "",
      agendas: Array.isArray(parsed.agendas)
        ? parsed.agendas.map((a, idx) => {
            const code = (a.linkedTaskId || "").trim().toUpperCase();
            return {
              agendaNo: Number(a.agendaNo) || idx + 1,
              title: (a.title || `วาระที่ ${idx + 1}`).trim(),
              detail: (a.detail || "").trim(),
              resolution: (a.resolution || "").trim(),
              responsibleDept: (a.responsibleDept || "").trim(),
              linkedTaskId: validTaskIds.has(code) ? code : "",
            };
          })
        : [],
    };
  } catch (err) {
    console.warn("OpenAI meeting generation failed:", err);
    return null;
  }
}

/**
 * ระบบแยกวาระอัตโนมัติ (Fallback กรณียังไม่ได้ตั้งค่า GEMINI_API_KEY)
 */
async function generateWithHeuristicParser(
  rawText: string,
  allTasks: SimpleTaskRef[]
): Promise<GeneratedMeeting> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const full = rawText;
  const meetingNoMatch = full.match(/ครั้งที่\s*[\d/]+/);
  const locationMatch = full.match(/(?:สถานที่|ณ)\s*[:：]?\s*([^\n]{3,80})/);
  const chairMatch = full.match(/(?:ประธาน(?:ในที่ประชุม)?)\s*[:：]?\s*([^\n]{3,60})/);
  const secMatch = full.match(/(?:เลขานุการ|ผู้บันทึก(?:การประชุม)?)\s*[:：]?\s*([^\n]{3,60})/);
  const attendeesMatch = full.match(/(?:ผู้เข้าร่วม(?:ประชุม)?)\s*[:：]?\s*([^\n]{3,200})/);

  // แยกหัวข้อตามคำว่า "วาระที่ X" หรือ Markdown heading (# / ##) หรือหัวข้อเลข 1. 2. 3.
  const sections: { title: string; bodyLines: string[] }[] = [];
  let current: { title: string; bodyLines: string[] } | null = null;

  for (const line of lines) {
    const isAgendaHeading =
      /^วาระที่\s*\d+/i.test(line) ||
      /^#{1,3}\s+/.test(line) ||
      /^\d+\.\s+\S{4,}/.test(line);

    if (isAgendaHeading) {
      if (current) sections.push(current);
      current = {
        title: line.replace(/^#{1,3}\s+/, "").replace(/^วาระที่\s*\d+\s*[:：.-]?\s*/, "").trim(),
        bodyLines: [],
      };
    } else if (current) {
      current.bodyLines.push(line);
    }
  }
  if (current) sections.push(current);

  if (sections.length === 0) {
    sections.push({
      title: "สาระสำคัญจากการประชุม",
      bodyLines: lines,
    });
  }

  const agendas: GeneratedAgenda[] = [];
  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    const resolutionLines = sec.bodyLines.filter((l) =>
      /^(มติ|สรุปมติ|ที่ประชุมมีมติ|ข้อสั่งการ)/.test(l)
    );
    const detailLines = sec.bodyLines.filter(
      (l) => !/^(มติ|สรุปมติ|ที่ประชุมมีมติ|ข้อสั่งการ)/.test(l)
    );
    const combined = `${sec.title} ${sec.bodyLines.join(" ")}`;
    const matched = await classifyMessageToTask(combined, allTasks);
    const taskObj = allTasks.find((t) => t.id === matched.taskId);

    agendas.push({
      agendaNo: i + 1,
      title: sec.title || `วาระที่ ${i + 1}`,
      detail: detailLines.join("\n").trim(),
      resolution: resolutionLines.join("\n").trim(),
      responsibleDept: taskObj?.department || "",
      linkedTaskId: matched.taskId || "",
    });
  }

  return {
    meetingNo: meetingNoMatch ? meetingNoMatch[0] : "ครั้งที่ 1/2569",
    title:
      lines[0]?.replace(/^#+\s*/, "").slice(0, 120) ||
      "ประชุมคณะกรรมการอำนวยการและดำเนินงาน กีฬา 329 พญาไพรเกมส์ 2027",
    location: locationMatch?.[1]?.trim() || "ห้องประชุมโรงเรียนบ้านพญาไพร",
    chairperson: chairMatch?.[1]?.trim() || "นายสุขสันต์ สอนนวล",
    secretary: secMatch?.[1]?.trim() || "นายเอกพงศ์ ใจต๊ะ",
    attendees: attendeesMatch?.[1]?.trim() || "",
    summary: `นำเข้าและแยกโครงสร้างอัตโนมัติจำนวน ${agendas.length} วาระ`,
    agendas,
  };
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireEditorUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const rawTextInput = ((formData.get("rawText") as string | null) || "").trim();

    let combinedText = rawTextInput;
    let sourceFileName: string | null = null;

    if (file && file.size > 0) {
      sourceFileName = file.name;
      const extracted = await extractTextFromFile(file);
      combinedText = [extracted.trim(), rawTextInput].filter(Boolean).join("\n\n");
    }

    if (!combinedText.trim()) {
      return NextResponse.json(
        { error: "กรุณาอัปโหลดไฟล์ (.docx / .txt / .md) หรือวางข้อความจากการประชุม" },
        { status: 400 }
      );
    }

    const [allTasks, allPeople] = await Promise.all([
      prisma.task.findMany({
        select: { id: true, title: true, department: true },
        orderBy: { id: "asc" },
      }),
      prisma.person.findMany({
        select: { fullName: true, department: true, position: true },
        orderBy: { id: "asc" },
      }),
    ]);

    const aiResult = await generateWithOpenAI(combinedText, allTasks, allPeople);
    if (aiResult) {
      return NextResponse.json({
        engine: "openai",
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        sourceFileName,
        meeting: aiResult,
      });
    }

    const fallbackResult = await generateWithHeuristicParser(
      combinedText,
      allTasks
    );
    return NextResponse.json({
      engine: "heuristic",
      sourceFileName,
      meeting: fallbackResult,
    });
  } catch (error) {
    console.error("POST /api/meetings/ai-generate error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "ไม่สามารถประมวลผลบันทึกการประชุมได้",
      },
      { status: 500 }
    );
  }
}
