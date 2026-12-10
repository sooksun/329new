export type MapCategoryKey =
  | "VENUE"
  | "ACCOMMODATION"
  | "STAGE"
  | "PARKING"
  | "COMMAND"
  | "FOOD"
  | "MEDICAL"
  | "RESTROOM"
  | "OTHER";

export type ReadinessColor = "RED" | "YELLOW" | "GREEN";

export interface MapLocationImage {
  url: string;
  caption?: string | null;
  source?: "upload" | "timeline" | "link";
}

export interface MapLocationDTO {
  id: string;
  name: string;
  category: MapCategoryKey;
  description: string | null;
  latitude: number;
  longitude: number;
  readinessStatus: ReadinessColor;
  capacity: string | null;
  contactNote: string | null;
  linkedTaskId: string | null;
  linkedTask?: {
    id: string;
    title: string;
    department: string;
    progress: number;
    status: string;
    committeeId: string;
  } | null;
  images: MapLocationImage[];
  createdAt: string;
  updatedAt: string;
}

// พิกัดศูนย์กลาง โรงเรียนบ้านพญาไพร ต.เทอดไทย อ.แม่ฟ้าหลวง จ.เชียงราย
export const PHAYAPHRAI_CENTER: [number, number] = [20.321562, 99.619011];

export const MAP_CATEGORIES: Record<
  MapCategoryKey,
  {
    label: string;
    shortLabel: string;
    emoji: string;
    badgeCls: string;
    defaultTaskId?: string;
  }
> = {
  COMMAND: {
    label: "กองอำนวยการ / ศูนย์ประสานงาน",
    shortLabel: "กองอำนวยการ",
    emoji: "🏛️",
    badgeCls: "bg-indigo-100 text-indigo-800 border-indigo-200",
    defaultTaskId: "P2-15",
  },
  STAGE: {
    label: "เวทีกลาง / พิธีเปิด-ปิด",
    shortLabel: "เวทีกลาง",
    emoji: "🎪",
    badgeCls: "bg-purple-100 text-purple-800 border-purple-200",
    defaultTaskId: "P1-06",
  },
  VENUE: {
    label: "สนามกีฬา / จุดแข่งขัน",
    shortLabel: "สนามกีฬา",
    emoji: "⚽",
    badgeCls: "bg-blue-100 text-blue-800 border-blue-200",
    defaultTaskId: "P0-06",
  },
  ACCOMMODATION: {
    label: "ที่พักนักกีฬา / อาคารพัก",
    shortLabel: "ที่พักนักกีฬา",
    emoji: "🏠",
    badgeCls: "bg-teal-100 text-teal-800 border-teal-200",
    defaultTaskId: "P1-18",
  },
  PARKING: {
    label: "จุดจอดรถ / จราจร",
    shortLabel: "จุดจอดรถ",
    emoji: "🅿️",
    badgeCls: "bg-slate-100 text-slate-800 border-slate-300",
    defaultTaskId: "P0-08",
  },
  FOOD: {
    label: "จุดรับประทานอาหารกลาง / น้ำดื่ม",
    shortLabel: "อาหารกลาง",
    emoji: "🍜",
    badgeCls: "bg-orange-100 text-orange-800 border-orange-200",
    defaultTaskId: "P1-09",
  },
  MEDICAL: {
    label: "จุดปฐมพยาบาล / รพ.สต.",
    shortLabel: "ปฐมพยาบาล",
    emoji: "🏥",
    badgeCls: "bg-rose-100 text-rose-800 border-rose-200",
    defaultTaskId: "P0-09",
  },
  RESTROOM: {
    label: "ห้องน้ำสำรอง / จุดบริการน้ำ",
    shortLabel: "ห้องน้ำสำรอง",
    emoji: "🚻",
    badgeCls: "bg-cyan-100 text-cyan-800 border-cyan-200",
    defaultTaskId: "P1-18",
  },
  OTHER: {
    label: "พิกัดสำคัญอื่นๆ",
    shortLabel: "อื่นๆ",
    emoji: "📍",
    badgeCls: "bg-amber-100 text-amber-800 border-amber-200",
  },
};

export const READINESS_META: Record<
  ReadinessColor,
  {
    label: string;
    shortLabel: string;
    hex: string;
    ringHex: string;
    badgeCls: string;
    dotCls: string;
  }
