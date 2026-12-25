"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Bot,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  ClipboardList,
  Copy,
  HeartHandshake,
  Hospital,
  PawPrint,
  Pill,
  Plus,
  RotateCcw,
  Scale,
  Scissors,
  Sparkles,
  Stethoscope,
  UserRound,
  Users,
  Utensils,
} from "lucide-react";
import { HeaderReminderButton } from "@/components/HeaderReminderButton";
import { PoodleAvatar } from "@/components/PoodleAvatar";
import { useAppState } from "@/context/AppContext";
import { getLifeStageInfo } from "@/lib/careCalc";
import { cropImageToAvatarDataUrl } from "@/lib/imageUtils";
import { PoodleBreed, ReminderScope } from "@/types/poodle";

export default function HomePage() {
  const {
    state,
    activePet,
    geminiApiKey,
    addReminder,
    toggleReminder,
    upsertPet,
  } = useAppState();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [diaryScope, setDiaryScope] = useState<ReminderScope>("me");
  const [showQuickRem, setShowQuickRem] = useState(false);
  const [quickRemTitle, setQuickRemTitle] = useState("");
  const [quickRemNote, setQuickRemNote] = useState("");
  const [copiedFamily, setCopiedFamily] = useState(false);
  const [editingPet, setEditingPet] = useState(false);
  const [petName, setPetName] = useState(activePet.name);
  const [petBreed, setPetBreed] = useState<PoodleBreed>(activePet.breed);
  const [petAge, setPetAge] = useState(String(activePet.ageYears));
  const [petWeight, setPetWeight] = useState(String(activePet.weightKg));
  const [quizDone, setQuizDone] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("poodle-life-quiz-v1");
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        setQuizDone(Boolean(parsed && parsed[activePet.id]));
      } else {
        setQuizDone(false);
      }
    } catch {
      setQuizDone(false);
    }
  }, [activePet.id]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setAvatarError(null);
      const dataUrl = await cropImageToAvatarDataUrl(file);
      upsertPet({ ...activePet, avatarDataUrl: dataUrl });
      // Fire non-blocking request to generate a matching Q-version "拍一下" camera icon
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (geminiApiKey) headers["x-gemini-api-key"] = geminiApiKey;
        fetch("/api/ai/chibi-camera-icon", {
          method: "POST",
          headers,
          body: JSON.stringify({
            mimeType: match[1],
            imageBase64: match[2],
            petName: activePet.name,
            breed: activePet.breed,
          }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((payload) => {
            if (payload?.config) {
              upsertPet({
                ...activePet,
                avatarDataUrl: dataUrl,
                cameraIconConfig: payload.config,
              });
            }
          })
          .catch(() => {
            // Non-fatal: keep default/previous chibi icon
          });
      }
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "上傳圖片失敗");
    }
  };

  const handleResetAvatar = () => {
    setAvatarError(null);
    upsertPet({ ...activePet, avatarDataUrl: undefined });
  };

  const scopedReminders = useMemo(
    () =>
      state.reminders.filter((r) => {
        if (r.petId !== activePet.id) return false;
        const scope: ReminderScope = r.scope === "all" ? "all" : "me";
        return scope === diaryScope;
      }),
    [state.reminders, activePet.id, diaryScope]
  );

  const mePendingCount = useMemo(
    () =>
      state.reminders.filter(
        (r) => r.petId === activePet.id && r.scope !== "all" && !r.completed
      ).length,
    [state.reminders, activePet.id]
  );

  const allPendingCount = useMemo(
    () =>
      state.reminders.filter(
        (r) => r.petId === activePet.id && r.scope === "all" && !r.completed
      ).length,
    [state.reminders, activePet.id]
  );

  const handleQuickAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickRemTitle.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    addReminder({
      title: quickRemTitle.trim(),
      category: diaryScope === "all" ? "其他" : "用藥",
      dueText:
        quickRemNote.trim() ||
        (diaryScope === "all" ? "大家一起照護提醒" : "我的今日照護提醒"),
      dueDate: today,
      scope: diaryScope,
      completed: false,
    });
    setQuickRemTitle("");
    setQuickRemNote("");
    setShowQuickRem(false);
  };

  const handleCopyFamilyReminders = async () => {
    const lines = [
      `【${activePet.name} 今日照護提醒（大家）】`,
      ...scopedReminders.map(
        (r) => `${r.completed ? "☑" : "☐"} ${r.title}（${r.dueText}）`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedFamily(true);
      setTimeout(() => setCopiedFamily(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  const lifeStage = useMemo(() => getLifeStageInfo(activePet), [activePet]);

  const openQuickEdit = () => {
    setPetName(activePet.name);
    setPetBreed(activePet.breed);
    setPetAge(String(activePet.ageYears));
    setPetWeight(String(activePet.weightKg));
    setEditingPet(true);
  };

  const handleSavePet = (e: React.FormEvent) => {
    e.preventDefault();
    upsertPet({
      ...activePet,
      name: petName.trim() || activePet.name,
      breed: petBreed,
      ageYears: Math.max(0.2, Number(petAge) || activePet.ageYears),
      weightKg: Math.max(0.5, Number(petWeight) || activePet.weightKg),
    });
    setEditingPet(false);
  };

  const getReminderStyle = (category: string) => {
    switch (category) {
      case "用藥":
        return {
          bg: "bg-[#F9EDE4]",
          border: "border-[#F0D9C6]",
          iconBg: "bg-[#EFCBB0]",
          Icon: Pill,
        };
      case "回診":
        return {
          bg: "bg-[#E8F2F2]",
          border: "border-[#CFE2E2]",
          iconBg: "bg-[#C7E0E0]",
          Icon: Stethoscope,
        };
      case "美容":
        return {
          bg: "bg-[#F7EFE4]",
          border: "border-[#EADBC7]",
          iconBg: "bg-[#E9D3B8]",
          Icon: Scissors,
        };
      default:
        return {
          bg: "bg-[#F6EFE8]",
          border: "border-[#E8DACB]",
          iconBg: "bg-[#E4D1BD]",
          Icon: Calendar,
        };
    }
  };

  const pendingCount = state.reminders.filter(
    (r) => r.petId === activePet.id && !r.completed
  ).length;

  return (
    <div className="px-4 pt-3 pb-6">

      {/* Pet Hero Card */}
      <section className="relative mb-4 overflow-hidden rounded-3xl border border-[#EFE3D4] bg-gradient-to-br from-[#FFFDF9] to-[#FAF0E3] p-4 shadow-xs">
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/*"
          onChange={handleAvatarUpload}
          className="hidden"
        />
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              aria-label="上傳寵物照片"
              title="上傳寵物照片"
              className="group block rounded-full transition hover:brightness-[0.97] focus:outline-none focus:ring-2 focus:ring-[#9A633A]/40"
            >
              <PoodleAvatar
                name={activePet.name}
                breed={activePet.breed}
                avatarDataUrl={activePet.avatarDataUrl}
                size="lg"
              />
            </button>
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              aria-label="更換寵物圖案或照片"
              title="上傳寵物照片"
              className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#FFFBF6] bg-[#9A633A] text-white shadow-sm transition hover:bg-[#7F4E29] active:scale-95"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-2xl font-bold text-[#4A2E1A]">
                  {activePet.name}
                </h1>
                <PawPrint className="h-4 w-4 shrink-0 text-[#B67E52]" />
              </div>
              <button
                type="button"
                onClick={openQuickEdit}
                className="rounded-full border border-[#E5D3BE] bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-[#8B5732] transition hover:bg-white"
              >
                編輯
              </button>
            </div>

            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#F2DEC5] px-3 py-0.5 text-xs font-semibold text-[#7A4B28]">
              <span>{activePet.breed}</span>
              <span>·</span>
              <span>{lifeStage.stage}</span>
            </div>

            <div className="mt-2.5 flex items-center gap-4 text-sm font-medium text-[#5C3A21]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-[#A7744B]" />
                {activePet.ageYears} 歲
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Scale className="h-4 w-4 text-[#A7744B]" />
                {activePet.weightKg} kg
              </span>
            </div>
          </div>
        </div>
        {avatarError && (
          <p className="mt-2.5 rounded-xl bg-[#FDECEA] px-3 py-1.5 text-xs text-[#9E352B]">
            {avatarError}
          </p>
        )}
      </section>

      {/* 三大核心服務：一問懂牠 / 一察護牠 / 一生陪牠 */}
      <section aria-label="三大核心服務" className="mb-4">
        <div className="grid grid-cols-3 gap-2">
          <Link
            href="/assistant?mode=recommend"
            className="flex flex-col items-center rounded-2xl border border-[#CDE0D3] bg-gradient-to-b from-[#EAF4EE] to-[#F7FBF8] px-2 py-3 text-center shadow-2xs transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <span className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-[#497B60] shadow-2xs">
              <Sparkles className="h-4.5 w-4.5" />
            </span>
            <span className="text-[13px] font-extrabold leading-tight text-[#2E5341]">
              一問懂牠
            </span>
            <span className="mt-0.5 text-[10px] leading-tight text-[#4C705C]">
              {quizDone ? "查看專屬推薦" : "13題適配測驗"}
            </span>
          </Link>

          <Link
            href="/assistant?mode=symptom"
            className="flex flex-col items-center rounded-2xl border border-[#CEE1E2] bg-gradient-to-b from-[#E8F2F3] to-[#F5FAFA] px-2 py-3 text-center shadow-2xs transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <span className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-[#497B80] shadow-2xs">
              <Stethoscope className="h-4.5 w-4.5" />
            </span>
            <span className="text-[13px] font-extrabold leading-tight text-[#2D4D50]">
              一察護牠
            </span>
            <span className="mt-0.5 text-[10px] leading-tight text-[#4E6D70]">
              症狀・病歷・急診
            </span>
          </Link>

          <Link
            href="/plan?tab=quality"
            className="flex flex-col items-center rounded-2xl border border-[#EED9C4] bg-gradient-to-b from-[#FBF1E5] to-[#FFFDF9] px-2 py-3 text-center shadow-2xs transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <span className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-[#9A633A] shadow-2xs">
              <HeartHandshake className="h-4.5 w-4.5" />
            </span>
            <span className="text-[13px] font-extrabold leading-tight text-[#5C3A21]">
              一生陪牠
            </span>
            <span className="mt-0.5 text-[10px] leading-tight text-[#7A5D47]">
              趨勢・預立・安寧
            </span>
          </Link>
        </div>
      </section>

      {/* Today's Reminders */}
      <section className="mb-4 rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4.5 w-4.5 text-[#9A633A]" />
            <h2 className="text-[15px] font-bold text-[#4A2E1A]">今日提醒</h2>
          </div>
          <Link
            href="/plan?tab=reminders"
            className="inline-flex items-center gap-0.5 text-xs font-medium text-[#8A705B] hover:text-[#5C3A21]"
          >
            <span>查看全部</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Two Diary Reminder Scope Buttons */}
        <div className="mb-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setDiaryScope("me")}
            className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-bold transition ${
              diaryScope === "me"
                ? "border-[#9A633A] bg-[#9A633A] text-white shadow-xs"
                : "border-[#E8DACB] bg-[#FFFBF6] text-[#6B4E37] hover:bg-[#FAF3EA]"
            }`}
          >
            <UserRound className="h-3.5 w-3.5" />
            <span>日記提醒(我)</span>
            {mePendingCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                  diaryScope === "me"
                    ? "bg-white/25 text-white"
                    : "bg-[#F0D9C6] text-[#7A4B28]"
                }`}
              >
                {mePendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setDiaryScope("all")}
            className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-bold transition ${
              diaryScope === "all"
                ? "border-[#497B60] bg-[#497B60] text-white shadow-xs"
                : "border-[#D6E4DA] bg-[#F5FAF7] text-[#355E48] hover:bg-[#EAF4EE]"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>日記提醒(大家)</span>
            {allPendingCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                  diaryScope === "all"
                    ? "bg-white/25 text-white"
                    : "bg-[#CFE4D6] text-[#2E5341]"
                }`}
              >
                {allPendingCount}
              </span>
            )}
          </button>
        </div>

        {scopedReminders.length === 0 ? (
          <div className="rounded-2xl bg-[#FAF3EA] p-4 text-center text-xs text-[#8A705B]">
            目前「{diaryScope === "me" ? "日記提醒(我)" : "日記提醒(大家)"}」沒有待辦項目，點下方按鈕新增一筆吧！
          </div>
        ) : (
          <div className="space-y-2.5">
            {scopedReminders.slice(0, 4).map((rem) => {
              const style = getReminderStyle(rem.category);
              const Icon = style.Icon;
              return (
                <button
                  key={rem.id}
                  type="button"
                  onClick={() => toggleReminder(rem.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition ${style.bg} ${style.border} ${
                    rem.completed ? "opacity-60" : "hover:brightness-[0.98]"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${style.iconBg} text-[#5C3A21]`}
                  >
                    {rem.completed ? (
                      <Check className="h-4 w-4 stroke-[2.5]" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-semibold text-[#4A2E1A] ${
                        rem.completed ? "line-through" : ""
                      }`}
                    >
                      {rem.title}
                    </p>
                    <p className="truncate text-[11px] text-[#7D634F]">
                      {rem.dueText}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#9B826D]" />
                </button>
              );
            })}
          </div>
        )}

        {/* Quick add & family copy actions */}
        {showQuickRem ? (
          <form
            onSubmit={handleQuickAddReminder}
            className="mt-3 space-y-2 rounded-2xl border border-[#EFE3D4] bg-[#FFFBF6] p-3"
          >
            <input
              value={quickRemTitle}
              onChange={(e) => setQuickRemTitle(e.target.value)}
              placeholder={
                diaryScope === "me"
                  ? "新增我的提醒（例：今晚餵益生菌）"
                  : "新增大家的提醒（例：記得幫奶茶加水）"
              }
              className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#9A633A]"
              required
            />
            <input
              value={quickRemNote}
              onChange={(e) => setQuickRemNote(e.target.value)}
              placeholder="備註說明（選填）"
              className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#9A633A]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowQuickRem(false)}
                className="rounded-lg px-3 py-1 text-[11px] font-medium text-[#7D634F]"
              >
                取消
              </button>
              <button
                type="submit"
                className={`rounded-lg px-3 py-1 text-[11px] font-bold text-white ${
                  diaryScope === "all" ? "bg-[#497B60]" : "bg-[#9A633A]"
                }`}
              >
                新增到{diaryScope === "all" ? "大家" : "我"}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowQuickRem(true)}
              className="inline-flex items-center gap-1 rounded-full border border-[#E5D4C1] bg-[#FFFBF6] px-3 py-1 text-[11px] font-semibold text-[#6E4423] hover:bg-[#FAF3EA]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>新增{diaryScope === "all" ? "大家" : "我的"}提醒</span>
            </button>

            {diaryScope === "all" && scopedReminders.length > 0 && (
              <button
                type="button"
                onClick={handleCopyFamilyReminders}
                className="inline-flex items-center gap-1 rounded-full bg-[#EAF4EE] px-3 py-1 text-[11px] font-semibold text-[#2E5341] hover:bg-[#DCECE2]"
              >
                <Copy className="h-3 w-3" />
                <span>{copiedFamily ? "已複製！" : "複製分享給家人"}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* 2x2 Main Feature Grid */}
      <section className="grid grid-cols-2 gap-3">
        <Link
          href="/records"
          className="group flex flex-col items-center justify-center rounded-3xl border border-[#F2D9CE] bg-[#FBEBE4] p-4 text-center shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm"
        >
          <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/80 text-[#A85F42] shadow-2xs">
            <ClipboardList className="h-6 w-6" />
          </span>
          <span className="text-[15px] font-bold text-[#4A2E1A]">健康紀錄</span>
          <span className="mt-0.5 text-[11px] text-[#7F6452]">
            病歷・檢驗・追蹤
          </span>
        </Link>

        <Link
          href="/assistant?mode=symptom"
          className="group flex flex-col items-center justify-center rounded-3xl border border-[#CEE1E2] bg-[#E8F2F3] p-4 text-center shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm"
        >
          <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/80 text-[#497B80] shadow-2xs">
            <Bot className="h-6 w-6" />
          </span>
          <span className="text-[15px] font-bold text-[#355256]">
            一察護牠
          </span>
          <span className="mt-0.5 text-[11px] text-[#5F7B7F]">
            症狀評估・就醫建議
          </span>
        </Link>

        <Link
          href="/plan?tab=diet"
          className="group flex flex-col items-center justify-center rounded-3xl border border-[#EDE0CA] bg-[#F7EFE0] p-4 text-center shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm"
        >
          <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/80 text-[#8D6538] shadow-2xs">
            <Utensils className="h-6 w-6" />
          </span>
          <span className="text-[15px] font-bold text-[#4A2E1A]">飲食照護</span>
          <span className="mt-0.5 text-[11px] text-[#7D664E]">
            餐食・熱量・體重管理
          </span>
        </Link>

        <Link
          href="/plan?tab=quality"
          className="group flex flex-col items-center justify-center rounded-3xl border border-[#EED7BC] bg-[#F7E9D7] p-4 text-center shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm"
        >
          <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/80 text-[#9B5D33] shadow-2xs">
            <HeartHandshake className="h-6 w-6" />
          </span>
          <span className="text-[15px] font-bold text-[#4A2E1A]">
            一生陪牠
          </span>
          <span className="mt-0.5 text-[11px] text-[#7F644C]">
            高齡照護・預立與安寧
          </span>
        </Link>

        <Link
          href="/vets"
          className="group col-span-2 flex items-center gap-3.5 rounded-3xl border border-[#CDE0D3] bg-[#EAF4EE] px-4 py-3.5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/85 text-[#3B7356] shadow-2xs">
            <Hospital className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1 text-left">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[15px] font-bold text-[#2E5341]">
                就近獸醫院
              </span>
              <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#3B7356]">
                24H 急診・GPS / 地址
              </span>
            </div>
            <span className="mt-0.5 block text-[11px] text-[#4C705C]">
              距離我附近的獸醫院
            </span>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-[#4C705C] transition-transform group-hover:translate-x-0.5" />
        </Link>
      </section>

      {/* Quick Pet Edit Modal */}
      {editingPet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSavePet}
            className="w-full max-w-[380px] rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl"
          >
            <h3 className="mb-4 text-lg font-bold text-[#4A2E1A]">
              編輯毛孩檔案
            </h3>
            <div className="mb-4 flex items-center gap-3.5 rounded-2xl border border-[#EFE3D4] bg-white p-3">
              <PoodleAvatar
                name={petName || activePet.name}
                breed={petBreed}
                avatarDataUrl={activePet.avatarDataUrl}
                size="md"
              />
              <div className="flex flex-1 flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9A633A] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#7F4E29]"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>上傳照片</span>
                </button>
                {activePet.avatarDataUrl && (
                  <button
                    type="button"
                    onClick={handleResetAvatar}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E5D4C1] bg-[#FFFBF6] px-3 py-1.5 text-[11px] font-medium text-[#7D634F] transition hover:bg-[#FAF3EA]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>恢復預設插畫</span>
                  </button>
                )}
              </div>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#7A5D47]">
                  毛孩名字
                </label>
                <input
                  value={petName}
                  onChange={(e) => setPetName(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none focus:border-[#9A633A]"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#7A5D47]">
                  貴賓犬體型
                </label>
                <select
                  value={petBreed}
                  onChange={(e) => setPetBreed(e.target.value as PoodleBreed)}
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none focus:border-[#9A633A]"
                >
                  <option value="玩具貴賓">玩具貴賓</option>
                  <option value="迷你貴賓">迷你貴賓</option>
                  <option value="茶杯貴賓">茶杯貴賓</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#7A5D47]">
                    年齡（歲）
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.2"
                    value={petAge}
                    onChange={(e) => setPetAge(e.target.value)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none focus:border-[#9A633A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#7A5D47]">
                    體重（kg）
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    value={petWeight}
                    onChange={(e) => setPetWeight(e.target.value)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none focus:border-[#9A633A]"
                  />
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPet(false)}
                className="rounded-xl px-4 py-2 text-sm font-medium text-[#7D634F] hover:bg-[#F3E7D8]"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#9A633A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#7F4E29]"
              >
                儲存
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
