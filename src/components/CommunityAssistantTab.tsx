"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ExternalLink,
  Link2,
  PencilLine,
  Plus,
  Search,
  Sparkles,
  Star,
  Users,
  X,
} from "lucide-react";
import { OwnerExperienceHub } from "@/components/OwnerExperienceHub";
import { useAppState } from "@/context/AppContext";
import { CommunityGroup } from "@/types/poodle";

const CUSTOM_COMMUNITIES_STORAGE = "poodle-life-custom-communities-v1";
const URL_OVERRIDES_STORAGE = "poodle-life-community-overrides-v1";

const SUGGESTED_KEYWORDS = [
  "貴賓犬",
  "玩具貴賓",
  "茶杯貴賓",
  "老犬照護",
  "低敏鮮食",
  "膝關節保養",
  "寵物友善住宿",
  "走失協尋",
];

function normalizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function buildFbGroupSearchUrl(keyword: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(
    `site:facebook.com/groups ${keyword}`
  )}`;
}

function buildFbInAppSearchUrl(keyword: string): string {
  return `https://www.facebook.com/search/top/?q=${encodeURIComponent(
    `${keyword} 社團`
  )}`;
}

function buildLineOpenChatSearchUrl(keyword: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(
    `site:line.me/ti/g2 ${keyword}`
  )}`;
}

