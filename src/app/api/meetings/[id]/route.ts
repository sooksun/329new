import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireEditorUser } from "@/lib/auth";

interface AgendaInput {
  agendaNo: number;
  title: string;
  detail?: string | null;
  resolution?: string | null;
  responsibleDept?: string | null;
  linkedTaskId?: string | null;
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireEditorUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const { id } = await context.params;
    const body = (await req.json()) as {
      meetingNo?: string;
      title?: string;
      meetingDate?: string;
      location?: string;
      chairperson?: string;
      secretary?: string;
      attendees?: string | null;
      summary?: string | null;
      status?: string;
      agendas?: AgendaInput[];
    };

    const existing = await prisma.meeting.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "ไม่พบบันทึกการประชุมนี้" },
        { status: 404 }
      );
    }

    const parsedDate = body.meetingDate ? new Date(body.meetingDate) : undefined;
    if (parsedDate && Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json(
        { error: "รูปแบบวันเวลาการประชุมไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    if (Array.isArray(body.agendas)) {
      const cleanAgendas = body.agendas
        .filter((a) => a.title && a.title.trim())
        .map((a, idx) => ({
          meetingId: id,
          agendaNo: Number(a.agendaNo) || idx + 1,
          title: a.title.trim(),
          detail: a.detail?.trim() || null,
          resolution: a.resolution?.trim() || null,
          responsibleDept: a.responsibleDept?.trim() || null,
          linkedTaskId: a.linkedTaskId?.trim() || null,
        }));

      await prisma.$transaction([
        prisma.meetingAgenda.deleteMany({ where: { meetingId: id } }),
        ...cleanAgendas.map((ag) => prisma.meetingAgenda.create({ data: ag })),
      ]);
    }

    const updated = await prisma.meeting.update({
      where: { id },
      data: {
        ...(body.meetingNo !== undefined
          ? { meetingNo: body.meetingNo.trim() }
          : {}),
        ...(body.title !== undefined ? { title: body.title.trim() } : {}),
        ...(parsedDate ? { meetingDate: parsedDate } : {}),
        ...(body.location !== undefined
          ? { location: body.location.trim() }
          : {}),
        ...(body.chairperson !== undefined
          ? { chairperson: body.chairperson.trim() }
          : {}),
        ...(body.secretary !== undefined
          ? { secretary: body.secretary.trim() }
          : {}),
        ...(body.attendees !== undefined
          ? { attendees: body.attendees?.trim() || null }
          : {}),
        ...(body.summary !== undefined
          ? { summary: body.summary?.trim() || null }
          : {}),
        ...(body.status === "DRAFT" || body.status === "APPROVED"
          ? { status: body.status }
          : {}),
      },
      include: {
        agendas: {
          orderBy: { agendaNo: "asc" },
          include: {
            linkedTask: {
              select: {
                id: true,
                title: true,
                department: true,
                progress: true,
                status: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ meeting: updated });
  } catch (error) {
    console.error("PATCH /api/meetings/[id] error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกการแก้ไขการประชุมได้" },
      { status: 500 }
    );
  }
}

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
    await prisma.meeting.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/meetings/[id] error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถลบบันทึกการประชุมได้" },
      { status: 500 }
    );
  }
}
