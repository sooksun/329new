"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownUp,
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  Filter,
  Globe,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
import MediaPreviewCard from "@/components/MediaPreviewCard";
import { getMediaKind } from "@/lib/media";
import { LineAttachmentItem } from "@/lib/line-burst";

interface TimelineEventItem {
  id: string;
  eventType: "line_media" | "line_text" | "evidence" | "meeting";
  timestamp: string;
  title: string;
  description: string | null;
  actorName: string;
  department: string | null;
  committeeId: string | null;
  committeeColor: string | null;
  taskId: string | null;
  taskTitle: string | null;
  taskProgress: number | null;
  fileUrl: string | null;
  fileName: string | null;
  fileType: string | null;
  attachments?: LineAttachmentItem[];
  meetingLocation?: string | null;
  meetingNumber?: string | null;
  meetingAgendaCount?: number;
  matchMethod?: string | null;
}

interface CommitteeSummary {
  id: string;
  name: string;
  weight: number;
  color: string;
  progress: number;
  totalTasks: number;
}

interface TimelineResponse {
  generatedAt: string;
  overallProgress: number;
  committees: CommitteeSummary[];
  stats: {
    totalEvents: number;
    mediaCount: number;
    textCount: number;
    meetingCount: number;
  };
  events: TimelineEventItem[];
}

type CategoryFilter = "all" | "visual" | "docs" | "text" | "meeting";

function getThaiDateKey(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }); // YYYY-MM-DD
}

function formatThaiFullDate(iso: string): string {
  const d = new Date(iso);
  const weekday = d.toLocaleDateString("th-TH", {
    weekday: "long",
    timeZone: "Asia/Bangkok",
  });
  const day = d.toLocaleDateString("th-TH", {
    day: "numeric",
    timeZone: "Asia/Bangkok",
  });
  const month = d.toLocaleDateString("th-TH", {
    month: "long",
    timeZone: "Asia/Bangkok",
  });
  const yearBE =
    Number(
      d.toLocaleDateString("en-US", {
        year: "numeric",
        timeZone: "Asia/Bangkok",
      })
    ) + 543;
  return `${weekday}ที่ ${day} ${month} พ.ศ. ${yearBE}`;
}

function formatThaiShortDateBE(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString("th-TH", {
    day: "numeric",
    timeZone: "Asia/Bangkok",
  });
  const month = d.toLocaleDateString("th-TH", {
    month: "short",
    timeZone: "Asia/Bangkok",
  });
  const yearBE =
    Number(
      d.toLocaleDateString("en-US", {
        year: "numeric",
        timeZone: "Asia/Bangkok",
      })
    ) + 543;
  return `${day} ${month} ${yearBE}`;
}

function formatThaiTime(iso: string): string {
  return (
    new Date(iso).toLocaleTimeString("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Bangkok",
    }) + " น."
  );
}

function classifyEventCategory(ev: TimelineEventItem): CategoryFilter {
  if (ev.eventType === "meeting") return "meeting";
  if (ev.eventType === "line_text" || !ev.fileUrl) return "text";
  const kind = getMediaKind(
    ev.fileType || "",
    ev.fileName || ev.title,
    ev.fileUrl
  );
  if (
    kind === "image" ||
    kind === "video" ||
    kind === "youtube" ||
    kind === "tiktok"
  ) {
    return "visual";
  }
  return "docs";
}

