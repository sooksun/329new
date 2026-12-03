export type TaskStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "VERIFIED"
  | "CANCELLED";

export const VALID_STATUSES: TaskStatus[] = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
  "VERIFIED",
  "CANCELLED",
];

export const STATUS_LABELS: Record<TaskStatus, string> = {
  NOT_STARTED: "ยังไม่เริ่มดำเนินการ",
  IN_PROGRESS: "กำลังดำเนินการ",
  COMPLETED: "ดำเนินการเสร็จสิ้น",
  VERIFIED: "ยืนยันเสร็จสิ้นแล้ว",
  CANCELLED: "ยกเลิกกิจกรรม",
};

export interface SubtaskLike {
  weight: number;
  targetUnits: number;
  completedUnits: number;
}

/**
 * คำนวณร้อยละความคืบหน้าระดับภารกิจ (0 - 100)
 */
export function calculateTaskProgress(subtasks: SubtaskLike[]): number {
  if (!subtasks.length) return 0;
  const total = subtasks.reduce((sum, s) => {
    const target = Math.max(1, s.targetUnits);
    const completed = Math.min(Math.max(0, s.completedUnits), target);
    return sum + (completed / target) * s.weight;
  }, 0);
  return Math.round(Math.min(100, Math.max(0, total)) * 100) / 100;
}

/**
 * คำนวณสถานะอัตโนมัติตามเปอร์เซ็นต์ (ไม่ทับ VERIFIED หรือ CANCELLED)
 */
export function deriveAutoStatus(
  currentStatus: string,
  progress: number
): TaskStatus {
  if (currentStatus === "CANCELLED" || currentStatus === "VERIFIED") {
    return currentStatus as TaskStatus;
  }
  if (progress <= 0) return "NOT_STARTED";
  if (progress >= 100) return "COMPLETED";
  return "IN_PROGRESS";
}

/**
 * คำนวณความคืบหน้าระดับคณะทำงาน (ตัดภารกิจ CANCELLED ออกจากตัวหาร)
 */
export function calculateCommitteeProgress(
  tasks: { progress: number; weightInCommittee: number; status: string }[]
): number {
  const activeTasks = tasks.filter((t) => t.status !== "CANCELLED");
  const totalWeight = activeTasks.reduce((s, t) => s + t.weightInCommittee, 0);
  if (totalWeight <= 0) return 0;

  const weightedSum = activeTasks.reduce(
    (s, t) => s + t.progress * t.weightInCommittee,
    0
  );
  return Math.round((weightedSum / totalWeight) * 100) / 100;
}

/**
 * คำนวณความคืบหน้ารวมทั้งโครงการ (0 - 100)
 */
export function calculateProjectProgress(
  committees: { weight: number; progress: number }[]
): number {
  const totalWeight = committees.reduce((s, c) => s + c.weight, 0);
  if (totalWeight <= 0) return 0;

  const weightedSum = committees.reduce(
    (s, c) => s + c.progress * c.weight,
    0
  );
  return Math.round((weightedSum / totalWeight) * 100) / 100;
}
