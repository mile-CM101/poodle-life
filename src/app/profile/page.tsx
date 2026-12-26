"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Check,
  ChevronLeft,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Palette,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  Shuffle,
  Smartphone,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { CameraIconCustomizer } from "@/components/CameraIconCustomizer";
import { HeaderReminderButton } from "@/components/HeaderReminderButton";
import { INTRO_REPLAY_EVENT } from "@/components/IntroSplashOverlay";
import { PoodleAvatar } from "@/components/PoodleAvatar";
import { UserFeedbackSection } from "@/components/UserFeedbackSection";
import { useAppState } from "@/context/AppContext";
import { APP_VERSION_LABEL } from "@/lib/appVersion";
import { getLocalDateYmd } from "@/lib/dateUtils";
import { APP_THEMES } from "@/lib/themes";
import { PoodleBreed } from "@/types/poodle";

const VERCEL_URL_STORAGE = "poodle-life-vercel-url";

interface VersionCheckResult {
  currentLabel: string;
  latestLabel: string | null;
  hasUpdate: boolean;
  checkedUrl: string | null;
  checkedAt?: string;
  message?: string;
  error?: string;
}

export default function ProfilePage() {
  const {
    state,
    activePet,
    geminiApiKey,
    serverKeyConfigured,
    themeId,
    setThemeId,
    setGeminiApiKey,
    setActivePetId,
    upsertPet,
    deletePet,
    importAppState,
    resetToDemo,
  } = useAppState();

  const photoInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const [keyInput, setKeyInput] = useState(geminiApiKey);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    setKeyInput(geminiApiKey);
  }, [geminiApiKey]);
  const [keySavedMsg, setKeySavedMsg] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  // Version & Vercel update check state
  const [vercelUrl, setVercelUrl] = useState("");
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<VersionCheckResult | null>(
    null
  );

  useEffect(() => {
    try {
      const savedUrl = window.localStorage.getItem(VERCEL_URL_STORAGE);
      if (savedUrl) {
        setVercelUrl(savedUrl);
      } else if (window.location.hostname.includes("vercel.app")) {
        setVercelUrl(window.location.origin);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateResult(null);
    const trimmed = vercelUrl.trim();
    try {
      if (trimmed) {
        window.localStorage.setItem(VERCEL_URL_STORAGE, trimmed);
      } else {
        window.localStorage.removeItem(VERCEL_URL_STORAGE);
      }
    } catch {
      // Ignore
    }

    try {
      const params = new URLSearchParams();
      if (trimmed) {
        params.set("vercelUrl", trimmed);
      } else if (window.location.hostname.includes("vercel.app")) {
        params.set("vercelUrl", window.location.origin);
      }
      const res = await fetch(`/api/version/check?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as VersionCheckResult;
      setUpdateResult(data);
    } catch {
      setUpdateResult({
        currentLabel: APP_VERSION_LABEL,
        latestLabel: null,
        hasUpdate: false,
        checkedUrl: null,
        error: "查詢版本更新失敗，請檢查網路連線後再試。",
      });
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleHardReloadToLatest = async () => {
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
    } catch {
      // Ignore cache clear issues
    }
    window.location.reload();
  };

  // New/edit pet modal
  const [showAddPet, setShowAddPet] = useState(false);
  const [newName, setNewName] = useState("");
  const [newBreed, setNewBreed] = useState<PoodleBreed>("玩具貴賓");
  const [newAge, setNewAge] = useState("2");
  const [newWeight, setNewWeight] = useState("2.5");
  const [newAllergies, setNewAllergies] = useState("");

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    setGeminiApiKey(keyInput);
    setKeySavedMsg(true);
    setTimeout(() => setKeySavedMsg(false), 2500);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        upsertPet({ ...activePet, avatarDataUrl: dataUrl });
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleCreatePet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const trimmedAge = newAge.trim();
    const trimmedWeight = newWeight.trim();
    const parsedAge = Number(trimmedAge);
    const parsedWeight = Number(trimmedWeight);
    upsertPet({
      id: `pet-${Date.now()}`,
      name: newName.trim(),
      breed: newBreed,
      ageYears:
        trimmedAge !== "" && Number.isFinite(parsedAge) && parsedAge > 0
          ? Math.max(0.1, parsedAge)
          : 2,
      weightKg:
        trimmedWeight !== "" &&
        Number.isFinite(parsedWeight) &&
        parsedWeight > 0
          ? Math.max(0.5, parsedWeight)
          : 2.5,
      neutered: true,
      allergies: newAllergies.trim(),
    });
    setNewName("");
    setNewAllergies("");
    setShowAddPet(false);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `poodle-life-backup-${getLocalDateYmd()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupMsg("已匯出完整 JSON 備份檔");
    setTimeout(() => setBackupMsg(null), 3000);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importAppState(String(reader.result || ""));
      setBackupMsg(result.ok ? "成功還原備份資料！" : result.error || "匯入失敗");
      setTimeout(() => setBackupMsg(null), 3500);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleShareUrl = async () => {
    const shareUrl = window.location.origin;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Poodle Life｜貴賓犬 AI 照護助手",
          text: "免註冊打開就能用！專屬貴賓犬的健康紀錄、AI 症狀評估與照護助手：",
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported, fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="px-4 pt-3 pb-6">

      {/* Active Pet & Multi-pet Switcher */}
      <section className="mb-4 rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="relative">
            <PoodleAvatar
              name={activePet.name}
              breed={activePet.breed}
              avatarDataUrl={activePet.avatarDataUrl}
              size="md"
            />
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              aria-label="更換大頭照"
              className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-white bg-[#9A633A] text-white shadow-xs"
            >
              <Camera className="h-3 w-3" />
            </button>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-bold text-[#4A2E1A]">
              {activePet.name}（{activePet.breed}）
            </h2>
            <p className="text-xs text-[#7D634F]">
              {activePet.ageYears} 歲 ・ {activePet.weightKg} kg
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddPet(true)}
            className="inline-flex items-center gap-1 rounded-full bg-[#FAF3EA] px-3 py-1.5 text-xs font-semibold text-[#7A4B28] hover:bg-[#F2E3D0]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>新增毛孩</span>
          </button>
        </div>

        {/* Pet Switcher Pills */}
        {state.pets.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-[#F4EAE0] pt-3">
            {state.pets.map((p) => {
              const isCurrent = p.id === activePet.id;
              return (
                <div
                  key={p.id}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                    isCurrent
                      ? "bg-[#9A633A] text-white"
                      : "border border-[#EADBC9] bg-[#FFFBF6] text-[#6B4E37]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActivePetId(p.id)}
                  >
                    {p.name}
                  </button>
                  {state.pets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deletePet(p.id)}
                      aria-label={`移除 ${p.name}`}
                      className="ml-1 opacity-75 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Customizable Q-version "拍一下" camera icon */}
      <CameraIconCustomizer />

      {/* User Identity & App Improvement Feedback with Auto-Named Image Upload */}
      <UserFeedbackSection />

      {/* Coolors-style High-Contrast Theme Palette Picker */}
      {(() => {
        const activeTheme =
          APP_THEMES.find((t) => t.id === themeId) ?? APP_THEMES[0];
        const handleRandomTheme = () => {
          const others = APP_THEMES.filter((t) => t.id !== themeId);
          const pick = others[Math.floor(Math.random() * others.length)];
          if (pick) setThemeId(pick.id);
        };
        return (
          <section className="mb-4 rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
                <Palette className="h-4 w-4 text-[#9A633A]" />
                <span>主題色調搭配</span>
              </h2>
              <button
                type="button"
                onClick={handleRandomTheme}
                className="inline-flex items-center gap-1 rounded-full bg-[#FAF3EA] px-2.5 py-1 text-[11px] font-bold text-[#7A4B28] transition hover:opacity-85"
              >
                <Shuffle className="h-3 w-3" />
                <span>隨機搭配</span>
              </button>
            </div>
            <p className="mb-3 text-[11px] leading-relaxed text-[#7D634F]">
              參考 Coolors.co 五色色票風格，每組搭配皆針對文字易讀性與高對比度設計，點擊即可套用至全站。
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              {APP_THEMES.map((theme) => {
                const isSelected = theme.id === themeId;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setThemeId(theme.id)}
                    className={`group overflow-hidden rounded-2xl border-2 bg-white text-left transition ${
                      isSelected
                        ? "shadow-md"
                        : "border-[#EAE2D8] hover:-translate-y-0.5 hover:shadow-xs"
                    }`}
                    style={{
                      borderColor: isSelected ? theme.swatches[3] : undefined,
                    }}
                  >
                    {/* Coolors 5-color strip */}
                    <div className="flex h-12 w-full">
                      {theme.swatches.map((hex, i) => (
                        <div
                          key={`${theme.id}-${i}`}
                          className="h-full flex-1"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                    <div className="px-2.5 py-2">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="truncate text-xs font-bold"
                          style={{ color: theme.swatches[4] }}
                        >
                          {theme.name}
                        </span>
                        {isSelected && (
                          <span
                            className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white"
                            style={{ backgroundColor: theme.swatches[3] }}
                          >
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <p
                        className="mt-0.5 truncate text-[10px]"
                        style={{ color: theme.muted }}
                      >
                        {theme.subtitle}
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-1">
                        <span className="font-mono text-[9px] text-[#7D634F]">
                          {theme.swatches[3]}
                        </span>
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[9px] font-bold"
                          style={{
                            backgroundColor: theme.swatches[1],
                            color: theme.swatches[4],
                          }}
                        >
                          {theme.contrastNote}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Live readability preview */}
            <div
              className="mt-3 rounded-2xl border p-3 transition-colors"
              style={{
                backgroundColor: activeTheme.swatches[0],
                borderColor: activeTheme.swatches[2],
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p
                    className="text-xs font-bold"
                    style={{ color: activeTheme.swatches[4] }}
                  >
                    閱讀對比即時預覽：{activeTheme.name}
                  </p>
                  <p
                    className="mt-0.5 text-[11px]"
                    style={{ color: activeTheme.muted }}
                  >
                    標題、內文與按鈕文字皆清晰易讀不吃力。
                  </p>
                </div>
                <span
                  className="shrink-0 rounded-full px-3 py-1 text-[11px] font-bold text-white"
                  style={{ backgroundColor: activeTheme.swatches[3] }}
                >
                  套用中
                </span>
              </div>
            </div>
          </section>
        );
      })()}

      {/* Gemini API Key Settings */}
      <section
        id="gemini-key"
        className="mb-4 rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs"
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
            <KeyRound className="h-4 w-4 text-[#9A633A]" />
            <span>Gemini API Key 設定</span>
          </h2>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              serverKeyConfigured || geminiApiKey
                ? "bg-[#E6F3EE] text-[#2F735B]"
                : "bg-[#FFF3E0] text-[#9A5B13]"
            }`}
          >
            {serverKeyConfigured
              ? "伺服器已設定"
              : geminiApiKey
                ? "本機 Key 已就緒"
                : "尚未設定"}
          </span>
        </div>

        <p className="mb-3 text-xs leading-relaxed text-[#7D634F]">
          啟用「AI 症狀助手」與「上傳病歷 AI 自動整理」使用。若要公開分享給朋友，建議將 Key 設於伺服器環境變數（`.env.local` 或 Vercel
          環境變數 `GEMINI_API_KEY`），大家就免填 Key 直接使用！
        </p>

        <form onSubmit={handleSaveApiKey} className="space-y-2">
          <div className="relative flex items-center">
            <input
              type={showKey ? "text" : "password"}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="貼上你的 Gemini API Key（選填，僅存於此裝置）"
              className="w-full rounded-xl border border-[#E5D4C1] bg-[#FFFDF9] py-2 pl-3 pr-10 text-xs outline-none focus:border-[#9A633A]"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label="顯示或隱藏 Key"
              className="absolute right-2.5 text-[#8A705B]"
            >
              {showKey ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-[#9A633A] py-2 text-xs font-semibold text-white hover:bg-[#7F4E29]"
            >
              {keySavedMsg ? "已儲存於本機瀏覽器！" : "儲存本機 Key"}
            </button>
            {geminiApiKey && (
              <button
                type="button"
                onClick={() => {
                  setKeyInput("");
                  setGeminiApiKey("");
                }}
                className="rounded-xl border border-[#E5D4C1] px-3 py-2 text-xs font-semibold text-[#8A705B]"
              >
                清除
              </button>
            )}
          </div>
        </form>
      </section>

      {/* PWA Install & Share Guide */}
      <section className="mb-4 rounded-3xl border border-[#EED9C4] bg-[#FBF2E6] p-4 shadow-xs">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
            <Smartphone className="h-4 w-4 text-[#9A633A]" />
            <span>分享網址與安裝到手機桌面</span>
          </h2>
          <button
            type="button"
            onClick={handleShareUrl}
            className="inline-flex items-center gap-1 rounded-full bg-[#9A633A] px-3 py-1 text-[11px] font-semibold text-white"
          >
            {shareCopied ? (
              <Check className="h-3 w-3" />
            ) : (
              <Share2 className="h-3 w-3" />
            )}
            <span>{shareCopied ? "已複製網址" : "分享連結"}</span>
          </button>
        </div>

        <div className="space-y-2 text-xs leading-relaxed text-[#6B4E37]">
          <p>
            <strong>iPhone（Safari）：</strong>打開網址後點擊下方「分享」圖示 →
            選擇「<strong>加入主畫面</strong>」。
          </p>
          <p>
            <strong>Android（Chrome）：</strong>打開網址後點擊右上角選單 →
            選擇「<strong>安裝應用程式</strong> / 加到主畫面」。
          </p>
        </div>
      </section>

      {/* Backup & Reset */}
      <section className="mb-4 rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-bold text-[#4A2E1A]">
          資料備份與管理（免註冊本機儲存）
        </h2>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E5D4C1] bg-[#FFFBF6] py-2.5 text-xs font-semibold text-[#5C3A21] hover:bg-[#FAF3EA]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>匯出 JSON 備份</span>
          </button>

          <input
            ref={backupInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E5D4C1] bg-[#FFFBF6] py-2.5 text-xs font-semibold text-[#5C3A21] hover:bg-[#FAF3EA]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>匯入備份還原</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(new Event(INTRO_REPLAY_EVENT));
          }}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5D4C1] bg-[#FAF3EA] py-2 text-xs font-semibold text-[#7A4B28] hover:opacity-90"
        >
          <Play className="h-3.5 w-3.5" />
          <span>重播開場動畫（5 秒）</span>
        </button>

        <button
          type="button"
          onClick={() => {
            resetToDemo();
            setBackupMsg("已恢復為預設示範資料（奶茶）");
            setTimeout(() => setBackupMsg(null), 3000);
          }}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-[#A53A2E] hover:bg-[#FDECEA]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>重設回預設示範資料</span>
        </button>

        {backupMsg && (
          <p className="mt-2.5 rounded-xl bg-[#E6F3EE] px-3 py-2 text-center text-xs font-medium text-[#2F735B]">
            {backupMsg}
          </p>
        )}
      </section>

      {/* 【B】Version Info & Vercel Update Check */}
      <section className="rounded-3xl border border-[#CDE0D3] bg-[#F4FAF6] p-4 shadow-xs">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#2E5341]">
            <Sparkles className="h-4 w-4 text-[#497B60]" />
            <span>版本與更新檢查</span>
          </h2>
          <span className="rounded-full bg-[#2E5341] px-2.5 py-0.5 text-[11px] font-bold text-white">
            {APP_VERSION_LABEL}
          </span>
        </div>

        <p className="mb-2.5 text-xs leading-relaxed text-[#4C705C]">
          目前版本登記為 <strong>{APP_VERSION_LABEL}</strong>。可填寫你的 Vercel 部署網址，點擊按鈕即可查詢線上是否有最新版本。
        </p>

        <div className="space-y-2">
          <input
            value={vercelUrl}
            onChange={(e) => setVercelUrl(e.target.value)}
            placeholder="Vercel 網址（例：https://poodle-life.vercel.app）"
            className="w-full rounded-xl border border-[#C1D8C9] bg-white px-3 py-2 text-xs outline-none focus:border-[#2E5341]"
          />
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={handleCheckUpdate}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#497B60] py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#3A654E] disabled:opacity-60"
          >
            {checkingUpdate ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>
              {checkingUpdate ? "正在查詢 Vercel 新版本..." : "查詢 Vercel 新版本"}
            </span>
          </button>
        </div>

        {updateResult && (
          <div
            className={`mt-3 rounded-2xl border px-3 py-2.5 text-xs leading-relaxed ${
              updateResult.error
                ? "border-[#F0CBC6] bg-[#FCEAE7] text-[#9E352B]"
                : updateResult.hasUpdate
                  ? "border-[#E6A23C] bg-[#FFF4DC] text-[#7A4B0F]"
                  : "border-[#BBD4C4] bg-white text-[#2E5341]"
            }`}
          >
            <p className="font-semibold">
              {updateResult.error || updateResult.message}
            </p>
            {updateResult.checkedUrl && (
              <p className="mt-1 truncate text-[10px] opacity-75">
                檢查來源：{updateResult.checkedUrl}
              </p>
            )}
            {updateResult.hasUpdate && (
              <button
                type="button"
                onClick={handleHardReloadToLatest}
                className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#9A633A] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#7F4E29]"
              >
                <RefreshCw className="h-3 w-3" />
                <span>清除快取並更新到新版</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Add Pet Modal */}
      {showAddPet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreatePet}
            className="w-full max-w-[380px] rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#4A2E1A]">新增毛孩檔案</h3>
              <button
                type="button"
                onClick={() => setShowAddPet(false)}
                className="rounded-full p-1 text-[#8A705B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  毛孩名字
                </label>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="例如：布丁"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  貴賓犬體型
                </label>
                <select
                  value={newBreed}
                  onChange={(e) => setNewBreed(e.target.value as PoodleBreed)}
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                >
                  <option value="玩具貴賓">玩具貴賓</option>
                  <option value="迷你貴賓">迷你貴賓</option>
                  <option value="茶杯貴賓">茶杯貴賓</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    年齡（歲）
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={newAge}
                    onChange={(e) => setNewAge(e.target.value)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    體重（kg）
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    value={newWeight}
                    onChange={(e) => setNewWeight(e.target.value)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  過敏／體質備註（選填）
                </label>
                <input
                  value={newAllergies}
                  onChange={(e) => setNewAllergies(e.target.value)}
                  placeholder="例如：膝關節較敏感"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddPet(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#7D634F]"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#9A633A] px-5 py-2 text-xs font-semibold text-white"
              >
                建立檔案
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
