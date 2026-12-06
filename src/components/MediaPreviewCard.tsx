"use client";

import React, { useState } from "react";
import {
  ExternalLink,
  FileText,
  FileSpreadsheet,
  Film,
  HardDrive,
  Link as LinkIcon,
  Play,
  Trash2,
  Eye,
  EyeOff,
  ZoomIn,
} from "lucide-react";
import ImageLightbox from "@/components/ImageLightbox";
import {
  extractGoogleDriveId,
  extractTikTokId,
  extractYouTubeId,
  getMediaBadgeMeta,
  getMediaKind,
} from "@/lib/media";

interface MediaPreviewCardProps {
  fileName: string;
  fileUrl: string;
  fileType: string;
  note?: string | null;
  uploadedBy?: string;
  createdAt?: string;
  onDelete?: () => void;
  defaultExpanded?: boolean;
}

export default function MediaPreviewCard({
  fileName,
  fileUrl,
  fileType,
  note,
  uploadedBy,
  createdAt,
  onDelete,
  defaultExpanded = true,
}: MediaPreviewCardProps) {
  const kind = getMediaKind(fileType, fileName, fileUrl);
  const badge = getMediaBadgeMeta(kind);
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [showEmbed, setShowEmbed] = useState(defaultExpanded);
  const [showImageLightbox, setShowImageLightbox] = useState(false);

  const ytId = kind === "youtube" ? extractYouTubeId(fileUrl) : null;
  const tiktokId = kind === "tiktok" ? extractTikTokId(fileUrl) : null;
  const gdriveId = kind === "gdrive" ? extractGoogleDriveId(fileUrl) : null;

  const hasVisualBanner =
    (kind === "youtube" && Boolean(ytId) && showEmbed) ||
    (kind === "tiktok" && Boolean(tiktokId) && showEmbed) ||
    (kind === "gdrive" && Boolean(gdriveId) && showEmbed) ||
    kind === "video" ||
    kind === "image" ||
    (kind === "pdf" && showPdfPreview);

  const renderFileLogoBanner = () => {
    if (hasVisualBanner) return null;

    const logoConfigs: Record<
      string,
      { bg: string; boxBg: string; shortText: string; subtitle: string }
    > = {
      pdf: {
        bg: "from-rose-50 to-red-100/80 border-rose-200",
        boxBg: "bg-red-600 text-white",
        shortText: "PDF",
        subtitle: "เอกสาร PDF • คลิกเพื่อเปิดหรือดาวน์โหลด",
      },
      word: {
        bg: "from-blue-50 to-indigo-100/80 border-blue-200",
        boxBg: "bg-blue-700 text-white",
        shortText: "W",
        subtitle: "เอกสาร Microsoft Word (.doc/.docx)",
      },
      excel: {
        bg: "from-emerald-50 to-green-100/80 border-emerald-200",
        boxBg: "bg-emerald-700 text-white",
        shortText: "X",
        subtitle: "ตาราง Microsoft Excel (.xls/.xlsx)",
      },
      powerpoint: {
        bg: "from-orange-50 to-amber-100/80 border-orange-200",
        boxBg: "bg-orange-600 text-white",
        shortText: "P",
        subtitle: "สไลด์ PowerPoint (.ppt/.pptx)",
      },
      archive: {
        bg: "from-amber-50 to-yellow-100/80 border-amber-200",
        boxBg: "bg-amber-600 text-white",
        shortText: "ZIP",
        subtitle: "ไฟล์บีบอัด (.zip/.rar)",
      },
      youtube: {
        bg: "from-red-50 to-rose-100/80 border-red-200",
        boxBg: "bg-red-600 text-white",
        shortText: "▶ YT",
        subtitle: "ลิงก์วิดีโอ YouTube",
      },
      tiktok: {
        bg: "from-slate-900 to-slate-800 border-slate-700",
        boxBg: "bg-white text-slate-900",
        shortText: "♪ TT",
        subtitle: "ลิงก์วิดีโอ TikTok",
      },
      gdrive: {
        bg: "from-emerald-50 to-teal-100/80 border-emerald-200",
        boxBg: "bg-emerald-600 text-white",
        shortText: "Drive",
        subtitle: "Google Drive (รูปภาพ/วิดีโอ/เอกสาร)",
      },
      url: {
        bg: "from-indigo-50 to-blue-100/70 border-indigo-200",
        boxBg: "bg-indigo-600 text-white",
        shortText: "LINK",
        subtitle: "ลิงก์เว็บไซต์ภายนอก",
      },
      file: {
        bg: "from-slate-50 to-slate-100 border-slate-200",
        boxBg: "bg-slate-700 text-white",
        shortText: "FILE",
        subtitle: "ไฟล์เอกสารแนบ",
      },
    };

    const cfg = logoConfigs[kind] || logoConfigs.file;
    const isDark = kind === "tiktok";

    return (
      <a
        href={fileUrl}
        target="_blank"
        rel="noreferrer"
        className={`flex items-center gap-3.5 px-4 py-4 bg-gradient-to-r ${cfg.bg} border-b transition hover:opacity-95`}
      >
        <div
          className={`w-12 h-12 rounded-xl ${cfg.boxBg} font-extrabold text-sm tracking-tight flex items-center justify-center shadow-sm shrink-0`}
        >
          {cfg.shortText}
        </div>
        <div className="min-w-0 flex-1">
          <div
            className={`text-xs font-bold truncate ${
              isDark ? "text-white" : "text-slate-900"
            }`}
          >
            {fileName}
          </div>
          <div
            className={`text-[11px] mt-0.5 ${
              isDark ? "text-slate-300" : "text-slate-600"
            }`}
          >
            {cfg.subtitle}
          </div>
        </div>
      </a>
    );
  };

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden shadow-2xs flex flex-col">
      {renderFileLogoBanner()}
      {/* Embedded Preview Area */}
      {kind === "youtube" && ytId && showEmbed && (
        <div className="relative w-full aspect-video bg-black">
          <iframe
            src={`https://www.youtube.com/embed/${ytId}`}
            title={fileName}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

      {kind === "tiktok" && tiktokId && showEmbed && (
        <div className="w-full bg-black flex justify-center">
          <iframe
            src={`https://www.tiktok.com/embed/v2/${tiktokId}`}
            title={fileName}
            className="w-full max-w-[325px] h-[520px] border-0"
            allow="encrypted-media;"
            allowFullScreen
          />
        </div>
      )}

      {kind === "gdrive" && gdriveId && showEmbed && (
        <div className="relative w-full aspect-video bg-slate-100">
          <iframe
            src={`https://drive.google.com/file/d/${gdriveId}/preview`}
            title={fileName}
            className="w-full h-full border-0"
            allow="autoplay"
            allowFullScreen
          />
        </div>
      )}

      {kind === "video" && (
        <div className="w-full bg-black border-b border-slate-100">
          <video
            src={fileUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-72 mx-auto"
          />
        </div>
      )}

      {kind === "image" && (
        <button
          type="button"
          onClick={() => setShowImageLightbox(true)}
          className="group relative block w-full max-h-64 overflow-hidden bg-slate-100 border-b border-slate-100 cursor-zoom-in text-left"
          title="คลิกเพื่อดูภาพขนาดใหญ่"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={fileUrl}
            alt={fileName}
            className="w-full h-full max-h-64 object-cover group-hover:scale-[1.02] transition"
          />
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900/70 text-white text-[10px] font-medium opacity-0 group-hover:opacity-100 transition">
            <ZoomIn className="w-3 h-3" /> ขยายดูภาพ
          </span>
        </button>
      )}

      {kind === "pdf" && showPdfPreview && (
        <div className="w-full h-80 bg-slate-100 border-b border-slate-200">
          <iframe
            src={fileUrl}
            title={fileName}
            className="w-full h-full border-0"
          />
        </div>
      )}

      {/* Info Footer */}
      <div className="p-3 flex items-start gap-2.5">
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
            kind === "youtube"
              ? "bg-red-50 text-red-600"
              : kind === "tiktok"
              ? "bg-slate-900 text-white"
              : kind === "gdrive"
              ? "bg-emerald-50 text-emerald-700"
              : kind === "pdf"
              ? "bg-rose-50 text-rose-600"
              : kind === "word"
              ? "bg-blue-50 text-blue-700"
              : kind === "excel"
              ? "bg-green-50 text-green-700"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {kind === "youtube" || kind === "tiktok" || kind === "video" ? (
            <Film className="w-4 h-4" />
          ) : kind === "gdrive" ? (
            <HardDrive className="w-4 h-4" />
          ) : kind === "excel" ? (
            <FileSpreadsheet className="w-4 h-4" />
          ) : kind === "url" ? (
            <LinkIcon className="w-4 h-4" />
          ) : (
            <FileText className="w-4 h-4" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${badge.badgeClass}`}
            >
              {badge.label}
            </span>
            {kind === "image" ? (
              <button
                type="button"
                onClick={() => setShowImageLightbox(true)}
                className="text-xs font-semibold text-blue-700 hover:underline inline-flex items-center gap-1 truncate max-w-[240px] cursor-pointer"
                title="คลิกเพื่อดูภาพขนาดใหญ่"
              >
                <span className="truncate">{fileName}</span>
                <ZoomIn className="w-3 h-3 shrink-0" />
              </button>
            ) : (
              <a
                href={fileUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-blue-700 hover:underline inline-flex items-center gap-1 truncate max-w-[240px]"
              >
                <span className="truncate">{fileName}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            )}
          </div>

          {note && (
            <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{note}</p>
          )}

          {(uploadedBy || createdAt) && (
            <p className="text-[11px] text-slate-400 mt-1">
              {uploadedBy ? `โดย ${uploadedBy}` : ""}
              {uploadedBy && createdAt ? " • " : ""}
              {createdAt
                ? new Date(createdAt).toLocaleString("th-TH", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  }) + " น."
                : ""}
            </p>
          )}

          {/* Action pills for PDF / Embed toggle */}
          <div className="mt-1.5 flex items-center gap-2 flex-wrap">
            {kind === "pdf" && (
              <button
                type="button"
                onClick={() => setShowPdfPreview((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 px-2 py-0.5 rounded-md"
              >
                {showPdfPreview ? (
                  <>
                    <EyeOff className="w-3 h-3" /> ซ่อนตัวอย่าง PDF
                  </>
                ) : (
                  <>
                    <Eye className="w-3 h-3" /> เปิดดู PDF ในหน้านี้
                  </>
                )}
              </button>
            )}

            {(ytId || tiktokId || gdriveId) && (
              <button
                type="button"
                onClick={() => setShowEmbed((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded-md"
              >
                <Play className="w-3 h-3" />
                {showEmbed ? "ย่อหน้าจอเล่นสื่อ" : "แสดงหน้าจอเล่นสื่อ"}
              </button>
            )}
          </div>
        </div>

        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition shrink-0"
            title="ลบหลักฐาน"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {kind === "image" && showImageLightbox && (
        <ImageLightbox
          src={fileUrl}
          alt={fileName}
          caption={note}
          meta={[
            uploadedBy ? `โดย ${uploadedBy}` : "",
            createdAt
              ? new Date(createdAt).toLocaleString("th-TH", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                }) + " น."
              : "",
          ]
            .filter(Boolean)
            .join(" • ")}
          onClose={() => setShowImageLightbox(false)}
        />
      )}
    </div>
  );
}