function getEventNodeStyle(ev: TimelineEventItem) {
  if (ev.eventType === "meeting") {
    return {
      nodeBg: "bg-amber-500 ring-amber-100 text-white",
      badgeCls: "bg-amber-50 text-amber-800 border-amber-200",
      cardAccent: "border-l-4 border-l-amber-400",
      label: "บันทึกการประชุม",
      Icon: Users,
    };
  }
  if (ev.eventType === "evidence") {
    return {
      nodeBg: "bg-violet-600 ring-violet-100 text-white",
      badgeCls: "bg-violet-50 text-violet-800 border-violet-200",
      cardAccent: "border-l-4 border-l-violet-500",
      label: "หลักฐานในระบบ",
      Icon: Upload,
    };
  }
  if (ev.eventType === "line_media" && ev.fileUrl) {
    const cat = classifyEventCategory(ev);
    if (cat === "visual") {
      return {
        nodeBg: "bg-emerald-600 ring-emerald-100 text-white",
        badgeCls: "bg-emerald-50 text-emerald-800 border-emerald-200",
        cardAccent: "border-l-4 border-l-emerald-500",
        label: "ภาพ/วิดีโอ LINE",
        Icon: Camera,
      };
    }
    return {
      nodeBg: "bg-blue-600 ring-blue-100 text-white",
      badgeCls: "bg-blue-50 text-blue-800 border-blue-200",
      cardAccent: "border-l-4 border-l-blue-500",
      label: "เอกสาร/ไฟล์ LINE",
      Icon: FileText,
    };
  }
  return {
    nodeBg: "bg-sky-500 ring-sky-100 text-white",
    badgeCls: "bg-sky-50 text-sky-800 border-sky-200",
    cardAccent: "border-l-4 border-l-sky-400",
    label: "ข้อความรายงาน LINE",
    Icon: MessageSquare,
  };
}

