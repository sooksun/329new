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

export async function GET() {
  try {
    const meetings = await prisma.meeting.findMany({
      orderBy: [{ meetingDate: "desc" }, { createdAt: "desc" }],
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

    return NextResponse.json({ meetings });
  } catch (error) {
    console.error("GET /api/meetings error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถดึงข้อมูลบันทึกการประชุมได้" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireEditorUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const body = (await req.json()) as {
      meetingNo?: string;
      title?: string;
      meetingDate?: string;
      location?: string;
      chairperson?: string;
      secretary?: string;
      attendees?: string;
      summary?: string;
      status?: string;
      agendas?: AgendaInput[];
    };

    const meetingNo = (body.meetingNo || "").trim() || "ครั้งที่ 1/2569";
    const title = (body.title || "").trim();
    if (!title) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อเรื่องการประชุม" },
        { status: 400 }
      );
    }

    const meetingDate = body.meetingDate
      ? new Date(body.meetingDate)
      : new Date();
    if (Number.isNaN(meetingDate.getTime())) {
      return NextResponse.json(
        { error: "รูปแบบวันเวลาการประชุมไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const agendas = (body.agendas || [])
      .filter((a) => a.title && a.title.trim())
      .map((a, idx) => ({
        agendaNo: Number(a.agendaNo) || idx + 1,
        title: a.title.trim(),
        detail: a.detail?.trim() || null,
        resolution: a.resolution?.trim() || null,
        responsibleDept: a.responsibleDept?.trim() || null,
        linkedTaskId: a.linkedTaskId?.trim() || null,
      }));

    const created = await prisma.meeting.create({
      data: {
        meetingNo,
        title,
        meetingDate,
        location:
          (body.location || "").trim() || "ห้องประชุมโรงเรียนบ้านพญาไพร",
        chairperson: (body.chairperson || "").trim() || "นายสุขสันต์ สอนนวล",
        secretary: (body.secretary || "").trim() || "นายเอกพงศ์ ใจต๊ะ",
        attendees: body.attendees?.trim() || null,
        summary: body.summary?.trim() || null,
        status: body.status === "APPROVED" ? "APPROVED" : "DRAFT",
        agendas: {
          create: agendas,
        },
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

    return NextResponse.json({ meeting: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/meetings error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างบันทึกการประชุมได้" },
      { status: 500 }
    );
  }
}
