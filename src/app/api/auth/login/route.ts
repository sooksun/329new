import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      username?: string;
      password?: string;
    };

    const username = (body.username || "").trim().toLowerCase();
    const password = body.password || "";

    if (!username || !password) {
      return NextResponse.json(
        { error: "กรุณากรอกชื่อผู้ใช้ (Username) และรหัสผ่าน" },
        { status: 400 }
      );
    }

    const person = await prisma.person.findFirst({
      where: { username },
    });

    if (!person || !verifyPassword(password, person.passwordHash)) {
      return NextResponse.json(
        { error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" },
        { status: 401 }
      );
    }

    const token = createSessionToken(person.id);
    const res = NextResponse.json({
      user: {
        id: person.id,
        fullName: person.fullName,
        position: person.position,
        department: person.department,
        username: person.username,
        role: person.role,
        lineDisplayName: person.lineDisplayName,
        lineUserId: person.lineUserId,
      },
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });

    return res;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { error: "เข้าสู่ระบบไม่สำเร็จ" },
      { status: 500 }
    );
  }
}
