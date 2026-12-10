"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  Map as MapIcon,
  ArrowLeft,
  RefreshCw,
  Clock,
  Globe,
  LogIn,
  UserCheck,
  Presentation,
} from "lucide-react";
import AuthProfileModal from "@/components/AuthProfileModal";
import { MapLocationDTO } from "@/lib/map-locations";
import { PersonItem } from "@/types/project";
import type {
  MapTaskOption,
  TimelinePhotoOption,
} from "@/components/OpenMapBoard";

const OpenMapBoard = dynamic(() => import("@/components/OpenMapBoard"), {
  ssr: false,
  loading: () => (
    <div className="bg-white rounded-2xl border border-slate-200 h-[680px] flex flex-col items-center justify-center gap-3 text-slate-500">
      <RefreshCw className="w-7 h-7 animate-spin text-blue-600" />
      <span className="text-sm font-medium">กำลังโหลดแผนที่ Open Map...</span>
    </div>
  ),
});

interface MapApiResponse {
  locations: MapLocationDTO[];
  tasks: MapTaskOption[];
  timelinePhotos: TimelinePhotoOption[];
}

function MapPageContent() {
  const searchParams = useSearchParams();
  const initialLocId = searchParams.get("loc");

  const [data, setData] = useState<MapApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<PersonItem | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const isAdmin = currentUser?.role === "ADMIN";

  const fetchMapData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/map-locations", { cache: "no-store" });
      if (res.ok) {
        const json: MapApiResponse = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMapData();
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((json) => setCurrentUser(json.user ?? null))
      .catch(() => {});
  }, [fetchMapData]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-[500] bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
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
                <MapIcon className="w-5 h-5 text-emerald-600 shrink-0" />
                แผนที่พิกัดจุดแข่งขันและสิ่งอำนวยความสะดวก • พญาไพรเกมส์ 2027
              </h1>
              <p className="text-xs text-slate-500">
                สนามกีฬา ที่พักนักกีฬา เวทีกลาง จุดจอดรถ กองอำนวยการ พร้อมสถานะความพร้อม (แดง / เหลือง / เขียว) และแกลเลอรีภาพ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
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
                  <span className="hidden md:inline max-w-[110px] truncate">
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
              onClick={fetchMapData}
              className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              title="รีเฟรชข้อมูลแผนที่"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <Link
              href="/ai-summary"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 text-xs sm:text-sm font-semibold hover:bg-indigo-100 transition"
            >
              <Presentation className="w-4 h-4" />
              <span className="hidden sm:inline">สรุป Canvas AI</span>
            </Link>

            <Link
              href="/timeline"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-800 text-xs sm:text-sm font-semibold hover:bg-blue-100 transition"
            >
              <Clock className="w-4 h-4" />
              <span className="hidden sm:inline">ไทม์ไลน์</span>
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              กลับหน้าหลัก
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 flex-1">
        {loading && !data ? (
          <div className="py-24 text-center text-slate-500 flex flex-col items-center gap-3">
            <RefreshCw className="w-8 h-8 animate-spin text-emerald-600" />
            <p className="text-sm font-medium">กำลังโหลดข้อมูลพิกัดแผนที่...</p>
          </div>
        ) : (
          <OpenMapBoard
            locations={data?.locations ?? []}
            tasks={data?.tasks ?? []}
            timelinePhotos={data?.timelinePhotos ?? []}
            isAdmin={isAdmin}
            initialLocationId={initialLocId}
            onChanged={fetchMapData}
          />
        )}
      </main>

      <AuthProfileModal
        open={showAuthModal}
        currentUser={currentUser}
        onClose={() => setShowAuthModal(false)}
        onAuthChange={(u) => {
          setCurrentUser(u);
          fetchMapData();
        }}
      />
    </div>
  );
}

export default function MapPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 text-sm">
          กำลังโหลดแผนที่ Open Map...
        </div>
      }
    >
      <MapPageContent />
    </Suspense>
  );
}
