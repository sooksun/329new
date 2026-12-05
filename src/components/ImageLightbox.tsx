"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { Download, X } from "lucide-react";

interface ImageLightboxProps {
  src: string;
  alt: string;
  caption?: string | null;
  meta?: string | null;
  onClose: () => void;
}

export default function ImageLightbox({
  src,
  alt,
  caption,
  meta,
  onClose,
}: ImageLightboxProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-slate-950/88 backdrop-blur-xs flex flex-col items-center justify-center p-3 sm:p-6 animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={alt}
    >
      {/* Top Action Bar */}
      <div
        className="w-full max-w-6xl flex items-center justify-between gap-3 mb-3 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">{alt}</div>
          {meta && <div className="text-xs text-slate-300 truncate">{meta}</div>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={src}
            download={alt}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition"
            title="ดาวน์โหลดรูปภาพ"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">ดาวน์โหลด</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-rose-600 text-xs font-semibold text-white transition"
            title="ปิด (Esc)"
          >
            <X className="w-4 h-4" />
            <span>ปิด</span>
          </button>
        </div>
      </div>

      {/* Main Image */}
      <div
        className="relative flex-1 min-h-0 w-full max-w-6xl flex items-center justify-center"
        onClick={onClose}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          onClick={(e) => e.stopPropagation()}
          className="max-w-full max-h-[82vh] w-auto h-auto object-contain rounded-xl shadow-2xl border border-white/10 bg-black/30 select-none"
        />
      </div>

      {/* Caption */}
      {caption && (
        <div
          className="mt-3 max-w-3xl w-full bg-slate-900/80 border border-white/10 rounded-xl px-4 py-2.5 text-center text-sm text-slate-100 whitespace-pre-wrap"
          onClick={(e) => e.stopPropagation()}
        >
          {caption}
        </div>
      )}
    </div>,
    document.body
  );
}
