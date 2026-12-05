"use client";

import React, { useState, useMemo } from "react";
import {
  CheckCircle2,
  CircleDashed,
  Clock,
  ShieldCheck,
  XCircle,
  Trophy,
  Paperclip,
  Filter,
  Search,
  Crown,
  Users,
} from "lucide-react";
import { CommitteeItem, PersonItem, TaskItem } from "@/types/project";
import { STATUS_LABELS, TaskStatus } from "@/lib/scoring";
import ThaiDateTimePicker, {
  formatThaiDateTimeBE,
} from "@/components/ThaiDateTimePicker";

interface DashboardSummaryProps {
  overallProgress: number;
  statusCounts: Record<TaskStatus, number>;
  committees: CommitteeItem[];
  people: PersonItem[];
  canEdit?: boolean;
  onSelectCommittee: (committeeId: string) => void;
  onSelectTask: (task: TaskItem) => void;
  onUpdateDueDate: (taskId: string, newDueDateIso: string) => Promise<void>;
}

const STATUS_CARDS: {
  key: TaskStatus;
  icon: React.ReactNode;
  badgeClass: string;
  borderClass: string;
}[] = [
  {
    key: "NOT_STARTED",
    icon: <CircleDashed className="w-5 h-5 text-slate-500" />,
    badgeClass: "bg-slate-100 text-slate-700",
    borderClass: "border-slate-200",
  },
  {
    key: "IN_PROGRESS",
    icon: <Clock className="w-5 h-5 text-blue-600" />,
    badgeClass: "bg-blue-50 text-blue-700",
    borderClass: "border-blue-200",
  },
  {
    key: "COMPLETED",
    icon: <CheckCircle2 className="w-5 h-5 text-emerald-600" />,
    badgeClass: "bg-emerald-50 text-emerald-700",
    borderClass: "border-emerald-200",
  },
  {
    key: "VERIFIED",
    icon: <ShieldCheck className="w-5 h-5 text-purple-600" />,
    badgeClass: "bg-purple-50 text-purple-700",
    borderClass: "border-purple-200",
  },
  {
    key: "CANCELLED",
    icon: <XCircle className="w-5 h-5 text-rose-500" />,
    badgeClass: "bg-rose-50 text-rose-700",
    borderClass: "border-rose-200",
  },
];

