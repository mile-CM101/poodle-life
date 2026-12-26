"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Loader2,
  QrCode,
  Radio,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { DietSource, MealType } from "@/types/poodle";

export interface ScannedDietPayload {
  source: DietSource;
  foodName: string;
  brand?: string;
  grams?: number;
  kcal?: number;
  mealType?: MealType;
  rawTag: string;
  notes?: string;
}

interface BarcodeDetectorLike {
  detect: (
    source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
  ) => Promise<Array<{ rawValue?: string }>>;
}

interface NdefReadingEventLike {
  message?: {
    records?: Array<{
      recordType?: string;
      data?: DataView;
      encoding?: string;
    }>;
  };
}

interface NdefReaderLike {
  scan: () => Promise<void>;
  onreading: ((event: NdefReadingEventLike) => void) | null;
  onreadingerror: (() => void) | null;
}

function getBarcodeDetectorCtor():
  | (new (opts?: { formats?: string[] }) => BarcodeDetectorLike)
  | null {
  if (typeof window === "undefined") return null;
  const ctor = (
    window as unknown as {
      BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike;
    }
  ).BarcodeDetector;
  return typeof ctor === "function" ? ctor : null;
}

function getNdefReaderCtor(): (new () => NdefReaderLike) | null {
  if (typeof window === "undefined") return null;
  const ctor = (window as unknown as { NDEFReader?: new () => NdefReaderLike })
    .NDEFReader;
  return typeof ctor === "function" ? ctor : null;
}

const ALLOWED_MEAL_TYPES: MealType[] = [
  "早餐",
  "午餐",
  "晚餐",
  "點心",
  "保健品",
];

function parseValidMealType(value: unknown): MealType | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim() as MealType;
  return ALLOWED_MEAL_TYPES.includes(trimmed) ? trimmed : undefined;
}

function parseNonNegativeNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? value : undefined;
  }
  if (typeof value === "string") {
    const cleaned = value.trim().replace(/(?:kcal|大卡|g|克)$/i, "").trim();
    if (!cleaned) return undefined;
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  }
  return undefined;
}

function parseScannedDietText(
  raw: string,
  source: DietSource
): ScannedDietPayload {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      source,
      foodName: "未命名飲食項目",
      rawTag: "",
    };
  }

  // 1. JSON format e.g. {"foodName":"低敏魚肉飼料","brand":"毛孩糧","grams":40,"kcal":135,"mealType":"晚餐"}
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const obj = JSON.parse(trimmed) as {
        foodName?: string;
        name?: string;
        brand?: string;
        grams?: number | string;
        kcal?: number | string;
        mealType?: unknown;
        notes?: string;
      };
      return {
        source,
        foodName: String(obj.foodName || obj.name || "掃描飲食項目").trim(),
        brand: obj.brand ? String(obj.brand).trim() : "",
        grams: parseNonNegativeNumber(obj.grams),
        kcal: parseNonNegativeNumber(obj.kcal),
        mealType: parseValidMealType(obj.mealType),
        rawTag: trimmed,
        notes: obj.notes ? String(obj.notes).trim() : `由 ${source.toUpperCase()} 讀取`,
      };
    } catch {
      // Fallback below
    }
  }

  // 2. Pipe-delimited format e.g. "低敏魚肉飼料|40|135|毛孩糧"
  if (trimmed.includes("|")) {
    const [name, g, k, brand] = trimmed.split("|").map((p) => p.trim());
    return {
      source,
      foodName: name || "掃描飲食項目",
      grams: parseNonNegativeNumber(g),
      kcal: parseNonNegativeNumber(k),
      brand: brand || "",
      rawTag: trimmed,
      notes: `由 ${source === "qrcode" ? "QR Code" : "NFC"} 標籤讀取`,
    };
  }

  // 3. URL or plain text
  const gramsMatch = trimmed.match(/(-?\d+(?:\.\d+)?)\s*(?:g|克)/i);
  const kcalMatch = trimmed.match(/(-?\d+(?:\.\d+)?)\s*(?:kcal|大卡)/i);

  return {
    source,
    foodName: trimmed.slice(0, 60),
    grams: parseNonNegativeNumber(gramsMatch?.[1]),
    kcal: parseNonNegativeNumber(kcalMatch?.[1]),
    rawTag: trimmed,
    notes: `由 ${source === "qrcode" ? "QR Code" : "NFC"} 標籤讀取`,
  };
}

