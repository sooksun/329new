import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { requireAdminUser } from "@/lib/auth";
import { MapLocationImage } from "@/lib/map-locations";

const MAX_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB per image

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const caption = ((formData.get("caption") as string | null) || "").trim();

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: "กรุณาเลือกรูปภาพอย่างน้อย 1 รูป" },
        { status: 400 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });

    const uploaded: MapLocationImage[] = [];

    for (const file of files) {
      if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
        continue;
      }
      if (file.size > MAX_SIZE_BYTES) {
        return NextResponse.json(
          { error: `ไฟล์ ${file.name} มีขนาดเกิน 20 MB` },
          { status: 400 }
        );
      }

      const ext = path.extname(file.name) || ".jpg";
      const safeExt = ext.replace(/[^a-zA-Z0-9.]/g, "") || ".jpg";
      const uniqueName = `map-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${safeExt}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(path.join(uploadDir, uniqueName), buffer);

      uploaded.push({
        url: `/uploads/${uniqueName}`,
        caption: caption || file.name,
        source: "upload",
      });
    }

    return NextResponse.json({ images: uploaded }, { status: 201 });
  } catch (error) {
    console.error("POST /api/map-locations/upload error:", error);
    return NextResponse.json(
      { error: "อัปโหลดรูปภาพไม่สำเร็จ" },
      { status: 500 }
    );
  }
}