export default function DashboardSummary({
  overallProgress,
  statusCounts,
  committees,
  people,
  canEdit = false,
  onSelectCommittee,
  onSelectTask,
  onUpdateDueDate,
}: DashboardSummaryProps) {
  const [tableCommitteeFilter, setTableCommitteeFilter] = useState<string>("ALL");
  const [tablePersonFilter, setTablePersonFilter] = useState<string>("ALL");
  const [tableSearch, setTableSearch] = useState<string>("");

  const totalTasks = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  const filteredRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return committees
      .filter(
        (c) => tableCommitteeFilter === "ALL" || c.id === tableCommitteeFilter
      )
      .flatMap((c) =>
        c.tasks
          .filter((t) => {
            const matchPerson =
              tablePersonFilter === "ALL" ||
              (t.assignments ?? []).some(
                (a) => a.personId === tablePersonFilter
              );
            const matchSearch =
              !q ||
              t.id.toLowerCase().includes(q) ||
              t.title.toLowerCase().includes(q) ||
              t.department.toLowerCase().includes(q) ||
              (t.assignments ?? []).some((a) =>
                a.person.fullName.toLowerCase().includes(q)
              );
            return matchPerson && matchSearch;
          })
          .map((task) => ({ committee: c, task }))
      );
  }, [committees, tableCommitteeFilter, tablePersonFilter, tableSearch]);

  return (
    <div className="space-y-6">
      {/* Hero Overall Progress */}
      <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-teal-700 rounded-2xl p-6 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 bg-white/15 px-3 py-1 rounded-full text-xs font-medium">
              <Trophy className="w-3.5 h-3.5 text-amber-300" />
              Weighted Milestone Tracking • 4 คณะทำงาน {totalTasks} ภารกิจ
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              ความคืบหน้าภาพรวมโครงการ พญาไพรเกมส์ 2027
            </h2>
            <p className="text-blue-100 text-sm">
              คำนวณอัตโนมัติจากค่าน้ำหนัก 3 ระดับ (ขั้นตอนย่อย → ภารกิจ → คณะทำงาน → โครงการรวม)
            </p>
          </div>

          <div className="flex items-end gap-2 bg-white/10 backdrop-blur-sm px-5 py-3 rounded-xl border border-white/15 shrink-0">
            <span className="text-4xl font-extrabold tabular-nums">
              {overallProgress.toFixed(1)}%
            </span>
            <span className="text-xs text-blue-100 pb-1.5">/ 100%</span>
          </div>
        </div>

        <div className="mt-5">
          <div className="w-full h-3.5 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-300 via-emerald-300 to-emerald-400 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, overallProgress))}%` }}
            />
          </div>
        </div>
      </div>

      {/* 5 Status Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {STATUS_CARDS.map((card) => (
          <div
            key={card.key}
            className={`bg-white rounded-xl p-4 border ${card.borderClass} shadow-sm flex flex-col justify-between`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">
                {STATUS_LABELS[card.key]}
              </span>
              {card.icon}
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {statusCounts[card.key] ?? 0}
              </span>
              <span className="text-xs text-slate-400">ภารกิจ</span>
            </div>
          </div>
        ))}
      </div>

      {/* 4 Committee Progress Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold text-slate-800">
            ความคืบหน้าแยกตาม 4 คณะทำงานหลัก
          </h3>
          <span className="text-xs text-slate-500">
            คลิกที่คณะเพื่อกรองดูใน Kanban Board
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {committees.map((c) => {
            const activeCount = c.tasks.filter((t) => t.status !== "CANCELLED").length;
            const doneCount = c.tasks.filter(
              (t) => t.status === "COMPLETED" || t.status === "VERIFIED"
            ).length;
            const contribution = ((c.progress * c.weight) / 100).toFixed(2);

            return (
              <div
                key={c.id}
                onClick={() => onSelectCommittee(c.id)}
                className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm hover:border-blue-400 hover:shadow transition cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    <div>
                      <span className="text-xs font-mono font-semibold text-slate-400">
                        {c.id} • น้ำหนักโครงการ {c.weight}%
                      </span>
                      <h4 className="text-base font-bold text-slate-800">
                        {c.name}
                      </h4>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className="text-xl font-extrabold tabular-nums"
                      style={{ color: c.color }}
                    >
                      {c.progress.toFixed(1)}%
                    </div>
                    <div className="text-[11px] text-slate-400">
                      ส่งผลรวม +{contribution}%
                    </div>
                  </div>
                </div>

                <div className="mt-3 w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.max(0, c.progress))}%`,
                      backgroundColor: c.color,
                    }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    เสร็จแล้ว <strong className="text-slate-700">{doneCount}</strong> /{" "}
                    {activeCount} ภารกิจ
                  </span>
                  <span className="text-blue-600 font-medium">
                    ดูบน Kanban →
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detailed Task Table by Committee */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-800">
                ตารางติดตามภารกิจ ({filteredRows.length} / {totalTasks} ภารกิจ)
              </h3>
              <p className="text-xs text-slate-500">
                คลิกที่วันที่เพื่อแก้ไขเดดไลน์ (พ.ศ.) หรือคลิกที่แถวเพื่อบันทึกคะแนนรายจุดและแนบหลักฐาน
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <select
                value={tablePersonFilter}
                onChange={(e) => setTablePersonFilter(e.target.value)}
                className="text-xs sm:text-sm rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-full sm:max-w-[230px]"
              >
                <option value="ALL">ผู้รับผิดชอบทุกคน ({people.length} คน)</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName}
                  </option>
                ))}
              </select>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="ค้นหารหัส, ชื่องาน, ชื่อครู..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Committee Category Filter Pills */}
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 mr-1">
              <Filter className="w-3.5 h-3.5" />
              หมวดหมู่กลุ่มงาน:
            </span>
            <button
              type="button"
              onClick={() => setTableCommitteeFilter("ALL")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                tableCommitteeFilter === "ALL"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              ทั้งหมด ({totalTasks})
            </button>
            {committees.map((c) => {
              const active = tableCommitteeFilter === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setTableCommitteeFilter(c.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 ${
                    active
                      ? "text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                  style={active ? { backgroundColor: c.color } : undefined}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: active ? "#ffffff" : c.color }}
                  />
                  <span>{c.name}</span>
                  <span className="opacity-80">({c.tasks.length})</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">รหัส</th>
                <th className="px-4 py-3 font-semibold">ภารกิจ</th>
                <th className="px-4 py-3 font-semibold">ฝ่ายรับผิดชอบ</th>
                <th className="px-4 py-3 font-semibold text-right">น้ำหนักในคณะ</th>
                <th className="px-4 py-3 font-semibold">เดดไลน์ (พ.ศ.)</th>
                <th className="px-4 py-3 font-semibold">บันทึกล่าสุด</th>
                <th className="px-4 py-3 font-semibold">ความคืบหน้า</th>
                <th className="px-4 py-3 font-semibold">สถานะ</th>
                <th className="px-4 py-3 font-semibold text-center">หลักฐาน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    ไม่พบภารกิจที่ตรงกับเงื่อนไขการกรอง
                  </td>
                </tr>
              ) : (
                filteredRows.map(({ committee: c, task }) => (
                  <tr
                    key={task.id}
                    onClick={() => onSelectTask(task)}
                    className="hover:bg-blue-50/50 cursor-pointer transition"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-blue-700 whitespace-nowrap">
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-2"
                        style={{ backgroundColor: c.color }}
                      />
                      {task.id}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800 min-w-[260px]">
                      <div>{task.title}</div>
                      {(() => {
                        const heads = (task.assignments ?? []).filter(
                          (a) => a.assignmentType === "COMMITTEE_HEAD"
                        );
                        const teachers = (task.assignments ?? []).filter(
                          (a) => a.assignmentType === "TEACHER"
                        );
                        return (
                          <div className="mt-1.5 space-y-1 text-[11px] font-normal">
                            {heads.length > 0 && (
                              <div className="flex items-start gap-1 text-purple-700">
                                <Crown className="w-3 h-3 mt-0.5 shrink-0" />
                                <span>
                                  <strong className="font-semibold">หัวหน้าคณะฯ:</strong>{" "}
                                  {heads.slice(0, 3).map((h) => h.person.fullName).join(", ")}
                                  {heads.length > 3 ? ` +${heads.length - 3} คน` : ""}
                                </span>
                              </div>
                            )}
                            {teachers.length > 0 && (
                              <div className="flex items-start gap-1 text-blue-700">
                                <Users className="w-3 h-3 mt-0.5 shrink-0" />
                                <span>
                                  <strong className="font-semibold">ครูผู้รับผิดชอบ:</strong>{" "}
                                  {teachers.slice(0, 3).map((t) => t.person.fullName).join(", ")}
                                  {teachers.length > 3 ? ` +${teachers.length - 3} คน` : ""}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-xs">
                      {task.department}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-600 tabular-nums">
                      {task.weightInCommittee}%
                    </td>
                    <td
                      className="px-3 py-2 whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ThaiDateTimePicker
                        compact
                        disabled={!canEdit}
                        value={task.dueDate}
                        onChange={(iso) => onUpdateDueDate(task.id, iso)}
                      />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      {task.lastRecordedAt ? (
                        <span className="inline-flex items-center gap-1 text-slate-600 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          {formatThaiDateTimeBE(task.lastRecordedAt)}
                        </span>
                      ) : (
                        <span className="text-slate-400">ยังไม่เคยบันทึก</span>
                      )}
                    </td>
                    <td className="px-4 py-3 min-w-[140px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${task.progress}%`,
                              backgroundColor: c.color,
                            }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-slate-700 tabular-nums w-10 text-right">
                          {task.progress}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          task.status === "NOT_STARTED"
                            ? "bg-slate-100 text-slate-700"
                            : task.status === "IN_PROGRESS"
                            ? "bg-blue-100 text-blue-800"
                            : task.status === "COMPLETED"
                            ? "bg-emerald-100 text-emerald-800"
                            : task.status === "VERIFIED"
                            ? "bg-purple-100 text-purple-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {STATUS_LABELS[task.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Paperclip className="w-3.5 h-3.5" />
                        {task.evidences.length}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
