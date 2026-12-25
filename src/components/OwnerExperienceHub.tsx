"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Flag,
  Loader2,
  MessageSquarePlus,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  X,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import type { CommunityInsightsResponse } from "@/app/api/ai/community-insights/route";

const OWNER_EXP_STORAGE = "poodle-life-owner-exp-v1";

export type ExperienceCategory =
  | "刷牙與口腔"
  | "飲食與腸胃"
  | "美容與淚溝"
  | "醫院體驗"
  | "寄宿與美容"
  | "安寧與善終";

const EXP_CATEGORIES: ExperienceCategory[] = [
  "刷牙與口腔",
  "飲食與腸胃",
  "美容與淚溝",
  "醫院體驗",
  "寄宿與美容",
  "安寧與善終",
];

const AGE_STAGES = ["幼犬（<1歲）", "成犬（1–7歲）", "熟齡（7–11歲）", "高齡（11歲+）"];

interface OwnerExperienceEntry {
  id: string;
  author: string;
  category: ExperienceCategory;
  ageStage: string;
  serviceName?: string;
  content: string;
  createdAt: string;
  helpfulCount: number;
  likedByMe?: boolean;
  flaggedForReview?: boolean;
  isMedicalRelated?: boolean;
}

const MEDICAL_PATTERN = /藥|抗生素|止吐|處方|洗牙|麻醉|發炎|血便|心臟|腎臟|安樂|劑量/;

const DEFAULT_EXPERIENCES: OwnerExperienceEntry[] = [
  {
    id: "exp-1",
    author: "奶茶媽（台北）",
    category: "刷牙與口腔",
    ageStage: "成犬（1–7歲）",
    content:
      "之前一拿牙刷就跑，後來改用超軟指套沾一點酵素牙膏先舔 5 天，第 2 週才開始輕碰上排臼齒外側，現在每天可以安靜刷 40 秒。",
    createdAt: "2026/12/18",
    helpfulCount: 42,
  },
  {
    id: "exp-2",
    author: "布丁爸（新北）",
    category: "刷牙與口腔",
    ageStage: "熟齡（7–11歲）",
    content:
      "熟齡貴賓比較容易抗拒冷牙膏，我們會在刷牙前把指套泡溫水，刷完立刻給一小塊低卡獎勵，配合度提升超多。醫師建議臼齒縫隙最難刷，需要多帶幾下。",
    createdAt: "2026/12/16",
    helpfulCount: 31,
  },
  {
    id: "exp-3",
    author: "歐蕾家（台中）",
    category: "飲食與腸胃",
    ageStage: "成犬（1–7歲）",
    content:
      "換飼料時若只花 3 天一定軟便，後來拉長到 10 天慢慢加比例，搭配溫水泡軟與益生菌就非常穩定。",
    createdAt: "2026/12/14",
    helpfulCount: 27,
    isMedicalRelated: false,
  },
  {
    id: "exp-4",
    author: "麻糬姐（高雄）",
    category: "醫院體驗",
    ageStage: "高齡（11歲+）",
    serviceName: "住家附近小型犬友善動物醫院",
    content:
      "建議看診前先把生活品質分數跟嘔吐時間拍照整理好，現場跟獸醫溝通洗牙與麻醉風險評估省下超多時間，醫師也更容易判斷。",
    createdAt: "2026/12/12",
    helpfulCount: 19,
    isMedicalRelated: true,
    flaggedForReview: true,
  },
  {
    id: "exp-5",
    author: "球球爸（桃園）",
    category: "寄宿與美容",
    ageStage: "成犬（1–7歲）",
    serviceName: "獨立包廂寵物旅館",
    content:
      "貴賓很黏人，提前印好「住宿交代單」標註怕打雷、耳後容易打結跟每餐克數，保母回報的狀況精準很多，接回家也比較沒分離焦慮。",
    createdAt: "2026/12/10",
    helpfulCount: 16,
  },
];

