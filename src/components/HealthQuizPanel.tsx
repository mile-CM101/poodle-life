"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Gift,
  HeartPulse,
  Info,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  ToyBrick,
  Utensils,
  Wrench,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { HEALTH_QUIZ_QUESTIONS } from "@/lib/healthQuiz";
import {
  PersonalizedRecommendation,
  RecommendationItem,
} from "@/types/poodle";

export const QUIZ_STORAGE_KEY = "poodle-life-quiz-v1";

type RecCategoryKey =
  | "nutrition"
  | "treats"
  | "supplements"
  | "toys"
  | "accessories";

const CATEGORY_META: Array<{
  key: RecCategoryKey;
  label: string;
  Icon: React.ElementType;
  badgeClass: string;
}> = [
  {
    key: "nutrition",
    label: "營養主食",
    Icon: Utensils,
    badgeClass: "bg-[#FBF0E6] text-[#8B5230]",
  },
  {
    key: "treats",
    label: "健康零食",
    Icon: Gift,
    badgeClass: "bg-[#F7EFE0] text-[#7A542B]",
  },
  {
    key: "supplements",
    label: "機能保健",
    Icon: HeartPulse,
    badgeClass: "bg-[#EAF4EE] text-[#2E5341]",
  },
  {
    key: "toys",
    label: "益智玩具",
    Icon: ToyBrick,
    badgeClass: "bg-[#E8F2F3] text-[#355256]",
  },
  {
    key: "accessories",
    label: "照護配件",
    Icon: Wrench,
    badgeClass: "bg-[#F3EBF5] text-[#5B4163]",
  },
];

