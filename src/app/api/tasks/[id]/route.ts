import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireEditorUser } from "@/lib/auth";
import {
  calculateTaskProgress,
  deriveAutoStatus,
  TaskStatus,
  VALID_STATUSES,
} from "@/lib/scoring";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const task = await prisma.task.findUnique({
      where: { id },
      include: {
        committee: true,
        subtasks: { orderBy: { id: "asc" } },
        evidences: { orderBy: { createdAt: "desc" } },
        assignments: {
          include: { person: true },
          orderBy: [{ assignmentType: "asc" }, { personId: "asc" }],
        },
      },
    });

    if (!task) {
      return NextResponse.json({ error: "ไม่พบภารกิจนี้" }, { status: 404 });
    }

    return NextResponse.json(task);
  } catch (error) {
    console.error("GET /api/tasks/[id] error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถดึงข้อมูลภารกิจได้" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireEditorUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const { id } = await context.params;
    const body = await req.json();
    const { status, dueDate, subtaskUpdates, assignments } = body as {
      status?: string;
      dueDate?: string;
      subtaskUpdates?: { id: string; completedUnits: number }[];
      assignments?: {
        personId: string;
        assignmentType: "COMMITTEE_HEAD" | "TEACHER";
        roleTitle?: string;
      }[];
    };

    if (status && !VALID_STATUSES.includes(status as TaskStatus)) {
      return NextResponse.json(
        { error: "สถานะภารกิจไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    let parsedDueDate: Date | undefined;
    if (dueDate !== undefined) {
      const d = new Date(dueDate);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json(
          { error: "รูปแบบวันเวลาไม่ถูกต้อง" },
          { status: 400 }
        );
      }
      parsedDueDate = d;
    }

    const existingTask = await prisma.task.findUnique({
      where: { id },
      include: { subtasks: true },
    });

    if (!existingTask) {
      return NextResponse.json({ error: "ไม่พบภารกิจนี้" }, { status: 404 });
    }

    // 1. อัปเดตจำนวนหน่วยของงานย่อย (ถ้ามี) พร้อม Clamp ให้อยู่ในช่วง [0, targetUnits]
    if (Array.isArray(subtaskUpdates) && subtaskUpdates.length > 0) {
      const subtaskMap = new Map(existingTask.subtasks.map((s) => [s.id, s]));
      await Promise.all(
        subtaskUpdates
          .filter((item) => subtaskMap.has(item.id))
          .map((item) => {
            const target = subtaskMap.get(item.id)!.targetUnits;
            const clamped = Math.min(
              target,
              Math.max(0, Math.round(Number(item.completedUnits) || 0))
            );
            return prisma.subtask.update({
              where: { id: item.id },
              data: { completedUnits: clamped },
            });
          })
      );
    }

    // 1.5 อัปเดตผู้รับผิดชอบ (หัวหน้าคณะกรรมการ / ครูผู้รับผิดชอบ) ถ้ามีการส่งมา
    if (Array.isArray(assignments)) {
      const deduped = new Map<
        string,
        { personId: string; assignmentType: string; roleTitle: string }
      >();
      for (const a of assignments) {
        if (
          !a.personId ||
          (a.assignmentType !== "COMMITTEE_HEAD" &&
            a.assignmentType !== "TEACHER")
        ) {
          continue;
        }
        const key = `${a.personId}::${a.assignmentType}`;
        deduped.set(key, {
          personId: a.personId,
          assignmentType: a.assignmentType,
          roleTitle:
            a.roleTitle?.trim() ||
            (a.assignmentType === "COMMITTEE_HEAD"
              ? "ประธานกรรมการ"
              : "ครูผู้รับผิดชอบ"),
        });
      }

      await prisma.$transaction([
        prisma.taskAssignment.deleteMany({ where: { taskId: id } }),
        ...Array.from(deduped.values()).map((item) =>
          prisma.taskAssignment.create({
            data: {
              taskId: id,
              personId: item.personId,
              assignmentType: item.assignmentType,
              roleTitle: item.roleTitle,
            },
          })
        ),
      ]);
    }

    // 2. คำนวณคะแนนร้อยละใหม่จากฐานข้อมูล
    const updatedSubtasks = await prisma.subtask.findMany({
      where: { taskId: id },
      orderBy: { id: "asc" },
    });
    const newProgress = calculateTaskProgress(updatedSubtasks);

    // 3. กำหนดสถานะ (หากผู้ใช้ลากวางเปลี่ยนสถานะเอง ใช้ status ที่ส่งมา มิฉะนั้นคำนวณอัตโนมัติ)
    const nextStatus = status
      ? status
      : deriveAutoStatus(existingTask.status, newProgress);

    const updatedTask = await prisma.task.update({
      where: { id },
      data: {
        progress: newProgress,
        status: nextStatus,
        lastRecordedAt: new Date(),
        ...(parsedDueDate ? { dueDate: parsedDueDate } : {}),
      },
      include: {
        subtasks: { orderBy: { id: "asc" } },
        evidences: { orderBy: { createdAt: "desc" } },
        assignments: {
          include: { person: true },
          orderBy: [{ assignmentType: "asc" }, { personId: "asc" }],
        },
      },
    });

    return NextResponse.json(updatedTask);
  } catch (error) {
    console.error("PATCH /api/tasks/[id] error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถอัปเดตภารกิจได้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireEditorUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const { id } = await context.params;
    await prisma.task.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/tasks/[id] error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถลบภารกิจได้" },
      { status: 500 }
    );
  }
}
