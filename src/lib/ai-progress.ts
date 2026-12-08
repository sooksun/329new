import { prisma } from "@/lib/prisma";
import { calculateTaskProgress, deriveAutoStatus } from "@/lib/scoring";

export interface TaskEvaluationResult {
  taskId: string;
  taskTitle: string;
  oldProgress: number;
  newProgress: number;
  updated: boolean;
  skipped: boolean;
  usedAI: boolean;
  newItemsCount: number;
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
 * ประเมินความคืบหน้า (%) แบบ Incremental (ประเมินต่อจากเดิมเพื่อประหยัด Token)
 * - หากเคยประเมินไปแล้ว (`aiEvaluatedAt`) และไม่มีหลักฐาน/ข้อความใหม่เข้ามาเลย -> ข้ามทันที (0 Token)
 * - หากมีข้อมูลใหม่ -> ส่งให้ OpenAI เฉพาะ "สรุปเดิม + สถานะงานย่อยปัจจุบัน + หลักฐาน/ข้อความใหม่เท่านั้น"
 */
export async function evaluateTaskProgressWithAI(
  taskId: string,
  options?: { force?: boolean }
): Promise<TaskEvaluationResult | null> {
  const force = Boolean(options?.force);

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
      skipped: true,
      usedAI: false,
      newItemsCount: 0,
      reason: "ภารกิจอยู่ในสถานะยืนยันแล้วหรือยกเลิก จึงคงค่าเดิม",
    };
  }

  const lastEvalTime = !force && task.aiEvaluatedAt ? task.aiEvaluatedAt.getTime() : 0;

  // คัดเฉพาะหลักฐานและรายงาน LINE ที่เพิ่มเข้ามาหลังการประเมินครั้งล่าสุด
  const deltaEvidences =
    lastEvalTime > 0
      ? task.evidences.filter((e) => e.createdAt.getTime() > lastEvalTime)
      : task.evidences;
  const deltaLineLogs =
    lastEvalTime > 0
      ? task.lineLogs.filter((l) => l.createdAt.getTime() > lastEvalTime)
      : task.lineLogs;

  const newItemsCount = deltaEvidences.length + deltaLineLogs.length;

  // ถ้าเคยประเมินไปแล้ว และไม่มีข้อมูลใหม่เข้ามาเลย -> ข้ามเพื่อประหยัด Token!
  if (lastEvalTime > 0 && newItemsCount === 0) {
    return {
      taskId: task.id,
      taskTitle: task.title,
      oldProgress: task.progress,
      newProgress: task.progress,
      updated: false,
      skipped: true,
      usedAI: false,
      newItemsCount: 0,
      reason: "ไม่มีข้อมูลใหม่ตั้งแต่การประเมินครั้งล่าสุด (ข้ามเพื่อประหยัด Token)",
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
      skipped: true,
      usedAI: false,
      newItemsCount: 0,
      reason: "ยังไม่มีรายงานหรือหลักฐานประกอบ",
    };
  }

  const oldProgress = task.progress;

  // รวบรวมเฉพาะหลักฐานและข้อความใหม่ (Incremental) สำหรับส่งให้ AI ประเมินต่อจากเดิม
  const evidenceLines: string[] = [];
  for (const ev of deltaEvidences.slice(0, 12)) {
    evidenceLines.push(
      `- [หลักฐานใหม่] ไฟล์: ${ev.fileName} (${ev.fileType}) | คำอธิบาย: ${ev.note || "-"} | โดย: ${ev.uploadedBy}`
    );
  }
  for (const log of deltaLineLogs.slice(0, 12)) {
    if (log.textContent?.trim()) {
      evidenceLines.push(
        `- [LINE ${log.messageType}] โดย ${log.senderName}: ${log.textContent.trim().slice(0, 180)}${log.fileName ? ` (ไฟล์: ${log.fileName})` : ""}`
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
            `- id="${s.id}" | "${s.title}" | น้ำหนัก ${s.weight}% | ${s.completedUnits}/${s.targetUnits}`
        )
        .join("\n");

      const previousContext = task.aiLastSummary
        ? `\nสรุปผลการประเมินครั้งก่อนหน้า: ${task.aiLastSummary} (ความคืบหน้าเดิม ${task.progress}%)`
        : "";

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          temperature: 0.15,
          max_tokens: 380,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "คุณคือผู้เชี่ยวชาญประเมินความคืบหน้าโครงการกีฬา 329 พญาไพรเกมส์ 2027 แบบประเมินต่อยอดจากเดิม (Incremental) ให้พิจารณาความคืบหน้าเดิมประกอบกับหลักฐานใหม่ที่เพิ่งเข้ามา ห้ามลดคะแนนเดิม ตอบกลับเป็น JSON เท่านั้น: {\"subtaskUpdates\":[{\"id\":\"...\",\"completedUnits\":1}],\"estimatedProgress\":35,\"reason\":\"สรุปความคืบหน้าล่าสุดภาษาไทยสั้นๆ 1 ประโยค\"}",
            },
            {
              role: "user",
              content: `ภารกิจ: ${task.id} — ${task.title} (${task.department})\nความคืบหน้าปัจจุบัน: ${task.progress}%${previousContext}\n\nงานย่อย:\n${subtaskListText || "(ไม่มี)"}\n\nหลักฐาน/รายงานใหม่ที่เข้ามาเพิ่มเติม (${evidenceLines.length} รายการ):\n${evidenceLines.join("\n")}\n\nโปรดประเมินต่อยอดจากเดิมว่างานย่อยใดควรเพิ่ม completedUnits และ estimatedProgress รวมใหม่ (0-100) เป็นเท่าไหร่`,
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
          aiReason =
            parsed.reason?.trim() || "AI ประเมินต่อยอดจากหลักฐานและรายงานใหม่";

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

          if (aiEst > calcProgress && updatedSubtasks.length > 0) {
            calcProgress = await syncSubtasksToMinimumProgress(
              updatedSubtasks,
              Math.min(aiEst, 90)
            );
          }

          finalProgress = Math.max(
            oldProgress,
            calcProgress,
            aiEst > 0 && updatedSubtasks.length === 0 ? aiEst : 0
          );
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

  finalProgress =
    Math.round(Math.min(100, Math.max(oldProgress, finalProgress)) * 100) / 100;
  const nextStatus = deriveAutoStatus(task.status, finalProgress);
  const changed = finalProgress > oldProgress || nextStatus !== task.status;

  // บันทึก Checkpoint (`aiEvaluatedAt` + `aiLastSummary`) ทุกครั้งที่ประเมิน เพื่อไม่ให้ส่งข้อมูลเดิมไปคิด Token ซ้ำ
  await prisma.task.update({
    where: { id: task.id },
    data: {
      aiEvaluatedAt: new Date(),
      ...(aiReason ? { aiLastSummary: aiReason.slice(0, 400) } : {}),
      ...(changed
        ? {
            progress: finalProgress,
            status: nextStatus,
            lastRecordedAt: new Date(),
          }
        : {}),
    },
  });

  return {
    taskId: task.id,
    taskTitle: task.title,
    oldProgress,
    newProgress: finalProgress,
    updated: changed,
    skipped: false,
    usedAI,
    newItemsCount,
    reason: aiReason || "บันทึกจุดตรวจสอบแล้ว (คงระดับความคืบหน้าเดิม)",
  };
}
