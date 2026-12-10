"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Kanban,
  Search,
  Plus,
  RefreshCw,
  Trophy,
  Filter,
  MessageSquare,
  Globe,
  Users,
  LogIn,
  UserCheck,
  FileText,
  Clock,
  Lock,
  ShieldAlert,
  MapPin,
  Presentation,
} from "lucide-react";
import DashboardSummary from "@/components/DashboardSummary";
import KanbanBoard from "@/components/KanbanBoard";
import LineReportPanel from "@/components/LineReportPanel";
import TeamManagementPanel from "@/components/TeamManagementPanel";
import MeetingMinutesPanel from "@/components/MeetingMinutesPanel";
import TaskDetailModal from "@/components/TaskDetailModal";
import AddTaskModal from "@/components/AddTaskModal";
import AuthProfileModal from "@/components/AuthProfileModal";
import { PersonItem, ProjectSummaryResponse, TaskItem } from "@/types/project";
import { TaskStatus } from "@/lib/scoring";

export default function HomePage() {
  const [data, setData] = useState<ProjectSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [view, setView] = useState<
    "dashboard" | "kanban" | "line" | "meetings" | "team"
  >("dashboard");
  const [selectedCommitteeId, setSelectedCommitteeId] = useState<string>("ALL");
  const [selectedPersonId, setSelectedPersonId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [currentUser, setCurrentUser] = useState<PersonItem | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const isAdmin = currentUser?.role === "ADMIN";
  const canEdit =
    currentUser?.role === "ADMIN" || currentUser?.role === "HEAD";

  const fetchProjectData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);

    try {
      const res = await fetch("/api/tasks", { cache: "no-store" });
      if (res.ok) {
        const json: ProjectSummaryResponse = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchProjectData();
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((json) => setCurrentUser(json.user ?? null))
      .catch(() => {});
  }, [fetchProjectData]);

  const handleStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    const res = await fetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (res.ok) {
      await fetchProjectData(true);
    }
  };

  const handleUpdateDueDate = async (taskId: string, newDueDateIso: string) => {
    const res = await fetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dueDate: newDueDateIso }),
    });
    if (res.ok) {
      await fetchProjectData(true);
    }
  };

  const filteredTasks = useMemo(() => {
    if (!data) return [];
    return data.tasks.filter((t) => {
      const matchCommittee =
        selectedCommitteeId === "ALL" || t.committeeId === selectedCommitteeId;
      const matchPerson =
        selectedPersonId === "ALL" ||
        (t.assignments ?? []).some((a) => a.personId === selectedPersonId);
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        t.id.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        (t.assignments ?? []).some((a) =>
          a.person.fullName.toLowerCase().includes(q)
        );
      return matchCommittee && matchPerson && matchSearch;
    });
  }, [data, selectedCommitteeId, selectedPersonId, searchQuery]);

  const selectedTask: TaskItem | null = useMemo(() => {
    if (!data || !selectedTaskId) return null;
    return data.tasks.find((t) => t.id === selectedTaskId) ?? null;
  }, [data, selectedTaskId]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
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
                ระบบติดตามโครงการกีฬา 329 พญาไพรเกมส์ 2027
              </h1>
              <p className="text-xs text-slate-500">
                กีฬาชาวจีนยูนนานต้านภัยยาเสพติด • Weighted Milestone & Kanban
              </p>
            </div>
          </div>

          {/* Navigation & Actions */}
          <div className="flex items-center gap-2">
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                onClick={() => setView("dashboard")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                  view === "dashboard"
                    ? "bg-white text-blue-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                แดชบอร์ด
              </button>
              <button
                onClick={() => setView("kanban")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                  view === "kanban"
                    ? "bg-white text-blue-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Kanban className="w-4 h-4" />
                คัมบังบอร์ด
              </button>
              <button
                onClick={() => setView("line")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                  view === "line"
                    ? "bg-white text-emerald-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                LINE รายวัน
              </button>
              <button
                onClick={() => setView("meetings")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                  view === "meetings"
                    ? "bg-white text-amber-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FileText className="w-4 h-4" />
                <span className="hidden sm:inline">บันทึกการประชุม</span>
                <span className="sm:hidden">ประชุม</span>
              </button>
              <button
                onClick={() => setView("team")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                  view === "team"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                title={
                  isAdmin
                    ? "จัดการบัญชีทีมงาน สิทธิ์การใช้งาน และผูกชื่อ LINE"
                    : "หน้าจัดการระบบ (เฉพาะผู้ดูแลระบบ Admin เท่านั้น)"
                }
              >
                <Users className="w-4 h-4" />
                <span className="hidden sm:inline">ทีมงาน &amp; ผูก LINE</span>
                <span className="sm:hidden">ทีมงาน</span>
                {!isAdmin && <Lock className="w-3 h-3 text-slate-400" />}
              </button>
            </div>

            <Link
              href="/ai-summary"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 text-xs sm:text-sm font-semibold hover:bg-indigo-100 transition"
              title="สรุปผลการดำเนินงานด้วย AI รูปแบบ Canvas 2D และเส้นทาง Google Earth"
            >
              <Presentation className="w-4 h-4" />
              <span className="hidden lg:inline">สรุป Canvas AI</span>
            </Link>

            <Link
              href="/map"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs sm:text-sm font-semibold hover:bg-amber-100 transition"
              title="เปิดแผนที่พิกัดจุดแข่งขัน ที่พัก เวทีกลาง และจุดจอดรถ"
            >
              <MapPin className="w-4 h-4" />
              <span className="hidden lg:inline">แผนที่พิกัด</span>
            </Link>

            <Link
              href="/timeline"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-800 text-xs sm:text-sm font-semibold hover:bg-blue-100 transition"
              title="เปิดหน้าไทม์ไลน์การทำงานแบบเรียงลำดับเวลา"
            >
              <Clock className="w-4 h-4" />
              <span className="hidden lg:inline">ไทม์ไลน์</span>
            </Link>

            <Link
              href="/readiness"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs sm:text-sm font-semibold hover:bg-emerald-100 transition"
              title="เปิดหน้าแสดงความพร้อมการเตรียมงานจาก LINE"
            >
              <Globe className="w-4 h-4" />
              <span className="hidden lg:inline">หน้าความพร้อม</span>
            </Link>

            <button
              onClick={() => setShowAuthModal(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition ${
                currentUser
                  ? "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
              title={
                currentUser
                  ? `${currentUser.fullName} (คลิกเพื่อผูกชื่อ LINE / เปลี่ยนรหัสผ่าน)`
                  : "เข้าสู่ระบบทีมงาน"
              }
            >
              {currentUser ? (
                <>
                  <UserCheck className="w-4 h-4 text-indigo-600" />
                  <span className="hidden md:inline max-w-[120px] truncate">
                    {currentUser.fullName.replace(/^(นาย|นางสาว|นาง|ว่าที่\s*ร\.ต\.หญิง)\s*/, "")}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span className="hidden md:inline">เข้าสู่ระบบ</span>
                </>
              )}
            </button>

            {canEdit && (
              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 shadow-xs transition"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">เพิ่มภารกิจ</span>
              </button>
            )}

            <button
              onClick={() => fetchProjectData(true)}
              disabled={refreshing}
              className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing ? "animate-spin text-blue-600" : ""}`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex-1">
        {loading || !data ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-500 gap-3">
            <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
            <p className="text-sm font-medium">กำลังโหลดข้อมูลโครงการ 45 ภารกิจ...</p>
          </div>
        ) : view === "dashboard" ? (
          <DashboardSummary
            overallProgress={data.overallProgress}
            statusCounts={data.statusCounts}
            committees={data.committees}
            people={data.people ?? []}
            canEdit={canEdit}
            onSelectCommittee={(cid) => {
              setSelectedCommitteeId(cid);
              setView("kanban");
            }}
            onSelectTask={(task) => setSelectedTaskId(task.id)}
            onUpdateDueDate={handleUpdateDueDate}
          />
        ) : view === "line" ? (
          <LineReportPanel
            allTasks={data.tasks}
            people={data.people ?? []}
            canEdit={canEdit}
            onOpenTask={(taskId) => setSelectedTaskId(taskId)}
            onProjectUpdated={() => fetchProjectData(true)}
          />
        ) : view === "meetings" ? (
          <MeetingMinutesPanel
            allTasks={data.tasks}
            canEdit={canEdit}
            onOpenTask={(taskId) => setSelectedTaskId(taskId)}
          />
        ) : view === "team" ? (
          isAdmin ? (
            <TeamManagementPanel
              isAdmin={isAdmin}
              onUpdated={() => fetchProjectData(true)}
            />
          ) : (
            <div className="max-w-xl mx-auto my-12 bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-slate-900">
                  ไม่สามารถเข้าหน้าจัดการระบบได้
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  หน้าจัดการบัญชีผู้ใช้ สิทธิ์การเข้าถึง และการผูกชื่อ LINE
                  สงวนสิทธิ์เฉพาะ <strong>ผู้ดูแลระบบ (Admin)</strong> เท่านั้น
                  บุคคลทั่วไปสามารถดูข้อมูลในเมนูอื่น ๆ ได้ทั้งหมดแบบอ่านอย่างเดียว
                </p>
              </div>
              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setView("dashboard")}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50 transition"
                >
                  กลับหน้าแดชบอร์ด
                </button>
                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-700 transition shadow-xs"
                >
                  <LogIn className="w-4 h-4" />
                  เข้าสู่ระบบผู้ดูแล
                </button>
              </div>
            </div>
          )
        ) : (
          <div className="space-y-4">
            {/* Kanban Filter Bar */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 mr-1">
                  <Filter className="w-3.5 h-3.5" />
                  คณะทำงาน:
                </span>
                <button
                  onClick={() => setSelectedCommitteeId("ALL")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    selectedCommitteeId === "ALL"
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  ทั้งหมด ({data.tasks.length})
                </button>
                {data.committees.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCommitteeId(c.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 ${
                      selectedCommitteeId === c.id
                        ? "text-white shadow-xs"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                    style={
                      selectedCommitteeId === c.id
                        ? { backgroundColor: c.color }
                        : undefined
                    }
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{
                        backgroundColor:
                          selectedCommitteeId === c.id ? "#ffffff" : c.color,
                      }}
                    />
                    {c.id}: {c.name.replace("คณะ", "")} ({c.progress.toFixed(0)}%)
                  </button>
                ))}
              </div>

              {/* Person Filter & Search Input */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto">
                <select
                  value={selectedPersonId}
                  onChange={(e) => setSelectedPersonId(e.target.value)}
                  className="text-xs sm:text-sm rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:max-w-[210px]"
                >
                  <option value="ALL">ผู้รับผิดชอบทุกคน</option>
                  {(data.people ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName}
                    </option>
                  ))}
                </select>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหารหัส, ชื่องาน, ชื่อครู..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            <KanbanBoard
              tasks={filteredTasks}
              canEdit={canEdit}
              onStatusChange={handleStatusChange}
              onSelectTask={(task) => setSelectedTaskId(task.id)}
            />
          </div>
        )}
      </main>

      {/* Modals */}
      <TaskDetailModal
        task={selectedTask}
        people={data?.people ?? []}
        canEdit={canEdit}
        onClose={() => setSelectedTaskId(null)}
        onUpdated={() => fetchProjectData(true)}
      />

      {data && (
        <AddTaskModal
          open={showAddModal}
          committees={data.committees}
          onClose={() => setShowAddModal(false)}
          onCreated={() => fetchProjectData(true)}
        />
      )}

      <AuthProfileModal
        open={showAuthModal}
        currentUser={currentUser}
        onClose={() => setShowAuthModal(false)}
        onAuthChange={(u) => {
          setCurrentUser(u);
          fetchProjectData(true);
        }}
      />
    </div>
  );
}
