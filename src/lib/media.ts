export type MediaKind =
  | "image"
  | "video"
  | "youtube"
  | "tiktok"
  | "gdrive"
  | "pdf"
  | "word"
  | "excel"
  | "powerpoint"
  | "archive"
  | "url"
  | "file";

export interface DetectedLink {
  url: string;
  kind: "youtube" | "tiktok" | "gdrive" | "url";
  fileType: string;
  label: string;
  thumbnailUrl: string | null;
}

/**
 * ดึง URL ทั้งหมดที่อยู่ในข้อความ (เช่น ข้อความจาก LINE)
 */
export function extractUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>()]+/gi);
  if (!matches) return [];
  return Array.from(
    new Set(matches.map((u) => u.replace(/[.,;!?)]+$/, "")))
  );
}

/**
 * ดึง YouTube Video ID จากลิงก์ YouTube / Shorts / youtu.be
 */
export function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host.includes("youtu.be")) {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id && id.length >= 6 ? id : null;
    }
    if (host.includes("youtube.com")) {
      const v = parsed.searchParams.get("v");
      if (v) return v;
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (
        (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live") &&
        parts[1]
      ) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * ดึง TikTok Video ID จากลิงก์ tiktok.com/@user/video/1234567890
 */
export function extractTikTokId(url: string): string | null {
  const match = url.match(/\/video\/(\d+)/i);
  return match ? match[1] : null;
}

/**
 * ดึง Google Drive File ID จากลิงก์ drive.google.com/file/d/FILE_ID หรือ ?id=FILE_ID
 */
export function extractGoogleDriveId(url: string): string | null {
  const fileMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) return fileMatch[1];
  try {
    const parsed = new URL(url);
    const idParam = parsed.searchParams.get("id");
    if (idParam) return idParam;
  } catch {
    return null;
  }
  return null;
}

/**
 * ตรวจสอบชนิดลิงก์ (YouTube / TikTok / Google Drive / URL ทั่วไป)
 */
export function detectLinkInfo(rawUrl: string): DetectedLink {
  const url = rawUrl.trim();
  const lower = url.toLowerCase();

  if (lower.includes("youtube.com") || lower.includes("youtu.be")) {
    const ytId = extractYouTubeId(url);
    return {
      url,
      kind: "youtube",
      fileType: "link/youtube",
      label: "วิดีโอ YouTube",
      thumbnailUrl: ytId
        ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
        : null,
    };
  }

  if (lower.includes("tiktok.com")) {
    return {
      url,
      kind: "tiktok",
      fileType: "link/tiktok",
      label: "วิดีโอ TikTok",
      thumbnailUrl: null,
    };
  }

  if (
    lower.includes("drive.google.com") ||
    lower.includes("docs.google.com")
  ) {
    return {
      url,
      kind: "gdrive",
      fileType: "link/gdrive",
      label: "Google Drive (รูป/วิดีโอ/เอกสาร)",
      thumbnailUrl: null,
    };
  }

  return {
    url,
    kind: "url",
    fileType: "link/url",
    label: "ลิงก์ภายนอก",
    thumbnailUrl: null,
  };
}

/**
 * แยกประเภทไฟล์/ลิงก์สำหรับแสดงไอคอนและป้ายสีบน UI
 */
export function getMediaKind(
  fileType?: string | null,
  fileName?: string | null,
  fileUrl?: string | null
): MediaKind {
  const ft = (fileType || "").toLowerCase();
  const fn = (fileName || "").toLowerCase();
  const fu = (fileUrl || "").toLowerCase();

  if (ft === "link/youtube" || fu.includes("youtube.com") || fu.includes("youtu.be")) {
    return "youtube";
  }
  if (ft === "link/tiktok" || fu.includes("tiktok.com")) {
    return "tiktok";
  }
  if (
    ft === "link/gdrive" ||
    fu.includes("drive.google.com") ||
    fu.includes("docs.google.com")
  ) {
    return "gdrive";
  }
  if (ft.startsWith("link/")) {
    return "url";
  }
  if (ft.startsWith("image/") || /\.(jpg|jpeg|png|webp|gif)$/i.test(fn)) {
    return "image";
  }
  if (ft.startsWith("video/") || /\.(mp4|mov|webm|m4v)$/i.test(fn)) {
    return "video";
  }
  if (ft.includes("pdf") || fn.endsWith(".pdf")) {
    return "pdf";
  }
  if (
    ft.includes("word") ||
    ft.includes("msword") ||
    fn.endsWith(".doc") ||
    fn.endsWith(".docx")
  ) {
    return "word";
  }
  if (
    ft.includes("excel") ||
    ft.includes("spreadsheet") ||
    ft.includes("csv") ||
    fn.endsWith(".xls") ||
    fn.endsWith(".xlsx") ||
    fn.endsWith(".csv")
  ) {
    return "excel";
  }
  if (
    ft.includes("presentation") ||
    ft.includes("powerpoint") ||
    fn.endsWith(".ppt") ||
    fn.endsWith(".pptx")
  ) {
    return "powerpoint";
  }
  if (
    ft.includes("zip") ||
    ft.includes("rar") ||
    fn.endsWith(".zip") ||
    fn.endsWith(".rar") ||
    fn.endsWith(".7z")
  ) {
    return "archive";
  }
  return "file";
}

export function getMediaBadgeMeta(kind: MediaKind): {
  label: string;
  badgeClass: string;
} {
  switch (kind) {
    case "youtube":
      return { label: "YouTube", badgeClass: "bg-red-100 text-red-700" };
    case "tiktok":
      return { label: "TikTok", badgeClass: "bg-slate-900 text-white" };
    case "gdrive":
      return { label: "Google Drive", badgeClass: "bg-emerald-100 text-emerald-800" };
    case "pdf":
      return { label: "PDF", badgeClass: "bg-rose-100 text-rose-700" };
    case "word":
      return { label: "Word", badgeClass: "bg-blue-100 text-blue-700" };
    case "excel":
      return { label: "Excel", badgeClass: "bg-green-100 text-green-800" };
    case "powerpoint":
      return { label: "PowerPoint", badgeClass: "bg-orange-100 text-orange-800" };
    case "archive":
      return { label: "ZIP/บีบอัด", badgeClass: "bg-amber-100 text-amber-800" };
    case "image":
      return { label: "รูปภาพ", badgeClass: "bg-teal-100 text-teal-800" };
    case "video":
      return { label: "วิดีโอ", badgeClass: "bg-violet-100 text-violet-800" };
    case "url":
      return { label: "ลิงก์", badgeClass: "bg-indigo-100 text-indigo-700" };
    default:
      return { label: "ไฟล์", badgeClass: "bg-slate-100 text-slate-700" };
  }
}