export default function TimelinePage() {
  const [data, setData] = useState<TimelineResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [committeeFilter, setCommitteeFilter] = useState<string>("ALL");
  const [newestFirst, setNewestFirst] = useState(true);
  const [includeArchived, setIncludeArchived] = useState(false);

  const fetchTimeline = useCallback(async () => {
    setLoading(true);
    try {
      const qs = includeArchived ? "?includeArchived=1" : "";
      const res = await fetch(`/api/timeline${qs}`, { cache: "no-store" });
      if (res.ok) {
        const json: TimelineResponse = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [includeArchived]);

  useEffect(() => {
    fetchTimeline();
  }, [fetchTimeline]);

  const filteredEvents = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();

    const list = data.events.filter((ev) => {
      if (committeeFilter !== "ALL" && ev.committeeId !== committeeFilter) {
        return false;
      }
      if (categoryFilter !== "all") {
        if (classifyEventCategory(ev) !== categoryFilter) return false;
      }
      if (q) {
        const hay = [
          ev.title,
          ev.description || "",
          ev.actorName,
          ev.department || "",
          ev.taskId || "",
          ev.taskTitle || "",
          ev.fileName || "",
          ev.meetingLocation || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return newestFirst ? list : [...list].reverse();
  }, [data, searchQuery, categoryFilter, committeeFilter, newestFirst]);

  // จัดกลุ่มเหตุการณ์ตามวัน (รักษาการเรียงลำดับตาม stack)
  const groupedByDate = useMemo(() => {
    const groups: {
      dateKey: string;
      dateLabel: string;
      items: TimelineEventItem[];
    }[] = [];
    const map = new Map<string, (typeof groups)[number]>();

    for (const ev of filteredEvents) {
      const key = getThaiDateKey(ev.timestamp);
      let group = map.get(key);
      if (!group) {
        group = {
          dateKey: key,
          dateLabel: formatThaiFullDate(ev.timestamp),
          items: [],
        };
        map.set(key, group);
        groups.push(group);
      }
      group.items.push(ev);
    }

    return groups;
  }, [filteredEvents]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50 flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 p-0.5 flex items-center justify-center shadow-xs shrink-0 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-329.png"
                alt="329 Thai-Yunnan Games Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                ไทม์ไลน์การดำเนินงาน กีฬา 329 พญาไพรเกมส์ 2027
              </h1>
              <p className="text-xs text-slate-500">
                ติดตามลำดับเหตุการณ์ ความคืบหน้า ภาพถ่าย เอกสาร และการประชุมแบบเรียงตามเวลา
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchTimeline}
              className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition"
              title="รีเฟรชข้อมูลไทม์ไลน์"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <Link
              href="/map"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs sm:text-sm font-semibold hover:bg-amber-100 transition"
            >
              <MapPin className="w-4 h-4" />
              <span className="hidden sm:inline">แผนที่พิกัด</span>
            </Link>
            <Link
              href="/readiness"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs sm:text-sm font-semibold hover:bg-emerald-100 transition"
            >
              <Globe className="w-4 h-4" />
              <span className="hidden sm:inline">หน้าความพร้อม</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>หน้าระบบจัดการ</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Hero Overview Banner */}
        <section className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 text-white p-5 sm:p-6 shadow-md relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-blue-500/20 blur-2xl pointer-events-none" />
          <div className="absolute -left-10 -bottom-10 w-40 h-40 rounded-full bg-emerald-400/15 blur-2xl pointer-events-none" />

          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-200 mb-2">
                <Clock className="w-3.5 h-3.5" />
                Live Activity Timeline • ล่าสุดอยู่ด้านบน
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                ลำดับความเคลื่อนไหวการเตรียมงานทั้งหมด
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                รวบรวมรายงานจากกลุ่ม LINE รูปภาพ เอกสาร หลักฐานงาน และบันทึกการประชุม เรียงเป็นสแต็กจากล่าสุดลงไปหาเก่าสุด
              </p>
            </div>

            {data && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
                <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-xl px-3.5 py-2.5 text-center">
                  <div className="text-lg sm:text-xl font-extrabold text-white tabular-nums">
                    {data.stats.totalEvents}
                  </div>
                  <div className="text-[11px] text-slate-300">รายการทั้งหมด</div>
                </div>
                <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-xl px-3.5 py-2.5 text-center">
                  <div className="text-lg sm:text-xl font-extrabold text-emerald-300 tabular-nums">
                    {data.stats.mediaCount}
                  </div>
                  <div className="text-[11px] text-slate-300">รูป/วิดีโอ/ไฟล์</div>
                </div>
                <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-xl px-3.5 py-2.5 text-center">
                  <div className="text-lg sm:text-xl font-extrabold text-amber-300 tabular-nums">
                    {data.stats.meetingCount}
                  </div>
                  <div className="text-[11px] text-slate-300">การประชุม</div>
                </div>
                <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-xl px-3.5 py-2.5 text-center">
                  <div className="text-lg sm:text-xl font-extrabold text-sky-300 tabular-nums">
                    {data.overallProgress}%
                  </div>
                  <div className="text-[11px] text-slate-300">ความคืบหน้ารวม</div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Search & Filter Panel */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาในไทม์ไลน์ (ข้อความ, ชื่อไฟล์, ผู้ส่ง, ฝ่าย, รหัสภารกิจ, การประชุม)..."
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 focus:bg-white transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  title="ล้างคำค้นหา"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setNewestFirst((v) => !v)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition shrink-0"
              title="สลับลำดับการเรียงเวลา"
            >
              <ArrowDownUp className="w-3.5 h-3.5 text-blue-600" />
              {newestFirst ? "ล่าสุดอยู่บน → เก่าอยู่ล่าง" : "เก่าสุดอยู่บน → ล่าสุดอยู่ล่าง"}
            </button>

            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer shrink-0 select-none">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              รวมรายการจัดเก็บแล้ว
            </label>
          </div>

          {/* Category Pills */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 mr-1">
              <Filter className="w-3.5 h-3.5" /> ประเภท:
            </span>
            {(
              [
                { id: "all", label: "ทั้งหมด" },
                { id: "visual", label: "รูปภาพ / วิดีโอ" },
                { id: "docs", label: "เอกสาร / ไฟล์" },
                { id: "text", label: "ข้อความรายงาน" },
                { id: "meeting", label: "บันทึกการประชุม" },
              ] as { id: CategoryFilter; label: string }[]
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                  categoryFilter === cat.id
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cat.label}
              </button>
            ))}

            {data && data.committees.length > 0 && (
              <>
                <span className="text-slate-300 mx-1 hidden sm:inline">|</span>
                <button
                  type="button"
                  onClick={() => setCommitteeFilter("ALL")}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                    committeeFilter === "ALL"
                      ? "bg-blue-600 text-white"
                      : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                  }`}
                >
                  ทุกคณะทำงาน
                </button>
                {data.committees.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCommitteeFilter(c.id)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                      committeeFilter === c.id
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                    title={c.name}
                  >
                    {c.id}
                  </button>
                ))}
              </>
            )}
          </div>
        </section>

        {/* Timeline Content */}
        {loading && !data ? (
          <div className="py-20 text-center text-slate-500 text-sm flex flex-col items-center gap-3">
            <RefreshCw className="w-7 h-7 animate-spin text-blue-600" />
            <span>กำลังโหลดข้อมูลไทม์ไลน์...</span>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl py-16 px-4 text-center">
            <Clock className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-700">
              ไม่พบรายการความเคลื่อนไหวที่ตรงกับเงื่อนไข
            </p>
            <p className="text-xs text-slate-500 mt-1">
              ลองล้างคำค้นหาหรือเลือกตัวกรองประเภทอื่นดูครับ
            </p>
          </div>
        ) : (
          <div className="relative pb-6">
            {/* Top Stack Indicator */}
            <div className="flex items-center gap-3 mb-6 pl-1 sm:pl-[7.25rem]">
              <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-emerald-50 border-2 border-emerald-500 shrink-0 z-10 shadow-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping absolute" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 relative" />
              </div>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 shadow-2xs">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                {newestFirst
                  ? `ความเคลื่อนไหวล่าสุดอยู่ด้านบน (${filteredEvents.length} รายการ)`
                  : `เริ่มต้นจากรายการเก่าสุด (${filteredEvents.length} รายการ)`}
              </div>
            </div>

            {/* Vertical Timeline Spine */}
            <div className="relative">
              {/* Continuous Gradient Line */}
              <div
                aria-hidden="true"
                className="absolute top-0 bottom-0 left-[1.2rem] sm:left-[8.2rem] w-0.5 bg-gradient-to-b from-emerald-500 via-blue-400 to-slate-300 rounded-full"
              />

              <div className="space-y-8">
                {groupedByDate.map((group) => (
                  <div key={group.dateKey} className="relative">
                    {/* Date Milestone Banner */}
                    <div className="flex items-center gap-3 mb-4 pl-1 sm:pl-[7.25rem]">
                      <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 z-10 ring-4 ring-slate-100 shadow-xs">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold shadow-xs">
                        <span>{group.dateLabel}</span>
                        <span className="px-2 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold text-slate-200">
                          {group.items.length} รายการ
                        </span>
                      </div>
                    </div>

                    {/* Stacked Events for this Date */}
                    <div className="space-y-4">
                      {group.items.map((ev) => {
                        const style = getEventNodeStyle(ev);
                        const NodeIcon = style.Icon;

                        return (
                          <div
                            key={ev.id}
                            className="relative flex items-start gap-3 sm:gap-5 group"
                          >
                            {/* Desktop Date (พ.ศ.) & Time Column (left of spine) */}
                            <div className="hidden sm:flex flex-col items-end w-28 shrink-0 pt-2 pr-1 text-right">
                              <span className="text-xs font-bold text-blue-700 tabular-nums">
                                {formatThaiShortDateBE(ev.timestamp)}
                              </span>
                              <span className="text-sm font-extrabold text-slate-800 tabular-nums leading-tight">
                                {formatThaiTime(ev.timestamp)}
                              </span>
                              <span className="text-[11px] text-slate-400 truncate max-w-full mt-0.5">
                                {ev.actorName.replace(
                                  /^(นาย|นางสาว|นาง|ว่าที่\s*ร\.ต\.หญิง)\s*/,
                                  ""
                                )}
                              </span>
                            </div>

                            {/* Timeline Node Dot on Spine */}
                            <div className="relative z-10 flex items-center justify-center pt-2 pl-[0.32rem] sm:pl-0 shrink-0">
                              <div
                                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center ring-4 shadow-xs transition group-hover:scale-110 ${style.nodeBg}`}
                              >
                                <NodeIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                              </div>
                            </div>

                            {/* Event Card */}
                            <article
                              className={`flex-1 min-w-0 bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs hover:shadow-md transition ${style.cardAccent}`}
                            >
                              {/* Card Top Meta Row */}
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${style.badgeCls}`}
                                  >
                                    {style.label}
                                  </span>
                                  <span className="text-xs font-bold text-slate-800">
                                    {ev.actorName}
                                  </span>
                                  {ev.department && (
                                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-semibold">
                                      {ev.department}
                                    </span>
                                  )}
                                </div>

                                {/* Date (พ.ศ.) & Time Badge */}
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 rounded-md tabular-nums">
                                  <Calendar className="w-3 h-3 text-blue-600" />
                                  {formatThaiShortDateBE(ev.timestamp)} •{" "}
                                  {formatThaiTime(ev.timestamp)}
                                </span>
                              </div>

                              {/* Linked Task Pill */}
                              {ev.taskId && (
                                <div className="mb-2.5 flex flex-wrap items-center gap-2">
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span className="font-mono font-bold text-blue-700">
                                      {ev.taskId}
                                    </span>
                                    <span className="truncate max-w-[300px] sm:max-w-[440px]">
                                      {ev.taskTitle}
                                    </span>
                                    {ev.taskProgress !== null && (
                                      <span className="ml-1 px-1.5 py-0.5 rounded bg-white text-[10px] font-bold text-emerald-700 border border-slate-200 tabular-nums">
                                        {ev.taskProgress}%
                                      </span>
                                    )}
                                  </span>
                                </div>
                              )}

                              {/* Meeting Special Content */}
                              {ev.eventType === "meeting" ? (
                                <div className="space-y-2">
                                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                                    {ev.meetingNumber
                                      ? `ครั้งที่ ${ev.meetingNumber} — `
                                      : ""}
                                    {ev.title}
                                  </h3>
                                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                                    {ev.meetingLocation && (
                                      <span className="inline-flex items-center gap-1">
                                        <MapPin className="w-3.5 h-3.5 text-amber-600" />
                                        {ev.meetingLocation}
                                      </span>
                                    )}
                                    {typeof ev.meetingAgendaCount === "number" && (
                                      <span className="inline-flex items-center gap-1 font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                                        {ev.meetingAgendaCount} วาระการประชุม
                                      </span>
                                    )}
                                  </div>
                                  {ev.description && (
                                    <p className="text-xs sm:text-sm text-slate-600 bg-amber-50/50 border border-amber-100 rounded-xl p-3 whitespace-pre-wrap line-clamp-4">
                                      {ev.description}
                                    </p>
                                  )}
                                </div>
                              ) : ev.fileUrl ? (
                                /* Media / File Preview Card (with Lightbox Popup!) */
                                <div className="space-y-2">
                                  <div className="max-w-xl">
                                    <MediaPreviewCard
                                      fileName={ev.fileName || ev.title}
                                      fileUrl={ev.fileUrl}
                                      fileType={
                                        ev.fileType ||
                                        "application/octet-stream"
                                      }
                                      attachments={ev.attachments}
                                      note={ev.description}
                                      uploadedBy={ev.actorName}
                                      createdAt={ev.timestamp}
                                      defaultExpanded={true}
                                    />
                                  </div>
                                </div>
                              ) : (
                                /* LINE Text Report */
                                <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed bg-slate-50/80 border border-slate-100 rounded-xl px-3.5 py-2.5">
                                  {ev.description || ev.title}
                                </div>
                              )}
                            </article>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Anchor Marker */}
            <div className="flex items-center gap-3 mt-8 pl-1 sm:pl-[7.25rem]">
              <div className="w-8 h-8 rounded-full bg-slate-200 border-2 border-slate-400 flex items-center justify-center shrink-0 z-10">
                <div className="w-2.5 h-2.5 rounded-full bg-slate-500" />
              </div>
              <div className="text-xs font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-3 py-1 rounded-full">
                {newestFirst
                  ? "จุดเริ่มต้นของไทม์ไลน์ (รายการที่เก่าที่สุด)"
                  : "สิ้นสุดไทม์ไลน์ (รายการล่าสุด)"}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