export function HealthQuizPanel() {
  const { activePet, geminiApiKey } = useAppState();
  const [hydrated, setHydrated] = useState(false);
  const [savedByPet, setSavedByPet] = useState<
    Record<string, PersonalizedRecommendation>
  >({});
  const [isQuizMode, setIsQuizMode] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [activeCat, setActiveCat] = useState<RecCategoryKey>("nutrition");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(QUIZ_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<
          string,
          PersonalizedRecommendation
        >;
        if (parsed && typeof parsed === "object") {
          setSavedByPet(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  const currentResult = useMemo(
    () => savedByPet[activePet.id] ?? null,
    [savedByPet, activePet.id]
  );

  useEffect(() => {
    if (!hydrated) return;
    if (currentResult) {
      setIsQuizMode(false);
      setAnswers(currentResult.answers || {});
    } else {
      setIsQuizMode(true);
      setCurrentIndex(0);
      setAnswers({});
    }
  }, [hydrated, activePet.id, currentResult]);

  const currentQuestion = HEALTH_QUIZ_QUESTIONS[currentIndex];
  const answeredCount = useMemo(
    () =>
      HEALTH_QUIZ_QUESTIONS.filter((q) => Boolean(answers[q.id])).length,
    [answers]
  );
  const allAnswered = answeredCount === HEALTH_QUIZ_QUESTIONS.length;
  const progressPct = Math.round(
    ((currentIndex + 1) / HEALTH_QUIZ_QUESTIONS.length) * 100
  );

  const handleSelectOption = (option: string) => {
    const nextAnswers = { ...answers, [currentQuestion.id]: option };
    setAnswers(nextAnswers);
    if (currentIndex < HEALTH_QUIZ_QUESTIONS.length - 1) {
      window.setTimeout(() => {
        setCurrentIndex((prev) =>
          Math.min(HEALTH_QUIZ_QUESTIONS.length - 1, prev + 1)
        );
      }, 140);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!allAnswered || loading) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (geminiApiKey) {
        headers["x-gemini-api-key"] = geminiApiKey;
      }
      const res = await fetch("/api/ai/recommend", {
        method: "POST",
        headers,
        body: JSON.stringify({
          pet: activePet,
          answers,
        }),
      });
      const data = (await res.json()) as PersonalizedRecommendation & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "分析失敗，請稍後再試");
      }
      const nextMap = { ...savedByPet, [activePet.id]: data };
      setSavedByPet(nextMap);
      try {
        window.localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(nextMap));
      } catch {
        // Ignore storage error
      }
      setActiveCat("nutrition");
      setIsQuizMode(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "無法產出推薦");
    } finally {
      setLoading(false);
    }
  };

  if (!hydrated) {
    return (
      <div className="rounded-3xl border border-[#EFE3D4] bg-white p-6 text-center text-xs text-[#8A705B]">
        載入「一問懂牠」問卷中...
      </div>
    );
  }

  // ===== View A: 13-Question Wizard =====
  if (isQuizMode || !currentResult) {
    const selectedOpt = answers[currentQuestion.id];
    return (
      <div className="space-y-3.5">
        <section className="rounded-3xl border border-[#EED9C4] bg-gradient-to-br from-[#FFFDF9] to-[#FBF1E4] p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F2DEC5] px-2.5 py-0.5 text-[10px] font-bold text-[#7A4B28]">
                <Sparkles className="h-3 w-3" />
                一問懂牠・13 題健康問卷
              </span>
              <h2 className="mt-1.5 text-base font-bold text-[#4A2E1A]">
                替 {activePet.name} 找出真正適配的照護與用品
              </h2>
            </div>
            {currentResult && (
              <button
                type="button"
                onClick={() => setIsQuizMode(false)}
                className="shrink-0 rounded-full border border-[#E5D3BE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#7A5D47]"
              >
                返回結果
              </button>
            )}
          </div>

          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#7A5D47]">
              <span>
                第 {currentQuestion.step} / {HEALTH_QUIZ_QUESTIONS.length} 題（已完成{" "}
                {answeredCount} 題）
              </span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFE3D4]">
              <div
                className="h-full rounded-full bg-[#9A633A] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
          <span className="inline-block rounded-full bg-[#FAF3EA] px-2.5 py-0.5 text-[10px] font-bold text-[#8B5732]">
            {currentQuestion.dimension}
          </span>
          <h3 className="mt-2 text-[15px] font-bold leading-snug text-[#3E2817]">
            {currentQuestion.question}
          </h3>

          <div className="mt-3 space-y-2">
            {currentQuestion.options.map((opt) => {
              const isSelected = selectedOpt === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleSelectOption(opt)}
                  className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left text-xs font-semibold transition ${
                    isSelected
                      ? "border-[#9A633A] bg-[#FBF2E6] text-[#5C3A21] shadow-2xs"
                      : "border-[#EFE3D4] bg-[#FFFDF9] text-[#5C4432] hover:bg-[#FAF3EA]"
                  }`}
                >
                  <span>{opt}</span>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      isSelected
                        ? "border-[#9A633A] bg-[#9A633A] text-white"
                        : "border-[#D8C7B4] bg-white"
                    }`}
                  >
                    {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 rounded-full border border-[#E5D3BE] bg-white px-3.5 py-2 text-xs font-semibold text-[#6E4B2E] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>上一題</span>
            </button>

            {currentIndex < HEALTH_QUIZ_QUESTIONS.length - 1 ? (
              <button
                type="button"
                disabled={!selectedOpt}
                onClick={() =>
                  setCurrentIndex((p) =>
                    Math.min(HEALTH_QUIZ_QUESTIONS.length - 1, p + 1)
                  )
                }
                className="inline-flex items-center gap-1 rounded-full bg-[#9A633A] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
              >
                <span>下一題</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!allAnswered || loading}
                onClick={handleSubmitQuiz}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#497B60] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#3A654E] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{loading ? "AI 適配分析中..." : "產出 AI 專屬適配推薦"}</span>
              </button>
            )}
          </div>

          {errorMsg && (
            <p className="mt-3 rounded-xl bg-[#FDECEA] px-3 py-2 text-xs text-[#9E352B]">
              {errorMsg}
            </p>
          )}
        </section>
      </div>
    );
  }

  // ===== View B: Personalized Recommendation Dashboard =====
  const items: RecommendationItem[] = currentResult.categories[activeCat] ?? [];
  const activeMeta =
    CATEGORY_META.find((m) => m.key === activeCat) ?? CATEGORY_META[0];

  return (
    <div className="space-y-3.5">
      <section className="rounded-3xl border border-[#CDE0D3] bg-gradient-to-br from-[#F4FAF6] to-[#FFFDF9] p-4 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F3EE] px-2.5 py-0.5 text-[10px] font-bold text-[#2F735B]">
              <Sparkles className="h-3 w-3" />
              {currentResult.source === "ai"
                ? "AI 個人化適配報告"
                : "個人化規則適配報告"}
            </span>
            <h2 className="mt-1.5 text-base font-bold text-[#2E5341]">
              {activePet.name} 的專屬懂牠推薦
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setCurrentIndex(0);
              setIsQuizMode(true);
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#CDE0D3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2E5341]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>重測</span>
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#3D5246]">
          {currentResult.summary}
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {currentResult.careFocus.map((focus) => (
            <span
              key={focus}
              className="rounded-full bg-[#497B60] px-2.5 py-0.5 text-[11px] font-bold text-white"
            >
              重點：{focus}
            </span>
          ))}
        </div>
      </section>

      {/* 5 Category Tabs */}
      <div className="grid grid-cols-5 gap-1 rounded-2xl border border-[#EFE3D4] bg-[#FBF2E6] p-1">
        {CATEGORY_META.map((cat) => {
          const Icon = cat.Icon;
          const active = activeCat === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCat(cat.key)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
                active
                  ? "bg-[#9A633A] text-white shadow-2xs"
                  : "text-[#7A5D47] hover:bg-white/70"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="truncate">{cat.label.slice(0, 2)}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Category Recommendation Cards */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#4A2E1A]">
            <activeMeta.Icon className="h-4 w-4 text-[#9A633A]" />
            <span>{activeMeta.label}推薦（{items.length}）</span>
          </h3>
          <span className="text-[10px] text-[#8A705B]">
            依 13 題問卷結果排序
          </span>
        </div>

        {items.map((item, idx) => (
          <article
            key={`${activeCat}-${idx}`}
            className="rounded-2xl border border-[#EFE3D4] bg-white p-3.5 shadow-2xs"
          >
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-sm font-bold text-[#3E2817]">{item.name}</h4>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  item.priority === "高"
                    ? "bg-[#FDECEA] text-[#A53A2E]"
                    : activeMeta.badgeClass
                }`}
              >
                {item.priority === "高" ? "優先推薦" : "進階搭配"}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5C4432]">
              <strong className="font-semibold text-[#7A4B28]">
                為何適合 {activePet.name}：
              </strong>
              {item.reason}
            </p>
            {item.caution && (
              <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-[#FFF6EA] px-2.5 py-1.5 text-[11px] text-[#7D4F2A]">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B67E52]" />
                <span>{item.caution}</span>
              </p>
            )}
          </article>
        ))}
      </section>

      {/* Daily Care Tips */}
      <section className="rounded-2xl border border-[#EEDAC5] bg-[#FDF5EC] p-3.5">
        <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-[#6E4924]">
          <Sparkles className="h-4 w-4 text-[#9A633A]" />
          <span>搭配日常照護建議</span>
        </h3>
        <ul className="space-y-1.5 text-xs leading-relaxed text-[#5C4432]">
          {currentResult.dailyCareTips.map((tip, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B67E52]" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#8A705B]">
        <Info className="h-3.5 w-3.5" />
        <span>推薦僅供日常選購與照護參考，不取代獸醫診療。</span>
      </p>
    </div>
  );
}