> = {
  GREEN: {
    label: "พร้อมใช้งาน (เขียว)",
    shortLabel: "พร้อมใช้งาน",
    hex: "#16a34a",
    ringHex: "rgba(22, 163, 74, 0.28)",
    badgeCls: "bg-emerald-100 text-emerald-800 border-emerald-300",
    dotCls: "bg-emerald-500",
  },
  YELLOW: {
    label: "กำลังเตรียมการ (เหลือง)",
    shortLabel: "กำลังเตรียมการ",
    hex: "#eab308",
    ringHex: "rgba(234, 179, 8, 0.30)",
    badgeCls: "bg-amber-100 text-amber-900 border-amber-300",
    dotCls: "bg-amber-400",
  },
  RED: {
    label: "ยังไม่พร้อม / เร่งด่วน (แดง)",
    shortLabel: "ยังไม่พร้อม",
    hex: "#dc2626",
    ringHex: "rgba(220, 38, 38, 0.30)",
    badgeCls: "bg-rose-100 text-rose-800 border-rose-300",
    dotCls: "bg-rose-600",
  },
};

export function parseMapImages(raw?: string | null): MapLocationImage[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: MapLocationImage[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object" || !item.url) continue;
      const url = String(item.url).trim();
      if (!url || seen.has(url)) continue;
      seen.add(url);
      out.push({
        url,
        caption: item.caption ? String(item.caption) : null,
        source:
          item.source === "timeline" || item.source === "link"
            ? item.source
            : "upload",
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function serializeMapImages(images: MapLocationImage[]): string | null {
  if (!images || images.length === 0) return null;
  return JSON.stringify(images);
}

/**
 * พิกัดตั้งต้นสำคัญรอบโรงเรียนบ้านพญาไพร (แอดมินสามารถลากวางปรับพิกัดจริง แก้ไข หรือเพิ่ม-ลบได้อิสระ)
 */
export const DEFAULT_SEED_LOCATIONS: {
  id: string;
  name: string;
  category: MapCategoryKey;
  description: string;
  latitude: number;
  longitude: number;
  readinessStatus: ReadinessColor;
  capacity: string;
  contactNote: string;
  linkedTaskId: string;
}[] = [
  {
    id: "loc-command-hq",
    name: "กองอำนวยการและศูนย์ประสานงานกลาง (โรงเรียนบ้านพญาไพร)",
    category: "COMMAND",
    description:
      "ศูนย์บัญชาการหลัก จุดลงทะเบียนทีม โต๊ะถ้วยรางวัล บอร์ดรายงานผล และจุดประชาสัมพันธ์ตลอด 7 วัน",
    latitude: 20.321562,
    longitude: 99.619011,
    readinessStatus: "YELLOW",
    capacity: "รองรับผู้ประสานงาน 4 คณะทำงาน",
    contactNote: "1. ฝ่ายอำนวยการ / 2. ฝ่ายเลขานุการฯ / 3. ฝ่ายสถานที่",
    linkedTaskId: "P2-15",
  },
  {
    id: "loc-main-stage",
    name: "เวทีกลางและลานพิธีเปิด–ปิด พญาไพรเกมส์ 2027",
    category: "STAGE",
    description:
      "เวทีหลักพิธีเปิด–ปิด การแสดงวัฒนธรรมจีนยูนนาน จุดกระถางคบเพลิง แท่นพิธี และกิจกรรม Sport Night",
    latitude: 20.32182,
    longitude: 99.61932,
    readinessStatus: "YELLOW",
    capacity: "รองรับผู้ร่วมพิธีและผู้ชม 3,000+ คน",
    contactNote: "4. ฝ่ายพิธีการฯ / 3. ฝ่ายสถานที่",
    linkedTaskId: "P1-06",
  },
  {
    id: "loc-football-main",
    name: "สนามฟุตบอลหลัก (สนามที่ 1 โรงเรียนบ้านพญาไพร)",
    category: "VENUE",
    description:
      "สนามแข่งขันฟุตบอลรุ่นประชาชนและเยาวชน พร้อมเต็นท์กรรมการและพื้นที่ผู้ชมรอบสนาม",
    latitude: 20.32125,
    longitude: 99.61948,
    readinessStatus: "YELLOW",
    capacity: "สนามฟุตบอลมาตรฐาน 11 คน",
    contactNote: "3. ฝ่ายสถานที่ / กรรมการฟุตบอล",
    linkedTaskId: "P0-06",
  },
  {
    id: "loc-basketball-court",
    name: "สนามบาสเกตบอลและวอลเลย์บอล (ลานอเนกประสงค์)",
    category: "VENUE",
    description:
      "สนามแข่งขันบาสเกตบอล วอลเลย์บอล และตะกร้อ พร้อมระบบไฟส่องสว่างและสกอร์บอร์ด",
    latitude: 20.32195,
    longitude: 99.61868,
    readinessStatus: "YELLOW",
    capacity: "รองรับ 3 ชนิดกีฬาหลัก",
    contactNote: "3. ฝ่ายสถานที่ / 2. ฝ่ายดำเนินงาน",
    linkedTaskId: "P0-06",
  },
  {
    id: "loc-accommodation-a",
    name: "โซนที่พักนักกีฬา อาคารเรียนและชุมชน (โซน A)",
    category: "ACCOMMODATION",
    description:
      "อาคารที่พักนักกีฬาและบ้านพักชุมชนเจ้าภาพ รองรับนักกีฬาและผู้ติดตามจากหมู่บ้านจีนยูนนาน",
    latitude: 20.32215,
    longitude: 99.61835,
    readinessStatus: "RED",
    capacity: "เป้าหมายรองรับรวม 4,000 คน",
    contactNote: "3. ฝ่ายสถานที่ (ทีมที่พักหมู่บ้าน)",
    linkedTaskId: "P1-18",
  },
  {
    id: "loc-restroom-zone",
    name: "จุดห้องน้ำสำรองและระบบน้ำสำรอง (5 จุดหลัก)",
    category: "RESTROOM",
    description:
      "จุดก่อสร้างและติดตั้งห้องน้ำสำรองพร้อมถังน้ำสำรองสำหรับนักกีฬาและผู้เข้าร่วมงาน",
    latitude: 20.32105,
    longitude: 99.61855,
    readinessStatus: "RED",
    capacity: "ห้องน้ำสำรอง 5 จุดหลัก",
    contactNote: "3. ฝ่ายสถานที่",
    linkedTaskId: "P1-18",
  },
  {
    id: "loc-food-center",
    name: "จุดรับประทานอาหารกลางและจุดบริการน้ำดื่ม",
    category: "FOOD",
    description:
      "โรงครัวกลาง จุดรับคูปองอาหาร แจกอาหารครบ 7 วัน และจุดบริการน้ำดื่มตราพญาไพร",
    latitude: 20.32142,
    longitude: 99.61845,
    readinessStatus: "YELLOW",
    capacity: "รองรับมื้ออาหารนักกีฬาและกรรมการทุกวัน",
    contactNote: "8. ฝ่ายปฏิคม / ฝ่ายอาหารหมู่บ้าน",
    linkedTaskId: "P1-09",
  },
  {
    id: "loc-medical-station",
    name: "จุดปฐมพยาบาลกลาง (รพ.สต.บ้านพญาไพร)",
    category: "MEDICAL",
    description:
      "ทีมแพทย์ พยาบาลอาสา ชุดปฐมพยาบาล และจุดจอดรถฉุกเฉินส่งต่อผู้บาดเจ็บ",
    latitude: 20.32092,
    longitude: 99.61918,
    readinessStatus: "GREEN",
    capacity: "ทีมพยาบาลประจำสนามตลอด 7 วัน",
    contactNote: "7. ฝ่ายปฐมพยาบาล / รพ.สต.บ้านพญาไพร",
    linkedTaskId: "P0-09",
  },
  {
    id: "loc-parking-main",
    name: "จุดจอดรถหลัก (ลานจอดรถโซนหน้าโรงเรียนและถนนสายหลัก)",
    category: "PARKING",
    description:
      "พื้นที่จอดรถยนต์ รถตู้ทีมนักกีฬา และจุดคัดกรองจราจรโดยชุด อปพร. หมู่บ้านพญาไพร",
    latitude: 20.32072,
    longitude: 99.61975,
    readinessStatus: "YELLOW",
    capacity: "รองรับรถทีมและผู้ชม 200+ คัน",
    contactNote: "10. ฝ่ายรักษาความปลอดภัย (อปพร.)",
    linkedTaskId: "P0-08",
  },
];
