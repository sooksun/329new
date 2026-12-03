import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const taskId = formData.get("taskId") as string | null;
    const note = (formData.get("note") as string | null) ?? "";
    const uploadedBy =
      ((formData.get("uploadedBy") as string | null) || "").trim() ||
      "ทีมเยาวชน/กรรมการ";

    if (!file || !taskId) {
      return NextResponse.json(
        { error: "กรุณาระบุไฟล์และรหัสภารกิจ (taskId)" },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "ไฟล์มีขนาดใหญ่เกิน 15 MB" },
        { status: 400 }
      );
    }

    const taskExists = await prisma.task.findUnique({ where: { id: taskId } });
    if (!taskExists) {
      return NextResponse.json(
        { error: "ไม่พบภารกิจที่ต้องการแนบไฟล์" },
        { status: 404 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });

    const ext = path.extname(file.name) || "";
    const baseName = path
      .basename(file.name, ext)
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 60);
    const safeName = `${Date.now()}-${baseName || "file"}${ext.replace(/[^a-zA-Z0-9.]/g, "")}`;
    const filePath = path.join(uploadDir, safeName);
    await writeFile(filePath, buffer);

    const [evidence] = await prisma.$transaction([
      prisma.evidence.create({
        data: {
          taskId,
          fileName: file.name,
          fileUrl: `/uploads/${safeName}`,
          fileType: file.type || "application/octet-stream",
          note: note.trim() || null,
          uploadedBy,
        },
      }),
      prisma.task.update({
        where: { id: taskId },
        data: { lastRecordedAt: new Date() },
      }),
    ]);

    return NextResponse.json(evidence, { status: 201 });
  } catch (error) {
    console.error("POST /api/upload error:", error);
    return NextResponse.json(
      { error: "อัปโหลดไฟล์ไม่สำเร็จ" },
      { status: 500 }
    );
  }
}