export function OwnerExperienceHub() {
  const { geminiApiKey, state } = useAppState();
  const [entries, setEntries] = useState<OwnerExperienceEntry[]>(DEFAULT_EXPERIENCES);
  const [hydrated, setHydrated] = useState(false);
  const [selectedCat, setSelectedCat] = useState<"全部" | ExperienceCategory>("全部");
  const [insights, setInsights] = useState<CommunityInsightsResponse | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  // Form states
  const [newCat, setNewCat] = useState<ExperienceCategory>("刷牙與口腔");
  const [newAge, setNewAge] = useState(AGE_STAGES[1]);
  const [newService, setNewService] = useState("");
  const [newContent, setNewContent] = useState("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(OWNER_EXP_STORAGE);
      if (raw) {
        const parsed = JSON.parse(raw) as OwnerExperienceEntry[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setEntries(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(OWNER_EXP_STORAGE, JSON.stringify(entries));
    } catch {
      // Ignore storage errors
    }
  }, [entries, hydrated]);

  const filteredEntries = useMemo(() => {
    if (selectedCat === "全部") return entries;
    return entries.filter((e) => e.category === selectedCat);
  }, [entries, selectedCat]);

  const handleAnalyzeTrends = async () => {
    if (analyzing || filteredEntries.length === 0) return;
    setAnalyzing(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (geminiApiKey) headers["x-gemini-api-key"] = geminiApiKey;
      const res = await fetch("/api/ai/community-insights", {
        method: "POST",
        headers,
        body: JSON.stringify({
          entries: filteredEntries,
          category: selectedCat,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as CommunityInsightsResponse;
        setInsights(data);
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmitExperience = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    const isMed = MEDICAL_PATTERN.test(newContent);
    const now = new Date();
    const dateLabel = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(
      2,
      "0"
    )}/${String(now.getDate()).padStart(2, "0")}`;

    const entry: OwnerExperienceEntry = {
      id: `exp-${Date.now()}`,
      author: (state.userName || "貴賓飼主").trim(),
      category: newCat,
      ageStage: newAge,
      serviceName: newService.trim() || undefined,
      content: newContent.trim(),
      createdAt: dateLabel,
      helpfulCount: 1,
      likedByMe: true,
      isMedicalRelated: isMed,
      flaggedForReview: isMed,
    };

    setEntries((prev) => [entry, ...prev]);
    setNewContent("");
    setNewService("");
    setShowAddModal(false);
    setInsights(null);
  };

  const handleToggleHelpful = (id: string) => {
    setEntries((prev) =>
      prev.map((e) =>
        e.id === id
          ? {
              ...e,
              likedByMe: !e.likedByMe,
              helpfulCount: e.likedByMe
                ? Math.max(0, e.helpfulCount - 1)
                : e.helpfulCount + 1,
            }
          : e
      )
    );
  };

  const handleToggleFlag = (id: string) => {
    setEntries((prev) =>
      prev.map((e) =>
        e.id === id ? { ...e, flaggedForReview: !e.flaggedForReview } : e
      )
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Trust Motto & Dual-Layer Badge Legend */}
      <section className="rounded-3xl border border-[#EED9B5] bg-gradient-to-br from-[#FFF9EE] to-[#F6FAF7] p-3.5 shadow-xs">
        <p className="text-center text-xs font-bold text-[#5C3A21]">
          「讓飼主分享經驗，讓 AI 整理知識，讓專業把關安全」
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2 text-[10px]">
          <div className="flex items-start gap-1.5 rounded-xl border border-[#F0D9B5] bg-[#FFF8E6] px-2.5 py-2 text-[#7A5416]">
            <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-[#D9962B]" />
            <span>
              <strong>飼主經驗統計</strong>
              <br />
              人氣高 ≠ 醫療效果最好
            </span>
          </div>
          <div className="flex items-start gap-1.5 rounded-xl border border-[#CDE0D3] bg-[#EAF4EE] px-2.5 py-2 text-[#2E5341]">
            <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-[#2F735B]" />
            <span>
              <strong>專業審核知識</strong>
              <br />
              RAG 醫療處置安全把關
            </span>
          </div>
        </div>
      </section>

      {/* AI Clustering & Trend Engine Card */}
      <section className="rounded-3xl border border-[#CEE1E2] bg-white p-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#355256]">
              <Sparkles className="h-4 w-4 text-[#497B80]" />
              <span>AI 自動分類與趨勢統計</span>
            </h2>
            <p className="mt-0.5 text-[10px] text-[#5F7B7F]">
              彙整目前 {filteredEntries.length} 則經驗並自動標記需專業審核項目
            </p>
          </div>
          <button
            type="button"
            disabled={analyzing || filteredEntries.length === 0}
            onClick={handleAnalyzeTrends}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#497B80] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#3A6469] disabled:opacity-50"
          >
            {analyzing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{analyzing ? "分析中..." : "AI 歸類分析"}</span>
          </button>
        </div>

        {insights ? (
          <div className="mt-3 space-y-2.5">
            <p className="rounded-2xl bg-[#F2F8F8] px-3 py-2 text-xs leading-relaxed text-[#355256]">
              {insights.trendInsight}
            </p>
            <div className="space-y-2">
              {insights.clusters.map((cluster, idx) => (
                <div
                  key={`${cluster.title}-${idx}`}
                  className="rounded-2xl border border-[#E5EEF0] bg-[#FAFDFD] p-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-bold text-[#2F4A4E]">
                      {cluster.title}（{cluster.count} 則去重）
                    </span>
                    {cluster.requiresVetReview ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF1EF] px-2 py-0.5 text-[10px] font-bold text-[#A53A2E]">
                        <AlertTriangle className="h-3 w-3" />
                        涉醫療・待專業審核
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF6DF] px-2 py-0.5 text-[10px] font-bold text-[#8A5A10]">
                        日常照護經驗
                      </span>
                    )}
                  </div>
                  <p className="mt-1 leading-relaxed text-[#4E6468]">
                    {cluster.summary}
                  </p>
                  <p className="mt-1 text-[10px] text-[#6B8589]">
                    {cluster.ageNote}
                  </p>
                </div>
              ))}
            </div>
            <p className="flex items-start gap-1.5 rounded-xl bg-[#FFF6EA] px-2.5 py-2 text-[11px] text-[#7D4F2A]">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B67E52]" />
              <span>{insights.safetyReminder}</span>
            </p>
          </div>
        ) : (
          <p className="mt-2.5 rounded-xl bg-[#FAF3EA] px-3 py-2 text-[11px] text-[#7A5D47]">
            點擊「AI 歸類分析」，將自動對下方飼主經驗做主題去重、年齡差異摘要與醫療風險標記。
          </p>
        )}
      </section>

      {/* Share Experience CTA + Filter Pills */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-[#5C3A21]">
          飼主經驗回報（{filteredEntries.length}）
        </h3>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1 rounded-full bg-[#9A633A] px-3 py-1.5 text-[11px] font-bold text-white shadow-2xs transition hover:bg-[#7F4E29]"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" />
          <span>分享我的經驗</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(["全部", ...EXP_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setSelectedCat(cat);
              setInsights(null);
            }}
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
              selectedCat === cat
                ? "bg-[#9A633A] text-white"
                : "border border-[#EADBC9] bg-white text-[#7A5D47] hover:bg-[#FAF3EA]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Experience Cards */}
      <div className="space-y-2.5">
        {filteredEntries.map((item) => (
          <article
            key={item.id}
            className="rounded-2xl border border-[#EFE3D4] bg-white p-3.5 shadow-2xs"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF6DF] px-2 py-0.5 text-[10px] font-bold text-[#8A5A10]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#D9962B]" />
                飼主經驗
              </span>
              <span className="rounded-full bg-[#FAF3EA] px-2 py-0.5 text-[10px] font-semibold text-[#7A5D47]">
                {item.category}
              </span>
              <span className="rounded-full bg-[#F5F2EE] px-2 py-0.5 text-[10px] text-[#6B5A4D]">
                {item.ageStage}
              </span>
              {item.flaggedForReview && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF1EF] px-2 py-0.5 text-[10px] font-bold text-[#A53A2E]">
                  <AlertTriangle className="h-3 w-3" />
                  待專業審核
                </span>
              )}
            </div>

            {item.serviceName && (
              <p className="mt-1.5 text-[11px] font-semibold text-[#497B60]">
                服務／地點：{item.serviceName}
              </p>
            )}

            <p className="mt-1.5 text-xs leading-relaxed text-[#4A3525]">
              {item.content}
            </p>

            <div className="mt-2.5 flex items-center justify-between border-t border-[#F6ECE0] pt-2 text-[11px] text-[#8A705B]">
              <span>
                {item.author} · {item.createdAt}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleHelpful(item.id)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                    item.likedByMe
                      ? "bg-[#9A633A] text-white"
                      : "border border-[#EADBC9] bg-[#FFFBF6] text-[#7A5D47]"
                  }`}
                >
                  <ThumbsUp className="h-3 w-3" />
                  <span>有同感 {item.helpfulCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleFlag(item.id)}
                  title="標記需專業審核"
                  className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                    item.flaggedForReview
                      ? "bg-[#FDF1EF] text-[#A53A2E]"
                      : "text-[#9B826D] hover:bg-[#FAF3EA]"
                  }`}
                >
                  <Flag className="h-3 w-3" />
                  <span>{item.flaggedForReview ? "已標記" : "標記"}</span>
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Add Experience Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-label="分享我的飼主經驗"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleSubmitExperience}
            className="w-full max-w-[380px] rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#4A2E1A]">
                分享我的貴賓犬照護經驗
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="關閉"
                className="rounded-full p-1 text-[#8A705B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    主題分類
                  </label>
                  <select
                    value={newCat}
                    onChange={(e) =>
                      setNewCat(e.target.value as ExperienceCategory)
                    }
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2.5 py-2 outline-none focus:border-[#9A633A]"
                  >
                    {EXP_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    毛孩年齡層
                  </label>
                  <select
                    value={newAge}
                    onChange={(e) => setNewAge(e.target.value)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2.5 py-2 outline-none focus:border-[#9A633A]"
                  >
                    {AGE_STAGES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  醫院／寄宿／美容單位（選填）
                </label>
                <input
                  value={newService}
                  onChange={(e) => setNewService(e.target.value)}
                  placeholder="例如：XX 動物醫院、XX 寵物旅館"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none focus:border-[#9A633A]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  經驗分享內容
                </label>
                <textarea
                  rows={4}
                  required
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="分享你的實際作法、遇到的困難或服務體驗..."
                  className="w-full resize-none rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none focus:border-[#9A633A]"
                />
                <p className="mt-1 text-[10px] text-[#8A705B]">
                  若內容包含用藥、麻醉、疾病處置等關鍵字，系統將自動標記「待專業審核」。
                </p>
              </div>
              <button
                type="submit"
                className="w-full rounded-full bg-[#9A633A] py-2.5 text-sm font-bold text-white hover:bg-[#7F4E29]"
              >
                送出經驗回報
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