export function DietScannerModal({
  mode,
  onClose,
  onDetected,
}: {
  mode: "qrcode" | "nfc" | null;
  onClose: () => void;
  onDetected: (payload: ScannedDietPayload) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [scanning, setScanning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [manualText, setManualText] = useState("");
  const [nfcListening, setNfcListening] = useState(false);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }, []);

  useEffect(() => {
    stopCamera();
    setNfcListening(false);
    setStatusMsg("");
    setManualText("");
  }, [mode, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  if (!mode) return null;

  const handleStartQrCamera = async () => {
    setStatusMsg("");
    const DetectorCtor = getBarcodeDetectorCtor();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatusMsg("此裝置不支援即時鏡頭，請改用「上傳 QR 圖片」或下方貼上內容測試。");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setScanning(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);

      if (!DetectorCtor) {
        setStatusMsg(
          "已開啟鏡頭，但目前瀏覽器未內建 BarcodeDetector。你可用手機相機掃描複製文字後貼到下方，或點「模擬 QR 掃描」。"
        );
        return;
      }

      const detector = new DetectorCtor({
        formats: ["qr_code", "ean_13", "ean_8", "code_128"],
      });
      scanTimerRef.current = window.setInterval(async () => {
        const video = videoRef.current;
        if (!video || video.readyState < 2) return;
        try {
          const codes = await detector.detect(video);
          const raw = codes?.[0]?.rawValue;
          if (raw) {
            stopCamera();
            onDetected(parseScannedDietText(raw, "qrcode"));
          }
        } catch {
          // Keep scanning
        }
      }, 500);
    } catch {
      setStatusMsg("無法開啟鏡頭權限，請改用上傳圖片或手動輸入／模擬掃描。");
    }
  };

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const DetectorCtor = getBarcodeDetectorCtor();
    if (!DetectorCtor) {
      setStatusMsg(
        "目前瀏覽器未內建 QR 圖片解碼器（建議使用 Android/Desktop Chrome），請貼上內容或使用模擬測試。"
      );
      return;
    }
    let url: string | null = null;
    try {
      const img = new Image();
      url = URL.createObjectURL(file);
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("讀取圖片失敗"));
        img.src = url!;
      });
      const detector = new DetectorCtor({
        formats: ["qr_code", "ean_13", "ean_8", "code_128"],
      });
      const codes = await detector.detect(img);
      const raw = codes?.[0]?.rawValue;
      if (raw) {
        stopCamera();
        onDetected(parseScannedDietText(raw, "qrcode"));
      } else {
        setStatusMsg("在這張圖片中找不到 QR Code 或條碼，請換一張清晰的圖片再試。");
      }
    } catch {
      setStatusMsg("圖片解析失敗，請確認檔案格式或改用貼上內容。");
    } finally {
      if (url) {
        URL.revokeObjectURL(url);
      }
    }
  };

  const handleStartNfc = async () => {
    const NdefCtor = getNdefReaderCtor();
    if (!NdefCtor) {
      setStatusMsg(
        "目前瀏覽器／PC 不支援 Web NFC（僅支援 Android Chrome + HTTPS）。你可以直接點下方「模擬 NFC 感應測試」體驗完整流程！"
      );
      return;
    }
    setNfcListening(true);
    setStatusMsg("請將手機背面靠近飼料罐或碗旁的 NFC 標籤...");
    try {
      const reader = new NdefCtor();
      await reader.scan();
      reader.onreading = (event) => {
        const record = event.message?.records?.[0];
        let text = "";
        if (record?.data) {
          const decoder = new TextDecoder(record.encoding || "utf-8");
          text = decoder.decode(record.data);
        }
        setNfcListening(false);
        stopCamera();
        onDetected(
          parseScannedDietText(text || "NFC 標籤飼料|40|135", "nfc")
        );
      };
      reader.onreadingerror = () => {
        setNfcListening(false);
        setStatusMsg("NFC 讀取失敗，請重新靠近標籤再試一次。");
      };
    } catch {
      setNfcListening(false);
      setStatusMsg("無法啟動 NFC，請確認手機已開啟 NFC 功能並允許網站權限。");
    }
  };

  const handleClose = () => {
    stopCamera();
    setNfcListening(false);
    setStatusMsg("");
    setManualText("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-[395px] rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#4A2E1A]">
            {mode === "qrcode" ? (
              <>
                <QrCode className="h-5 w-5 text-[#9A633A]" />
                <span>掃描 QR Code 紀錄飲食</span>
              </>
            ) : (
              <>
                <Radio className="h-5 w-5 text-[#497B60]" />
                <span>NFC 感應讀取飲食</span>
              </>
            )}
          </h3>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-full p-1 text-[#8A705B] hover:bg-[#F3E7D8]"
            aria-label="關閉"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* QR Code Mode */}
        {mode === "qrcode" && (
          <div className="space-y-3">
            {scanning && (
              <div className="overflow-hidden rounded-2xl border border-[#E5D4C1] bg-black">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-[210px] w-full object-cover"
                />
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleQrImageUpload}
              className="hidden"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={scanning ? stopCamera : handleStartQrCamera}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#9A633A] py-2.5 text-xs font-bold text-white"
              >
                <Camera className="h-4 w-4" />
                <span>{scanning ? "停止鏡頭" : "開啟鏡頭掃描"}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D8C1A8] bg-white py-2.5 text-xs font-bold text-[#6E4423]"
              >
                <Upload className="h-4 w-4" />
                <span>上傳 QR 圖片</span>
              </button>
            </div>
          </div>
        )}

        {/* NFC Mode */}
        {mode === "nfc" && (
          <div className="space-y-3">
            <div className="flex flex-col items-center rounded-2xl border border-[#CDE0D3] bg-[#F4FAF6] p-5 text-center">
              <span
                className={`mb-2 flex h-14 w-14 items-center justify-center rounded-full ${
                  nfcListening
                    ? "bg-[#497B60] text-white animate-pulse"
                    : "bg-white text-[#497B60] border border-[#CDE0D3]"
                }`}
              >
                {nfcListening ? (
                  <Loader2 className="h-7 w-7 animate-spin" />
                ) : (
                  <Radio className="h-7 w-7" />
                )}
              </span>
              <p className="text-xs font-bold text-[#2E5341]">
                {nfcListening
                  ? "等待感應飼料罐／碗旁 NFC 標籤..."
                  : "將手機靠近 NFC 標籤即可自動帶入餐食"}
              </p>
              <p className="mt-1 text-[10px] text-[#4C705C]">
                支援格式：JSON、或「品名|克數|熱量|品牌」
              </p>
            </div>

            <button
              type="button"
              onClick={handleStartNfc}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#497B60] py-2.5 text-xs font-bold text-white"
            >
              <Radio className="h-4 w-4" />
              <span>{nfcListening ? "重新啟動 NFC 感應" : "開始 NFC 感應"}</span>
            </button>
          </div>
        )}

        {statusMsg && (
          <p className="mt-3 rounded-xl bg-[#FFF4E8] px-3 py-2 text-[11px] leading-relaxed text-[#7D4F2A]">
            {statusMsg}
          </p>
        )}

        {/* Paste Tag Content or Quick Demo Simulation */}
        <div className="mt-3 border-t border-[#EFE3D4] pt-3 space-y-2">
          <label className="block text-[11px] font-semibold text-[#7A5D47]">
            貼上條碼 / 標籤內容直接解析
          </label>
          <div className="flex gap-1.5">
            <input
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="例：低敏魚肉飼料|40|135|毛孩天然糧"
              className="min-w-0 flex-1 rounded-xl border border-[#E5D4C1] bg-white px-2.5 py-1.5 text-xs outline-none"
            />
            <button
              type="button"
              disabled={!manualText.trim()}
              onClick={() => {
                stopCamera();
                onDetected(parseScannedDietText(manualText, mode));
              }}
              className="shrink-0 rounded-xl bg-[#9A633A] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
            >
              解析
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              onDetected(
                parseScannedDietText(
                  mode === "qrcode"
                    ? JSON.stringify({
                        foodName: "無穀低敏鮭魚乾糧",
                        brand: "毛孩天然糧",
                        grams: 40,
                        kcal: 140,
                        mealType: "晚餐",
                        notes: "QR Code 掃描自動帶入",
                      })
                    : JSON.stringify({
                        foodName: "凍乾雞肉佐益生菌",
                        brand: "寵樂健",
                        grams: 12,
                        kcal: 45,
                        mealType: "點心",
                        notes: "NFC 感應標籤自動帶入",
                      }),
                  mode
                )
              );
            }}
            className="flex w-full items-center justify-center gap-1 rounded-xl border border-[#E5D4C1] bg-white py-2 text-[11px] font-bold text-[#6E4423] hover:bg-[#FAF3EA]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#9A633A]" />
            <span>
              {mode === "qrcode" ? "模擬 QR Code 掃描測試" : "模擬 NFC 感應測試"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
