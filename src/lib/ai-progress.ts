import { prisma } from "@/lib/prisma";
import { calculateTaskProgress, deriveAutoStatus } from "@/lib/scoring";

export interface TaskEvaluationResult {
  taskId: string;
  taskTitle: string;
  oldProgress: number;
  newProgress: number;
  updated: boolean;
  usedAI: boolean;
  reason: string;
}

/**
 * ปรับ completedUnits ของงานย่อยให้สอดคล้องกับเป้าหมาย % แบบไม่ลดค่าเดิม
 */
async function syncSubtasksToMinimumProgress(
  subtasks: {
    id: string;
    weight: number;
    targetUnits: number;
    completedUnits: number;
  }[],
  targetProgress: number
): Promise<number> {
  if (subtasks.length === 0) return targetProgress;

  const currentProgress = calculateTaskProgress(subtasks);
  if (currentProgress >= targetProgress) return currentProgress;

  let remainingGain = targetProgress - currentProgress;
  const updatedSubtasks = subtasks.map((s) => ({ ...s }));

  for (const st of updatedSubtasks) {
    if (remainingGain <= 0.01) break;
    const target = Math.max(1, st.targetUnits);
    const maxGainForSubtask = ((target - st.completedUnits) / target) * st.weight;
    if (maxGainForSubtask <= 0) continue;

    const neededRatio = Math.min(1, remainingGain / st.weight);
    const addUnits = Math.ceil(neededRatio * target);
    const nextUnits = Math.min(target, st.completedUnits + Math.max(1, addUnits));
    if (nextUnits > st.completedUnits) {
      const actualGain = ((nextUnits - st.completedUnits) / target) * st.weight;
      st.completedUnits = nextUnits;
      remainingGain -= actualGain;

      await prisma.subtask.update({
        where: { id: st.id },
        data: { completedUnits: nextUnits },
      });
    }
  }

  return calculateTaskProgress(updatedSubtasks);
}

/**
 * ประเมินความคืบหน้า (%) ของภารกิจจากหลักฐาน (Evidence) และรายงานจาก LINE (LineMessageLog)
 * ใช้ OpenAI วิเคราะห์เทียบกับงานย่อย (Subtasks) พร้อม Fallback อัตโนมัติ และไม่ลด % เดิม
 */
