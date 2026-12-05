import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireEditorUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireEditorUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const body = (await req.json()) as {
      logId?: string;
      lineUserId?: string | null;
      personId?: string | null;
      senderDepartment?: string | null;
    };

    const personId = body.personId?.trim() || null;
    let resolvedDept = body.senderDepartment?.trim() || null;

    if (personId) {
      const person = await prisma.person.findUnique({
        where: { id: personId },
        include: {
          assignments: {
            include: { task: { select: { department: true } } },
            take: 3,
          },
        },
      });
      if (!person) {
        return NextResponse.json(
          { error: "ไม่พบข้อมูลบุคลากรที่เลือก" },
          { status: 404 }
        );
      }

      if (!resolvedDept) {
        const depts = Array.from(
          new Set(person.assignments.map((a) => a.task.department))
        );
        resolvedDept = depts[0] || person.position;
      }

      // ผูก lineUserId เข้ากับ Person เพื่อจำอัตโนมัติในอนาคต
      if (body.lineUserId) {
        await prisma.person.updateMany({
          where: { lineUserId: body.lineUserId, NOT: { id: personId } },
          data: { lineUserId: null },
        });
        await prisma.person.update({
          where: { id: personId },
          data: { lineUserId: body.lineUserId },
        });
      }
    }

    if (body.lineUserId) {
      await prisma.lineMessageLog.updateMany({
        where: { lineUserId: body.lineUserId },
        data: {
          senderPersonId: personId,
          senderDepartment: resolvedDept,
        },
      });
    } else if (body.logId) {
      await prisma.lineMessageLog.update({
        where: { id: body.logId },
        data: {
          senderPersonId: personId,
          senderDepartment: resolvedDept,
        },
      });
    } else {
      return NextResponse.json(
        { error: "กรุณาระบุ logId หรือ lineUserId" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      personId,
      senderDepartment: resolvedDept,
    });
  } catch (error) {
    console.error("POST /api/line/bind-sender error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกฝ่ายของผู้ส่งได้" },
      { status: 500 }
    );
  }
}
