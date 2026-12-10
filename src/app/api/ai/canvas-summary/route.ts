import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireEditorUser } from "@/lib/auth";
import { parseLineAttachments } from "@/lib/line-burst";
import {
  calculateCommitteeProgress,
  calculateProjectProgress,
  STATUS_LABELS,
  TaskStatus,
} from "@/lib/scoring";
import {
  MAP_CATEGORIES,
  MapCategoryKey,
  PHAYAPHRAI_CENTER,
} from "@/lib/map-locations";

export interface CanvasRoutePoint {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  emoji: string;
  readinessStatus: string;
  distanceMeters: number;
}

export interface CanvasRouteAnimation {
  origin: {
    name: string;
    lat: number;
    lng: number;
    emoji: string;
  };
  destinations: CanvasRoutePoint[];
  googleEarthUrl: string;
}

export interface CanvasSlidePhoto {
  url: string;
  caption: string;
  source: "line" | "evidence";
}

export interface CanvasReferenceItem {
  id: string;
  source: "line" | "evidence";
  kind: "image" | "video" | "document" | "link" | "text";
  title: string;
  caption: string | null;
  fileUrl: string | null;
  fileType: string | null;
  senderName: string;
  department: string | null;
  createdAt: string;
  matchedSubtaskId: string | null;
  matchedSubtaskTitle: string | null;
}

export interface CanvasSubtaskSummary {
  id: string;
  title: string;
  weight: number;
  completedUnits: number;
  targetUnits: number;
  unitLabel: string;
  percent: number;
  referenceCount: number;
}

export interface CanvasSlideData {
  id: string;
  groupId: "G1" | "G2" | "G3" | "G4" | "G5";
  groupName: string;
  slideKind: "overview" | "group_cover" | "task";
  sceneTheme: "overview" | "finance" | "sports" | "ceremony" | "docs";
  taskId?: string;
  title: string;
  subtitle: string;
  department: string;
  accentColor: string;
  progress: number;
  statusLabel: string;
  dueDate: string | null;
  heads: string[];
  aiNarrative: string;
  bullets: string[];
  nextStep: string;
  subtasks: CanvasSubtaskSummary[];
  photos: CanvasSlidePhoto[];
  references: CanvasReferenceItem[];
  routeAnimation?: CanvasRouteAnimation | null;
  evidenceCount: number;
  lineLogCount: number;
}

export interface CanvasGroupData {
  id: "G1" | "G2" | "G3" | "G4" | "G5";
  code: string;
  name: string;
  shortName: string;
  color: string;
  weight: number;
  progress: number;
  taskCount: number;
  completedCount: number;
  photoCount: number;
  slides: CanvasSlideData[];
}

function getSceneTheme(
  committeeId: string
): "overview" | "finance" | "sports" | "ceremony" | "docs" {
  if (committeeId === "C1") return "finance";
  if (committeeId === "C2") return "sports";
  if (committeeId === "C3") return "ceremony";
  if (committeeId === "C4") return "docs";
  return "overview";
}

