"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Download, Images, X } from "lucide-react";

export interface LightboxImageItem {
  src: string;
  alt: string;
}

interface ImageLightboxProps {
  src: string;
  alt: string;
  images?: LightboxImageItem[];
  initialIndex?: number;
  caption?: string | null;
  meta?: string | null;
  onClose: () => void;
}

export default function ImageLightbox({
  src,
  alt,
  images,
  initialIndex = 0,
  caption,
  meta,
  onClose,
}: ImageLightboxProps) {
  const gallery: LightboxImageItem[] =
    images && images.length > 0 ? images : [{ src, alt }];

  const safeInitial = Math.min(
    Math.max(0, initialIndex),
    Math.max(0, gallery.length - 1)
  );
  const [currentIndex, setCurrentIndex] = useState(safeInitial);
  const hasMultiple = gallery.length > 1;
  const active = gallery[currentIndex] || { src, alt };

  const goPrev = () =>
    setCurrentIndex((idx) => (idx - 1 + gallery.length) % gallery.length);
  const goNext = () => setCurrentIndex((idx) => (idx + 1) % gallery.length);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (hasMultiple && e.key === "ArrowLeft") {
        setCurrentIndex((idx) => (idx - 1 + gallery.length) % gallery.length);
      }
      if (hasMultiple && e.key === "ArrowRight") {
        setCurrentIndex((idx) => (idx + 1) % gallery.length);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, hasMultiple, gallery.length]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[1100] bg-slate-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-3 sm:p-6 animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={active.alt}
    >
      {/* Top Action Bar */}
      <div
        className="w-full max-w-6xl flex items-center justify-between gap-3 mb-3 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex items-center gap-2.5">
          {hasMultiple && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-600/90 text-white text-xs font-bold shrink-0 tabular-nums">
              <Images className="w-3.5 h-3.5" />
              {currentIndex + 1} / {gallery.length}
            </span>
          )}
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{active.alt}</div>
            {meta && <div className="text-xs text-slate-300 truncate">{meta}</div>}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={active.src}
            download={active.alt}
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

      {/* Main Image with Prev / Next Arrows */}
      <div
        className="relative flex-1 min-h-0 w-full max-w-6xl flex items-center justify-center"
        onClick={onClose}
      >
        {hasMultiple && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            className="absolute left-1 sm:left-3 z-10 p-2.5 rounded-full bg-slate-900/75 hover:bg-white/25 text-white border border-white/15 transition shadow-lg"
            title="รูปก่อนหน้า (←)"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={active.src}
          alt={active.alt}
          onClick={(e) => e.stopPropagation()}
          className="max-w-full max-h-[72vh] w-auto h-auto object-contain rounded-xl shadow-2xl border border-white/10 bg-black/30 select-none"
        />

        {hasMultiple && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            className="absolute right-1 sm:right-3 z-10 p-2.5 rounded-full bg-slate-900/75 hover:bg-white/25 text-white border border-white/15 transition shadow-lg"
            title="รูปถัดไป (→)"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Gallery Thumbnail Strip */}
      {hasMultiple && (
        <div
          className="mt-3 flex items-center gap-2 overflow-x-auto max-w-4xl py-1 px-2"
          onClick={(e) => e.stopPropagation()}
        >
          {gallery.map((img, idx) => (
            <button
              key={`${img.src}-${idx}`}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 transition ${
                idx === currentIndex
                  ? "border-blue-400 scale-105 shadow-md"
                  : "border-white/20 opacity-60 hover:opacity-100"
              }`}
              title={img.alt}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.src}
                alt={img.alt}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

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