function isDirectFbGroupUrl(url: string): boolean {
  return /^https?:\/\/(www\.|m\.)?facebook\.com\/groups\/[^/?#]+/i.test(url);
}

const CURATED_COMMUNITIES: CommunityGroup[] = [
  {
    id: "comm-1",
    name: "台灣貴賓犬交流大家庭（玩具／迷你／茶杯）",
    platform: "Facebook",
    badge: "今日熱議",
    description:
      "分享貴賓犬日常照護、美容造型靈感、刷牙經驗與各地推薦動物醫院。",
    tags: ["貴賓犬", "玩具貴賓", "茶杯貴賓"],
    url: buildFbGroupSearchUrl("台灣 貴賓犬 交流"),
  },
  {
    id: "comm-2",
    name: "老犬・高齡犬照護與安適陪伴筆記",
    platform: "LINE 社群",
    badge: "最新更新",
    description:
      "交流 7 歲以上熟齡毛孩防滑居家、飲食調整、生活品質評估與安寧經驗。",
    tags: ["老犬照護", "膝關節保養", "貴賓犬"],
    url: buildLineOpenChatSearchUrl("老犬 照護 狗狗"),
  },
  {
    id: "comm-3",
    name: "Dcard 寵物板｜貴賓犬鮮食與腸胃心得",
    platform: "Dcard",
    badge: "本週精選",
    description:
      "年輕飼主分享低敏鮮食食譜、益生菌開箱、飼料熱量計算與挑食解法。",
    tags: ["低敏鮮食", "玩具貴賓", "貴賓犬"],
    url: "https://www.dcard.tw/f/pet?query=%E8%B2%B4%E8%B3%93",
  },
  {
    id: "comm-4",
    name: "Threads 台灣毛孩友善住宿＆出遊推薦",
    platform: "Threads",
    badge: "熱門話題",
    description:
      "即時更新全台寵物友善飯店、民宿、咖啡廳實住心得與寄宿注意事項。",
    tags: ["寵物友善住宿", "貴賓犬"],
    url: "https://www.threads.net/search?q=%E5%AF%B5%E7%89%A9%E5%8F%8B%E5%96%84%E4%BD%8F%E5%AE%BF",
  },
  {
    id: "comm-5",
    name: "小型犬膝關節與牙周保健實戰社團",
    platform: "Facebook",
    badge: "醫療交流",
    description:
      "專注討論膝蓋骨異位術後照護、居家復健、洗牙評估與保險理賠經驗。",
    tags: ["膝關節保養", "老犬照護", "茶杯貴賓"],
    url: buildFbGroupSearchUrl("台灣 小型犬 膝關節 牙周 照護"),
  },
  {
    id: "comm-6",
    name: "全台寵物走失協尋即時通報站",
    platform: "Facebook",
    badge: "急難互助",
    description:
      "第一時間擴散毛孩協尋啟事、提供晶片協尋與社區熱心志工轉貼協助。",
    tags: ["走失協尋", "貴賓犬"],
    url: buildFbGroupSearchUrl("台灣 寵物 走失 協尋 救援"),
  },
];

function getPlatformBadge(platform: CommunityGroup["platform"]) {
  switch (platform) {
    case "Facebook":
      return "bg-[#E7F0FC] text-[#285A9C]";
    case "LINE 社群":
      return "bg-[#E6F6EC] text-[#1E7E45]";
    case "Dcard":
      return "bg-[#E8F3F8] text-[#1A5D7A]";
    case "Threads":
      return "bg-[#EFECE8] text-[#3E2817]";
  }
}

export function CommunityAssistantTab() {
  const { state, toggleFavoriteCommunity, isFavoriteCommunity } = useAppState();
  const [innerTab, setInnerTab] = useState<"experience" | "groups">("experience");
  const [searchText, setSearchText] = useState("");
  const [customGroups, setCustomGroups] = useState<CommunityGroup[]>([]);
  const [urlOverrides, setUrlOverrides] = useState<Record<string, string>>({});
  const [storageHydrated, setStorageHydrated] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPlatform, setNewPlatform] =
    useState<CommunityGroup["platform"]>("Facebook");
  const [newDesc, setNewDesc] = useState("");
  const [newUrl, setNewUrl] = useState("");

  const [editingGroup, setEditingGroup] = useState<CommunityGroup | null>(null);
  const [editUrlInput, setEditUrlInput] = useState("");

  useEffect(() => {
    try {
      const savedCustom = window.localStorage.getItem(
        CUSTOM_COMMUNITIES_STORAGE
      );
      if (savedCustom) {
        const parsed = JSON.parse(savedCustom) as CommunityGroup[];
        if (Array.isArray(parsed)) setCustomGroups(parsed);
      }
      const savedOverrides = window.localStorage.getItem(URL_OVERRIDES_STORAGE);
      if (savedOverrides) {
        const parsed = JSON.parse(savedOverrides) as Record<string, string>;
        if (parsed && typeof parsed === "object") setUrlOverrides(parsed);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setStorageHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      window.localStorage.setItem(
        CUSTOM_COMMUNITIES_STORAGE,
        JSON.stringify(customGroups)
      );
      window.localStorage.setItem(
        URL_OVERRIDES_STORAGE,
        JSON.stringify(urlOverrides)
      );
    } catch {
      // Ignore storage errors
    }
  }, [customGroups, urlOverrides, storageHydrated]);

  const curatedById = useMemo(
    () => new Map(CURATED_COMMUNITIES.map((g) => [g.id, g])),
    []
  );

  const getEffectiveUrl = (group: CommunityGroup): string => {
    const override = urlOverrides[group.id];
    if (override) return normalizeExternalUrl(override);
    const raw = normalizeExternalUrl(group.url);
    // Upgrade legacy broken facebook.com/search/groups/ URLs stored in old favorites
    if (
      raw.includes("facebook.com/search/groups/") ||
      raw === "https://line.me/ti/g2/"
    ) {
      const curated = curatedById.get(group.id);
      if (curated) return curated.url;
      return group.platform === "LINE 社群"
        ? buildLineOpenChatSearchUrl(group.name)
        : buildFbGroupSearchUrl(group.name);
    }
    return raw;
  };

  const favoriteCommunities = useMemo(
    () => state.favoriteCommunities ?? [],
    [state.favoriteCommunities]
  );

  const allGroups = useMemo(
    () => [...customGroups, ...CURATED_COMMUNITIES],
    [customGroups]
  );

  const filteredGroups = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return allGroups;
    return allGroups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.platform.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [allGroups, searchText]);

  const activeQuery = searchText.trim() || "貴賓犬";

  const handleAddCustomGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const normalizedInputUrl = normalizeExternalUrl(newUrl);
    const fallbackUrl =
      newPlatform === "Facebook"
        ? buildFbGroupSearchUrl(newName.trim())
        : newPlatform === "LINE 社群"
          ? buildLineOpenChatSearchUrl(newName.trim())
          : newPlatform === "Dcard"
            ? `https://www.dcard.tw/f/pet?query=${encodeURIComponent(
                newName.trim()
              )}`
            : `https://www.threads.net/search?q=${encodeURIComponent(
                newName.trim()
              )}`;

    const newGroup: CommunityGroup = {
      id: `comm-custom-${Date.now()}`,
      name: newName.trim(),
      platform: newPlatform,
      badge: "自訂社團",
      description: newDesc.trim() || "使用者自訂的毛小孩交流社團。",
      tags: ["貴賓犬"],
      url: normalizedInputUrl || fallbackUrl,
    };
    setCustomGroups((prev) => [newGroup, ...prev]);
    toggleFavoriteCommunity(newGroup);
    setNewName("");
    setNewDesc("");
    setNewUrl("");
    setShowAddModal(false);
  };

  const openEditUrlModal = (group: CommunityGroup) => {
    setEditingGroup(group);
    setEditUrlInput(urlOverrides[group.id] || "");
  };

  const handleSaveEditUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGroup) return;
    const normalized = normalizeExternalUrl(editUrlInput);
    setUrlOverrides((prev) => {
      const next = { ...prev };
      if (normalized) {
        next[editingGroup.id] = normalized;
      } else {
        delete next[editingGroup.id];
      }
      return next;
    });
    setEditingGroup(null);
    setEditUrlInput("");
  };

  return (
    <div className="space-y-3.5">
      {/* Inner 2-Tab Switcher: 飼主經驗庫 & AI 趨勢 | 外部社團目錄 */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#EFE3D4] bg-[#FBF2E6] p-1">
        <button
          type="button"
          onClick={() => setInnerTab("experience")}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition ${
            innerTab === "experience"
              ? "bg-[#497B80] text-white shadow-xs"
              : "text-[#5F7B7F] hover:bg-white/70"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>飼主經驗庫 & 趨勢</span>
        </button>
        <button
          type="button"
          onClick={() => setInnerTab("groups")}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition ${
            innerTab === "groups"
              ? "bg-[#497B60] text-white shadow-xs"
              : "text-[#3B614C] hover:bg-white/70"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>外部社團目錄</span>
        </button>
      </div>

      {innerTab === "experience" ? (
        <OwnerExperienceHub />
      ) : (
      <>
      {/* Top Favorite Communities Section */}
      <section className="rounded-3xl border border-[#F0D9B5] bg-[#FFF8EB] p-3.5 shadow-xs">
        <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-[#6E4924]">
          <Star className="h-4 w-4 fill-[#E6A23C] text-[#E6A23C]" />
          <span>收藏的社團（{favoriteCommunities.length}）</span>
        </h2>

        {favoriteCommunities.length === 0 ? (
          <p className="rounded-2xl bg-white/80 px-3 py-2 text-[11px] text-[#8A705B]">
            點擊下方社團卡片的星號按鈕，即可將常逛的毛小孩社團收藏在這裡。
          </p>
        ) : (
          <div className="space-y-2">
            {favoriteCommunities.map((fav) => {
              const effUrl = getEffectiveUrl(fav);
              const isDirect =
                fav.platform !== "Facebook" || isDirectFbGroupUrl(effUrl);
              return (
                <div
                  key={fav.id}
                  className="flex items-center gap-2 rounded-2xl border border-[#EED9B8] bg-white px-3 py-2 shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => toggleFavoriteCommunity(fav)}
                    aria-label="取消收藏社團"
                    className="shrink-0 text-[#E6A23C]"
                  >
                    <Star className="h-4 w-4 fill-[#E6A23C]" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#4A2E1A]">
                      {fav.name}
                    </p>
                    <span className="text-[10px] text-[#8A705B]">
                      {fav.platform}
                      {fav.platform === "Facebook" && !isDirect
                        ? "・搜尋社團"
                        : ""}
                    </span>
                  </div>
                  <a
                    href={effUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#9A633A] px-2.5 py-1 text-[10px] font-bold text-white"
                  >
                    <span>{isDirect ? "開啟" : "找社團"}</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Keyword Search & Suggested Keywords */}
      <section className="rounded-3xl border border-[#EFE3D4] bg-white p-3.5 shadow-xs">
        <div className="flex items-center gap-2 rounded-2xl border border-[#E5D4C1] bg-[#FFFDF9] px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-[#9A633A]" />
          <input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="搜尋毛小孩社團或照護話題關鍵字..."
            className="min-w-0 flex-1 bg-transparent text-xs outline-none"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => setSearchText("")}
              className="text-[#8A705B]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <p className="mt-2.5 flex items-center gap-1 text-[11px] font-bold text-[#7A5D47]">
          <Sparkles className="h-3 w-3 text-[#9A633A]" />
          <span>建議的關鍵字搜尋</span>
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {SUGGESTED_KEYWORDS.map((kw) => {
            const active = searchText.trim() === kw;
            return (
              <button
                key={kw}
                type="button"
                onClick={() => setSearchText(active ? "" : kw)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "bg-[#9A633A] text-white"
                    : "border border-[#EADBC9] bg-[#FAF3EA] text-[#6B4E37] hover:bg-[#F3E5D3]"
                }`}
              >
                #{kw}
              </button>
            );
          })}
        </div>

        {/* One-click external search shortcuts */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#F4EAE0] pt-2.5 text-[10px]">
          <span className="font-semibold text-[#8A705B]">
            用「{activeQuery}」找社團：
          </span>
          <a
            href={buildFbGroupSearchUrl(`台灣 ${activeQuery}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-[#E7F0FC] px-2.5 py-0.5 font-bold text-[#285A9C]"
          >
            找尋 FB 社團
          </a>
          <a
            href={buildFbInAppSearchUrl(activeQuery)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-[#C6DAF5] bg-white px-2.5 py-0.5 font-bold text-[#285A9C]"
            title="已登入 Facebook 時可使用站內搜尋"
          >
            FB 內搜
          </a>
          <a
            href={`https://www.dcard.tw/f/pet?query=${encodeURIComponent(
              activeQuery
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-[#E8F3F8] px-2.5 py-0.5 font-bold text-[#1A5D7A]"
          >
            Dcard
          </a>
          <a
            href={`https://www.threads.net/search?q=${encodeURIComponent(
              activeQuery
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-[#EFECE8] px-2.5 py-0.5 font-bold text-[#3E2817]"
          >
            Threads
          </a>
        </div>
      </section>

      {/* Latest Pet Community Groups */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#4A2E1A]">
            <Users className="h-4 w-4 text-[#9A633A]" />
            <span>最新毛小孩社團（{filteredGroups.length}）</span>
          </h2>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1 rounded-full border border-[#E5D4C1] bg-white px-2.5 py-1 text-[11px] font-bold text-[#6E4423] hover:bg-[#FAF3EA]"
          >
            <Plus className="h-3 w-3" />
            <span>新增社團</span>
          </button>
        </div>

        <p className="rounded-2xl border border-[#DCE8FA] bg-[#F4F8FE] px-3 py-2 text-[11px] leading-relaxed text-[#355A8A]">
          提示：Facebook 社團多為私密且限制未登入搜尋，預設會透過 Google
          直接列出真實的 <strong>facebook.com/groups/</strong> 社團；你也能點每張卡片的「
          <strong>編輯網址</strong>」貼上常逛的指定社團連結。
        </p>

        {filteredGroups.length === 0 ? (
          <div className="rounded-2xl border border-[#EFE3D4] bg-white p-5 text-center text-xs text-[#8A705B]">
            找不到符合「{searchText}」的預設社團，可直接點上方 FB / Dcard / Threads 按鈕搜尋最新討論。
          </div>
        ) : (
          filteredGroups.map((group) => {
            const isFav = isFavoriteCommunity(group.id);
            const effUrl = getEffectiveUrl(group);
            const hasBoundFbUrl =
              group.platform === "Facebook" && isDirectFbGroupUrl(effUrl);
            const hasOverride = Boolean(urlOverrides[group.id]);

            return (
              <article
                key={group.id}
                className="rounded-2xl border border-[#EFE3D4] bg-white p-3.5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${getPlatformBadge(
                          group.platform
                        )}`}
                      >
                        {group.platform}
                      </span>
                      <span className="rounded-full bg-[#FBF2E6] px-2 py-0.5 text-[10px] font-semibold text-[#8B5732]">
                        {group.badge}
                      </span>
                      {hasOverride && (
                        <span className="rounded-full bg-[#E6F3EE] px-2 py-0.5 text-[10px] font-semibold text-[#2F735B]">
                          已綁定網址
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-[#4A2E1A]">
                      {group.name}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      toggleFavoriteCommunity({ ...group, url: effUrl })
                    }
                    aria-label={isFav ? "取消收藏社團" : "收藏社團"}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
                      isFav
                        ? "border-[#E6A23C] bg-[#FFF4DC] text-[#E6A23C]"
                        : "border-[#E5D4C1] bg-[#FFFBF6] text-[#B8A18D] hover:text-[#E6A23C]"
                    }`}
                  >
                    <Star
                      className={`h-4 w-4 ${isFav ? "fill-[#E6A23C]" : ""}`}
                    />
                  </button>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-[#6B4E37]">
                  {group.description}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F4EAE0] pt-2">
                  <div className="flex flex-wrap gap-1">
                    {group.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSearchText(tag)}
                        className="rounded-full bg-[#FAF3EA] px-2 py-0.5 text-[10px] font-medium text-[#7A5D47]"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditUrlModal(group)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#E5D4C1] bg-[#FFFBF6] px-2.5 py-1 text-[10px] font-semibold text-[#6E4423] hover:bg-[#FAF3EA]"
                    >
                      <PencilLine className="h-3 w-3" />
                      <span>編輯網址</span>
                    </button>
                    {group.platform === "Facebook" && !hasBoundFbUrl && (
                      <a
                        href={buildFbInAppSearchUrl(group.tags[0] || group.name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#C6DAF5] bg-[#F4F8FE] px-2.5 py-1 text-[10px] font-bold text-[#285A9C]"
                      >
                        <span>FB 內搜</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                    <a
                      href={effUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#9A633A] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#7F4E29]"
                    >
                      <span>
                        {group.platform === "Facebook" && !hasBoundFbUrl
                          ? "找尋 FB 社團"
                          : "前往社團"}
                      </span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Edit / Bind Real Group URL Modal */}
      {editingGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveEditUrl}
            className="w-full max-w-[380px] rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-base font-bold text-[#4A2E1A]">
                <Link2 className="h-4 w-4 text-[#9A633A]" />
                <span>綁定真實社團網址</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingGroup(null)}
                className="rounded-full p-1 text-[#8A705B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-2.5 text-xs text-[#6B4E37]">
              為「<strong>{editingGroup.name}</strong>」貼上真實社團連結（例如：
              https://www.facebook.com/groups/你的社團/），儲存後點擊「前往社團」即可直接開啟。
            </p>
            <input
              value={editUrlInput}
              onChange={(e) => setEditUrlInput(e.target.value)}
              placeholder="https://www.facebook.com/groups/..."
              className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-xs outline-none focus:border-[#9A633A]"
            />
            <div className="mt-4 flex justify-end gap-2">
              {urlOverrides[editingGroup.id] && (
                <button
                  type="button"
                  onClick={() => {
                    setUrlOverrides((prev) => {
                      const next = { ...prev };
                      delete next[editingGroup.id];
                      return next;
                    });
                    setEditingGroup(null);
                  }}
                  className="mr-auto rounded-xl px-3 py-2 text-xs font-semibold text-[#A53A2E]"
                >
                  恢復預設
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingGroup(null)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#7D634F]"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#9A633A] px-5 py-2 text-xs font-bold text-white"
              >
                儲存網址
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Custom Community Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleAddCustomGroup}
            className="w-full max-w-[380px] rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#4A2E1A]">
                新增並收藏自訂社團
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-full p-1 text-[#8A705B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  社團名稱
                </label>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="例：台北內湖貴賓散步團"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  平台
                </label>
                <select
                  value={newPlatform}
                  onChange={(e) =>
                    setNewPlatform(e.target.value as CommunityGroup["platform"])
                  }
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none"
                >
                  <option value="Facebook">Facebook</option>
                  <option value="LINE 社群">LINE 社群</option>
                  <option value="Dcard">Dcard</option>
                  <option value="Threads">Threads</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  社團網址（選填，自動補上 https://）
                </label>
                <input
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://www.facebook.com/groups/..."
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  簡介（選填）
                </label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white p-2 outline-none"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#7D634F]"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#9A633A] px-5 py-2 text-xs font-bold text-white"
              >
                新增並收藏
              </button>
            </div>
          </form>
        </div>
      )}
      </>
      )}
    </div>
  );
}
