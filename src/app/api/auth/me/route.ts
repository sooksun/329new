import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hashPassword } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getSessionUser();
    return NextResponse.json({ user });
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json({ user: null });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนแก้ไขข้อมูลส่วนตัว" },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      lineDisplayName?: string;
      department?: string;
      newPassword?: string;
    };

    const lineDisplayName =
      body.lineDisplayName !== undefined
        ? body.lineDisplayName.trim() || null
        : user.lineDisplayName;
    const department =
      body.department !== undefined
        ? body.department.trim() || null
        : user.department;

    const updateData: {
      lineDisplayName?: string | null;
      department?: string | null;
      passwordHash?: string;
    } = {
      lineDisplayName,
      department,
    };

    if (body.newPassword && body.newPassword.trim().length >= 4) {
      updateData.passwordHash = hashPassword(body.newPassword.trim());
    }

    const updated = await prisma.person.update({
      where: { id: user.id },
      data: updateData,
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
    });

    // อัปเดตย้อนหลัง: หากชื่อใน LINE ตรงกับข้อความที่เคยส่งเข้ามาใน LineMessageLog ให้ผูกเข้ากับผู้ส่งและฝ่ายนี้ทันที
    if (updated.lineDisplayName) {
      const matchedLog = await prisma.lineMessageLog.findFirst({
        where: { senderName: updated.lineDisplayName },
        orderBy: { createdAt: "desc" },
        select: { lineUserId: true },
      });

      if (matchedLog?.lineUserId && !updated.lineUserId) {
        await prisma.person.update({
          where: { id: updated.id },
          data: { lineUserId: matchedLog.lineUserId },
        });
      }

      await prisma.lineMessageLog.updateMany({
        where: {
          OR: [
            { senderName: updated.lineDisplayName },
            ...(matchedLog?.lineUserId
              ? [{ lineUserId: matchedLog.lineUserId }]
              : []),
          ],
        },
        data: {
          senderPersonId: updated.id,
          senderDepartment: updated.department || updated.position,
        },
      });
    }

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("PATCH /api/auth/me error:", error);
    return NextResponse.json(
      { error: "บันทึกข้อมูลส่วนตัวไม่สำเร็จ" },
      { status: 500 }
    );
  }
}
