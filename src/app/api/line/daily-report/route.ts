import { NextRequest, NextResponse } from "next/server";
import { buildDailyLineReport, pushLineMessage } from "@/lib/line";
import { requireEditorUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const dateParam = req.nextUrl.searchParams.get("date") || undefined;
    const report = await buildDailyLineReport(dateParam);
    return NextResponse.json(report);
  } catch (error) {
    console.error("GET /api/line/daily-report error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดรายงานประจำวันจาก LINE ได้" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    // รองรับการเรียกจาก Cron Job (หากตั้งค่า LINE_CRON_SECRET และส่ง header x-cron-secret ตรงกัน)
    // มิฉะนั้นต้องเข้าสู่ระบบด้วยสิทธิ์ Admin หรือ หัวหน้าฝ่ายงาน เท่านั้น
    const cronHeader = req.headers.get("x-cron-secret");
    const expectedSecret = process.env.LINE_CRON_SECRET;
    const isValidCron = Boolean(expectedSecret && cronHeader === expectedSecret);

    if (!isValidCron) {
      const auth = await requireEditorUser();
      if (auth.error) {
        return NextResponse.json({ error: auth.error }, { status: auth.status });
      }
    }

    const body = (await req.json().catch(() => ({}))) as {
      date?: string;
      targetId?: string;
    };

    const report = await buildDailyLineReport(body.date);
    const targetId =
      (body.targetId || "").trim() || process.env.LINE_SUMMARY_TARGET_ID || "";

    if (!targetId) {
      return NextResponse.json(
        {
          error:
            "กรุณาระบุ Group ID / User ID ปลายทาง หรือตั้งค่า LINE_SUMMARY_TARGET_ID ในไฟล์ .env",
          summaryText: report.summaryText,
        },
        { status: 400 }
      );
    }

    await pushLineMessage(targetId, report.summaryText);

    return NextResponse.json({
      ok: true,
      sentTo: targetId,
      date: report.date,
      totalLogs: report.totalLogs,
    });
  } catch (error) {
    console.error("POST /api/line/daily-report error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "ส่งสรุปรายวันเข้า LINE ไม่สำเร็จ",
      },
      { status: 500 }
    );
  }
}
