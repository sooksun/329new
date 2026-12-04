import { NextRequest, NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as { matchedTaskId: string | null };
    const nextTaskId = body.matchedTaskId?.trim() || null;

    const existing = await prisma.lineMessageLog.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "ไม่พบรายการข้อความนี้" }, { status: 404 });
    }

    const updated = await prisma.lineMessageLog.update({
      where: { id },
      data: {
        matchedTaskId: nextTaskId,
        matchMethod: nextTaskId ? "manual" : "unmatched",
        matchConfidence: nextTaskId ? 1.0 : 0,
      },
    });

    // หากมีไฟล์แนบและเลือกผูกเข้าภารกิจใหม่ ให้สร้าง Evidence เข้าภารกิจนั้นด้วย
    if (nextTaskId && existing.fileUrl) {
      const alreadyLinked = await prisma.evidence.findFirst({
        where: { taskId: nextTaskId, fileUrl: existing.fileUrl },
      });
      if (!alreadyLinked) {
        await prisma.evidence.create({
          data: {
            taskId: nextTaskId,
            fileName: existing.fileName || "LINE-file",
            fileUrl: existing.fileUrl,
            fileType: existing.fileType || "application/octet-stream",
            note: `จัดหมวดหมู่จาก LINE โดยผู้ดูแล (ผู้ส่ง: ${existing.senderName})`,
            uploadedBy: `${existing.senderName} (LINE)`,
          },
        });
      }
    }

    if (nextTaskId) {
      await prisma.task.update({
        where: { id: nextTaskId },
        data: { lastRecordedAt: new Date() },
      });
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/line/logs/[id] error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถเปลี่ยนภารกิจของข้อความนี้ได้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = await prisma.lineMessageLog.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json(
        { error: "ไม่พบรายการที่ต้องการลบ" },
        { status: 404 }
      );
    }

    await prisma.lineMessageLog.delete({ where: { id } });

    if (existing.fileUrl) {
      // ลบ Evidence ที่ผูกกับไฟล์เดียวกัน (ถ้ามี)
      await prisma.evidence.deleteMany({
        where: { fileUrl: existing.fileUrl },
      });

      // ลบไฟล์จริงบนดิสก์หากอยู่ใน /uploads/
      if (existing.fileUrl.startsWith("/uploads/")) {
        const filePath = path.join(process.cwd(), "public", existing.fileUrl);
        await unlink(filePath).catch(() => {});
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/line/logs/[id] error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถลบรายการนี้ได้" },
      { status: 500 }
    );
  }
}
