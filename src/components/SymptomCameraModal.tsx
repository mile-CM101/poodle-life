"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";

interface SymptomCameraModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (payload: { dataUrl: string; capturedAt: string }) => void;
  onFallbackUpload: () => void;
}

function formatNowTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(
    now.getDate()
  )} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function SymptomCameraModal({
  open,
  onClose,
  onCapture,
  onFallbackUpload,
}: SymptomCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment"
  );
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      stopStream();
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      setStarting(true);
      setCameraError(null);
      stopStream();

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraError("此裝置或瀏覽器不支援即時相機預覽，請改用系統相機或相簿上傳。");
        setStarting(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            "無法存取相機（可能未授權或裝置沒有鏡頭），可改用系統相機或相簿上傳。"
          );
        }
      } finally {
        if (!cancelled) {
          setStarting(false);
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, facingMode, stopStream]);

  const handleClose = () => {
    stopStream();
    onClose();
  };

  const handleFlipCamera = () => {
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  const handleShutter = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
    const capturedAt = formatNowTimestamp();

    stopStream();
    onCapture({ dataUrl, capturedAt });
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="拍攝毛孩狀態"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs"
    >
      <div className="relative flex w-full max-w-[410px] flex-col overflow-hidden rounded-3xl border border-[#4A382C] bg-[#1F1712] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <Camera className="h-4.5 w-4.5 text-[#F2B872]" />
            <span className="text-sm font-bold">拍攝紀錄毛孩狀態</span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="關閉相機"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Viewfinder */}
        <div className="relative flex aspect-[3/4] max-h-[60vh] w-full items-center justify-center overflow-hidden bg-black">
          {!cameraError ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {starting && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-xs text-[#F5DEC2]">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <span>正在開啟相機鏡頭...</span>
                </div>
              )}
              {/* Subtle framing guide */}
              {!starting && (
                <div className="pointer-events-none absolute inset-6 rounded-2xl border border-dashed border-white/45" />
              )}
            </>
          ) : (
            <div className="px-6 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-[#F2B872]">
                <Camera className="h-6 w-6" />
              </div>
              <p className="text-xs leading-relaxed text-[#F5DEC2]">
                {cameraError}
              </p>
              <button
                type="button"
                onClick={() => {
                  stopStream();
                  onClose();
                  onFallbackUpload();
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#497B80] px-4 py-2 text-xs font-bold text-white hover:bg-[#3A6469]"
              >
                <ImagePlus className="h-4 w-4" />
                <span>改用系統相機 / 相簿上傳</span>
              </button>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between bg-[#1A130E] px-5 py-4">
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
              onFallbackUpload();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-[11px] font-semibold text-white hover:bg-white/20"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>相簿</span>
          </button>

          <button
            type="button"
            disabled={starting || Boolean(cameraError)}
            onClick={handleShutter}
            aria-label="拍照紀錄"
            className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white/80 bg-[#497B80] text-white shadow-lg transition hover:scale-105 active:scale-95 disabled:opacity-40"
          >
            <Camera className="h-6 w-6" />
          </button>

          <button
            type="button"
            disabled={starting || Boolean(cameraError)}
            onClick={handleFlipCamera}
            aria-label="切換前後鏡頭"
            className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-[11px] font-semibold text-white hover:bg-white/20 disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>翻轉</span>
          </button>
        </div>
      </div>
    </div>
  );
}
