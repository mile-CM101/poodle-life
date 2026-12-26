"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Check,
  ChevronRight,
  Heart,
  PencilLine,
  Tag,
} from "lucide-react";
import { PoodleAvatar } from "@/components/PoodleAvatar";
import { useAppState } from "@/context/AppContext";
import { getLocalDateYmd } from "@/lib/dateUtils";
import { compressImageToDataUrl } from "@/lib/imageUtils";

const DAILY_CHECKINS_KEY = "poodle-life-daily-checkins-v1";
const DAILY_MOMENT_KEY = "poodle-life-daily-moment-v1";
const DAILY_HEALTH_KEY = "poodle-life-daily-health-v1";

const QUICK_ACTIVITIES = [
  { key: "eat", label: "吃飯", emoji: "🥣" },
  { key: "walk", label: "散步", emoji: "🐕" },
  { key: "poop", label: "便便", emoji: "💩" },
  { key: "bath", label: "洗澡", emoji: "🛁" },
  { key: "brush", label: "刷牙", emoji: "🪥" },
] as const;

type ActivityKey = (typeof QUICK_ACTIVITIES)[number]["key"];

interface DailyMomentData {
  photoDataUrl?: string;
  caption: string;
  likes: number;
  likedByMe: boolean;
  dateLabel: string;
}

interface DailyHealthStats {
  waterMl: number;
  sleepHr: number;
  exerciseMin: number;
}

function getTodayKey(): string {
  return getLocalDateYmd();
}

function getTodayDotLabel(): string {
  return getTodayKey().replaceAll("-", ".");
}

const DEFAULT_HEALTH: DailyHealthStats = {
  waterMl: 500,
  sleepHr: 12,
  exerciseMin: 45,
};

function getDefaultMoment(petName: string): DailyMomentData {
  return {
    caption: `${petName} 的今日穿搭`,
    likes: 3,
    likedByMe: false,
    dateLabel: getTodayDotLabel(),
  };
}

