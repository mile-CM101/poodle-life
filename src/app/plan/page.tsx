"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  Calendar as CalendarIcon,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Feather,
  Flame,
  Heart,
  HeartHandshake,
  PencilLine,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  Users,
  Utensils,
  X,
} from "lucide-react";
import { EndOfLifePlanTab } from "@/components/EndOfLifePlanTab";
import { PoodleAvatar } from "@/components/PoodleAvatar";
import { QualityTrendPanel } from "@/components/QualityTrendPanel";
import { useAppState } from "@/context/AppContext";
import {
  buildGoogleCalendarUrl,
  CalendarSyncEvent,
  downloadEventsIcs,
  downloadReminderIcs,
  getLifeStageInfo,
} from "@/lib/careCalc";
import { ReminderCategory, ReminderScope } from "@/types/poodle";

type PlanTab = "diet" | "reminders" | "calendar" | "quality" | "endOfLife";

interface UnifiedCalendarEntry extends CalendarSyncEvent {
  kind: "reminder" | "record";
  category: string;
  completed?: boolean;
  scope?: ReminderScope;
  dateKey: string; // YYYY-MM-DD
}

function toDateKey(input: string): string {
  return input.replaceAll("/", "-").slice(0, 10);
}

function PlanContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");

  const [tab, setTab] = useState<PlanTab>(
    initialTab === "reminders" ||
      initialTab === "calendar" ||
      initialTab === "quality" ||
      initialTab === "endOfLife"
      ? initialTab
      : "diet"
  );

  useEffect(() => {
    if (
      initialTab === "diet" ||
      initialTab === "reminders" ||
      initialTab === "calendar" ||
      initialTab === "quality" ||
      initialTab === "endOfLife"
    ) {
      setTab(initialTab);
    }
  }, [initialTab]);

  const {
    state,
    activePet,
    toggleWeeklyTask,
    addWeeklyTask,
    resetWeeklyTasks,
    addReminder,
    toggleReminder,
    deleteReminder,
    saveAdvanceCareNote,
    addQualityCheckIn,
  } = useAppState();

  const lifeStage = useMemo(() => getLifeStageInfo(activePet), [activePet]);

  const petTasks = useMemo(
    () => state.weeklyTasks.filter((t) => t.petId === activePet.id),
    [state.weeklyTasks, activePet.id]
  );

  const completedTasks = petTasks.filter((t) => t.completed).length;

  const petReminders = useMemo(
    () => state.reminders.filter((r) => r.petId === activePet.id),
    [state.reminders, activePet.id]
  );

  const petRecords = useMemo(
    () => state.records.filter((r) => r.petId === activePet.id),
    [state.records, activePet.id]
  );

  const currentAdvanceNote = useMemo(
    () =>
      state.advanceCareNotes.find((n) => n.petId === activePet.id) ?? {
        petId: activePet.id,
        updatedAt: "",
        medicalPreference: "",
        comfortCarePlan: "",
        emergencyHospital: "",
        loveLetter: "",
      },
    [state.advanceCareNotes, activePet.id]
  );

  const petQualityLogs = useMemo(
    () => state.qualityCheckIns.filter((q) => q.petId === activePet.id),
    [state.qualityCheckIns, activePet.id]
  );

  // --- Calendar state ---
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(
      today.getDate()
    )}`;
  }, [today]);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0-indexed
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [calendarFilter, setCalendarFilter] = useState<
    "date" | "reminder" | "record"
  >("date");

  const allCalendarEntries = useMemo<UnifiedCalendarEntry[]>(() => {
    const entries: UnifiedCalendarEntry[] = [];
    for (const r of petReminders) {
      if (!r.dueDate) continue;
      const dateKey = toDateKey(r.dueDate);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
      entries.push({
        id: r.id,
        kind: "reminder",
        title: r.title,
        date: dateKey,
        dateKey,
        time: r.time || "09:00",
        category: r.category,
        scope: r.scope === "all" ? "all" : "me",
        completed: r.completed,
        details: `類別：${r.category}\n對象：${
          r.scope === "all" ? "大家" : "我"
        }\n備註：${r.dueText}`,
      });
    }
    for (const rec of petRecords) {
      const dateKey = toDateKey(rec.date);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
      entries.push({
        id: rec.id,
        kind: "record",
        title: `就診：${rec.title}`,
        date: dateKey,
        dateKey,
        time: "10:00",
        category: rec.category,
        details: `醫院：${rec.hospital}\n診斷：${rec.diagnosis}\n用藥：${rec.medication}`,
      });
    }
    return entries;
  }, [petReminders, petRecords]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, UnifiedCalendarEntry[]>();
    for (const ev of allCalendarEntries) {
      const list = map.get(ev.dateKey) ?? [];
      list.push(ev);
      map.set(ev.dateKey, list);
    }
    return map;
  }, [allCalendarEntries]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay(); // 0 = Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const pad = (n: number) => String(n).padStart(2, "0");
    const cells: Array<{ day: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ day: null, dateKey: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        dateKey: `${viewYear}-${pad(viewMonth + 1)}-${pad(d)}`,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthKeyPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;

  const monthEntries = useMemo(
    () => allCalendarEntries.filter((e) => e.dateKey.startsWith(monthKeyPrefix)),
    [allCalendarEntries, monthKeyPrefix]
  );

  const selectedDayEntries = useMemo(
    () => entriesByDate.get(selectedDateKey) ?? [],
    [entriesByDate, selectedDateKey]
  );

  const allReminderEntries = useMemo(
    () =>
      allCalendarEntries
        .filter((e) => e.kind === "reminder")
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [allCalendarEntries]
  );

  const allRecordEntries = useMemo(
    () =>
      allCalendarEntries
        .filter((e) => e.kind === "record")
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [allCalendarEntries]
  );

  const displayedCalendarEntries = useMemo(() => {
    if (calendarFilter === "reminder") return allReminderEntries;
    if (calendarFilter === "record") return allRecordEntries;
    return selectedDayEntries;
  }, [
    calendarFilter,
    allReminderEntries,
    allRecordEntries,
    selectedDayEntries,
  ]);

  const handleJumpToEntryDate = (dateKey: string) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      const [y, m] = dateKey.split("-").map(Number);
      setViewYear(y);
      setViewMonth(m - 1);
      setSelectedDateKey(dateKey);
      setCalendarFilter("date");
    }
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDateKey(todayKey);
  };

  // Add weekly task state
  const [newTaskText, setNewTaskText] = useState("");
  const [showAddTask, setShowAddTask] = useState(false);

  // Add reminder modal (shared by Reminders tab and Calendar tab)
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [remTitle, setRemTitle] = useState("");
  const [remCategory, setRemCategory] = useState<ReminderCategory>("用藥");
  const [remScope, setRemScope] = useState<ReminderScope>("me");
  const [remDueText, setRemDueText] = useState("");
  const [remDueDate, setRemDueDate] = useState(todayKey);
  const [remTime, setRemTime] = useState("09:00");

  // Advance care modal
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [advMedical, setAdvMedical] = useState(
    currentAdvanceNote.medicalPreference
  );
  const [advComfort, setAdvComfort] = useState(
    currentAdvanceNote.comfortCarePlan
  );
  const [advHospital, setAdvHospital] = useState(
    currentAdvanceNote.emergencyHospital
  );
  const [advLetter, setAdvLetter] = useState(currentAdvanceNote.loveLetter);

  // Quality check-in state
  const [qcAppetite, setQcAppetite] = useState(5);
  const [qcEnergy, setQcEnergy] = useState(4);
  const [qcComfort, setQcComfort] = useState(5);
  const [qcMobility, setQcMobility] = useState(5);
  const [qcHappiness, setQcHappiness] = useState(5);
  const [qcNote, setQcNote] = useState("");

  const openAdvanceModal = () => {
    setAdvMedical(currentAdvanceNote.medicalPreference);
    setAdvComfort(currentAdvanceNote.comfortCarePlan);
    setAdvHospital(currentAdvanceNote.emergencyHospital);
    setAdvLetter(currentAdvanceNote.loveLetter);
    setShowAdvanceModal(true);
  };

  const openReminderModalForDate = (dateKey: string) => {
    setRemDueDate(dateKey);
    setRemTitle("");
    setRemDueText("");
    setRemTime("09:00");
    setRemScope("me");
    setShowReminderModal(true);
  };

  const handleSaveAdvance = (e: React.FormEvent) => {
    e.preventDefault();
    saveAdvanceCareNote({
      medicalPreference: advMedical.trim(),
      comfortCarePlan: advComfort.trim(),
      emergencyHospital: advHospital.trim(),
      loveLetter: advLetter.trim(),
    });
    setShowAdvanceModal(false);
  };

  const handleCreateReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) return;
    addReminder({
      title: remTitle.trim(),
      category: remCategory,
      scope: remScope,
      dueText: remDueText.trim() || "照護排程提醒",
      dueDate: remDueDate || undefined,
      time: remTime || "09:00",
      completed: false,
    });
    setRemTitle("");
    setRemDueText("");
    setShowReminderModal(false);
  };

  const handleCreateQuality = (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date();
    const dateStr = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(
      2,
      "0"
    )}/${String(now.getDate()).padStart(2, "0")}`;
    addQualityCheckIn({
      date: dateStr,
      appetite: qcAppetite,
      energy: qcEnergy,
      comfort: qcComfort,
      mobility: qcMobility,
      happiness: qcHappiness,
      note: qcNote.trim(),
    });
    setQcNote("");
  };

  return (
    <div className="px-4 pt-5 pb-6">
      {/* Header */}
      <header className="mb-4 flex items-center justify-between">
        <Link
          href="/"
          aria-label="返回首頁"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EFE3D4] bg-white text-[#5C3A21] hover:bg-[#FAF3EA]"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-lg font-bold text-[#4A2E1A]">照護計畫</h1>
        <div className="w-9" />
      </header>

      {/* Top 5 Segmented Tabs: 飲食 | 提醒 | 日曆 | 生活品質 | 臨終計畫 */}
      <div className="no-print mb-4 flex items-center gap-1 overflow-x-auto rounded-2xl border border-[#EFE3D4] bg-[#FBF2E6] p-1">
        <button
          type="button"
          onClick={() => setTab("diet")}
          className={`flex shrink-0 items-center justify-center gap-1 rounded-xl px-3 py-2 text-[11px] font-bold whitespace-nowrap transition ${
            tab === "diet"
              ? "bg-[#9A633A] text-white shadow-xs"
              : "text-[#7A5D47] hover:bg-white/70"
          }`}
        >
          <Utensils className="h-3.5 w-3.5" />
          <span>飲食</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("reminders")}
          className={`flex shrink-0 items-center justify-center gap-1 rounded-xl px-3 py-2 text-[11px] font-bold whitespace-nowrap transition ${
            tab === "reminders"
              ? "bg-[#9A633A] text-white shadow-xs"
              : "text-[#7A5D47] hover:bg-white/70"
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          <span>提醒</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("calendar")}
          className={`flex shrink-0 items-center justify-center gap-1 rounded-xl px-3 py-2 text-[11px] font-bold whitespace-nowrap transition ${
            tab === "calendar"
              ? "bg-[#9A633A] text-white shadow-xs"
              : "text-[#7A5D47] hover:bg-white/70"
          }`}
        >
          <CalendarIcon className="h-3.5 w-3.5" />
          <span>日曆</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("quality")}
          className={`flex shrink-0 items-center justify-center gap-1 rounded-xl px-3 py-2 text-[11px] font-bold whitespace-nowrap transition ${
            tab === "quality"
              ? "bg-[#9A633A] text-white shadow-xs"
              : "text-[#7A5D47] hover:bg-white/70"
          }`}
        >
          <Heart className="h-3.5 w-3.5" />
          <span>生活品質</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("endOfLife")}
          className={`flex shrink-0 items-center justify-center gap-1 rounded-xl px-3 py-2 text-[11px] font-bold whitespace-nowrap transition ${
            tab === "endOfLife"
              ? "bg-[#9A633A] text-white shadow-xs"
              : "text-[#7A5D47] hover:bg-white/70"
          }`}
        >
          <Feather className="h-3.5 w-3.5" />
          <span>臨終計畫</span>
        </button>
      </div>

      {/* TAB 1: DIET & WEEKLY CARE */}
      {tab === "diet" && (
        <div className="space-y-4">
          <section className="flex items-center gap-3.5 rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
            <PoodleAvatar
              name={activePet.name}
              breed={activePet.breed}
              avatarDataUrl={activePet.avatarDataUrl}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <span className="inline-block rounded-full bg-[#B27B4E] px-3 py-0.5 text-xs font-bold text-white">
                {lifeStage.stage}
              </span>
              <p className="mt-1 text-xs font-medium text-[#6B4E37]">
                {lifeStage.ageRangeLabel} ｜ {lifeStage.summary}
              </p>
            </div>
          </section>

          <section className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
              <Utensils className="h-4 w-4 text-[#9A633A]" />
              <span>專屬飲食建議（{activePet.weightKg} kg）</span>
            </h2>

            <div className="grid grid-cols-3 divide-x divide-[#F1E4D4] rounded-2xl border border-[#F2E5D5] bg-[#FFFBF6] py-3 text-center">
              <div className="px-2">
                <Utensils className="mx-auto mb-1 h-4 w-4 text-[#9A633A]" />
                <p className="text-[11px] text-[#8A705B]">每日</p>
                <p className="mt-0.5 text-sm font-bold text-[#4A2E1A]">
                  {lifeStage.mealsPerDay}
                </p>
              </div>
              <div className="px-2">
                <Flame className="mx-auto mb-1 h-4 w-4 text-[#D27A3D]" />
                <p className="text-[11px] text-[#8A705B]">建議熱量</p>
                <p className="mt-0.5 text-sm font-bold text-[#4A2E1A]">
                  {lifeStage.kcalRange}
                </p>
              </div>
              <div className="px-2">
                <ShieldCheck className="mx-auto mb-1 h-4 w-4 text-[#6B8E78]" />
                <p className="text-[11px] text-[#8A705B]">重點關注</p>
                <p className="mt-0.5 text-[11px] font-bold leading-tight text-[#4A2E1A]">
                  {lifeStage.keyFocus}
                </p>
              </div>
            </div>

            <div className="mt-3 space-y-1.5 rounded-2xl bg-[#FAF3EA] p-3 text-xs text-[#6B4E37]">
              {lifeStage.breedTips.map((tip, i) => (
                <p key={i} className="flex items-start gap-2">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A633A]" />
                  <span>{tip}</span>
                </p>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
                <Check className="h-4 w-4 text-[#5D8C7B]" />
                <span>每週照護清單</span>
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#7A5D47]">
                  本週進度：{completedTasks} / {petTasks.length}
                </span>
                <button
                  type="button"
                  onClick={resetWeeklyTasks}
                  title="重置本週進度"
                  className="rounded-lg p-1 text-[#8A705B] hover:bg-[#FAF3EA]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-[#F3E7D8]">
              <div
                className="h-full rounded-full bg-[#5D8C7B] transition-all duration-300"
                style={{
                  width:
                    petTasks.length > 0
                      ? `${Math.round((completedTasks / petTasks.length) * 100)}%`
                      : "0%",
                }}
              />
            </div>

            <div className="space-y-2">
              {petTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => toggleWeeklyTask(task.id)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs transition hover:bg-[#FAF3EA]"
                >
                  <span
                    className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition ${
                      task.completed
                        ? "border-[#4A8B71] bg-[#4A8B71] text-white"
                        : "border-[#CBB39B] bg-white"
                    }`}
                  >
                    {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <span
                    className={`flex-1 ${
                      task.completed
                        ? "text-[#8A705B] line-through"
                        : "font-medium text-[#4A2E1A]"
                    }`}
                  >
                    {task.label}
                  </span>
                </button>
              ))}
            </div>

            {showAddTask ? (
              <div className="mt-3 flex gap-2">
                <input
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="輸入自訂照護任務（例如：清潔淚溝）"
                  className="flex-1 rounded-xl border border-[#E5D4C1] px-3 py-1.5 text-xs outline-none focus:border-[#9A633A]"
                />
                <button
                  type="button"
                  onClick={() => {
                    addWeeklyTask(newTaskText);
                    setNewTaskText("");
                    setShowAddTask(false);
                  }}
                  className="rounded-xl bg-[#9A633A] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  新增
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAddTask(true)}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#8B5732] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>新增自訂每週項目</span>
              </button>
            )}
          </section>

          <section className="rounded-3xl border border-[#EED9C4] bg-[#FBF1E5] p-4 shadow-xs">
            <h2 className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
              <HeartHandshake className="h-4.5 w-4.5 text-[#9A633A]" />
              <span>預立照護</span>
            </h2>
            <p className="mb-3 text-xs leading-relaxed text-[#6E523C]">
              預先規劃高齡期照護與生命末期的照護意願，讓您在面對重要醫療決策時更有安心的準備。
            </p>
            <button
              type="button"
              onClick={openAdvanceModal}
              className="flex w-full items-center justify-between rounded-full bg-[#9A633A] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#7F4E29]"
            >
              <span className="flex items-center gap-2">
                <PencilLine className="h-4 w-4" />
                <span>
                  {currentAdvanceNote.updatedAt
                    ? `檢視／編輯照護意願筆記（更新於 ${currentAdvanceNote.updatedAt}）`
                    : "建立照護意願筆記"}
                </span>
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </section>
        </div>
      )}

      {/* TAB 2: REMINDERS */}
      {tab === "reminders" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#7A5D47]">
              區分「我 / 大家」提醒，可一鍵加入 Google / Apple 行事曆
            </p>
            <button
              type="button"
              onClick={() => openReminderModalForDate(todayKey)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#9A633A] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>新增提醒</span>
            </button>
          </div>

          {petReminders.length === 0 ? (
            <div className="rounded-3xl border border-[#EFE3D4] bg-white p-6 text-center text-xs text-[#8A705B]">
              目前沒有提醒事項，點擊右上角「新增提醒」開始排程！
            </div>
          ) : (
            petReminders.map((rem) => (
              <div
                key={rem.id}
                className={`rounded-2xl border border-[#EFE3D4] bg-white p-3.5 shadow-2xs ${
                  rem.completed ? "opacity-65" : ""
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleReminder(rem.id)}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                      rem.completed
                        ? "border-[#9A633A] bg-[#9A633A] text-white"
                        : "border-[#CBB39B] bg-white"
                    }`}
                  >
                    {rem.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#F5E6D3] px-2 py-0.5 text-[10px] font-bold text-[#7A4B28]">
                        {rem.category}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          rem.scope === "all"
                            ? "bg-[#EAF4EE] text-[#2E5341]"
                            : "bg-[#F6EFE8] text-[#6B4E37]"
                        }`}
                      >
                        {rem.scope === "all" ? (
                          <Users className="h-2.5 w-2.5" />
                        ) : (
                          <UserRound className="h-2.5 w-2.5" />
                        )}
                        <span>{rem.scope === "all" ? "大家" : "我"}</span>
                      </span>
                      <h3
                        className={`truncate text-sm font-bold text-[#4A2E1A] ${
                          rem.completed ? "line-through" : ""
                        }`}
                      >
                        {rem.title}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-[#7D634F]">{rem.dueText}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <a
                        href={buildGoogleCalendarUrl(
                          {
                            title: rem.title,
                            date: rem.dueDate,
                            time: rem.time,
                            details: `類別：${rem.category}\n備註：${rem.dueText}`,
                          },
                          activePet.name
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-[#CEE1E2] bg-[#EEF6F7] px-2.5 py-1 text-[11px] font-semibold text-[#355256] hover:bg-[#E1EFF0]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>Google 日曆</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => downloadReminderIcs(rem, activePet.name)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E5D3BE] bg-[#FFFBF6] px-2.5 py-1 text-[11px] font-semibold text-[#6E4423] hover:bg-[#FAF3EA]"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        <span>Apple 日曆 (.ics)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteReminder(rem.id)}
                        className="ml-auto rounded-lg p-1 text-[#B08A72] hover:bg-[#FDECEA] hover:text-[#B43C31]"
                        aria-label="刪除提醒"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: INTERACTIVE CALENDAR (Google & Apple Calendar Sync) */}
      {tab === "calendar" && (
        <div className="space-y-4">
          {/* Interactive Month Grid Card */}
          <section className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="上個月"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EFE3D4] bg-[#FFFBF6] text-[#5C3A21] hover:bg-[#FAF3EA]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <h2 className="text-base font-bold text-[#4A2E1A]">
                  {viewYear} 年 {viewMonth + 1} 月
                </h2>
                <span className="rounded-full bg-[#EAF4EE] px-2 py-0.5 text-[10px] font-bold text-[#2E5341]">
                  照護行程日曆
                </span>
                <button
                  type="button"
                  onClick={handleGoToday}
                  className="rounded-full border border-[#E5D3BE] bg-[#FFFBF6] px-2.5 py-0.5 text-[10px] font-bold text-[#8B5732] hover:bg-[#FAF3EA]"
                >
                  今天
                </button>
              </div>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="下個月"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EFE3D4] bg-[#FFFBF6] text-[#5C3A21] hover:bg-[#FAF3EA]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Weekday Header */}
            <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-bold text-[#8A705B]">
              {["日", "一", "二", "三", "四", "五", "六"].map((w) => (
                <span key={w} className="py-1">
                  {w}
                </span>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.dateKey) {
                  return <div key={`empty-${idx}`} className="h-11" />;
                }
                const dayEvents = entriesByDate.get(cell.dateKey) ?? [];
                const isSelected = cell.dateKey === selectedDateKey;
                const isToday = cell.dateKey === todayKey;
                const hasReminder = dayEvents.some(
                  (e) => e.kind === "reminder"
                );
                const hasRecord = dayEvents.some((e) => e.kind === "record");

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => {
                      setSelectedDateKey(cell.dateKey!);
                      setCalendarFilter("date");
                    }}
                    className={`flex h-11 flex-col items-center justify-center rounded-xl border text-xs font-semibold transition ${
                      isSelected
                        ? "border-[#9A633A] bg-[#9A633A] text-white shadow-xs"
                        : isToday
                          ? "border-[#B67E52] bg-[#FAF0E3] text-[#5C3A21]"
                          : "border-transparent bg-[#FFFDF9] text-[#4A2E1A] hover:bg-[#FAF3EA]"
                    }`}
                  >
                    <span>{cell.day}</span>
                    <span className="mt-0.5 flex h-1.5 items-center gap-0.5">
                      {hasReminder && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? "bg-[#FFE2A8]" : "bg-[#497B60]"
                          }`}
                        />
                      )}
                      {hasRecord && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? "bg-white" : "bg-[#C95C42]"
                          }`}
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F4EAE0] pt-2.5 text-[11px] text-[#7D634F]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCalendarFilter((cur) =>
                      cur === "reminder" ? "date" : "reminder"
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold transition ${
                    calendarFilter === "reminder"
                      ? "border-[#497B60] bg-[#497B60] text-white shadow-xs"
                      : "border-[#DCE8E0] bg-[#F4FAF6] text-[#2E5341] hover:bg-[#E7F2EB]"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      calendarFilter === "reminder"
                        ? "bg-[#FFE2A8]"
                        : "bg-[#497B60]"
                    }`}
                  />
                  <span>照護提醒（{allReminderEntries.length}）</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCalendarFilter((cur) =>
                      cur === "record" ? "date" : "record"
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold transition ${
                    calendarFilter === "record"
                      ? "border-[#C95C42] bg-[#C95C42] text-white shadow-xs"
                      : "border-[#F0D5CE] bg-[#FDF3F0] text-[#9E3D26] hover:bg-[#F9E5DF]"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      calendarFilter === "record"
                        ? "bg-white"
                        : "bg-[#C95C42]"
                    }`}
                  />
                  <span>就診紀錄（{allRecordEntries.length}）</span>
                </button>
              </div>
              <span className="text-[10px]">本月共 {monthEntries.length} 項行程</span>
            </div>
          </section>

          {/* Batch Export Month to Apple / Google Calendar */}
          <section className="flex items-center justify-between gap-2 rounded-3xl border border-[#CDE0D3] bg-[#EAF4EE] px-4 py-3 shadow-xs">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#2E5341]">
                同步至 Google / Apple Calendar
              </p>
              <p className="mt-0.5 text-[10px] text-[#4C705C]">
                .ics 檔支援 iPhone、Mac、Google 日曆直接匯入
              </p>
            </div>
            <button
              type="button"
              disabled={monthEntries.length === 0}
              onClick={() =>
                downloadEventsIcs(
                  monthEntries,
                  activePet.name,
                  `poodle-life-${monthKeyPrefix}.ics`
                )
              }
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#2E5341] px-3 py-2 text-[11px] font-bold text-white transition hover:bg-[#234032] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>匯出本月 .ics</span>
            </button>
          </section>

          {/* Selected Date or Filtered Category Events */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#4A2E1A]">
                  {calendarFilter === "reminder"
                    ? `全部照護提醒（${allReminderEntries.length}）`
                    : calendarFilter === "record"
                      ? `全部就診紀錄（${allRecordEntries.length}）`
                      : `${selectedDateKey.replaceAll("-", "/")} 行程（${selectedDayEntries.length}）`}
                </h3>
                {calendarFilter !== "date" && (
                  <button
                    type="button"
                    onClick={() => setCalendarFilter("date")}
                    className="rounded-full border border-[#E5D3BE] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#7A5D47] hover:bg-[#FAF3EA]"
                  >
                    回當日
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => openReminderModalForDate(selectedDateKey)}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#9A633A] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>新增這天行程</span>
              </button>
            </div>

            {displayedCalendarEntries.length === 0 ? (
              <div className="rounded-2xl border border-[#EFE3D4] bg-white p-5 text-center text-xs text-[#8A705B]">
                {calendarFilter === "reminder"
                  ? "目前尚未有附帶日期的照護提醒事件。"
                  : calendarFilter === "record"
                    ? "目前尚未有就診紀錄事件，前往「紀錄」頁面新增即可同步顯示。"
                    : "這天目前沒有排定行程，點擊右上角「新增這天行程」即可建立並同步至 Google / Apple 日曆。"}
              </div>
            ) : (
              displayedCalendarEntries.map((ev) => (
                <article
                  key={`${ev.kind}-${ev.id}`}
                  className="rounded-2xl border border-[#EFE3D4] bg-white p-3.5 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold text-white ${
                            ev.kind === "record"
                              ? "bg-[#C95C42]"
                              : "bg-[#497B60]"
                          }`}
                        >
                          {ev.kind === "record" ? "就診" : ev.category}
                        </span>
                        {calendarFilter !== "date" && (
                          <span className="rounded-full bg-[#F6EFE8] px-2 py-0.5 text-[10px] font-bold text-[#6E4924]">
                            {ev.dateKey.replaceAll("-", "/")}
                          </span>
                        )}
                        {ev.time && (
                          <span className="text-[11px] font-semibold text-[#8A705B]">
                            {ev.time}
                          </span>
                        )}
                      </div>
                      <h4 className="mt-1 text-sm font-bold text-[#4A2E1A]">
                        {ev.title}
                      </h4>
                      {ev.details && (
                        <p className="mt-1 whitespace-pre-line text-[11px] text-[#7D634F]">
                          {ev.details}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[#F6ECE0] pt-2.5">
                    {calendarFilter !== "date" && (
                      <button
                        type="button"
                        onClick={() => handleJumpToEntryDate(ev.dateKey)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E5D3BE] bg-[#FAF3EA] px-3 py-1.5 text-[11px] font-bold text-[#6E4423] hover:bg-[#F2E3D0]"
                      >
                        <CalendarIcon className="h-3.5 w-3.5" />
                        <span>跳至日曆該日</span>
                      </button>
                    )}
                    <a
                      href={buildGoogleCalendarUrl(ev, activePet.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-[#CEE1E2] bg-[#EEF6F7] px-3 py-1.5 text-[11px] font-bold text-[#355256] hover:bg-[#E1EFF0]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>加入 Google 日曆</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        downloadEventsIcs(
                          [ev],
                          activePet.name,
                          `poodle-life-${ev.id}.ics`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E5D3BE] bg-[#FFFBF6] px-3 py-1.5 text-[11px] font-bold text-[#6E4423] hover:bg-[#FAF3EA]"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      <span>加入 Apple 日曆 (.ics)</span>
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>
        </div>
      )}

      {/* TAB 4: QUALITY OF LIFE & ADVANCE CARE */}
      {tab === "quality" && (
        <div className="space-y-4">
          {/* Phase 4: SVG Trend Chart + AI QoL Trend & Advance Care Brief Generator */}
          <QualityTrendPanel
            logs={petQualityLogs}
            recentRecords={petRecords}
            advanceCareNote={currentAdvanceNote}
          />

          <section className="rounded-3xl border border-[#EED9C4] bg-[#FBF1E5] p-4 shadow-xs">
            <h2 className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
              <HeartHandshake className="h-4.5 w-4.5 text-[#9A633A]" />
              <span>預立照護與安寧意願筆記</span>
            </h2>
            <p className="mb-3 text-xs leading-relaxed text-[#6E523C]">
              記錄高齡期的醫療偏好、疼痛舒緩計畫、緊急備案醫院與想對 {activePet.name} 說的話。
            </p>
            {currentAdvanceNote.medicalPreference && (
              <div className="mb-3 rounded-2xl border border-[#EAD5BE] bg-white/85 p-3 text-xs leading-relaxed text-[#4A2E1A]">
                <p className="font-semibold text-[#7A4B28]">已記錄的醫療偏好：</p>
                <p className="mt-1">{currentAdvanceNote.medicalPreference}</p>
              </div>
            )}
            <button
              type="button"
              onClick={openAdvanceModal}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#9A633A] py-2.5 text-xs font-bold text-white hover:bg-[#7F4E29]"
            >
              <PencilLine className="h-4 w-4" />
              <span>編輯照護意願筆記</span>
            </button>
          </section>

          <form
            onSubmit={handleCreateQuality}
            className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs"
          >
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
              <Heart className="h-4 w-4 text-[#C9644A]" />
              <span>生活品質日常評估（1–5 分）</span>
            </h2>

            <div className="space-y-2.5 text-xs">
              {[
                { label: "食慾表現", val: qcAppetite, set: setQcAppetite },
                { label: "精神與活力", val: qcEnergy, set: setQcEnergy },
                { label: "身體舒適度（無痛感）", val: qcComfort, set: setQcComfort },
                { label: "行動與步態", val: qcMobility, set: setQcMobility },
                { label: "開心互動意願", val: qcHappiness, set: setQcHappiness },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#5C4432]">{item.label}</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => item.set(n)}
                        className={`h-7 w-7 rounded-lg text-xs font-bold transition ${
                          item.val === n
                            ? "bg-[#9A633A] text-white"
                            : "border border-[#EADBC9] bg-[#FFFBF6] text-[#7A5D47]"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <input
                value={qcNote}
                onChange={(e) => setQcNote(e.target.value)}
                placeholder="今日小筆記（例如：散步後喝水正常）"
                className="mt-2 w-full rounded-xl border border-[#E5D4C1] bg-[#FFFDF9] px-3 py-2 text-xs outline-none focus:border-[#9A633A]"
              />
            </div>

            <button
              type="submit"
              className="mt-3 w-full rounded-xl border border-[#D4B89B] bg-[#FAF3EA] py-2 text-xs font-bold text-[#6E4423] hover:bg-[#F3E5D3]"
            >
              記錄今天的生活品質分數
            </button>
          </form>

          {petQualityLogs.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold text-[#7A5D47]">最近評估紀錄</h3>
              {petQualityLogs.slice(0, 5).map((q) => {
                const total =
                  q.appetite + q.energy + q.comfort + q.mobility + q.happiness;
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-[#EFE3D4] bg-white p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-[#4A2E1A]">
                      <span>{q.date}</span>
                      <span className="rounded-full bg-[#E8F2F2] px-2.5 py-0.5 text-[#3C6E71]">
                        總分 {total} / 25
                      </span>
                    </div>
                    {q.note && (
                      <p className="mt-1 text-[#6B4E37]">{q.note}</p>
                    )}
                  </div>
                );
              })}
            </section>
          )}
        </div>
      )}

      {/* TAB 5: END-OF-LIFE PLAN */}
      {tab === "endOfLife" && <EndOfLifePlanTab />}

      {/* Add Reminder / Calendar Event Modal */}
      {showReminderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreateReminder}
            className="w-full max-w-[380px] rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#4A2E1A]">新增照護提醒／行程</h3>
              <button
                type="button"
                onClick={() => setShowReminderModal(false)}
                className="rounded-full p-1 text-[#8A705B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  提醒對象
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRemScope("me")}
                    className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-bold ${
                      remScope === "me"
                        ? "border-[#9A633A] bg-[#9A633A] text-white"
                        : "border-[#E5D4C1] bg-white text-[#6B4E37]"
                    }`}
                  >
                    <UserRound className="h-3.5 w-3.5" />
                    <span>日記提醒(我)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemScope("all")}
                    className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-bold ${
                      remScope === "all"
                        ? "border-[#497B60] bg-[#497B60] text-white"
                        : "border-[#D6E4DA] bg-white text-[#355E48]"
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>日記提醒(大家)</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  提醒標題
                </label>
                <input
                  value={remTitle}
                  onChange={(e) => setRemTitle(e.target.value)}
                  placeholder="例如：心絲蟲預防藥、洗牙回診"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    分類
                  </label>
                  <select
                    value={remCategory}
                    onChange={(e) =>
                      setRemCategory(e.target.value as ReminderCategory)
                    }
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2 py-2 text-xs outline-none focus:border-[#9A633A]"
                  >
                    <option value="用藥">用藥</option>
                    <option value="回診">回診</option>
                    <option value="美容">美容</option>
                    <option value="其他">其他</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    日期
                  </label>
                  <input
                    type="date"
                    value={remDueDate}
                    onChange={(e) => setRemDueDate(e.target.value)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2 py-2 text-xs outline-none focus:border-[#9A633A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    時間
                  </label>
                  <input
                    type="time"
                    value={remTime}
                    onChange={(e) => setRemTime(e.target.value)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2 py-2 text-xs outline-none focus:border-[#9A633A]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  詳細說明
                </label>
                <input
                  value={remDueText}
                  onChange={(e) => setRemDueText(e.target.value)}
                  placeholder="例如：飯後服用半顆"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReminderModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#7D634F]"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#9A633A] px-5 py-2 text-xs font-semibold text-white"
              >
                建立行程
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Advance Care Note Modal */}
      {showAdvanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveAdvance}
            className="max-h-[88vh] w-full max-w-[400px] overflow-y-auto rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#4A2E1A]">
                {activePet.name} 的預立照護意願筆記
              </h3>
              <button
                type="button"
                onClick={() => setShowAdvanceModal(false)}
                className="rounded-full p-1 text-[#8A705B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  醫療決策偏好（如侵入性急救／安寧緩解）
                </label>
                <textarea
                  rows={3}
                  value={advMedical}
                  onChange={(e) => setAdvMedical(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white p-2.5 text-xs leading-relaxed outline-none focus:border-[#9A633A]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  日常舒適與環境調整計畫
                </label>
                <textarea
                  rows={2}
                  value={advComfort}
                  onChange={(e) => setAdvComfort(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white p-2.5 text-xs leading-relaxed outline-none focus:border-[#9A633A]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  緊急備案動物醫院
                </label>
                <input
                  value={advHospital}
                  onChange={(e) => setAdvHospital(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-xs outline-none focus:border-[#9A633A]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  給毛孩與家人的一段話
                </label>
                <textarea
                  rows={2}
                  value={advLetter}
                  onChange={(e) => setAdvLetter(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white p-2.5 text-xs leading-relaxed outline-none focus:border-[#9A633A]"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdvanceModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#7D634F]"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#9A633A] px-5 py-2 text-xs font-semibold text-white"
              >
                儲存筆記
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function PlanPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-sm text-[#8A705B]">
          載入照護計畫中...
        </div>
      }
    >
      <PlanContent />
    </Suspense>
  );
}
