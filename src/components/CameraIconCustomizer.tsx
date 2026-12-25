"use client";

import React, { useRef, useState } from "react";
import { Loader2, RotateCcw, Sparkles, Upload } from "lucide-react";
import {
  ChibiCameraIcon,
  DEFAULT_CHIBI_CONFIG,
} from "@/components/ChibiCameraIcon";
import { useAppState } from "@/context/AppContext";
import { compressImageToDataUrl } from "@/lib/imageUtils";
import {
  ChibiAccessory,
  ChibiAnimalType,
  ChibiCameraConfig,
} from "@/types/poodle";

const ANIMAL_OPTIONS: Array<{ key: ChibiAnimalType; label: string }> = [
  { key: "poodle", label: "貴賓犬" },
  { key: "dog_floppy", label: "垂耳犬" },
  { key: "dog_pointy", label: "立耳犬" },
  { key: "cat", label: "貓咪" },
];

const ACCESSORY_OPTIONS: Array<{ key: ChibiAccessory; label: string }> = [
  { key: "none", label: "無" },
  { key: "ribbon", label: "蝴蝶結" },
  { key: "scarf", label: "寵物頭套" },
  { key: "crown", label: "小皇冠" },
  { key: "glasses", label: "圓眼鏡" },
];

const FUR_PRESETS = [
  { name: "焦糖棕", fur: "#DC9F70", ear: "#A96F43", muzzle: "#F8E2CC" },
  { name: "奶油白", fur: "#F2E6D8", ear: "#D9C3AC", muzzle: "#FFF9F2" },
  { name: "可可黑", fur: "#57463B", ear: "#3A2E27", muzzle: "#9B8676" },
  { name: "鐵灰銀", fur: "#9AA1A8", ear: "#6E757C", muzzle: "#DDE2E6" },
  { name: "紅貴賓", fur: "#B85D3B", ear: "#873F25", muzzle: "#E8B79E" },
  { name: "橘虎斑", fur: "#E59D54", ear: "#B56F2B", muzzle: "#FCE8CF" },
];

const CAMERA_COLORS = ["#5C3A21", "#497B80", "#497B60", "#B55D6D", "#4A5568"];

