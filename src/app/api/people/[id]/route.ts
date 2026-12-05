import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAdminUser } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const { id } = await context.params;
    const body = (await req.json()) as {
      fullName?: string;
      position?: string;
      department?: string | null;
      username?: string;
      lineDisplayName?: string | null;
      newPassword?: string;
      role?: string;
    };

    const existing = await prisma.person.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "ไม่พบบุคลากรนี้" }, { status: 404 });
    }

    if (body.username !== undefined) {
      const cleanUser = body.username.trim().toLowerCase();
      if (cleanUser) {
        const dup = await prisma.person.findFirst({
          where: { username: cleanUser, NOT: { id } },
        });
        if (dup) {
          return NextResponse.json(
            { error: `Username "${cleanUser}" ถูกใช้งานแล้ว` },
            { status: 409 }
          );
        }
      }
    }

    const nextLineDisplayName =
      body.lineDisplayName !== undefined
        ? body.lineDisplayName?.trim() || null
        : existing.lineDisplayName;
    const nextDepartment =
      body.department !== undefined
        ? body.department?.trim() || null
        : existing.department;

    const updated = await prisma.person.update({
      where: { id },
      data: {
        ...(body.fullName !== undefined ? { fullName: body.fullName.trim() } : {}),
        ...(body.position !== undefined ? { position: body.position.trim() } : {}),
        ...(body.username !== undefined
          ? { username: body.username.trim().toLowerCase() || null }
          : {}),
        ...(body.role === "ADMIN" ||
        body.role === "HEAD" ||
        body.role === "MEMBER"
          ? { role: body.role }
          : {}),
        department: nextDepartment,
        lineDisplayName: nextLineDisplayName,
        ...(body.newPassword && body.newPassword.trim().length >= 4
          ? { passwordHash: hashPassword(body.newPassword.trim()) }
          : {}),
      },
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

    // อัปเดตย้อนหลัง: เชื่อมโยงข้อความใน LINE ที่ตรงกับ lineDisplayName หรือ lineUserId เข้ากับบุคลากรและฝ่ายนี้ทันที
    let backfilledCount = 0;
    if (nextLineDisplayName) {
      const matchedLog = await prisma.lineMessageLog.findFirst({
        where: { senderName: nextLineDisplayName },
        orderBy: { createdAt: "desc" },
        select: { lineUserId: true },
      });

      const linkedLineUserId =
        updated.lineUserId || matchedLog?.lineUserId || null;

      if (matchedLog?.lineUserId && !updated.lineUserId) {
        await prisma.person.update({
          where: { id: updated.id },
          data: { lineUserId: matchedLog.lineUserId },
        });
      }

      const res = await prisma.lineMessageLog.updateMany({
        where: {
          OR: [
            { senderName: nextLineDisplayName },
            ...(linkedLineUserId ? [{ lineUserId: linkedLineUserId }] : []),
          ],
        },
        data: {
          senderPersonId: updated.id,
          senderDepartment: nextDepartment || updated.position,
        },
      });
      backfilledCount = res.count;
    } else if (updated.lineUserId && nextDepartment) {
      const res = await prisma.lineMessageLog.updateMany({
        where: { lineUserId: updated.lineUserId },
        data: {
          senderPersonId: updated.id,
          senderDepartment: nextDepartment,
        },
      });
      backfilledCount = res.count;
    }

    return NextResponse.json({ person: updated, backfilledCount });
  } catch (error) {
    console.error("PATCH /api/people/[id] error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถอัปเดตข้อมูลบุคลากรได้" },
      { status: 500 }
    );
  }
}
