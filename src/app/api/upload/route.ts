import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireEditorUser } from "@/lib/auth";
import { detectLinkInfo } from "@/lib/media";
import { evaluateTaskProgressWithAI } from "@/lib/ai-progress";

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

function inferMimeType(fileName: string, fallbackType: string): string {
  if (fallbackType && fallbackType !== "application/octet-stream") {
    return fallbackType;
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".mp4") || lower.endsWith(".m4v")) return "video/mp4";
  if (lower.endsWith(".mov")) return "video/quicktime";
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".docx"))
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (lower.endsWith(".doc")) return "application/msword";
  if (lower.endsWith(".xlsx"))
    return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if (lower.endsWith(".xls")) return "application/vnd.ms-excel";
  if (lower.endsWith(".csv")) return "text/csv";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return fallbackType || "application/octet-stream";
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireEditorUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const contentType = req.headers.get("content-type") || "";

    // ========================================================
    // โหมดที่ 1: บันทึกลิงก์ YouTube / TikTok / Google Drive / URL (JSON)
    // ========================================================
    if (contentType.includes("application/json")) {
      const body = (await req.json()) as {
        taskId?: string;
        linkUrl?: string;
        title?: string;
        note?: string;
        uploadedBy?: string;
      };

      const taskId = body.taskId?.trim();
      const linkUrl = body.linkUrl?.trim();
      if (!taskId || !linkUrl || !/^https?:\/\//i.test(linkUrl)) {
        return NextResponse.json(
          { error: "กรุณาระบุรหัสภารกิจและลิงก์ที่ขึ้นต้นด้วย http:// หรือ https://" },
          { status: 400 }
        );
      }

      const taskExists = await prisma.task.findUnique({ where: { id: taskId } });
      if (!taskExists) {
        return NextResponse.json(
          { error: "ไม่พบภารกิจที่ต้องการแนบลิงก์" },
          { status: 404 }
        );
      }

      const info = detectLinkInfo(linkUrl);
      const displayName = body.title?.trim() || info.label;
      const uploadedBy =
        (body.uploadedBy || "").trim() || "ทีมเยาวชน/กรรมการ";

      const [evidence] = await prisma.$transaction([
        prisma.evidence.create({
          data: {
            taskId,
            fileName: displayName,
            fileUrl: info.url,
            fileType: info.fileType,
            note: body.note?.trim() || null,
            uploadedBy,
          },
        }),
        prisma.task.update({
          where: { id: taskId },
          data: { lastRecordedAt: new Date() },
        }),
      ]);

      try {
        await evaluateTaskProgressWithAI(taskId);
      } catch (evalErr) {
        console.warn("Auto-evaluate after link upload failed:", evalErr);
      }

      return NextResponse.json(evidence, { status: 201 });
    }

    // ========================================================
    // โหมดที่ 2: อัปโหลดไฟล์ (รูปภาพ / PDF / Word / Excel)
    // ========================================================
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
        { error: "ไฟล์มีขนาดใหญ่เกิน 25 MB" },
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

    const mimeType = inferMimeType(file.name, file.type);

    const [evidence] = await prisma.$transaction([
      prisma.evidence.create({
        data: {
          taskId,
          fileName: file.name,
          fileUrl: `/uploads/${safeName}`,
          fileType: mimeType,
          note: note.trim() || null,
          uploadedBy,
        },
      }),
      prisma.task.update({
        where: { id: taskId },
        data: { lastRecordedAt: new Date() },
      }),
    ]);

    try {
      await evaluateTaskProgressWithAI(taskId);
    } catch (evalErr) {
      console.warn("Auto-evaluate after file upload failed:", evalErr);
    }

    return NextResponse.json(evidence, { status: 201 });
  } catch (error) {
    console.error("POST /api/upload error:", error);
    return NextResponse.json(
      { error: "อัปโหลดไฟล์หรือลิงก์ไม่สำเร็จ" },
      { status: 500 }
    );
  }
}