export function HomeDailyWidgets() {
  const { activePet } = useAppState();
  const todayKey = useMemo(() => getTodayKey(), []);
  const momentFileRef = useRef<HTMLInputElement | null>(null);

  const [checkins, setCheckins] = useState<Record<string, boolean>>({});
  const [moment, setMoment] = useState<DailyMomentData>(() =>
    getDefaultMoment(activePet.name)
  );
  const [editingCaption, setEditingCaption] = useState(false);
  const [captionInput, setCaptionInput] = useState("");
  const [health, setHealth] = useState<DailyHealthStats>(() => ({
    ...DEFAULT_HEALTH,
  }));
  const [editingHealth, setEditingHealth] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const petDayKey = `${activePet.id}:${todayKey}`;

  useEffect(() => {
    try {
      const rawCheck = window.localStorage.getItem(DAILY_CHECKINS_KEY);
      if (rawCheck) {
        const all = JSON.parse(rawCheck) as Record<string, Record<string, boolean>>;
        setCheckins(all[petDayKey] ?? {});
      } else {
        setCheckins({});
      }

      const rawMoment = window.localStorage.getItem(DAILY_MOMENT_KEY);
      const allMoments = rawMoment
        ? (JSON.parse(rawMoment) as Record<string, DailyMomentData>)
        : {};
      setMoment(allMoments[activePet.id] ?? getDefaultMoment(activePet.name));

      const rawHealth = window.localStorage.getItem(DAILY_HEALTH_KEY);
      const allHealth = rawHealth
        ? (JSON.parse(rawHealth) as Record<string, DailyHealthStats>)
        : {};
      setHealth(allHealth[petDayKey] ?? { ...DEFAULT_HEALTH });
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, [petDayKey, activePet.id, activePet.name]);

  const toggleActivity = (key: ActivityKey) => {
    const next = { ...checkins, [key]: !checkins[key] };
    setCheckins(next);
    try {
      const raw = window.localStorage.getItem(DAILY_CHECKINS_KEY);
      const all = raw ? (JSON.parse(raw) as Record<string, Record<string, boolean>>) : {};
      all[petDayKey] = next;
      window.localStorage.setItem(DAILY_CHECKINS_KEY, JSON.stringify(all));
    } catch {
      // Ignore
    }
  };

  const persistMoment = (next: DailyMomentData) => {
    setMoment(next);
    try {
      const raw = window.localStorage.getItem(DAILY_MOMENT_KEY);
      const all = raw ? (JSON.parse(raw) as Record<string, DailyMomentData>) : {};
      all[activePet.id] = next;
      window.localStorage.setItem(DAILY_MOMENT_KEY, JSON.stringify(all));
    } catch {
      // Ignore
    }
  };

  const handleMomentPhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 960, 0.8);
      persistMoment({
        ...moment,
        photoDataUrl: dataUrl,
        dateLabel: getTodayDotLabel(),
      });
    } catch {
      // Ignore upload failure silently
    }
  };

  const handleSaveHealth = (next: DailyHealthStats) => {
    setHealth(next);
    try {
      const raw = window.localStorage.getItem(DAILY_HEALTH_KEY);
      const all = raw ? (JSON.parse(raw) as Record<string, DailyHealthStats>) : {};
      all[petDayKey] = next;
      window.localStorage.setItem(DAILY_HEALTH_KEY, JSON.stringify(all));
    } catch {
      // Ignore
    }
  };

  // Dynamic AI Assistant reminder text
  const aiReminderText = useMemo(() => {
    if (!checkins.walk) return `${activePet.name} 今天散步時間到囉！`;
    if (!checkins.eat) return `記得幫 ${activePet.name} 準備今天餐點喔！`;
    if (!checkins.brush) return `今天可以幫 ${activePet.name} 刷牙保養一下～`;
    return `${activePet.name} 今天打卡好棒，繼續保持喔！`;
  }, [checkins, activePet.name]);

  const previewPhoto = moment.photoDataUrl || activePet.avatarDataUrl;

  return (
    <div className="mb-3 space-y-3">
      {/* 1. 今天記錄了嗎？ */}
      <section className="rounded-3xl border border-[#EFE3D4] bg-gradient-to-br from-[#FFFDF9] to-[#FAF0E3] p-3.5 shadow-xs">
        <Link
          href="/records"
          className="mb-2.5 flex items-center justify-between text-[#4A2E1A]"
        >
          <h2 className="text-[15px] font-bold">今天記錄了嗎？</h2>
          <ChevronRight className="h-4.5 w-4.5 text-[#9B826D]" />
        </Link>
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {QUICK_ACTIVITIES.map((act) => {
            const done = hydrated && Boolean(checkins[act.key]);
            return (
              <button
                key={act.key}
                type="button"
                onClick={() => toggleActivity(act.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                  done
                    ? "border-[#497B60] bg-[#EAF4EE] text-[#2E5341]"
                    : "border-[#E8DACB] bg-white text-[#5C3A21] hover:bg-[#FAF3EA]"
                }`}
              >
                <span className="text-sm leading-none">{act.emoji}</span>
                <span>{act.label}</span>
                {done && <Check className="h-3.5 w-3.5 stroke-[3] text-[#497B60]" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. AI 助手主動提醒 */}
      <section className="flex items-center justify-between gap-2.5 rounded-3xl border-2 border-[#D9A74A] bg-gradient-to-r from-[#FFFDF8] to-[#FFF4E0] px-3.5 py-3 shadow-xs">
        <div className="flex min-w-0 items-center gap-2.5">
          {/* Cute Robot SVG matching reference style */}
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E8F2F3]">
            <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden="true">
              <line x1="32" y1="7" x2="32" y2="16" stroke="#497B80" strokeWidth="3" strokeLinecap="round" />
              <circle cx="32" cy="7" r="3.5" fill="#7AB3BA" />
              <rect x="13" y="16" width="38" height="28" rx="10" fill="#B5D7DC" stroke="#497B80" strokeWidth="2.5" />
              <rect x="19" y="22" width="26" height="16" rx="6" fill="#23484D" />
              <circle cx="27" cy="29.5" r="3" fill="#7FE5F0" />
              <circle cx="37" cy="29.5" r="3" fill="#7FE5F0" />
              <path d="M28 34 Q32 37 36 34" fill="none" stroke="#7FE5F0" strokeWidth="2" strokeLinecap="round" />
              <rect x="20" y="46" width="24" height="12" rx="5" fill="#9EC7CE" stroke="#497B80" strokeWidth="2" />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#4A2E1A]">AI 助手：</p>
            <p className="truncate text-xs font-medium text-[#5C4432]">
              {aiReminderText}
            </p>
          </div>
        </div>
        <Link
          href="/assistant?mode=symptom"
          className="shrink-0 rounded-full border border-[#CFA676] bg-white px-3.5 py-1.5 text-xs font-bold text-[#7A4B28] shadow-2xs transition hover:bg-[#FAF3EA]"
        >
          問問助手
        </Link>
      </section>

      {/* 3. 今日穿搭 / 每日相片卡 */}
      <section className="overflow-hidden rounded-3xl border border-[#EFE3D4] bg-white p-3 shadow-xs">
        <input
          ref={momentFileRef}
          type="file"
          accept="image/*"
          onChange={handleMomentPhotoUpload}
          className="hidden"
        />
        <div className="relative overflow-hidden rounded-2xl bg-[#FAF0E3]">
          {previewPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewPhoto}
              alt={`${activePet.name} 的今日穿搭`}
              className="aspect-[4/3] w-full object-cover"
            />
          ) : (
            <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#FBF1E4] to-[#F3E1CC]">
              <PoodleAvatar
                name={activePet.name}
                breed={activePet.breed}
                size="lg"
              />
              <p className="text-xs font-medium text-[#8A705B]">
                點右下角上傳今天最可愛的照片
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => momentFileRef.current?.click()}
            aria-label="更換今日相片"
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-xs transition hover:bg-black/70"
          >
            <Camera className="h-3 w-3" />
            <span>換照片</span>
          </button>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 px-0.5">
          {editingCaption ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                persistMoment({
                  ...moment,
                  caption: captionInput.trim() || `${activePet.name} 的今日穿搭`,
                });
                setEditingCaption(false);
              }}
              className="flex flex-1 items-center gap-1.5"
            >
              <input
                value={captionInput}
                onChange={(e) => setCaptionInput(e.target.value)}
                autoFocus
                className="min-w-0 flex-1 rounded-lg border border-[#D4B89B] px-2 py-1 text-xs outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#9A633A] px-2 py-1 text-[10px] font-bold text-white"
              >
                儲存
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCaptionInput(moment.caption);
                setEditingCaption(true);
              }}
              className="group flex min-w-0 items-center gap-1 text-left"
            >
              <span className="truncate text-[15px] font-extrabold text-[#3E2817]">
                {moment.caption}
              </span>
              <span className="shrink-0 text-sm">🐾</span>
              <PencilLine className="h-3 w-3 shrink-0 text-[#B08A72] opacity-0 transition group-hover:opacity-100" />
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              persistMoment({
                ...moment,
                likedByMe: !moment.likedByMe,
                likes: moment.likedByMe
                  ? Math.max(0, moment.likes - 1)
                  : moment.likes + 1,
              })
            }
            className="inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-sm font-bold text-[#5C4432] transition active:scale-95"
          >
            <Heart
              className={`h-4.5 w-4.5 ${
                moment.likedByMe
                  ? "fill-[#E05252] text-[#E05252]"
                  : "fill-[#F29B9B] text-[#E05252]"
              }`}
            />
            <span>{moment.likes}</span>
          </button>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2 px-0.5">
          <span className="text-[11px] font-medium text-[#9B826D]">
            {moment.dateLabel}
          </span>
          <div className="flex items-center gap-1.5">
            <Link
              href="/records"
              className="inline-flex items-center gap-1 rounded-full bg-[#FAF3EA] px-2.5 py-0.5 text-[10px] font-bold text-[#7A5D47] hover:bg-[#F2E5D5]"
            >
              <Tag className="h-3 w-3" />
              <span>紀錄</span>
            </Link>
            <button
              type="button"
              onClick={() => momentFileRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-full bg-[#FAF3EA] px-2.5 py-0.5 text-[10px] font-bold text-[#7A5D47] hover:bg-[#F2E5D5]"
            >
              <Camera className="h-3 w-3" />
              <span>{activePet.name}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4. 今日健康：飲水 / 睡眠 / 運動 */}
      <section className="rounded-3xl border border-[#EFE3D4] bg-white px-4 py-3 shadow-xs">
        <button
          type="button"
          onClick={() => setEditingHealth((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <p className="text-[13px] font-extrabold text-[#4A2E1A]">今日健康：</p>
            <p className="mt-0.5 text-xs font-medium text-[#5C4432]">
              飲水 {health.waterMl}ml <span className="mx-1 text-[#D8C7B4]">|</span>{" "}
              睡眠 {health.sleepHr}hr <span className="mx-1 text-[#D8C7B4]">|</span>{" "}
              運動 {health.exerciseMin}min
            </p>
          </div>
          <ChevronRight
            className={`h-4.5 w-4.5 text-[#9B826D] transition ${
              editingHealth ? "rotate-90" : ""
            }`}
          />
        </button>

        {editingHealth && (
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#F4ECE1] pt-3 text-xs">
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold text-[#7A5D47]">
                飲水 (ml)
              </span>
              <input
                type="number"
                min={0}
                value={health.waterMl}
                onChange={(e) =>
                  handleSaveHealth({
                    ...health,
                    waterMl: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full rounded-xl border border-[#E5D4C1] bg-[#FFFDF9] px-2 py-1.5 text-xs outline-none focus:border-[#9A633A]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold text-[#7A5D47]">
                睡眠 (hr)
              </span>
              <input
                type="number"
                min={0}
                max={24}
                step={0.5}
                value={health.sleepHr}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  handleSaveHealth({
                    ...health,
                    sleepHr: Number.isFinite(val)
                      ? Math.min(24, Math.max(0, val))
                      : 0,
                  });
                }}
                className="w-full rounded-xl border border-[#E5D4C1] bg-[#FFFDF9] px-2 py-1.5 text-xs outline-none focus:border-[#9A633A]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold text-[#7A5D47]">
                運動 (min)
              </span>
              <input
                type="number"
                min={0}
                value={health.exerciseMin}
                onChange={(e) =>
                  handleSaveHealth({
                    ...health,
                    exerciseMin: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full rounded-xl border border-[#E5D4C1] bg-[#FFFDF9] px-2 py-1.5 text-xs outline-none focus:border-[#9A633A]"
              />
            </label>
          </div>
        )}
      </section>
    </div>
  );
}