export async function evaluateTaskProgressWithAI(
  taskId: string
): Promise<TaskEvaluationResult | null> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      subtasks: { orderBy: { id: "asc" } },
      evidences: { orderBy: { createdAt: "desc" }, take: 25 },
      lineLogs: {
        where: { isArchived: false },
        orderBy: { createdAt: "desc" },
        take: 25,
      },
    },
  });

  if (!task) return null;
  if (task.status === "CANCELLED" || task.status === "VERIFIED") {
    return {
      taskId: task.id,
      taskTitle: task.title,
      oldProgress: task.progress,
      newProgress: task.progress,
      updated: false,
      usedAI: false,
      reason: "ภารกิจอยู่ในสถานะยืนยันแล้วหรือยกเลิก จึงคงค่าเดิม",
    };
  }

  const evidenceCount = task.evidences.length;
  const mediaLogCount = task.lineLogs.filter((l) => Boolean(l.fileUrl)).length;
  const textLogCount = task.lineLogs.filter((l) => Boolean(l.textContent?.trim())).length;
  const totalMedia = Math.max(evidenceCount, mediaLogCount);

  if (totalMedia === 0 && textLogCount === 0) {
    return {
      taskId: task.id,
      taskTitle: task.title,
      oldProgress: task.progress,
      newProgress: task.progress,
      updated: false,
      usedAI: false,
      reason: "ยังไม่มีรายงานหรือหลักฐานประกอบ",
    };
  }

  const oldProgress = task.progress;

  // รวบรวมสรุปหลักฐานและข้อความสำหรับส่งให้ AI ประเมิน
  const evidenceLines: string[] = [];
  for (const ev of task.evidences.slice(0, 15)) {
    evidenceLines.push(
      `- [หลักฐาน] ไฟล์: ${ev.fileName} (${ev.fileType}) | คำอธิบาย: ${ev.note || "-"} | โดย: ${ev.uploadedBy}`
    );
  }
  for (const log of task.lineLogs.slice(0, 15)) {
    if (log.textContent?.trim()) {
      evidenceLines.push(
        `- [LINE ${log.messageType}] โดย ${log.senderName}: ${log.textContent.trim().slice(0, 220)}${log.fileName ? ` (ไฟล์: ${log.fileName})` : ""}`
      );
    } else if (log.fileName) {
      evidenceLines.push(
        `- [LINE ${log.messageType}] โดย ${log.senderName}: ส่งไฟล์ ${log.fileName}`
      );
    }
  }

  const apiKey = process.env.OPENAI_API_KEY;
  let usedAI = false;
  let aiReason = "";
  let finalProgress = oldProgress;

  if (apiKey && evidenceLines.length > 0) {
    try {
      const subtaskListText = task.subtasks
        .map(
          (s) =>
            `- id="${s.id}" | งานย่อย: "${s.title}" | น้ำหนัก: ${s.weight}% | เป้าหมาย: ${s.targetUnits} หน่วย | ทำแล้วปัจจุบัน: ${s.completedUnits}`
        )
        .join("\n");

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          temperature: 0.15,
          max_tokens: 450,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "คุณคือผู้เชี่ยวชาญประเมินความคืบหน้าโครงการกีฬา 329 พญาไพรเกมส์ 2027 จากหลักฐานจริงและรายงานในกลุ่ม LINE ให้วิเคราะห์เทียบกับงานย่อย (subtasks) อย่างยุติธรรมตามหลักฐานที่มีจริง ห้ามประเมินเกินจริงแต่ต้องให้คะแนนความคืบหน้าตามสิ่งที่ดำเนินการแล้ว ตอบกลับเป็น JSON เท่านั้นในรูปแบบ: {\"subtaskUpdates\":[{\"id\":\"...\",\"completedUnits\":1}],\"estimatedProgress\":25,\"reason\":\"สรุปเหตุผลภาษาไทยสั้นๆ 1 ประโยค\"}",
            },
            {
              role: "user",
              content: `ภารกิจ: ${task.id} — ${task.title} (ฝ่าย: ${task.department})\nความคืบหน้าปัจจุบัน: ${task.progress}%\n\nรายการงานย่อย:\n${subtaskListText || "(ไม่มีงานย่อย)"}\n\nหลักฐานและรายงานจาก LINE ที่ได้รับ (${evidenceLines.length} รายการ):\n${evidenceLines.slice(0, 20).join("\n")}\n\nโปรดประเมินว่าแต่ละงานย่อยควรมี completedUnits เท่าไหร่ (0 ถึง targetUnits) และ estimatedProgress รวม (0-100) เป็นเท่าไหร่`,
            },
          ],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const raw = data.choices?.[0]?.message?.content?.trim();
        if (raw) {
          const parsed = JSON.parse(raw) as {
            subtaskUpdates?: { id: string; completedUnits: number }[];
            estimatedProgress?: number;
            reason?: string;
          };
          usedAI = true;
          aiReason = parsed.reason?.trim() || "AI ประเมินจากหลักฐานและรายงาน LINE";

          // อัปเดตงานย่อยตามที่ AI แนะนำ (แบบไม่ลดค่าเดิม)
          const subtaskMap = new Map(task.subtasks.map((s) => [s.id, { ...s }]));
          if (Array.isArray(parsed.subtaskUpdates)) {
            for (const upd of parsed.subtaskUpdates) {
              const existing = subtaskMap.get(upd.id);
              if (!existing) continue;
              const target = Math.max(1, existing.targetUnits);
              const suggested = Math.min(
                target,
                Math.max(0, Math.round(Number(upd.completedUnits) || 0))
              );
              if (suggested > existing.completedUnits) {
                existing.completedUnits = suggested;
                await prisma.subtask.update({
                  where: { id: existing.id },
                  data: { completedUnits: suggested },
                });
              }
            }
          }

          const updatedSubtasks = Array.from(subtaskMap.values());
          let calcProgress =
            updatedSubtasks.length > 0
              ? calculateTaskProgress(updatedSubtasks)
              : 0;

          const aiEst = Math.min(
            100,
            Math.max(0, Math.round(Number(parsed.estimatedProgress) || 0))
          );

          // หาก AI ประเมิน % สูงกว่าผลรวมงานย่อยที่ติ๊ก ให้ปรับงานย่อยให้สอดคล้องด้วย
          if (aiEst > calcProgress && updatedSubtasks.length > 0) {
            calcProgress = await syncSubtasksToMinimumProgress(
              updatedSubtasks,
              Math.min(aiEst, 90)
            );
          }

          finalProgress = Math.max(oldProgress, calcProgress, aiEst > 0 && updatedSubtasks.length === 0 ? aiEst : 0);
        }
      }
    } catch (err) {
      console.warn(`AI evaluate progress fallback for ${taskId}:`, err);
    }
  }

  // Fallback / Baseline: หากยังมีหลักฐานหรือรายงานแต่ % ยังเป็น 0 ให้คำนวณขั้นต่ำตามหลักฐาน
  if (!usedAI || finalProgress <= 0) {
    let baseline = 0;
    if (totalMedia >= 6) baseline = 60;
    else if (totalMedia >= 3) baseline = 45;
    else if (totalMedia >= 1) baseline = 30;
    else if (textLogCount >= 1) baseline = 15;

    if (baseline > finalProgress) {
      if (task.subtasks.length > 0) {
        finalProgress = Math.max(
          oldProgress,
          await syncSubtasksToMinimumProgress(task.subtasks, baseline)
        );
      } else {
        finalProgress = Math.max(oldProgress, baseline);
      }
      if (!aiReason) {
        aiReason = `คำนวณอัตโนมัติจากหลักฐาน ${totalMedia} ไฟล์ และข้อความรายงาน ${textLogCount} รายการ`;
      }
    }
  }

  finalProgress = Math.round(Math.min(100, Math.max(oldProgress, finalProgress)) * 100) / 100;
  const nextStatus = deriveAutoStatus(task.status, finalProgress);
  const changed = finalProgress > oldProgress || nextStatus !== task.status;

  if (changed) {
    await prisma.task.update({
      where: { id: task.id },
      data: {
        progress: finalProgress,
        status: nextStatus,
        lastRecordedAt: new Date(),
      },
    });
  }

  return {
    taskId: task.id,
    taskTitle: task.title,
    oldProgress,
    newProgress: finalProgress,
    updated: changed,
    usedAI,
    reason: aiReason || "คงระดับความคืบหน้าเดิม",
  };
}
