import { NextRequest, NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth";
import { consolidateExistingLineBurstLogs } from "@/lib/line-burst";

/**
 * POST /api/line/consolidate
 * รวมรายการ LINE ที่ผู้ส่งคนเดียวกันส่งติดกันในช่วงเวลาใกล้กันให้เป็น 1 เรคคอร์ด พร้อมแกลเลอรีรูปภาพ/เอกสาร
 * (สงวนสิทธิ์เฉพาะ Admin)
 */
export async function POST(req: NextRequest) {
  try {
    const adminCheck = await requireAdminUser();
    if (adminCheck.error) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    let windowMinutes: number | undefined;
    try {
      const body = (await req.json()) as { windowMinutes?: number };
      if (
        typeof body?.windowMinutes === "number" &&
        body.windowMinutes >= 1 &&
        body.windowMinutes <= 120
      ) {
        windowMinutes = body.windowMinutes;
      }
    } catch {
      // optional body
    }

    const result = await consolidateExistingLineBurstLogs({ windowMinutes });

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    console.error("POST /api/line/consolidate error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถรวมรายการซ้ำจาก LINE ได้" },
      { status: 500 }
    );
  }
}
