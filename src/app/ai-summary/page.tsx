"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Sparkles,
  ArrowLeft,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Image as ImageIcon,
  Globe,
  MapPin,
  Clock,
  LogIn,
  UserCheck,
  Presentation,
  Loader2,
  Maximize2,
  Minimize2,
  Paperclip,
  ExternalLink,
  FileText,
  Film,
  MessageSquare,
  X,
  ZoomIn,
} from "lucide-react";
import CanvasSummaryStage from "@/components/CanvasSummaryStage";
import AuthProfileModal from "@/components/AuthProfileModal";
import ImageLightbox from "@/components/ImageLightbox";
import { formatThaiDateTimeBE } from "@/components/ThaiDateTimePicker";
import { PersonItem } from "@/types/project";
import type {
  CanvasGroupData,
  CanvasReferenceItem,
  CanvasSlideData,
} from "@/app/api/ai/canvas-summary/route";

interface CanvasSummaryApiResponse {
  generatedAt: string;
  overallProgress: number;
  totalSlides: number;
  hasOpenAI: boolean;
  groups: CanvasGroupData[];
}

interface FlatSlideEntry {
  slide: CanvasSlideData;
  group: CanvasGroupData;
  indexInGroup: number;
  globalIndex: number;
}

export default function AiSummaryCanvasPage() {
  const [data, setData] = useState<CanvasSummaryApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [globalSlideIdx, setGlobalSlideIdx] = useState(0);
  const [animate2D, setAnimate2D] = useState(true);
  const [autoPlay, setAutoPlay] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [magnifierActive, setMagnifierActive] = useState(false);
  const [selectedSubtaskFilter, setSelectedSubtaskFilter] = useState<string>("ALL");
  const [showRefModal, setShowRefModal] = useState(false);
  const [lightboxState, setLightboxState] = useState<{
    images: { src: string; alt: string }[];
    index: number;
    caption?: string | null;
    meta?: string | null;
  } | null>(null);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PersonItem | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const canEdit =
    currentUser?.role === "ADMIN" || currentUser?.role === "HEAD";

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/canvas-summary", { cache: "no-store" });
      if (res.ok) {
        const json: CanvasSummaryApiResponse = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((json) => setCurrentUser(json.user ?? null))
      .catch(() => {});
  }, [fetchSummary]);

  // รวมสไลด์ทั้ง 5 กลุ่มใหญ่ต่อเนื่องเป็นลำดับเดียว (G1 -> G2 -> G3 -> G4 -> G5)
  const flatSlides = useMemo<FlatSlideEntry[]>(() => {
    if (!data) return [];
    const list: FlatSlideEntry[] = [];
    for (const group of data.groups) {
      group.slides.forEach((slide, indexInGroup) => {
        list.push({
          slide,
          group,
          indexInGroup,
          globalIndex: list.length,
        });
      });
    }
    return list;
  }, [data]);

  const safeGlobalIdx = Math.min(
    globalSlideIdx,
    Math.max(0, flatSlides.length - 1)
  );
  const activeEntry = flatSlides[safeGlobalIdx] || null;
  const activeGroup = activeEntry?.group || data?.groups[0] || null;
  const currentSlide = activeEntry?.slide || null;
  const groupSlides = activeGroup?.slides || [];

  // รีเซ็ตตัวกรองงานย่อยเมื่อเปลี่ยนสไลด์
  useEffect(() => {
    setSelectedSubtaskFilter("ALL");
  }, [currentSlide?.id]);

  const filteredReferences = useMemo<CanvasReferenceItem[]>(() => {
    const refs = currentSlide?.references || [];
    if (selectedSubtaskFilter === "ALL") return refs;
    if (selectedSubtaskFilter === "UNLINKED") {
      return refs.filter((r) => !r.matchedSubtaskId);
    }
    return refs.filter((r) => r.matchedSubtaskId === selectedSubtaskFilter);
  }, [currentSlide, selectedSubtaskFilter]);

  const refImageItems = useMemo(
    () =>
      filteredReferences
        .filter((r) => r.kind === "image" && r.fileUrl)
        .map((r) => ({ src: r.fileUrl!, alt: r.title })),
    [filteredReferences]
  );

  const openRefImageLightbox = (refItem: CanvasReferenceItem) => {
    if (!refItem.fileUrl) return;
    const idx = Math.max(
      0,
      refImageItems.findIndex((i) => i.src === refItem.fileUrl)
    );
    setLightboxState({
      images:
        refImageItems.length > 0
          ? refImageItems
          : [{ src: refItem.fileUrl, alt: refItem.title }],
      index: idx,
      caption: refItem.caption || refItem.title,
      meta: `${refItem.senderName}${
        refItem.matchedSubtaskTitle ? ` • งานย่อย: ${refItem.matchedSubtaskTitle}` : ""
      } • ${formatThaiDateTimeBE(refItem.createdAt)}`,
    });
  };

  const goPrev = useCallback(() => {
    if (flatSlides.length <= 1) return;
    setGlobalSlideIdx((i) => (i - 1 + flatSlides.length) % flatSlides.length);
  }, [flatSlides.length]);

  const goNext = useCallback(() => {
    if (flatSlides.length <= 1) return;
    setGlobalSlideIdx((i) => (i + 1) % flatSlides.length);
  }, [flatSlides.length]);

  const jumpToGroup = useCallback(
    (groupId: string) => {
      const target = flatSlides.find((f) => f.group.id === groupId);
      if (target) setGlobalSlideIdx(target.globalIndex);
    },
    [flatSlides]
  );

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (typeof document !== "undefined") {
        if (next && !document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else if (!next && document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      }
      return next;
    });
  }, []);

  // ซิงก์สถานะเมื่อผู้ใช้ออกจากโหมด Fullscreen ของเบราว์เซอร์ (เช่น กด Esc)
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // ล็อก scroll ของหน้าเมื่ออยู่ในโหมดเต็มจอ
  useEffect(() => {
    if (!isFullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isFullscreen]);

  // ควบคุมด้วยคีย์บอร์ด (เดินหน้า/ถอยหลังต่อเนื่องทั้ง 5 กลุ่ม, Space เล่น/หยุด, F เต็มจอ, Esc ออก)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      if (
        e.key === "ArrowRight" ||
        e.key === "ArrowDown" ||
        e.key === "PageDown"
      ) {
        e.preventDefault();
        goNext();
      } else if (
        e.key === "ArrowLeft" ||
        e.key === "ArrowUp" ||
        e.key === "PageUp"
      ) {
        e.preventDefault();
        goPrev();
      } else if (e.key === " ") {
        e.preventDefault();
        setAutoPlay((v) => !v);
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === "Escape") {
        if (lightboxState) {
          setLightboxState(null);
        } else if (showRefModal) {
          setShowRefModal(false);
        } else if (isFullscreen && !magnifierActive) {
          setIsFullscreen(false);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goPrev, goNext, toggleFullscreen, isFullscreen, magnifierActive, showRefModal, lightboxState]);

  // Auto-Play เลื่อนสไลด์ต่อเนื่องทั้ง 5 กลุ่มทุก 8 วินาที
  useEffect(() => {
    if (!autoPlay || flatSlides.length <= 1) return;
    const timer = setInterval(() => {
      setGlobalSlideIdx((i) => (i + 1) % flatSlides.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [autoPlay, flatSlides.length]);

  const handleGenerateAiNarratives = async () => {
    if (!activeGroup) return;
    setGeneratingAi(true);
    setNotice(null);
    try {
      const res = await fetch("/api/ai/canvas-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ committeeId: activeGroup.code }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice(`❌ ${json.error || "สร้างคำบรรยาย AI ไม่สำเร็จ"}`);
        return;
      }
      setNotice(
        json.usedAI
          ? `✨ AI สรุปคำบรรยายใหม่สำเร็จ ${json.updatedCount} แผ่นงานใน "${activeGroup.shortName}" และบันทึกเก็บไว้แล้ว`
          : json.message || "ใช้คำบรรยายโครงสร้างอัตโนมัติ"
      );
      await fetchSummary();
    } finally {
      setGeneratingAi(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 p-0.5 flex items-center justify-center shadow-xs shrink-0 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-329.png"
                alt="329 Thai-Yunnan Games Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight inline-flex items-center gap-2">
                <Presentation className="w-5 h-5 text-indigo-600 shrink-0" />
                AI Canvas สรุปผลการดำเนินงาน (5 กลุ่มใหญ่ • ต่อเนื่องทั้ง {flatSlides.length} แผ่น)
              </h1>
              <p className="text-xs text-slate-500">
                แอนิเมชัน 2D + ภาพถ่ายจริง + เส้นทาง Google Earth อ้างอิงจากกองอำนวยการ • กด ← / → เลื่อนสไลด์, กด F เต็มจอ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {currentSlide && (
              <button
                type="button"
                onClick={toggleFullscreen}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 transition shadow-xs"
                title="เปิดโหมดนำเสนอเต็มหน้าจอต่อเนื่องทั้ง 5 กลุ่ม (กด F)"
              >
                <Maximize2 className="w-4 h-4" />
                <span className="hidden sm:inline">นำเสนอเต็มจอ</span>
              </button>
            )}

            {canEdit && activeGroup && (
              <button
                type="button"
                disabled={generatingAi}
                onClick={handleGenerateAiNarratives}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition shadow-xs"
                title="ให้ OpenAI สรุปคำบรรยายใหม่สำหรับทุกภารกิจในกลุ่มที่เลือก"
              >
                {generatingAi ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">
                  {generatingAi ? "AI กำลังสรุป..." : "ให้ AI สรุปกลุ่มนี้"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${
                currentUser
                  ? "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {currentUser ? (
                <>
                  <UserCheck className="w-4 h-4 text-indigo-600" />
                  <span className="hidden md:inline max-w-[100px] truncate">
                    {currentUser.fullName.replace(
                      /^(นาย|นางสาว|นาง|ว่าที่\s*ร\.ต\.หญิง)\s*/,
                      ""
                    )}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span className="hidden md:inline">เข้าสู่ระบบ</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={fetchSummary}
              className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <Link
              href="/map"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs sm:text-sm font-semibold hover:bg-amber-100 transition"
            >
              <MapPin className="w-4 h-4" />
              <span className="hidden sm:inline">แผนที่</span>
            </Link>

            <Link
              href="/timeline"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-800 text-xs sm:text-sm font-semibold hover:bg-blue-100 transition"
            >
              <Clock className="w-4 h-4" />
              <span className="hidden sm:inline">ไทม์ไลน์</span>
            </Link>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm font-semibold hover:bg-slate-100 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              กลับหน้าหลัก
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 space-y-4 flex-1">
        {notice && (
          <div className="bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs sm:text-sm font-medium px-4 py-2.5 rounded-xl">
            {notice}
          </div>
        )}

        {loading && !data ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
            <RefreshCw className="w-8 h-8 animate-spin text-indigo-600" />
            <p className="text-sm font-medium">
              กำลังเตรียมสไลด์ Canvas 5 กลุ่มใหญ่และแอนิเมชัน 2D...
            </p>
          </div>
        ) : data && activeGroup && currentSlide && activeEntry ? (
          <>
            {/* 5 Major Groups Selector Tabs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {data.groups.map((grp) => {
                const isActive = grp.id === activeGroup.id;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => jumpToGroup(grp.id)}
                    className={`text-left rounded-xl p-3 border transition ${
                      isActive
                        ? "bg-slate-900 text-white border-slate-900 shadow-md"
                        : "bg-white text-slate-800 border-slate-200 hover:border-blue-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: grp.color }}
                      >
                        {grp.id} • {grp.slides.length} แผ่น
                      </span>
                      <span
                        className={`text-sm font-extrabold tabular-nums ${
                          isActive ? "text-emerald-300" : "text-blue-700"
                        }`}
                      >
                        {grp.progress.toFixed(1)}%
                      </span>
                    </div>
                    <div className="text-xs font-bold line-clamp-1">
                      {grp.shortName}
                    </div>
                    <div className="mt-2 w-full h-1.5 rounded-full bg-slate-200/30 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, grp.progress)}%`,
                          backgroundColor: isActive ? "#34d399" : grp.color,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Main Split: Left Slide List (1 task = 1 slide) + Right 2D Canvas Stage */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Slide Deck List (3 cols) */}
              <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col max-h-[640px]">
                <div className="px-3.5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    {activeGroup.id}: {groupSlides.length} แผ่น
                  </span>
                  <span className="text-[11px] text-slate-500">
                    รวม {flatSlides.length} แผ่น
                  </span>
                </div>
                <div className="divide-y divide-slate-100 overflow-y-auto flex-1">
                  {groupSlides.map((s, idx) => {
                    const selected = idx === activeEntry.indexInGroup;
                    const matchFlat = flatSlides.find(
                      (f) => f.slide.id === s.id
                    );
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          if (matchFlat) setGlobalSlideIdx(matchFlat.globalIndex);
                        }}
                        className={`w-full text-left px-3 py-2.5 transition flex items-start gap-2.5 ${
                          selected
                            ? "bg-indigo-50 border-l-4 border-l-indigo-600"
                            : "hover:bg-slate-50"
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                            selected
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                            {s.title}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 tabular-nums">
                              {s.progress.toFixed(0)}%
                            </span>
                            {s.photos.length > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                <ImageIcon className="w-2.5 h-2.5" />
                                {s.photos.length}
                              </span>
                            )}
                            {s.routeAnimation && (
                              <span
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded"
                                title="มีแอนิเมชันเส้นทาง Google Earth จากกองอำนวยการ"
                              >
                                <Globe className="w-2.5 h-2.5" />
                                Earth
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right 2D Canvas Stage + Slide Controls (9 cols) */}
              <div className="lg:col-span-9 space-y-3">
                <CanvasSummaryStage
                  slide={currentSlide}
                  slideIndex={activeEntry.indexInGroup}
                  totalInGroup={groupSlides.length}
                  globalIndex={safeGlobalIdx}
                  totalGlobalSlides={flatSlides.length}
                  animate2D={animate2D}
                  onToggleAnimate2D={() => setAnimate2D((v) => !v)}
                  onMagnifierChange={setMagnifierActive}
                  onOpenReferences={() => setShowRefModal(true)}
                />

                {/* Slide Navigation Bar (Continuous across all 5 groups) */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-2xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={goPrev}
                      disabled={flatSlides.length <= 1}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      ถอยหลัง (←)
                    </button>
                    <span className="text-xs font-bold text-slate-700 tabular-nums px-2">
                      รวมทั้ง 5 กลุ่ม: {safeGlobalIdx + 1} / {flatSlides.length}
                    </span>
                    <button
                      type="button"
                      onClick={goNext}
                      disabled={flatSlides.length <= 1}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-40"
                    >
                      เดินหน้า (→)
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setAutoPlay((v) => !v)}
                      disabled={flatSlides.length <= 1}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        autoPlay
                          ? "bg-amber-500 text-white border-amber-500"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {autoPlay ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          หยุดอัตโนมัติ (Space)
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          เล่นต่อเนื่อง 5 กลุ่ม
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
                      title="เปิดโหมดนำเสนอเต็มจอ (กด F)"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      เต็มจอ (F)
                    </button>
                  </div>
                </div>

                {/* Linked Timeline / LINE Evidence & Photo References Panel (คลิกดูรูป/ลิงก์อ้างอิงตามงานย่อย) */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
                      <Paperclip className="w-4 h-4 text-amber-600" />
                      ข้อมูลอ้างอิงจากไทม์ไลน์ / LINE ที่เชื่อมโยงกับงานนี้ (
                      {currentSlide.references?.length || 0} รายการ)
                    </h3>
                    <Link
                      href="/timeline"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      ดูทั้งหมดในหน้าไทม์ไลน์
                    </Link>
                  </div>

                  {/* Subtask Filter Pills */}
                  {currentSlide.subtasks.length > 0 &&
                    (currentSlide.references?.length || 0) > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedSubtaskFilter("ALL")}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                            selectedSubtaskFilter === "ALL"
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          ทั้งหมด ({currentSlide.references.length})
                        </button>
                        {currentSlide.subtasks.map((st, idx) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setSelectedSubtaskFilter(st.id)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition max-w-[260px] truncate ${
                              selectedSubtaskFilter === st.id
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-indigo-50/70 text-indigo-800 border-indigo-200 hover:bg-indigo-100"
                            }`}
                            title={st.title}
                          >
                            ข้อ {idx + 1}: {st.title.slice(0, 26)}
                            {st.referenceCount > 0 ? ` (${st.referenceCount})` : ""}
                          </button>
                        ))}
                      </div>
                    )}

                  {filteredReferences.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-center text-xs text-slate-500">
                      ยังไม่มีรูปภาพ ไฟล์ หรือรายงานจาก LINE ที่เชื่อมโยงในหมวดนี้
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {filteredReferences.map((refItem) => (
                        <div
                          key={refItem.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex items-start gap-3 hover:border-blue-300 transition"
                        >
                          {refItem.kind === "image" && refItem.fileUrl ? (
                            <button
                              type="button"
                              onClick={() => openRefImageLightbox(refItem)}
                              className="group relative w-20 h-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-200 shrink-0 cursor-zoom-in"
                              title="คลิกดูภาพขนาดใหญ่"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={refItem.fileUrl}
                                alt={refItem.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition"
                              />
                              <span className="absolute inset-0 bg-slate-950/35 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                                <ZoomIn className="w-4 h-4" />
                              </span>
                            </button>
                          ) : (
                            <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 text-blue-600">
                              {refItem.kind === "video" ? (
                                <Film className="w-5 h-5 text-purple-600" />
                              ) : refItem.kind === "text" ? (
                                <MessageSquare className="w-5 h-5 text-emerald-600" />
                              ) : (
                                <FileText className="w-5 h-5 text-blue-600" />
                              )}
                            </div>
                          )}

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                  refItem.source === "line"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-blue-100 text-blue-800"
                                }`}
                              >
                                {refItem.source === "line" ? "LINE" : "หลักฐานงาน"}
                              </span>
                              {refItem.matchedSubtaskTitle && (
                                <span
                                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 truncate max-w-[200px]"
                                  title={`เชื่อมโยงงานย่อย: ${refItem.matchedSubtaskTitle}`}
                                >
                                  ✓ {refItem.matchedSubtaskTitle}
                                </span>
                              )}
                            </div>

                            <div className="text-xs font-bold text-slate-900 line-clamp-1">
                              {refItem.title}
                            </div>

                            {refItem.caption && refItem.caption !== refItem.title && (
                              <p className="text-[11px] text-slate-600 line-clamp-2">
                                {refItem.caption}
                              </p>
                            )}

                            <div className="text-[10px] text-slate-400">
                              {refItem.senderName} •{" "}
                              {formatThaiDateTimeBE(refItem.createdAt)}
                            </div>

                            {refItem.fileUrl && (
                              <div className="pt-0.5 flex items-center gap-2 flex-wrap">
                                {refItem.kind === "image" && (
                                  <button
                                    type="button"
                                    onClick={() => openRefImageLightbox(refItem)}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                                  >
                                    <ZoomIn className="w-3 h-3" />
                                    เปิดดูภาพใหญ่
                                  </button>
                                )}
                                <a
                                  href={refItem.fileUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  {refItem.kind === "image"
                                    ? "ลิงก์ไฟล์รูป"
                                    : "เปิดไฟล์ / ลิงก์อ้างอิง"}
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : null}
      </main>

      {/* Fullscreen Cinema Presentation Overlay (Continuous 5 Groups + Keyboard ← / → / Space / F / Esc) */}
      {isFullscreen && data && activeGroup && currentSlide && activeEntry && (
        <div className="fixed inset-0 z-[1000] bg-slate-950 flex flex-col justify-between p-3 sm:p-4">
          {/* Center Fullscreen 16:9 Canvas */}
          <div className="flex-1 min-h-0 flex items-center justify-center">
            <CanvasSummaryStage
              slide={currentSlide}
              slideIndex={activeEntry.indexInGroup}
              totalInGroup={groupSlides.length}
              globalIndex={safeGlobalIdx}
              totalGlobalSlides={flatSlides.length}
              animate2D={animate2D}
              fullscreen={true}
              onToggleAnimate2D={() => setAnimate2D((v) => !v)}
              onMagnifierChange={setMagnifierActive}
              onOpenReferences={() => setShowRefModal(true)}
            />
          </div>

          {/* Bottom Cinema Controls */}
          <div className="mt-2 max-w-6xl w-full mx-auto bg-slate-900/95 border border-slate-800 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-white">
            {/* Quick 5-Group Jump Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {data.groups.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => jumpToGroup(grp.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    grp.id === activeGroup.id
                      ? "bg-blue-600 text-white shadow"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                  title={grp.shortName}
                >
                  {grp.id} ({grp.progress.toFixed(0)}%)
                </button>
              ))}
            </div>

            {/* Center Prev / Counter / Next */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
                title="ถอยหลัง (←)"
              >
                <ChevronLeft className="w-4 h-4" />
                ถอยหลัง
              </button>
              <span className="text-xs font-bold tabular-nums text-slate-200 px-2">
                {safeGlobalIdx + 1} / {flatSlides.length}
              </span>
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold"
                title="เดินหน้า (→)"
              >
                เดินหน้า
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Right AutoPlay + Exit Fullscreen */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoPlay((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  autoPlay
                    ? "bg-amber-500 text-slate-950"
                    : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                }`}
                title="เล่น/หยุดอัตโนมัติ (Space)"
              >
                {autoPlay ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    หยุด
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    เล่นต่อเนื่อง
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
                title="ออกจากโหมดเต็มจอ (Esc / F)"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                ย่อจอ (Esc)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* References Modal Popup (เปิดดูรูป/ไฟล์/ลิงก์อ้างอิงได้แม้ขณะนำเสนอเต็มจอ) */}
      {showRefModal && currentSlide && (
        <div
          className="fixed inset-0 z-[1050] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowRefModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold truncate inline-flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-amber-400 shrink-0" />
                  หลักฐานและรูปอ้างอิงจากไทม์ไลน์ / LINE ({currentSlide.references?.length || 0})
                </h3>
                <p className="text-xs text-slate-300 truncate">{currentSlide.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRefModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 shrink-0"
                title="ปิด (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1">
              {filteredReferences.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  ยังไม่มีรูปภาพหรือไฟล์อ้างอิงที่เชื่อมโยงกับแผ่นงานนี้
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredReferences.map((refItem) => (
                    <div
                      key={`modal-${refItem.id}`}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-start gap-3"
                    >
                      {refItem.kind === "image" && refItem.fileUrl ? (
                        <button
                          type="button"
                          onClick={() => openRefImageLightbox(refItem)}
                          className="w-20 h-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-200 shrink-0 cursor-zoom-in"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={refItem.fileUrl}
                            alt={refItem.title}
                            className="w-full h-full object-cover hover:scale-105 transition"
                          />
                        </button>
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 text-blue-600">
                          <FileText className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        {refItem.matchedSubtaskTitle && (
                          <span className="inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800">
                            ✓ งานย่อย: {refItem.matchedSubtaskTitle}
                          </span>
                        )}
                        <div className="text-xs font-bold text-slate-900 line-clamp-1">
                          {refItem.title}
                        </div>
                        {refItem.caption && (
                          <p className="text-[11px] text-slate-600 line-clamp-2">
                            {refItem.caption}
                          </p>
                        )}
                        <div className="text-[10px] text-slate-400">
                          {refItem.senderName} • {formatThaiDateTimeBE(refItem.createdAt)}
                        </div>
                        {refItem.fileUrl && (
                          <div className="flex items-center gap-2 pt-0.5">
                            {refItem.kind === "image" && (
                              <button
                                type="button"
                                onClick={() => openRefImageLightbox(refItem)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                              >
                                <ZoomIn className="w-3 h-3" /> ดูภาพใหญ่
                              </button>
                            )}
                            <a
                              href={refItem.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" /> เปิดไฟล์/ลิงก์
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox for Reference Images */}
      {lightboxState && (
        <ImageLightbox
          src={lightboxState.images[lightboxState.index]?.src || ""}
          alt={lightboxState.images[lightboxState.index]?.alt || ""}
          images={lightboxState.images}
          initialIndex={lightboxState.index}
          caption={lightboxState.caption}
          meta={lightboxState.meta}
          onClose={() => setLightboxState(null)}
        />
      )}

      <AuthProfileModal
        open={showAuthModal}
        currentUser={currentUser}
        onClose={() => setShowAuthModal(false)}
        onAuthChange={(u) => setCurrentUser(u)}
      />
    </div>
  );
}