function buildFallbackTaskNarrative(params: {
  title: string;
  progress: number;
  statusLabel: string;
  subtasks: CanvasSubtaskSummary[];
  photoCount: number;
  recentTexts: string[];
}): { aiNarrative: string; bullets: string[]; nextStep: string } {
  const doneSubs = params.subtasks.filter((s) => s.percent >= 100);
  const pendingSubs = params.subtasks.filter((s) => s.percent < 100);

  const aiNarrative =
    params.progress >= 100
      ? `ภารกิจ "${params.title}" ดำเนินการเสร็จสมบูรณ์ 100% ครบทุกขั้นตอนย่อย พร้อมหลักฐานประกอบ ${params.photoCount} ภาพ`
      : params.progress > 0
      ? `ภารกิจ "${params.title}" คืบหน้าแล้ว ${params.progress.toFixed(1)}% (${params.statusLabel}) เสร็จแล้ว ${doneSubs.length}/${params.subtasks.length} งานย่อย`
      : `ภารกิจ "${params.title}" อยู่ระหว่างเตรียมการเริ่มต้น (0%) มีงานย่อยที่ต้องดำเนินการ ${params.subtasks.length} รายการ`;

  const bullets: string[] = [];
  if (doneSubs.length > 0) {
    bullets.push(
      `แล้วเสร็จ ${doneSubs.length} รายการ: ${doneSubs
        .slice(0, 2)
        .map((s) => s.title)
        .join(", ")}`
    );
  }
  if (params.recentTexts.length > 0) {
    bullets.push(`รายงานล่าสุดจาก LINE: ${params.recentTexts[0].slice(0, 110)}`);
  }
  if (params.photoCount > 0) {
    bullets.push(
      `มีภาพถ่ายหลักฐานหน้างานประกอบการรายงานจำนวน ${params.photoCount} ภาพ`
    );
  }
  if (pendingSubs.length > 0) {
    bullets.push(
      `คงเหลือ ${pendingSubs.length} งานย่อย: ${pendingSubs
        .slice(0, 2)
        .map((s) => s.title)
        .join(", ")}`
    );
  }

  const nextStep =
    pendingSubs.length > 0
      ? `เร่งดำเนินการ: ${pendingSubs[0].title} และส่งภาพอัปเดตเข้ากลุ่ม LINE`
      : "ตรวจสอบความเรียบร้อยขั้นสุดท้ายและรับรองผลงาน";

  return { aiNarrative, bullets: bullets.slice(0, 4), nextStep };
}

function parseSavedAiSummary(raw?: string | null): {
  aiNarrative?: string;
  bullets?: string[];
  nextStep?: string;
} | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && parsed.aiNarrative) {
        return {
          aiNarrative: String(parsed.aiNarrative),
          bullets: Array.isArray(parsed.bullets)
            ? parsed.bullets.map(String).slice(0, 4)
            : undefined,
          nextStep: parsed.nextStep ? String(parsed.nextStep) : undefined,
        };
      }
    } catch {
      // plain text fallback
    }
  }
  return { aiNarrative: trimmed };
}

function classifyRefKind(
  fileType?: string | null,
  fileUrl?: string | null
): CanvasReferenceItem["kind"] {
  if (!fileUrl) return "text";
  const ft = (fileType || "").toLowerCase();
  if (ft.startsWith("image/") || /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(fileUrl)) {
    return "image";
  }
  if (ft.startsWith("video/") || /\.(mp4|mov|webm)(\?|$)/i.test(fileUrl)) {
    return "video";
  }
  if (ft.startsWith("link/") || /^https?:\/\//i.test(fileUrl)) {
    return "link";
  }
  return "document";
}

/**
 * วิเคราะห์และจับคู่ข้อมูลจากไทม์ไลน์ / LINE เข้ากับงานย่อย (Subtask) ที่ตรงประเด็นที่สุด
 */
