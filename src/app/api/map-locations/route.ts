import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { parseLineAttachments } from "@/lib/line-burst";
import {
  DEFAULT_SEED_LOCATIONS,
  MAP_CATEGORIES,
  MapCategoryKey,
  MapLocationImage,
  parseMapImages,
  ReadinessColor,
  serializeMapImages,
} from "@/lib/map-locations";

const VALID_CATEGORIES = new Set(Object.keys(MAP_CATEGORIES));
const VALID_READINESS = new Set<ReadinessColor>(["RED", "YELLOW", "GREEN"]);

export async function GET() {
  try {
    // หากยังไม่มีข้อมูลพิกัดเลย ให้สร้างพิกัดตั้งต้นรอบโรงเรียนบ้านพญาไพรให้อัตโนมัติ
    const existingCount = await prisma.mapLocation.count();
    if (existingCount === 0) {
      const existingTasks = await prisma.task.findMany({
        select: { id: true },
      });
      const taskIdSet = new Set(existingTasks.map((t) => t.id));

      for (const seedLoc of DEFAULT_SEED_LOCATIONS) {
        await prisma.mapLocation
          .upsert({
            where: { id: seedLoc.id },
            update: {},
            create: {
              id: seedLoc.id,
              name: seedLoc.name,
              category: seedLoc.category,
              description: seedLoc.description,
              latitude: seedLoc.latitude,
              longitude: seedLoc.longitude,
              readinessStatus: seedLoc.readinessStatus,
              capacity: seedLoc.capacity,
              contactNote: seedLoc.contactNote,
              linkedTaskId: taskIdSet.has(seedLoc.linkedTaskId)
                ? seedLoc.linkedTaskId
                : null,
            },
          })
          .catch(() => {});
      }
    } else {
      // อัปเดตพิกัดตั้งต้นเก่า (โซน 20.248-20.251, 99.652-99.655) ให้ย้ายมาที่พิกัดจริงโรงเรียนบ้านพญาไพร (20.321562, 99.619011) อัตโนมัติ
      const seedMap = new Map(DEFAULT_SEED_LOCATIONS.map((s) => [s.id, s]));
      const legacySeeds = await prisma.mapLocation.findMany({
        where: {
          id: { in: DEFAULT_SEED_LOCATIONS.map((s) => s.id) },
          latitude: { gte: 20.24, lte: 20.26 },
          longitude: { gte: 99.64, lte: 99.66 },
        },
        select: { id: true },
      });
      for (const old of legacySeeds) {
        const target = seedMap.get(old.id);
        if (!target) continue;
        await prisma.mapLocation
          .update({
            where: { id: old.id },
            data: { latitude: target.latitude, longitude: target.longitude },
          })
          .catch(() => {});
      }
    }

    const [locations, tasks, lineLogs, evidences] = await Promise.all([
      prisma.mapLocation.findMany({
        orderBy: [{ category: "asc" }, { createdAt: "asc" }],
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
      }),
      prisma.task.findMany({
        orderBy: [{ committeeId: "asc" }, { id: "asc" }],
        select: {
          id: true,
          title: true,
          department: true,
          progress: true,
          status: true,
          committeeId: true,
        },
      }),
      prisma.lineMessageLog.findMany({
        where: { isArchived: false },
        orderBy: { createdAt: "desc" },
        take: 150,
        select: {
          id: true,
          fileUrl: true,
          fileName: true,
          fileType: true,
          attachmentsJson: true,
          textContent: true,
          senderName: true,
          matchedTaskId: true,
          createdAt: true,
        },
      }),
      prisma.evidence.findMany({
        orderBy: { createdAt: "desc" },
        take: 150,
        select: {
          id: true,
          taskId: true,
          fileUrl: true,
          fileName: true,
          fileType: true,
          note: true,
          uploadedBy: true,
          createdAt: true,
        },
      }),
    ]);

    // รวบรวมรูปภาพทั้งหมดจากไทม์ไลน์ (LINE + Evidence) เพื่อให้แอดมินเลือกอ้างอิงลงพิกัดแผนที่ได้
    const seenUrls = new Set<string>();
    const timelinePhotos: {
      url: string;
      caption: string;
      taskId: string | null;
      sender: string;
      createdAt: string;
    }[] = [];

    for (const log of lineLogs) {
      const atts = parseLineAttachments(log);
      for (const att of atts) {
        if (att.mediaType !== "image" || !att.fileUrl || seenUrls.has(att.fileUrl)) {
          continue;
        }
        seenUrls.add(att.fileUrl);
        timelinePhotos.push({
          url: att.fileUrl,
          caption: (log.textContent || att.fileName || "ภาพจาก LINE").slice(0, 140),
          taskId: log.matchedTaskId || null,
          sender: log.senderName || "LINE",
          createdAt: att.createdAt || log.createdAt.toISOString(),
        });
      }
    }

    for (const ev of evidences) {
      if (
        !ev.fileUrl ||
        !ev.fileType?.startsWith("image/") ||
        seenUrls.has(ev.fileUrl)
      ) {
        continue;
      }
      seenUrls.add(ev.fileUrl);
      timelinePhotos.push({
        url: ev.fileUrl,
        caption: (ev.note || ev.fileName || "ภาพหลักฐาน").slice(0, 140),
        taskId: ev.taskId || null,
        sender: ev.uploadedBy || "ทีมงาน",
        createdAt: ev.createdAt.toISOString(),
      });
    }

    const dtoLocations = locations.map((loc) => ({
      id: loc.id,
      name: loc.name,
      category: (VALID_CATEGORIES.has(loc.category)
        ? loc.category
        : "OTHER") as MapCategoryKey,
      description: loc.description,
      latitude: loc.latitude,
      longitude: loc.longitude,
      readinessStatus: (VALID_READINESS.has(loc.readinessStatus as ReadinessColor)
        ? loc.readinessStatus
        : "YELLOW") as ReadinessColor,
      capacity: loc.capacity,
      contactNote: loc.contactNote,
      linkedTaskId: loc.linkedTaskId,
      linkedTask: loc.linkedTask,
      images: parseMapImages(loc.imagesJson),
      createdAt: loc.createdAt.toISOString(),
      updatedAt: loc.updatedAt.toISOString(),
    }));

    return NextResponse.json({
      locations: dtoLocations,
      tasks,
      timelinePhotos,
    });
  } catch (error) {
    console.error("GET /api/map-locations error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดข้อมูลพิกัดแผนที่ได้" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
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

    const name = (body.name || "").trim();
    if (!name) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อสถานที่ / พิกัด" },
        { status: 400 }
      );
    }

    const lat = Number(body.latitude);
    const lng = Number(body.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json(
        { error: "พิกัดละติจูด/ลองจิจูดไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const category = VALID_CATEGORIES.has(body.category || "")
      ? (body.category as MapCategoryKey)
      : "OTHER";
    const readinessStatus = VALID_READINESS.has(
      (body.readinessStatus || "") as ReadinessColor
    )
      ? (body.readinessStatus as ReadinessColor)
      : "YELLOW";

    const linkedTaskId = body.linkedTaskId?.trim() || null;
    const cleanImages = Array.isArray(body.images)
      ? body.images.filter((i) => i && typeof i.url === "string" && i.url.trim())
      : [];

    const created = await prisma.mapLocation.create({
      data: {
        name,
        category,
        description: body.description?.trim() || null,
        latitude: lat,
        longitude: lng,
        readinessStatus,
        capacity: body.capacity?.trim() || null,
        contactNote: body.contactNote?.trim() || null,
        linkedTaskId,
        imagesJson: serializeMapImages(cleanImages),
      },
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

    return NextResponse.json(
      {
        location: {
          ...created,
          images: parseMapImages(created.imagesJson),
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/map-locations error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกพิกัดใหม่ได้" },
      { status: 500 }
    );
  }
}
