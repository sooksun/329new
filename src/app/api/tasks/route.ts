import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireEditorUser } from "@/lib/auth";
import {
  calculateCommitteeProgress,
  calculateProjectProgress,
} from "@/lib/scoring";

export async function GET() {
  try {
    const [committees, people] = await Promise.all([
      prisma.committee.findMany({
        include: {
          tasks: {
            orderBy: [{ dueDate: "asc" }, { id: "asc" }],
            include: {
              subtasks: { orderBy: { id: "asc" } },
              evidences: { orderBy: { createdAt: "desc" } },
              assignments: {
                include: { person: true },
                orderBy: [{ assignmentType: "asc" }, { personId: "asc" }],
              },
            },
          },
        },
        orderBy: { id: "asc" },
      }),
      prisma.person.findMany({
        orderBy: { id: "asc" },
        select: {
          id: true,
          fullName: true,
          position: true,
          department: true,
          username: true,
          role: true,
          lineDisplayName: true,
          lineUserId: true,
        },
      }),
    ]);

    const enrichedCommittees = committees.map((c) => ({
      ...c,
      progress: calculateCommitteeProgress(c.tasks),
    }));

    const overallProgress = calculateProjectProgress(enrichedCommittees);
    const allTasks = enrichedCommittees.flatMap((c) =>
      c.tasks.map((t) => ({
        ...t,
        committeeName: c.name,
        committeeColor: c.color,
      }))
    );

    const statusCounts = {
      NOT_STARTED: allTasks.filter((t) => t.status === "NOT_STARTED").length,
      IN_PROGRESS: allTasks.filter((t) => t.status === "IN_PROGRESS").length,
      COMPLETED: allTasks.filter((t) => t.status === "COMPLETED").length,
      VERIFIED: allTasks.filter((t) => t.status === "VERIFIED").length,
      CANCELLED: allTasks.filter((t) => t.status === "CANCELLED").length,
    };

    return NextResponse.json({
      overallProgress,
      statusCounts,
      committees: enrichedCommittees,
      tasks: allTasks,
      people,
    });
  } catch (error) {
    console.error("GET /api/tasks error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถดึงข้อมูลภารกิจได้" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireEditorUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const body = await req.json();
    const {
      id,
      committeeId,
      title,
      department,
      weightInCommittee,
      dueDate,
      subtasks,
      assignments,
    } = body as {
      id: string;
      committeeId: string;
      title: string;
      department: string;
      weightInCommittee: number;
      dueDate: string;
      subtasks?: {
        title: string;
        weight: number;
        isUnitBased?: boolean;
        targetUnits?: number;
        unitLabel?: string;
      }[];
      assignments?: {
        personId: string;
        assignmentType: "COMMITTEE_HEAD" | "TEACHER";
        roleTitle?: string;
      }[];
    };

    if (!id?.trim() || !committeeId || !title?.trim()) {
      return NextResponse.json(
        { error: "กรุณาระบุรหัสภารกิจ คณะทำงาน และชื่อภารกิจ" },
        { status: 400 }
      );
    }

    const existing = await prisma.task.findUnique({ where: { id: id.trim() } });
    if (existing) {
      return NextResponse.json(
        { error: `รหัสภารกิจ ${id.trim()} มีอยู่ในระบบแล้ว` },
        { status: 409 }
      );
    }

    const created = await prisma.task.create({
      data: {
        id: id.trim(),
        committeeId,
        title: title.trim(),
        department: department?.trim() || "ไม่ระบุฝ่าย",
        weightInCommittee: Math.max(0, Number(weightInCommittee) || 0),
        dueDate: dueDate ? new Date(dueDate) : new Date("2027-03-31"),
        status: "NOT_STARTED",
        progress: 0,
        subtasks: {
          create: (subtasks && subtasks.length > 0
            ? subtasks
            : [
                {
                  title: "ดำเนินการตามแผนงาน",
                  weight: 100,
                  isUnitBased: false,
                  targetUnits: 1,
                  unitLabel: "งาน",
                },
              ]
          ).map((s) => ({
            title: s.title.trim(),
            weight: Math.max(0, Number(s.weight) || 0),
            isUnitBased: Boolean(s.isUnitBased),
            targetUnits: Math.max(1, Number(s.targetUnits) || 1),
            completedUnits: 0,
            unitLabel: s.unitLabel?.trim() || "งาน",
          })),
        },
        ...(assignments && assignments.length > 0
          ? {
              assignments: {
                create: assignments.map((a) => ({
                  personId: a.personId,
                  assignmentType: a.assignmentType,
                  roleTitle:
                    a.roleTitle?.trim() ||
                    (a.assignmentType === "COMMITTEE_HEAD"
                      ? "ประธานกรรมการ"
                      : "ครูผู้รับผิดชอบ"),
                })),
              },
            }
          : {}),
      },
      include: {
        subtasks: true,
        evidences: true,
        assignments: { include: { person: true } },
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/tasks error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างภารกิจใหม่ได้" },
      { status: 500 }
    );
  }
}
