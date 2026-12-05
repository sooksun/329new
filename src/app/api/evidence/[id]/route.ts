import { NextRequest, NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireEditorUser } from "@/lib/auth";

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
    const evidence = await prisma.evidence.findUnique({ where: { id } });

    if (!evidence) {
      return NextResponse.json(
        { error: "ไม่พบไฟล์หลักฐานนี้" },
        { status: 404 }
      );
    }

    await prisma.evidence.delete({ where: { id } });

    if (evidence.fileUrl.startsWith("/uploads/")) {
      const filePath = path.join(process.cwd(), "public", evidence.fileUrl);
      await unlink(filePath).catch(() => {
        // ข้ามหากไฟล์ถูกลบไปแล้วบนดิสก์
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/evidence/[id] error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถลบไฟล์หลักฐานได้" },
      { status: 500 }
    );
  }
}
