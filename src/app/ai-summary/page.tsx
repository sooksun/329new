"use client";

import React, { useEffect, useState, useCallback } from "react";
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
} from "lucide-react";
import CanvasSummaryStage from "@/components/CanvasSummaryStage";
import AuthProfileModal from "@/components/AuthProfileModal";
import { PersonItem } from "@/types/project";
import type { CanvasGroupData } from "@/app/api/ai/canvas-summary/route";

interface CanvasSummaryApiResponse {
  generatedAt: string;
  overallProgress: number;
  totalSlides: number;
  hasOpenAI: boolean;
  groups: CanvasGroupData[];
}

export default function AiSummaryCanvasPage() {
  const [data, setData] = useState<CanvasSummaryApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeGroupId, setActiveGroupId] = useState<string>("G1");
  const [slideIndex, setSlideIndex] = useState(0);
  const [animate2D, setAnimate2D] = useState(true);
  const [autoPlay, setAutoPlay] = useState(false);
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

  const activeGroup =
    data?.groups.find((g) => g.id === activeGroupId) || data?.groups[0] || null;
  const slides = activeGroup?.slides || [];
  const safeSlideIdx = Math.min(slideIndex, Math.max(0, slides.length - 1));
  const currentSlide = slides[safeSlideIdx] || null;

  const goPrev = useCallback(() => {
    if (slides.length <= 1) return;
    setSlideIndex((i) => (i - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const goNext = useCallback(() => {
    if (slides.length <= 1) return;
    setSlideIndex((i) => (i + 1) % slides.length);
  }, [slides.length]);

  // Keyboard navigation (← / →)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goPrev, goNext]);

  // Auto-Play slideshow every 8 seconds
  useEffect(() => {
    if (!autoPlay || slides.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((i) => (i + 1) % slides.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [autoPlay, slides.length]);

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
                AI Canvas สรุปผลการดำเนินงาน (5 กลุ่มใหญ่ • ภารกิจละ 1 แผ่นงาน)
              </h1>
              <p className="text-xs text-slate-500">
                นำเสนอแบบ 2D Animation + ภาพถ่ายจริง + เส้นทาง Google Earth อ้างอิงจากกองอำนวยการ • กีฬา 329 พญาไพรเกมส์ 2027
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 transition"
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
        ) : data && activeGroup && currentSlide ? (
          <>
            {/* 5 Major Groups Selector Tabs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {data.groups.map((grp) => {
                const isActive = grp.id === activeGroup.id;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => {
                      setActiveGroupId(grp.id);
                      setSlideIndex(0);
                    }}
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
                    แผ่นงานในกลุ่ม ({slides.length} แผ่น)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    ภารกิจละ 1 แผ่น
                  </span>
                </div>
                <div className="divide-y divide-slate-100 overflow-y-auto flex-1">
                  {slides.map((s, idx) => {
                    const selected = idx === safeSlideIdx;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSlideIndex(idx)}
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
                  slideIndex={safeSlideIdx}
                  totalInGroup={slides.length}
                  animate2D={animate2D}
                  onToggleAnimate2D={() => setAnimate2D((v) => !v)}
                />

                {/* Slide Navigation Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={goPrev}
                      disabled={slides.length <= 1}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      แผ่นก่อนหน้า
                    </button>
                    <span className="text-xs font-bold text-slate-700 tabular-nums px-2">
                      แผ่นที่ {safeSlideIdx + 1} / {slides.length}
                    </span>
                    <button
                      type="button"
                      onClick={goNext}
                      disabled={slides.length <= 1}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-40"
                    >
                      แผ่นถัดไป
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setAutoPlay((v) => !v)}
                    disabled={slides.length <= 1}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      autoPlay
                        ? "bg-amber-500 text-white border-amber-500"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {autoPlay ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        หยุดเลื่อนสไลด์อัตโนมัติ
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        เล่นนำเสนออัตโนมัติ (8 วิ/แผ่น)
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : null}
      </main>

      <AuthProfileModal
        open={showAuthModal}
        currentUser={currentUser}
        onClose={() => setShowAuthModal(false)}
        onAuthChange={(u) => setCurrentUser(u)}
      />
    </div>
  );
}
