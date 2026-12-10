import { NextRequest, NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAdminUser, requireEditorUser } from "@/lib/auth";
import { evaluateTaskProgressWithAI } from "@/lib/ai-progress";
import { parseLineAttachments } from "@/lib/line-burst";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      matchedTaskId?: string | null;
      isArchived?: boolean;
    };

    // การ "จัดเก็บ" (Archive) เป็นอำนาจของ Admin เท่านั้น
    if (body.isArchived !== undefined) {
      const adminCheck = await requireAdminUser();
      if (adminCheck.error) {
        return NextResponse.json(
          { error: adminCheck.error },
          { status: adminCheck.status }
        );
      }
    } else {
      const editorCheck = await requireEditorUser();
      if (editorCheck.error) {
        return NextResponse.json(
          { error: editorCheck.error },
          { status: editorCheck.status }
        );
      }
    }

    const existing = await prisma.lineMessageLog.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "ไม่พบรายการข้อความนี้" },
        { status: 404 }
      );
    }

    const updateData: {
      matchedTaskId?: string | null;
      matchMethod?: string;
      matchConfidence?: number;
      isArchived?: boolean;
      archivedAt?: Date | null;
    } = {};

    let nextTaskId: string | null | undefined = undefined;
    if (body.matchedTaskId !== undefined) {
      nextTaskId = body.matchedTaskId?.trim() || null;
      updateData.matchedTaskId = nextTaskId;
      updateData.matchMethod = nextTaskId ? "manual" : "unmatched";
      updateData.matchConfidence = nextTaskId ? 1.0 : 0;
    }

    if (body.isArchived !== undefined) {
      updateData.isArchived = Boolean(body.isArchived);
      updateData.archivedAt = body.isArchived ? new Date() : null;
    }

    const updated = await prisma.lineMessageLog.update({
      where: { id },
      data: updateData,
    });

    // หากมีไฟล์แนบ (รวมถึงแกลเลอรีหลายไฟล์) และเลือกผูกเข้าภารกิจใหม่ ให้สร้าง Evidence เข้าภารกิจนั้นครบทุกไฟล์
    const allAttachments = parseLineAttachments(existing);
    if (nextTaskId && allAttachments.length > 0) {
      const safeNote = (
        existing.textContent ||
        `จัดหมวดหมู่จาก LINE โดยผู้ดูแล (ผู้ส่ง: ${existing.senderName})`
      ).slice(0, 2000);
      const safeUploader = `${existing.senderName || "สมาชิก LINE"} (LINE)`.slice(
        0,
        180
      );

      for (const att of allAttachments) {
        if (!att.fileUrl) continue;
        const alreadyLinked = await prisma.evidence.findFirst({
          where: { taskId: nextTaskId, fileUrl: att.fileUrl },
        });
        if (!alreadyLinked) {
          await prisma.evidence.create({
            data: {
              taskId: nextTaskId,
              fileName: (att.fileName || "LINE-file").slice(0, 480),
              fileUrl: att.fileUrl,
              fileType: (att.fileType || "application/octet-stream").slice(
                0,
                180
              ),
              note: safeNote,
              uploadedBy: safeUploader,
            },
          });
        }
      }
    }

    let evaluation = null;
    if (nextTaskId) {
      await prisma.task.update({
        where: { id: nextTaskId },
        data: { lastRecordedAt: new Date() },
      });
      try {
        evaluation = await evaluateTaskProgressWithAI(nextTaskId, {
          force: true,
        });
      } catch (evalErr) {
        console.warn("Auto-evaluate after log assign failed:", evalErr);
      }
    }

    return NextResponse.json({
      ...updated,
      taskProgress: evaluation?.newProgress ?? null,
    });
  } catch (error) {
    console.error("PATCH /api/line/logs/[id] error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถอัปเดตรายการข้อความนี้ได้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const adminCheck = await requireAdminUser();
    if (adminCheck.error) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    const { id } = await context.params;
    const existing = await prisma.lineMessageLog.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json(
        { error: "ไม่พบรายการที่ต้องการลบ" },
        { status: 404 }
      );
    }

    const attachmentsToRemove = parseLineAttachments(existing);
    await prisma.lineMessageLog.delete({ where: { id } });

    const urlsToClean = new Set<string>();
    if (existing.fileUrl) urlsToClean.add(existing.fileUrl);
    for (const att of attachmentsToRemove) {
      if (att.fileUrl) urlsToClean.add(att.fileUrl);
    }

    for (const url of urlsToClean) {
      await prisma.evidence.deleteMany({
        where: { fileUrl: url },
      });

      if (url.startsWith("/uploads/")) {
        const filePath = path.join(process.cwd(), "public", url);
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
