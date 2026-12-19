"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  Check,
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  Loader2,
  Package,
  RefreshCw,
  Sparkles,
  Stethoscope,
  Wallet,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { cropImageToAvatarDataUrl } from "@/lib/imageUtils";

interface ClassificationResult {
  category:
    | "receipt"
    | "medical_record"
    | "symptom"
    | "pet_photo"
    | "pet_supply";
  title: string;
  summary: string;
  targetPath: string;
  targetLabel: string;
  secondaryPath?: string;
  secondaryLabel?: string;
}

const MANUAL_ROUTES = [
  {
    label: "發票 / 收據支出",
    href: "/records?tab=expenses",
    Icon: Wallet,
    cls: "border-[#F0D9C6] bg-[#FBF0E6] text-[#8B5230]",
  },
  {
    label: "病歷 / 檢驗紀錄",
    href: "/records?tab=health",
    Icon: ClipboardList,
    cls: "border-[#E8DACB] bg-[#F7EFE4] text-[#6E4423]",
  },
  {
    label: "毛孩症狀評估",
    href: "/assistant?mode=symptom",
    Icon: Stethoscope,
    cls: "border-[#CEE1E2] bg-[#E8F2F3] text-[#355256]",
  },
  {
    label: "飼料 / 用品補貨",
    href: "/assistant?mode=care",
    Icon: Package,
    cls: "border-[#CDE0D3] bg-[#EAF4EE] text-[#2E5341]",
  },
];

