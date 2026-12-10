import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import {
  MAP_CATEGORIES,
  MapCategoryKey,
  MapLocationImage,
  parseMapImages,
  ReadinessColor,
  serializeMapImages,
} from "@/lib/map-locations";

const VALID_CATEGORIES = new Set(Object.keys(MAP_CATEGORIES));
const VALID_READINESS = new Set<ReadinessColor>(["RED", "YELLOW", "GREEN"]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await context.params;
    const existing = await prisma.mapLocation.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "ไม่พบพิกัดที่ต้องการแก้ไข" },
        { status: 404 }
      );
    }

    const body = (await req.json()) as {
      name?: string;
      category?: string;
      description?: string | null;
      latitude?: number;
      longitude?: number;
      readinessStatus?: string;
      capacity?: string | null;
      contactNote?: string | null;
      linkedTaskId?: string | null;
      images?: MapLocationImage[];
    };

    const updateData: {
      name?: string;
      category?: string;
      description?: string | null;
      latitude?: number;
      longitude?: number;
      readinessStatus?: string;
      capacity?: string | null;
      contactNote?: string | null;
      linkedTaskId?: string | null;
      imagesJson?: string | null;
    } = {};

    if (body.name !== undefined) {
      const trimmed = body.name.trim();
      if (!trimmed) {
        return NextResponse.json(
          { error: "ชื่อสถานที่ห้ามว่าง" },
          { status: 400 }
        );
      }
      updateData.name = trimmed;
    }

    if (body.category !== undefined && VALID_CATEGORIES.has(body.category)) {
      updateData.category = body.category as MapCategoryKey;
    }

    if (body.description !== undefined) {
      updateData.description = body.description?.trim() || null;
    }

    if (body.latitude !== undefined && Number.isFinite(Number(body.latitude))) {
      updateData.latitude = Number(body.latitude);
    }

    if (
      body.longitude !== undefined &&
      Number.isFinite(Number(body.longitude))
    ) {
      updateData.longitude = Number(body.longitude);
    }

    if (
      body.readinessStatus !== undefined &&
      VALID_READINESS.has(body.readinessStatus as ReadinessColor)
    ) {
      updateData.readinessStatus = body.readinessStatus;
    }

    if (body.capacity !== undefined) {
      updateData.capacity = body.capacity?.trim() || null;
    }

    if (body.contactNote !== undefined) {
      updateData.contactNote = body.contactNote?.trim() || null;
    }

    if (body.linkedTaskId !== undefined) {
      updateData.linkedTaskId = body.linkedTaskId?.trim() || null;
    }

    if (body.images !== undefined) {
      const cleanImages = Array.isArray(body.images)
        ? body.images.filter(
            (i) => i && typeof i.url === "string" && i.url.trim()
          )
        : [];
      updateData.imagesJson = serializeMapImages(cleanImages);
    }

    const updated = await prisma.mapLocation.update({
      where: { id },
      data: updateData,
      include: {
        linkedTask: {
          select: {
            id: true,
            title: true,
            department: true,
            progress: true,
            status: true,
            committeeId: true,
          },
        },
      },
    });

    return NextResponse.json({
      location: {
        ...updated,
        images: parseMapImages(updated.imagesJson),
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("PATCH /api/map-locations/[id] error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถอัปเดตพิกัดได้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await context.params;
    const existing = await prisma.mapLocation.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "ไม่พบพิกัดที่ต้องการลบ" },
        { status: 404 }
      );
    }

    await prisma.mapLocation.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/map-locations/[id] error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถลบพิกัดได้" },
      { status: 500 }
    );
  }
}