function matchTextToBestSubtask(
  rawText: string,
  subtasks: { id: string; title: string }[]
): { id: string; title: string } | null {
  if (!subtasks.length) return null;
  const hay = rawText.toLowerCase().trim();
  if (!hay) return null;

  const stopWords = new Set([
    "และ",
    "ของ",
    "การ",
    "จัด",
    "ทำ",
    "ให้",
    "ครบ",
    "งาน",
    "ชุด",
    "จุด",
    "รอบ",
    "ครั้ง",
    "ฉบับ",
    "ระบบ",
    "ใน",
    "ที่",
    "เพื่อ",
    "ตาม",
    "กับ",
    "จาก",
  ]);

  let best: { id: string; title: string } | null = null;
  let bestScore = 0;

  for (const st of subtasks) {
    const tokens = st.title
      .toLowerCase()
      .split(/[\s/(),\-–—:+]+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 3 && !stopWords.has(w));

    let score = 0;
    for (const tok of tokens) {
      if (hay.includes(tok)) {
        score += tok.length >= 6 ? 3 : 2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      best = st;
    }
  }

  return bestScore >= 2 ? best : null;
}

function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function detectLocationCategoriesForTask(
  taskId: string,
  title: string,
  department: string
): MapCategoryKey[] {
  const text = `${taskId} ${title} ${department}`.toLowerCase();
  const cats = new Set<MapCategoryKey>();

  if (text.includes("กองอำนวยการ") || text.includes("เต็นท์") || text.includes("ศูนย์ประสาน")) {
    cats.add("COMMAND");
  }
  if (text.includes("เวที") || text.includes("พิธีเปิด") || text.includes("พิธีปิด") || text.includes("คบเพลิง")) {
    cats.add("STAGE");
  }
  if (text.includes("สนาม") || text.includes("สถานที่") || text.includes("ผังพื้นที่") || text.includes("แข่งขัน")) {
    cats.add("VENUE");
  }
  if (text.includes("ที่พัก") || text.includes("ห้องพัก") || text.includes("ห้องน้ำ")) {
    cats.add("ACCOMMODATION");
    cats.add("RESTROOM");
  }
  if (text.includes("อาหาร") || text.includes("น้ำดื่ม") || text.includes("ปฏิคม")) {
    cats.add("FOOD");
  }
  if (text.includes("จอดรถ") || text.includes("จราจร") || text.includes("เส้นทาง") || text.includes("ความปลอดภัย")) {
    cats.add("PARKING");
  }
  if (text.includes("ปฐมพยาบาล") || text.includes("รพ.สต")) {
    cats.add("MEDICAL");
  }
  return Array.from(cats);
}

export async function GET() {
  try {
    const [committees, mapLocations] = await Promise.all([
      prisma.committee.findMany({
        orderBy: { id: "asc" },
        include: {
          tasks: {
            orderBy: { id: "asc" },
            include: {
              subtasks: true,
              assignments: {
                where: { assignmentType: "COMMITTEE_HEAD" },
                include: { person: { select: { fullName: true } } },
              },
              evidences: {
                orderBy: { createdAt: "desc" },
                take: 12,
              },
              lineLogs: {
                where: { isArchived: false },
                orderBy: { createdAt: "desc" },
                take: 12,
              },
            },
          },
        },
      }),
      prisma.mapLocation.findMany({
        orderBy: { createdAt: "asc" },
      }).catch(() => []),
    ]);

    const mapLocationsCount = mapLocations.length;
    const commandLoc =
      mapLocations.find((m) => m.category === "COMMAND") || null;
    const commandOrigin = {
      name: commandLoc?.name || "กองอำนวยการ (โรงเรียนบ้านพญาไพร)",
      lat: commandLoc?.latitude ?? PHAYAPHRAI_CENTER[0],
      lng: commandLoc?.longitude ?? PHAYAPHRAI_CENTER[1],
      emoji: "🏛️",
    };

    const buildRouteForTask = (
      taskId: string,
      title: string,
      department: string
    ): CanvasRouteAnimation | null => {
      if (mapLocations.length === 0) return null;

      // 1) พิกัดที่ผูก linkedTaskId ตรงกับภารกิจนี้
      let matched = mapLocations.filter((m) => m.linkedTaskId === taskId);

      // 2) หรือพิกัดที่ตรงหมวดหมู่สถานที่แข่งขัน/ที่พัก/อาหาร/จอดรถ/กองอำนวยการ
      if (matched.length === 0) {
        const cats = detectLocationCategoriesForTask(taskId, title, department);
        if (cats.length === 0) return null;
        matched = mapLocations.filter((m) =>
          cats.includes(m.category as MapCategoryKey)
        );
      }
      if (matched.length === 0) return null;

      // หากจุดที่จับได้มีแต่กองอำนวยการ ให้เชื่อมต่อไปยังเวทีกลางและสนามหลักเพื่อแสดงเส้นทางภาพรวม
      let destRecords = matched.filter((m) => m.id !== commandLoc?.id);
      if (destRecords.length === 0) {
        destRecords = mapLocations
          .filter((m) => m.id !== commandLoc?.id)
          .slice(0, 4);
      }

      const destinations: CanvasRoutePoint[] = destRecords.slice(0, 5).map((m) => {
        const catMeta =
          MAP_CATEGORIES[m.category as MapCategoryKey] || MAP_CATEGORIES.OTHER;
        return {
          id: m.id,
          name: m.name,
          category: m.category,
          lat: m.latitude,
          lng: m.longitude,
          emoji: catMeta.emoji,
          readinessStatus: m.readinessStatus,
          distanceMeters: haversineMeters(
            commandOrigin.lat,
            commandOrigin.lng,
            m.latitude,
            m.longitude
          ),
        };
      });

      const primaryDest = destinations[0] || commandOrigin;
      const googleEarthUrl = `https://earth.google.com/web/@${primaryDest.lat},${primaryDest.lng},1150a,550d,35y,0h,48t,0r`;

      return {
        origin: commandOrigin,
        destinations,
        googleEarthUrl,
      };
    };

    const enrichedCommittees = committees.map((c) => ({
      ...c,
      progress: calculateCommitteeProgress(c.tasks),
      completedCount: c.tasks.filter(
        (t) => t.status === "COMPLETED" || t.status === "VERIFIED"
      ).length,
    }));

    const overallProgress = calculateProjectProgress(enrichedCommittees);
    const totalTasks = enrichedCommittees.reduce(
      (sum, c) => sum + c.tasks.length,
      0
    );
    const totalCompleted = enrichedCommittees.reduce(
      (sum, c) => sum + c.completedCount,
      0
    );

    const allProjectPhotos: CanvasSlidePhoto[] = [];
    const globalSeen = new Set<string>();

    const committeeGroups: CanvasGroupData[] = [];
    const groupMeta: Record<
      string,
      { gid: "G2" | "G3" | "G4" | "G5"; shortName: string }
    > = {
      C1: { gid: "G2", shortName: "กลุ่ม 2: อำนวยการและการเงิน" },
      C2: { gid: "G3", shortName: "กลุ่ม 3: กีฬา สถานที่ และความปลอดภัย" },
      C3: { gid: "G4", shortName: "กลุ่ม 4: พิธีการ สวัสดิการ และประชาสัมพันธ์" },
      C4: { gid: "G5", shortName: "กลุ่ม 5: เอกสารและติดตามงาน" },
    };

    for (const comm of enrichedCommittees) {
      const meta = groupMeta[comm.id] || {
        gid: "G5" as const,
        shortName: comm.name,
      };
      const sceneTheme = getSceneTheme(comm.id);
      const groupPhotos: CanvasSlidePhoto[] = [];
      const groupSeen = new Set<string>();
      const taskSlides: CanvasSlideData[] = [];

      for (const task of comm.tasks) {
        const photos: CanvasSlidePhoto[] = [];
        const references: CanvasReferenceItem[] = [];
        const seen = new Set<string>();
        const seenRefUrls = new Set<string>();
        const subtaskRefCounts = new Map<string, number>();

        for (const log of task.lineLogs) {
          const atts = parseLineAttachments(log);
          const logText = (log.textContent || "").trim();

          if (atts.length > 0) {
            atts.forEach((att, idx) => {
              if (!att.fileUrl || seenRefUrls.has(att.fileUrl)) return;
              seenRefUrls.add(att.fileUrl);

              const matchedSub = matchTextToBestSubtask(
                `${logText} ${att.fileName || ""}`,
                task.subtasks
              );
              if (matchedSub) {
                subtaskRefCounts.set(
                  matchedSub.id,
                  (subtaskRefCounts.get(matchedSub.id) || 0) + 1
                );
              }

              references.push({
                id: `line-${log.id}-${idx}`,
                source: "line",
                kind: classifyRefKind(att.fileType, att.fileUrl),
                title: att.fileName || logText.slice(0, 60) || "ไฟล์จาก LINE",
                caption: logText || null,
                fileUrl: att.fileUrl,
                fileType: att.fileType || null,
                senderName: log.senderName || "สมาชิก LINE",
                department: log.senderDepartment || task.department,
                createdAt: att.createdAt || log.createdAt.toISOString(),
                matchedSubtaskId: matchedSub?.id || null,
                matchedSubtaskTitle: matchedSub?.title || null,
              });

              if (att.mediaType === "image" && !seen.has(att.fileUrl)) {
                seen.add(att.fileUrl);
                const item: CanvasSlidePhoto = {
                  url: att.fileUrl,
                  caption: (logText || att.fileName || task.title).slice(0, 120),
                  source: "line",
                };
                photos.push(item);
                if (!groupSeen.has(att.fileUrl)) {
                  groupSeen.add(att.fileUrl);
                  groupPhotos.push(item);
                }
                if (!globalSeen.has(att.fileUrl)) {
                  globalSeen.add(att.fileUrl);
                  allProjectPhotos.push(item);
                }
              }
            });
          } else if (logText) {
            const matchedSub = matchTextToBestSubtask(logText, task.subtasks);
            if (matchedSub) {
              subtaskRefCounts.set(
                matchedSub.id,
                (subtaskRefCounts.get(matchedSub.id) || 0) + 1
              );
            }
            references.push({
              id: `line-text-${log.id}`,
              source: "line",
              kind: "text",
              title: logText.slice(0, 80),
              caption: logText,
              fileUrl: null,
              fileType: null,
              senderName: log.senderName || "สมาชิก LINE",
              department: log.senderDepartment || task.department,
              createdAt: log.createdAt.toISOString(),
              matchedSubtaskId: matchedSub?.id || null,
              matchedSubtaskTitle: matchedSub?.title || null,
            });
          }
        }

        for (const ev of task.evidences) {
          if (!ev.fileUrl) continue;
          const evNote = (ev.note || "").trim();

          if (!seenRefUrls.has(ev.fileUrl)) {
            seenRefUrls.add(ev.fileUrl);
            const matchedSub = matchTextToBestSubtask(
              `${evNote} ${ev.fileName || ""}`,
              task.subtasks
            );
            if (matchedSub) {
              subtaskRefCounts.set(
                matchedSub.id,
                (subtaskRefCounts.get(matchedSub.id) || 0) + 1
              );
            }
            references.push({
              id: `ev-${ev.id}`,
              source: "evidence",
              kind: classifyRefKind(ev.fileType, ev.fileUrl),
              title: ev.fileName || "หลักฐานงาน",
              caption: evNote || null,
              fileUrl: ev.fileUrl,
              fileType: ev.fileType || null,
              senderName: ev.uploadedBy || "คณะทำงาน",
              department: task.department,
              createdAt: ev.createdAt.toISOString(),
              matchedSubtaskId: matchedSub?.id || null,
              matchedSubtaskTitle: matchedSub?.title || null,
            });
          }

          if (ev.fileType?.startsWith("image/") && !seen.has(ev.fileUrl)) {
            seen.add(ev.fileUrl);
            const item: CanvasSlidePhoto = {
              url: ev.fileUrl,
              caption: (evNote || ev.fileName || task.title).slice(0, 120),
              source: "evidence",
            };
            photos.push(item);
            if (!groupSeen.has(ev.fileUrl)) {
              groupSeen.add(ev.fileUrl);
              groupPhotos.push(item);
            }
            if (!globalSeen.has(ev.fileUrl)) {
              globalSeen.add(ev.fileUrl);
              allProjectPhotos.push(item);
            }
          }
        }

        const subtasks: CanvasSubtaskSummary[] = task.subtasks.map((st) => ({
          id: st.id,
          title: st.title,
          weight: st.weight,
          completedUnits: st.completedUnits,
          targetUnits: st.targetUnits,
          unitLabel: st.unitLabel,
          percent: Math.min(
            100,
            Math.round((st.completedUnits / Math.max(1, st.targetUnits)) * 100)
          ),
          referenceCount: subtaskRefCounts.get(st.id) || 0,
        }));

        const recentTexts = task.lineLogs
          .map((l) => (l.textContent || "").trim())
          .filter(Boolean);

        const statusLabel =
          STATUS_LABELS[task.status as TaskStatus] || task.status;
        const fallback = buildFallbackTaskNarrative({
          title: task.title,
          progress: task.progress,
          statusLabel,
          subtasks,
          photoCount: photos.length,
          recentTexts,
        });
        const savedAi = parseSavedAiSummary(task.aiLastSummary);

        taskSlides.push({
          id: `slide-${task.id}`,
          groupId: meta.gid,
          groupName: comm.name,
          slideKind: "task",
          sceneTheme,
          taskId: task.id,
          title: `${task.id}: ${task.title}`,
          subtitle: `${comm.name} • ${task.department}`,
          department: task.department,
          accentColor: comm.color,
          progress: Math.round(task.progress * 10) / 10,
          statusLabel,
          dueDate: task.dueDate.toISOString(),
          heads: task.assignments.map((a) => a.person.fullName),
          aiNarrative: savedAi?.aiNarrative || fallback.aiNarrative,
          bullets: savedAi?.bullets || fallback.bullets,
          nextStep: savedAi?.nextStep || fallback.nextStep,
          subtasks,
          photos: photos.slice(0, 8),
          references: references.slice(0, 24),
          routeAnimation: buildRouteForTask(task.id, task.title, task.department),
          evidenceCount: task.evidences.length,
          lineLogCount: task.lineLogs.length,
        });
      }

      // 1 แผ่นปกสรุปกลุ่มใหญ่ + แผ่นงานภารกิจย่อยละ 1 แผ่นงาน
      const coverSlide: CanvasSlideData = {
        id: `cover-${meta.gid}`,
        groupId: meta.gid,
        groupName: comm.name,
        slideKind: "group_cover",
        sceneTheme,
        title: `${meta.shortName}`,
        subtitle: `น้ำหนักโครงการ ${comm.weight}% • ทั้งหมด ${comm.tasks.length} ภารกิจ • เสร็จสมบูรณ์ ${comm.completedCount} ภารกิจ`,
        department: comm.name,
        accentColor: comm.color,
        progress: Math.round(comm.progress * 10) / 10,
        statusLabel:
          comm.progress >= 100
            ? "เสร็จสมบูรณ์"
            : comm.progress > 0
            ? "กำลังดำเนินการ"
            : "เตรียมความพร้อม",
        dueDate: null,
        heads: [],
        aiNarrative: `${comm.name} มีความคืบหน้ารวม ${comm.progress.toFixed(1)}% จากทั้งหมด ${comm.tasks.length} ภารกิจ โดยมีภาพถ่ายหน้างานประกอบ ${groupPhotos.length} ภาพ`,
        bullets: comm.tasks.slice(0, 4).map(
          (t) => `${t.id} ${t.title} — คืบหน้า ${Math.round(t.progress)}%`
        ),
        nextStep: `เลื่อนดูรายละเอียดภารกิจย่อยทั้ง ${comm.tasks.length} แผ่นงานในกลุ่มนี้`,
        subtasks: comm.tasks.slice(0, 6).map((t) => ({
          id: t.id,
          title: `${t.id} ${t.title}`,
          weight: t.weightInCommittee,
          completedUnits: Math.round(t.progress),
          targetUnits: 100,
          unitLabel: "%",
          percent: Math.round(t.progress),
          referenceCount:
            taskSlides.find((ts) => ts.taskId === t.id)?.references.length || 0,
        })),
        photos: groupPhotos.slice(0, 6),
        references: taskSlides.flatMap((ts) => ts.references).slice(0, 20),
        evidenceCount: comm.tasks.reduce((s, t) => s + t.evidences.length, 0),
        lineLogCount: comm.tasks.reduce((s, t) => s + t.lineLogs.length, 0),
      };

      committeeGroups.push({
        id: meta.gid,
        code: comm.id,
        name: comm.name,
        shortName: meta.shortName,
        color: comm.color,
        weight: comm.weight,
        progress: Math.round(comm.progress * 10) / 10,
        taskCount: comm.tasks.length,
        completedCount: comm.completedCount,
        photoCount: groupPhotos.length,
        slides: [coverSlide, ...taskSlides],
      });
    }

    // กลุ่มที่ 1: ภาพรวมโครงการทั้งระบบ (Executive Overview)
    const overviewGroup: CanvasGroupData = {
      id: "G1",
      code: "ALL",
      name: "กลุ่ม 1: ภาพรวมโครงการพญาไพรเกมส์ 2027",
      shortName: "กลุ่ม 1: ภาพรวมโครงการ",
      color: "#1d4ed8",
      weight: 100,
      progress: Math.round(overallProgress * 10) / 10,
      taskCount: totalTasks,
      completedCount: totalCompleted,
      photoCount: allProjectPhotos.length,
      slides: [
        {
          id: "overview-main",
          groupId: "G1",
          groupName: "ภาพรวมโครงการพญาไพรเกมส์ 2027",
          slideKind: "overview",
          sceneTheme: "overview",
          title: "สรุปความพร้อมโครงการกีฬา 329 พญาไพรเกมส์ 2027",
          subtitle: `4 คณะทำงานหลัก • ${totalTasks} ภารกิจ • ${mapLocationsCount} พิกัดบนแผนที่ • ${allProjectPhotos.length} ภาพหลักฐาน`,
          department: "คณะกรรมการอำนวยการจัดการแข่งขัน",
          accentColor: "#1d4ed8",
          progress: Math.round(overallProgress * 10) / 10,
          statusLabel:
            overallProgress >= 100
              ? "พร้อมจัดการแข่งขัน"
              : overallProgress > 0
              ? "กำลังเตรียมความพร้อม"
              : "เริ่มต้นโครงการ",
          dueDate: null,
          heads: ["นายสุขสันต์ สอนนวล (ประธานอำนวยการ)"],
          aiNarrative: `ภาพรวมความพร้อมทั้งโครงการอยู่ที่ ${overallProgress.toFixed(1)}% เสร็จสมบูรณ์แล้ว ${totalCompleted} จาก ${totalTasks} ภารกิจหลัก ครอบคลุม 4 คณะทำงานและจุดแข่งขันสำคัญ ${mapLocationsCount} พิกัด`,
          bullets: enrichedCommittees.map(
            (c) =>
              `${c.id} ${c.name.replace("คณะ", "")} (น้ำหนัก ${c.weight}%) — คืบหน้า ${c.progress.toFixed(1)}%`
          ),
          nextStep:
            "คลิกเลือกกลุ่มใหญ่ที่ 2–5 ด้านบนเพื่อดูสรุปภารกิจย่อยแบบ 1 แผ่นงานต่อ 1 ภารกิจ",
          subtasks: enrichedCommittees.map((c) => ({
            id: c.id,
            title: `${c.id}: ${c.name}`,
            weight: c.weight,
            completedUnits: Math.round(c.progress),
            targetUnits: 100,
            unitLabel: "%",
            percent: Math.round(c.progress),
            referenceCount:
              committeeGroups
                .find((cg) => cg.code === c.id)
                ?.slides[0]?.references.length || 0,
          })),
          photos: allProjectPhotos.slice(0, 8),
          references: committeeGroups
            .flatMap((cg) => cg.slides[0]?.references || [])
            .slice(0, 24),
          routeAnimation:
            mapLocations.length > 0
              ? {
                  origin: commandOrigin,
                  destinations: mapLocations
                    .filter((m) => m.id !== commandLoc?.id)
                    .slice(0, 5)
                    .map((m) => {
                      const catMeta =
                        MAP_CATEGORIES[m.category as MapCategoryKey] ||
                        MAP_CATEGORIES.OTHER;
                      return {
                        id: m.id,
                        name: m.name,
                        category: m.category,
                        lat: m.latitude,
                        lng: m.longitude,
                        emoji: catMeta.emoji,
                        readinessStatus: m.readinessStatus,
                        distanceMeters: haversineMeters(
                          commandOrigin.lat,
                          commandOrigin.lng,
                          m.latitude,
                          m.longitude
                        ),
                      };
                    }),
                  googleEarthUrl: `https://earth.google.com/web/@${commandOrigin.lat},${commandOrigin.lng},1150a,750d,35y,0h,48t,0r`,
                }
              : null,
          evidenceCount: committeeGroups.reduce(
            (s, g) => s + (g.slides[0]?.evidenceCount || 0),
            0
          ),
          lineLogCount: committeeGroups.reduce(
            (s, g) => s + (g.slides[0]?.lineLogCount || 0),
            0
          ),
        },
      ],
    };

    const groups = [overviewGroup, ...committeeGroups];

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      overallProgress: Math.round(overallProgress * 10) / 10,
      totalSlides: groups.reduce((s, g) => s + g.slides.length, 0),
      hasOpenAI: Boolean(process.env.OPENAI_API_KEY),
      groups,
    });
  } catch (error) {
    console.error("GET /api/ai/canvas-summary error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดข้อมูลสรุป Canvas ได้" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/ai/canvas-summary
 * ให้ OpenAI สร้างคำบรรยายสรุปผลการดำเนินงานแบบสไลด์ Canvas สำหรับกลุ่มที่เลือก (บันทึกเก็บไว้ใน Task.aiLastSummary เพื่อประหยัด Token)
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireEditorUser();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await req.json().catch(() => ({}))) as {
      committeeId?: string;
    };
    const committeeId = body.committeeId?.trim();

    const tasks = await prisma.task.findMany({
      where: committeeId && committeeId !== "ALL" ? { committeeId } : {},
      orderBy: { id: "asc" },
      include: {
        subtasks: true,
        evidences: { orderBy: { createdAt: "desc" }, take: 5 },
        lineLogs: {
          where: { isArchived: false },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        ok: true,
        usedAI: false,
        updatedCount: 0,
        message:
          "ยังไม่พบ OPENAI_API_KEY ในระบบ จึงใช้คำบรรยายสรุปโครงสร้างอัตโนมัติแทน",
      });
    }

    // ส่งสรุปเป็น Batch (ครั้งละไม่เกิน 10 ภารกิจเพื่อความเร็วและคุม Token)
    const targetTasks = tasks.slice(0, 18);
    const compactPayload = targetTasks.map((t) => ({
      id: t.id,
      title: t.title,
      department: t.department,
      progress: Math.round(t.progress),
      subtasks: t.subtasks.map(
        (s) => `${s.title} (${s.completedUnits}/${s.targetUnits} ${s.unitLabel})`
      ),
      recentReports: t.lineLogs
        .map((l) => (l.textContent || l.fileName || "").slice(0, 100))
        .filter(Boolean)
        .slice(0, 3),
      photoCount:
        t.evidences.filter((e) => e.fileType?.startsWith("image/")).length +
        t.lineLogs.filter((l) => l.fileType?.startsWith("image/")).length,
    }));

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'คุณคือผู้ช่วยนำเสนอสรุปผลการดำเนินงานโครงการกีฬา 329 พญาไพรเกมส์ 2027 ในรูปแบบสไลด์ Canvas 1 แผ่นต่อ 1 ภารกิจ ตอบกลับเป็น JSON รูปแบบ { "items": [ { "id": "รหัสภารกิจ", "aiNarrative": "สรุปภาพรวมสั้นกระชับ 1-2 ประโยคภาษาไทยที่เป็นทางการและเห็นภาพ", "bullets": ["ประเด็นเด่น 1", "ประเด็นเด่น 2", "ประเด็นเด่น 3"], "nextStep": "แนวทางดำเนินการขั้นถัดไป 1 ประโยค" } ] }',
          },
          {
            role: "user",
            content: `ช่วยสรุปผลการดำเนินงานสำหรับนำเสนอในสไลด์ Canvas ของภารกิจต่อไปนี้:\n${JSON.stringify(
              compactPayload
            )}`,
          },
        ],
      }),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "เรียกใช้งาน OpenAI ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      return NextResponse.json({ ok: true, usedAI: true, updatedCount: 0 });
    }

    const parsed = JSON.parse(content) as {
      items?: {
        id: string;
        aiNarrative: string;
        bullets?: string[];
        nextStep?: string;
      }[];
    };

    const taskSet = new Set(targetTasks.map((t) => t.id));
    let updatedCount = 0;

    for (const item of parsed.items || []) {
      if (!item?.id || !taskSet.has(item.id) || !item.aiNarrative) continue;
      await prisma.task.update({
        where: { id: item.id },
        data: {
          aiLastSummary: JSON.stringify({
            aiNarrative: item.aiNarrative,
            bullets: Array.isArray(item.bullets)
              ? item.bullets.slice(0, 4)
              : [],
            nextStep: item.nextStep || "",
          }),
          aiEvaluatedAt: new Date(),
        },
      });
      updatedCount++;
    }

    return NextResponse.json({
      ok: true,
      usedAI: true,
      updatedCount,
    });
  } catch (error) {
    console.error("POST /api/ai/canvas-summary error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างคำบรรยายสรุปด้วย AI ได้" },
      { status: 500 }
    );
  }
}