export function CameraIconCustomizer() {
  const { activePet, geminiApiKey, upsertPet } = useAppState();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [generating, setGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const currentConfig: ChibiCameraConfig =
    activePet.cameraIconConfig ?? DEFAULT_CHIBI_CONFIG;

  const saveConfig = (next: ChibiCameraConfig) => {
    upsertPet({ ...activePet, cameraIconConfig: next });
  };

  const generateFromDataUrl = async (dataUrl: string) => {
    setGenerating(true);
    setStatusMsg(null);
    try {
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) throw new Error("圖片格式不支援");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (geminiApiKey) headers["x-gemini-api-key"] = geminiApiKey;

      const res = await fetch("/api/ai/chibi-camera-icon", {
        method: "POST",
        headers,
        body: JSON.stringify({
          mimeType: match[1],
          imageBase64: match[2],
          petName: activePet.name,
          breed: activePet.breed,
        }),
      });
      const data = (await res.json()) as {
        config?: ChibiCameraConfig;
        source?: string;
        error?: string;
      };
      if (!res.ok || !data.config) {
        throw new Error(data.error || "生成失敗");
      }
      saveConfig(data.config);
      setStatusMsg(
        data.source === "ai"
          ? `已依照片生成「${data.config.label || "專屬 Q 版"}」，底部中央「拍一下」已同步更新！`
          : "已套用可愛 Q 版配色，下方也可手動微調毛色與配件。"
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "無法生成 Q 版圖示，請再試一次。"
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleUploadNewPhoto = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 512, 0.8);
      await generateFromDataUrl(dataUrl);
    } catch {
      setStatusMsg("讀取圖片失敗，請換一張照片試試。");
    }
  };

  return (
    <section className="mb-4 rounded-3xl border border-[#EED9C4] bg-gradient-to-br from-[#FFFDF9] to-[#FBF1E4] p-4 shadow-xs">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#4A2E1A]">
            <Sparkles className="h-4 w-4 text-[#9A633A]" />
            <span>客製化「拍一下」Q 版圖示</span>
          </h2>
          <p className="mt-0.5 text-[11px] text-[#7D634F]">
            依 {activePet.name} 的照片自動轉成可愛 Q 版動物拿相機圖示
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            saveConfig(DEFAULT_CHIBI_CONFIG);
            setStatusMsg("已還原預設貴賓 Q 版圖示。");
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E5D3BE] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#7A5D47]"
        >
          <RotateCcw className="h-3 w-3" />
          <span>還原預設</span>
        </button>
      </div>

      {/* Live Preview + AI Generate Buttons */}
      <div className="flex items-center gap-3.5 rounded-2xl border border-[#EFE3D4] bg-white p-3">
        <div className="flex flex-col items-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#FFFBF6] bg-gradient-to-br from-[#F7E1C4] to-[#E6B88A] shadow-md">
            <ChibiCameraIcon config={currentConfig} className="h-13 w-13" />
          </div>
          <span className="mt-1 max-w-[78px] truncate text-[10px] font-bold text-[#6E4423]">
            {currentConfig.label || "專屬 Q 版"}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleUploadNewPhoto}
            className="hidden"
          />
          {activePet.avatarDataUrl && (
            <button
              type="button"
              disabled={generating}
              onClick={() => void generateFromDataUrl(activePet.avatarDataUrl!)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#497B60] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#3A654E] disabled:opacity-50"
            >
              {generating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>{generating ? "AI 轉換中..." : "依目前大頭照轉 Q 版"}</span>
            </button>
          )}
          <button
            type="button"
            disabled={generating}
            onClick={() => fileRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D4B89B] bg-[#FAF3EA] px-3 py-2 text-xs font-bold text-[#6E4423] transition hover:bg-[#F3E5D3] disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>上傳新照片轉成 Q 版</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <p className="mt-2 rounded-xl bg-[#EAF4EE] px-3 py-1.5 text-[11px] font-medium text-[#2E5341]">
          {statusMsg}
        </p>
      )}

      {/* Manual Fine-Tuning Controls */}
      <div className="mt-3 space-y-2.5 text-xs">
        <div>
          <p className="mb-1 text-[11px] font-semibold text-[#7A5D47]">動物造型</p>
          <div className="flex flex-wrap gap-1.5">
            {ANIMAL_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() =>
                  saveConfig({ ...currentConfig, animalType: opt.key })
                }
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  currentConfig.animalType === opt.key
                    ? "bg-[#9A633A] text-white"
                    : "border border-[#E5D3BE] bg-white text-[#7A5D47]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1 text-[11px] font-semibold text-[#7A5D47]">
            毛色快速搭配
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {FUR_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() =>
                  saveConfig({
                    ...currentConfig,
                    furColor: p.fur,
                    earColor: p.ear,
                    muzzleColor: p.muzzle,
                    label: `${p.name} Q 版`,
                  })
                }
                className="inline-flex items-center gap-1 rounded-full border border-[#E5D3BE] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5C4432]"
              >
                <span
                  className="h-3 w-3 rounded-full border border-black/10"
                  style={{ backgroundColor: p.fur }}
                />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className="mb-1 text-[11px] font-semibold text-[#7A5D47]">
              可愛配件
            </p>
            <div className="flex flex-wrap gap-1">
              {ACCESSORY_OPTIONS.map((acc) => (
                <button
                  key={acc.key}
                  type="button"
                  onClick={() =>
                    saveConfig({ ...currentConfig, accessory: acc.key })
                  }
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                    currentConfig.accessory === acc.key
                      ? "bg-[#497B80] text-white"
                      : "border border-[#E5D3BE] bg-white text-[#7A5D47]"
                  }`}
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1 text-[11px] font-semibold text-[#7A5D47]">
              相機顏色
            </p>
            <div className="flex items-center gap-1.5">
              {CAMERA_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`相機顏色 ${hex}`}
                  onClick={() =>
                    saveConfig({ ...currentConfig, cameraColor: hex })
                  }
                  className={`h-6 w-6 rounded-full border-2 transition ${
                    currentConfig.cameraColor === hex
                      ? "scale-110 border-[#3E2817]"
                      : "border-white shadow-2xs"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
