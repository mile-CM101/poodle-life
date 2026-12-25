"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { PawPrint, Sparkles, Volume2, VolumeX } from "lucide-react";

export const INTRO_REPLAY_EVENT = "poodle-life:replay-intro";
const INTRO_SESSION_KEY = "poodle-life-intro-session-v1";

const CURTAIN_END_MS = 1200;
const EXIT_START_MS = 4500;
const TOTAL_DURATION_MS = 5000;

type IntroPhase = "idle" | "curtain" | "video" | "exiting" | "done";

export function IntroSplashOverlay() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<IntroPhase>("idle");
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [videoError, setVideoError] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const finishIntro = useCallback(() => {
    clearScheduled();
    if (videoRef.current) {
      videoRef.current.pause();
    }
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    } catch {
      // Ignore storage access errors
    }
    setProgress(100);
    setPhase("done");
  }, [clearScheduled]);

  const startSequence = useCallback(() => {
    clearScheduled();
    setVideoError(false);
    setPhase("curtain");
    setProgress(0);
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTimeRef.current;
      const pct = Math.min(100, Math.max(0, (elapsed / TOTAL_DURATION_MS) * 100));
      setProgress(pct);
      if (elapsed < TOTAL_DURATION_MS) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);

    // Phase 2: Lift opening curtain & start video animation at 1.2s
    const tVideo = window.setTimeout(() => {
      setPhase("video");
      const video = videoRef.current;
      if (video) {
        try {
          video.currentTime = 0;
        } catch {
          // Ignore seek errors before metadata finishes loading
        }
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            // Autoplay blocked silently; keep timeline progressing
          });
        }
      }
    }, CURTAIN_END_MS);

    // Phase 3: Smooth fade-out transition at 4.5s
    const tExit = window.setTimeout(() => {
      setPhase("exiting");
    }, EXIT_START_MS);

    // Phase 4: Unmount overlay & persist seen flag at 5.0s
    const tDone = window.setTimeout(() => {
      finishIntro();
    }, TOTAL_DURATION_MS);

    timersRef.current = [tVideo, tExit, tDone];
  }, [clearScheduled, finishIntro]);

  useEffect(() => {
    // Skip intro on urgent/utility deep links (/vets, /camera) and play once per session.
    const isUrgentRoute = pathname === "/vets" || pathname === "/camera";
    let seenThisSession = false;
    try {
      seenThisSession =
        window.sessionStorage.getItem(INTRO_SESSION_KEY) === "1";
    } catch {
      seenThisSession = false;
    }

    if (!isUrgentRoute && !seenThisSession) {
      startSequence();
    } else {
      setPhase("done");
    }

    const handleReplay = () => {
      startSequence();
    };
    window.addEventListener(INTRO_REPLAY_EVENT, handleReplay);

    return () => {
      window.removeEventListener(INTRO_REPLAY_EVENT, handleReplay);
      clearScheduled();
    };
    // Run initial check only once on mount so in-app navigation never replays it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearScheduled, startSequence]);

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      const video = videoRef.current;
      if (video) {
        video.muted = next;
        if (!next && phase === "video") {
          video.play().catch(() => {});
        }
      }
      return next;
    });
  };

  if (phase === "idle" || phase === "done") {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-label="Poodle Life 開場動畫"
      className={`no-print fixed inset-0 z-50 overflow-hidden bg-[#1A100A] transition-opacity duration-500 md:absolute ${
        phase === "exiting"
          ? "pointer-events-none opacity-0"
          : "opacity-100"
      }`}
    >
      {/* Preloaded animation video layer */}
      <div
        className={`absolute inset-0 flex items-center justify-center bg-[#1A100A] transition-opacity duration-500 ${
          phase === "curtain" ? "opacity-0" : "opacity-100"
        }`}
      >
        {!videoError ? (
          <video
            ref={videoRef}
            src="/intro/pawlife-5s-animation.mp4"
            muted={muted}
            playsInline
            preload="auto"
            onError={() => setVideoError(true)}
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex flex-col items-center justify-center px-6 text-center">
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-3xl border border-[#F5DEC2]/30 bg-gradient-to-br from-[#B87B49] to-[#7D4B26]">
              <PawPrint className="h-10 w-10 text-[#FFF8EE]" />
            </div>
            <p className="text-xl font-extrabold tracking-wide text-[#FFF7EC]">
              Poodle Life
            </p>
            <p className="mt-1.5 text-xs text-[#E6C7A3]">
              貴賓犬全生命週期 AI 照護助手
            </p>
          </div>
        )}
      </div>

      {/* Opening curtain splash layer (0ms - 1200ms) */}
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#3A2416] via-[#26170E] to-[#1A100A] px-6 text-center transition-all duration-500 ${
          phase === "curtain"
            ? "scale-100 opacity-100"
            : "pointer-events-none scale-105 opacity-0"
        }`}
      >
        {/* Soft warm amber glow */}
        <div className="pointer-events-none absolute h-64 w-64 rounded-full bg-[#D99B62]/20 blur-3xl" />

        <div className="relative flex flex-col items-center">
          <div className="relative mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-[#F5DEC2]/30 bg-gradient-to-br from-[#B87B49] to-[#7D4B26] shadow-[0_12px_40px_rgba(217,155,98,0.35)]">
            <PawPrint className="h-10 w-10 text-[#FFF8EE]" />
            <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-[#F5DEC2]/50 bg-[#FFF5E7] text-[#9A633A] shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-wide text-[#FFF7EC]">
            Poodle Life
          </h1>
          <p className="mt-2 text-xs font-medium tracking-[0.14em] text-[#E6C7A3]">
            貴賓犬全生命週期 AI 照護助手
          </p>

          <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-[#F5DEC2]/20 bg-white/10 px-4 py-1.5 text-[11px] font-medium text-[#F7E6D0] backdrop-blur-sm">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#F2B872]" />
            <span>歡迎回來，正在準備毛孩照護空間...</span>
          </div>
        </div>
      </div>

      {/* Top-right floating controls: Mute/Unmute & Skip */}
      <div className="absolute right-4 top-[max(env(safe-area-inset-top),16px)] z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={muted ? "開啟聲音" : "靜音"}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white backdrop-blur-sm transition hover:bg-black/65"
        >
          {muted ? (
            <VolumeX className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={finishIntro}
          className="rounded-full border border-white/25 bg-black/45 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-black/65"
        >
          略過
        </button>
      </div>

      {/* Bottom subtle branding & 5-second progress bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-5 pb-4 pt-10">
        <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-[#F7E6D0]">
          <span className="flex items-center gap-1.5 font-semibold tracking-wide">
            <PawPrint className="h-3.5 w-3.5 text-[#F2B872]" />
            <span>Poodle Life</span>
          </span>
          <span className="tabular-nums opacity-85">
            {phase === "curtain" ? "開場序幕" : "動畫播放中"}
          </span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-white/25">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#F2B872] to-[#FFF3DF]"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
