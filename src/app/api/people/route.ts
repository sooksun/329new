import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAdminUser } from "@/lib/auth";

export async function GET() {
  try {
    const people = await prisma.person.findMany({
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
        _count: {
          select: {
            assignments: true,
            lineLogs: true,
          },
        },
      },
    });

    return NextResponse.json({ people });
  } catch (error) {
    console.error("GET /api/people error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถดึงรายชื่อทีมงานได้" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const body = (await req.json()) as {
      id?: string;
      fullName?: string;
      position?: string;
      department?: string;
      username?: string;
      password?: string;
      lineDisplayName?: string;
      role?: string;
    };

    const fullName = (body.fullName || "").trim();
    const username = (body.username || "").trim().toLowerCase();
    const password = (body.password || "3292027").trim();

    if (!fullName || !username) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อ-นามสกุล และ Username" },
        { status: 400 }
      );
    }

    const dupUser = await prisma.person.findFirst({ where: { username } });
    if (dupUser) {
      return NextResponse.json(
        { error: `Username "${username}" ถูกใช้งานแล้ว` },
        { status: 409 }
      );
    }

    const id = (body.id || "").trim() || `M${Date.now().toString().slice(-4)}`;

    const created = await prisma.person.create({
      data: {
        id,
        fullName,
        position: (body.position || "คณะกรรมการ/ทีมเยาวชน").trim(),
        department: body.department?.trim() || null,
        username,
        passwordHash: hashPassword(password),
        role:
          body.role === "ADMIN" || body.role === "HEAD" ? body.role : "MEMBER",
        lineDisplayName: body.lineDisplayName?.trim() || null,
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

    return NextResponse.json({ person: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/people error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถเพิ่มสมาชิกใหม่ได้" },
      { status: 500 }
    );
  }
}