export default function CuteCameraPage() {
  const router = useRouter();
  const { activePet, geminiApiKey, upsertPet } = useAppState();

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nativeCamRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [capturedBase64, setCapturedBase64] = useState<string | null>(null);
  const [capturedMime, setCapturedMime] = useState<string>("image/jpeg");
  const [capturedFile, setCapturedFile] = useState<File | null>(null);

  const [classifying, setClassifying] = useState(false);
  const [classifyError, setClassifyError] = useState<string | null>(null);
  const [result, setResult] = useState<ClassificationResult | null>(null);
  const [avatarUpdated, setAvatarUpdated] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleStartLiveCamera = async () => {
    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      nativeCamRef.current?.click();
      return;
    }
    setCameraError(null);
    setResult(null);
    setClassifyError(null);
    setPreviewUrl(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);
    } catch {
      setCameraError(
        "無法開啟即時鏡頭（可能未授權或裝置無鏡頭），請改用「選擇照片 / 原生相機」。"
      );
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    stopCamera();
    setPreviewUrl(dataUrl);
    setCapturedBase64(dataUrl.split(",")[1] || "");
    setCapturedMime("image/jpeg");
    setCapturedFile(null);
    setResult(null);
    setClassifyError(null);
    setAvatarUpdated(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    stopCamera();
    setCapturedFile(file);
    setResult(null);
    setClassifyError(null);
    setAvatarUpdated(false);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setPreviewUrl(dataUrl);
      setCapturedBase64(
        dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl
      );
      setCapturedMime(file.type || "image/jpeg");
    };
    reader.readAsDataURL(file);
  };

  const handleClassifyPhoto = async () => {
    if (!capturedBase64 || classifying) return;
    setClassifying(true);
    setClassifyError(null);
    setResult(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (geminiApiKey) {
        headers["x-gemini-api-key"] = geminiApiKey;
      }
      const res = await fetch("/api/ai/classify-photo", {
        method: "POST",
        headers,
        body: JSON.stringify({
          fileBase64: capturedBase64,
          mimeType: capturedMime,
          petName: activePet.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "無法判斷照片內容");
      }
      setResult(data as ClassificationResult);
    } catch (err) {
      setClassifyError(
        err instanceof Error ? err.message : "影像分類失敗，請改手動選擇頁面。"
      );
    } finally {
      setClassifying(false);
    }
  };

  const handleSetAsAvatar = async () => {
    if (!previewUrl) return;
    try {
      let dataUrl = previewUrl;
      if (capturedFile) {
        dataUrl = await cropImageToAvatarDataUrl(capturedFile);
      } else {
        const res = await fetch(previewUrl);
        const blob = await res.blob();
        const file = new File([blob], "pet.jpg", { type: "image/jpeg" });
        dataUrl = await cropImageToAvatarDataUrl(file);
      }
      upsertPet({ ...activePet, avatarDataUrl: dataUrl });
      setAvatarUpdated(true);
    } catch {
      setClassifyError("設定大頭照失敗，請再試一次。");
    }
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
        <div className="text-center">
          <h1 className="text-lg font-bold text-[#4A2E1A]">毛小孩 AI 相機</h1>
          <p className="text-[11px] font-medium text-[#8A705B]">
            拍一下，自動連接到對應功能頁面
          </p>
        </div>
        <div className="w-9" />
      </header>

      {/* Cute Poodle Camera Viewfinder Card */}
      <section className="mb-4 overflow-hidden rounded-3xl border-2 border-[#EED9C0] bg-gradient-to-b from-[#FFF9F0] to-[#F6E6D2] p-4 shadow-xs">
        <canvas ref={canvasRef} className="hidden" />
        <input
          ref={nativeCamRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Viewfinder / Preview Box */}
        <div className="relative flex min-h-[260px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[#D8B998] bg-[#FFFDF9]">
          {/* Decorative corner brackets */}
          <span className="pointer-events-none absolute left-3 top-3 h-5 w-5 rounded-tl-lg border-l-4 border-t-4 border-[#B67E52]" />
          <span className="pointer-events-none absolute right-3 top-3 h-5 w-5 rounded-tr-lg border-r-4 border-t-4 border-[#B67E52]" />
          <span className="pointer-events-none absolute bottom-3 left-3 h-5 w-5 rounded-bl-lg border-b-4 border-l-4 border-[#B67E52]" />
          <span className="pointer-events-none absolute bottom-3 right-3 h-5 w-5 rounded-br-lg border-b-4 border-r-4 border-[#B67E52]" />

          {cameraActive ? (
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-[280px] w-full object-cover"
            />
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt="拍攝預覽"
              className="max-h-[300px] w-full object-contain"
            />
          ) : (
            <div className="flex flex-col items-center p-6 text-center">
              {/* Cute Poodle Illustration peeking behind viewfinder */}
              <svg viewBox="0 0 120 100" className="mb-2 h-24 w-28">
                <ellipse cx="32" cy="52" rx="12" ry="19" fill="#A96F43" />
                <ellipse cx="88" cy="52" rx="12" ry="19" fill="#A96F43" />
                <circle cx="60" cy="34" r="19" fill="#C98A5B" />
                <circle cx="44" cy="37" r="13" fill="#C98A5B" />
                <circle cx="76" cy="37" r="13" fill="#C98A5B" />
                <ellipse cx="60" cy="56" rx="23" ry="20" fill="#DC9F70" />
                <ellipse cx="60" cy="64" rx="13" ry="9.5" fill="#F8E2CC" />
                <circle cx="50" cy="51" r="3.2" fill="#3B2516" />
                <circle cx="70" cy="51" r="3.2" fill="#3B2516" />
                <circle cx="49" cy="49.8" r="1.1" fill="#FFFFFF" />
                <circle cx="69" cy="49.8" r="1.1" fill="#FFFFFF" />
                <ellipse cx="42" cy="58" rx="4" ry="2.2" fill="#F29F8D" opacity="0.7" />
                <ellipse cx="78" cy="58" rx="4" ry="2.2" fill="#F29F8D" opacity="0.7" />
                <ellipse cx="60" cy="60" rx="3.8" ry="2.8" fill="#4A2D1A" />
                <path
                  d="M55 66 Q60 70 65 66"
                  stroke="#4A2D1A"
                  strokeWidth="1.6"
                  fill="none"
                  strokeLinecap="round"
                />
                {/* Cute tiny paw wave */}
                <ellipse cx="32" cy="79" rx="9" ry="7" fill="#DC9F70" />
                <circle cx="29" cy="77" r="1.6" fill="#F8E2CC" />
                <circle cx="33" cy="76" r="1.6" fill="#F8E2CC" />
                <circle cx="36" cy="78" r="1.6" fill="#F8E2CC" />
                {/* Heart camera badge */}
                <rect x="68" y="68" width="24" height="17" rx="5" fill="#5C3A21" />
                <circle cx="80" cy="76.5" r="4.8" fill="#E8F2F3" />
                <circle cx="80" cy="76.5" r="2.8" fill="#497B80" />
              </svg>
              <p className="text-sm font-bold text-[#5C3A21]">
                拍下收據、病歷、症狀或飼料！
              </p>
              <p className="mt-1 text-xs text-[#8A705B]">
                AI 會自動判斷內容，一鍵帶你前往對應頁面
              </p>
            </div>
          )}
        </div>

        {/* Camera Controls */}
        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
          {cameraActive ? (
            <>
              <button
                type="button"
                onClick={handleCaptureFrame}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#C95C42] py-3 text-sm font-bold text-white shadow-sm hover:bg-[#AE4A32]"
              >
                <Camera className="h-4.5 w-4.5" />
                <span>按下快門拍照</span>
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="rounded-full border border-[#D8C1A8] bg-white px-4 py-3 text-xs font-bold text-[#6E4423]"
              >
                取消
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleStartLiveCamera}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#9A633A] px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#7F4E29]"
              >
                <Camera className="h-4 w-4" />
                <span>{previewUrl ? "重新拍照" : "開啟鏡頭拍照"}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-full border border-[#D8C1A8] bg-white px-4 py-2.5 text-xs font-bold text-[#6E4423] hover:bg-[#FFF9F2]"
              >
                <ImageIcon className="h-4 w-4 text-[#9A633A]" />
                <span>選相簿</span>
              </button>
            </>
          )}
        </div>

        {cameraError && (
          <p className="mt-2.5 rounded-xl bg-[#FDECEA] px-3 py-2 text-xs text-[#9E352B]">
            {cameraError}
          </p>
        )}

        {/* AI Judge Button when image is ready */}
        {previewUrl && (
          <div className="mt-3 space-y-2">
            <button
              type="button"
              disabled={classifying}
              onClick={handleClassifyPhoto}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#497B60] py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#3A654E] disabled:opacity-60"
            >
              {classifying ? (
                <Loader2 className="h-4.5 w-4.5 animate-spin" />
              ) : (
                <Sparkles className="h-4.5 w-4.5" />
              )}
              <span>
                {classifying
                  ? "AI 正在判斷拍攝內容..."
                  : "AI 判斷拍攝內容並推薦頁面"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSetAsAvatar}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5D4C1] bg-white py-2 text-xs font-bold text-[#6E4423] hover:bg-[#FAF3EA]"
            >
              {avatarUpdated ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#497B60]" />
                  <span>已設為「{activePet.name}」的新大頭照！</span>
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5 text-[#9A633A]" />
                  <span>直接設為「{activePet.name}」大頭照</span>
                </>
              )}
            </button>
          </div>
        )}

        {classifyError && (
          <p className="mt-2.5 rounded-xl bg-[#FFF4E8] px-3 py-2 text-xs text-[#7D4F2A]">
            {classifyError}
          </p>
        )}
      </section>

      {/* AI Classification Result Card */}
      {result && (
        <section className="mb-4 rounded-3xl border border-[#CDE0D3] bg-[#F4FAF6] p-4 shadow-xs">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#497B60] text-white">
              <Sparkles className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-[#3B614C]">
                AI 辨識結果
              </p>
              <h2 className="text-base font-bold text-[#2E5341]">
                {result.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#4A6B58]">
                {result.summary}
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <button
              type="button"
              onClick={() => router.push(result.targetPath)}
              className="flex w-full items-center justify-between rounded-2xl bg-[#2E5341] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#234032]"
            >
              <span>{result.targetLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            {result.secondaryPath && result.secondaryLabel && (
              <button
                type="button"
                onClick={() => router.push(result.secondaryPath!)}
                className="flex w-full items-center justify-between rounded-2xl border border-[#CDE0D3] bg-white px-4 py-2 text-xs font-semibold text-[#2E5341] hover:bg-[#EAF4EE]"
              >
                <span>{result.secondaryLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* Manual Quick Route Buttons */}
      <section className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
        <h2 className="mb-2.5 text-xs font-bold text-[#6E4924]">
          快速手動指定要前往的頁面
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {MANUAL_ROUTES.map((item) => {
            const Icon = item.Icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-bold transition hover:brightness-[0.98] ${item.cls}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
