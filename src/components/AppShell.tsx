"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  CalendarHeart,
  ChevronLeft,
  ClipboardList,
  Home,
  PawPrint,
  UserRound,
} from "lucide-react";
import { ChibiCameraIcon } from "@/components/ChibiCameraIcon";
import { HeaderReminderButton } from "@/components/HeaderReminderButton";
import { IntroSplashOverlay } from "@/components/IntroSplashOverlay";
import { useAppState } from "@/context/AppContext";

const LEFT_NAV_ITEMS = [
  { href: "/", label: "首頁", icon: Home },
  { href: "/records", label: "紀錄", icon: ClipboardList },
];

const RIGHT_NAV_ITEMS = [
  { href: "/assistant", label: "助手", icon: Bot },
  { href: "/plan", label: "計畫", icon: CalendarHeart },
];

function getTopBarTitle(pathname: string): {
  title: string;
  subtitle?: string;
  isBrand?: boolean;
} {
  if (pathname === "/") {
    return { title: "Poodle Life", subtitle: "貴賓犬 AI 照護助手", isBrand: true };
  }
  if (pathname.startsWith("/records")) return { title: "健康與紀錄" };
  if (pathname.startsWith("/assistant")) return { title: "AI 助手" };
  if (pathname.startsWith("/plan")) return { title: "照護計畫" };
  if (pathname.startsWith("/vets")) return { title: "就近獸醫院" };
  if (pathname.startsWith("/camera")) return { title: "毛小孩 AI 相機" };
  if (pathname.startsWith("/profile")) return { title: "我的設定" };
  return { title: "Poodle Life", isBrand: true };
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { activePet } = useAppState();
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [swipeOffset, setSwipeOffset] = useState(0);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (pathname === "/" || e.touches.length !== 1) return;
    const touch = e.touches[0];
    if (touch.clientX <= 36) {
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    } else {
      touchStartRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = Math.abs(touch.clientY - touchStartRef.current.y);
    if (dx > 0 && dx > dy * 1.4) {
      setSwipeOffset(Math.min(96, dx));
    } else if (dy > 24 && dx < 16) {
      touchStartRef.current = null;
      setSwipeOffset(0);
    }
  };

  const handleTouchEnd = () => {
    if (touchStartRef.current && swipeOffset >= 70) {
      if (typeof window !== "undefined" && window.history.length > 1) {
        router.back();
      } else {
        router.push("/");
      }
    }
    touchStartRef.current = null;
    setSwipeOffset(0);
  };

  const renderNavLink = (item: {
    href: string;
    label: string;
    icon: React.ElementType;
  }) => {
    const Icon = item.icon;
    const isActive =
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

    return (
      <li key={item.href}>
        <Link
          href={item.href}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-medium transition-all ${
            isActive
              ? "bg-[#F6E8D7] font-semibold text-[#8E5329]"
              : "text-[#8A705B] hover:bg-[#FAF3EA] hover:text-[#5C3A21]"
          }`}
        >
          <Icon
            className={`h-5 w-5 ${
              isActive ? "stroke-[2.2]" : "stroke-[1.8]"
            }`}
          />
          <span className="truncate">{item.label}</span>
        </Link>
      </li>
    );
  };

  const isCameraActive = pathname.startsWith("/camera");
  const isProfileActive = pathname.startsWith("/profile");
  const headerInfo = getTopBarTitle(pathname);

  return (
    <div className="min-h-screen bg-[#F3E9DC] md:flex md:items-center md:justify-center md:px-4 md:py-4">
      {/* Adaptive phone frame that fits 1280x800 laptop viewports without clipping */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="print-only-full relative flex min-h-screen w-full flex-col bg-[#FFFBF6] text-[#3E2817] md:h-[min(860px,calc(100vh-32px))] md:min-h-0 md:max-w-[430px] md:overflow-hidden md:rounded-[34px] md:border md:border-[#E8D8C5] md:shadow-[0_24px_60px_rgba(92,58,33,0.14)]"
      >
        {/* Global Sticky Top App Bar (stays pinned on scroll like Gemini / native apps) */}
        <header className="no-print sticky top-0 z-30 flex shrink-0 items-center justify-between border-b border-[#EFE3D4]/80 bg-[#FFFBF6]/95 px-4 pb-2.5 pt-[max(env(safe-area-inset-top),10px)] backdrop-blur-md">
          <HeaderReminderButton />

          <div className="flex h-10 min-w-0 flex-1 flex-col items-center justify-center px-2 text-center">
            {headerInfo.isBrand ? (
              <>
                <div className="font-serif text-[18px] font-bold leading-tight tracking-tight text-[#5C3A21]">
                  {headerInfo.title}
                </div>
                {headerInfo.subtitle && (
                  <p className="flex items-center justify-center gap-1 text-[9.5px] font-medium leading-tight text-[#8A705B]">
                    <span>{headerInfo.subtitle}</span>
                    <PawPrint className="h-2.5 w-2.5 text-[#B67E52]" />
                  </p>
                )}
              </>
            ) : (
              <h1 className="truncate text-[17px] font-bold leading-tight text-[#4A2E1A]">
                {headerInfo.title}
              </h1>
            )}
          </div>

          {/* Top-right "我的" icon-only button */}
          <Link
            href="/profile"
            aria-label="我的設定"
            title="我的設定"
            className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border shadow-xs transition active:scale-95 ${
              isProfileActive
                ? "border-[#9A633A] bg-[#9A633A] text-white"
                : "border-[#EFE3D4] bg-white text-[#7A5132] hover:bg-[#FAF3EA]"
            }`}
          >
            <UserRound className="h-4.5 w-4.5" />
          </Link>
        </header>

        {/* Left-edge swipe-back visual indicator */}
        {swipeOffset > 8 && (
          <div
            className="no-print pointer-events-none fixed left-2 top-1/2 z-50 flex -translate-y-1/2 items-center gap-1 rounded-full border border-[#E5D3BE] bg-[#FFFDF9]/95 px-2.5 py-1.5 text-xs font-bold text-[#6E4423] shadow-md md:absolute"
            style={{
              transform: `translate(${Math.min(28, swipeOffset * 0.35)}px, -50%)`,
              opacity: Math.min(1, swipeOffset / 60),
            }}
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{swipeOffset >= 70 ? "放開返回" : "返回"}</span>
          </div>
        )}

        {/* Scrollable main content */}
        <main className="flex-1 overflow-y-auto pb-24">{children}</main>

        {/* Symmetric 5-Tab Bottom Bar with true-center elevated camera button */}
        <nav
          aria-label="主導覽列"
          className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-[#EFE3D4] bg-[#FFFDF9]/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-1.5 backdrop-blur-md md:absolute"
        >
          <ul className="mx-auto grid max-w-[430px] grid-cols-5 items-end gap-1">
            {LEFT_NAV_ITEMS.map(renderNavLink)}

            {/* True center elevated camera button */}
            <li className="flex flex-col items-center justify-end">
              <Link
                href="/camera"
                aria-label="開啟毛小孩 AI 相機"
                title="拍收據 / 病歷 / 症狀 / 用品"
                className={`-mt-4 flex flex-col items-center gap-0.5 transition hover:-translate-y-0.5 active:scale-95 ${
                  isCameraActive ? "text-[#8E5329]" : "text-[#6E4423]"
                }`}
              >
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#FFFDF9] bg-gradient-to-br from-[#F7E1C4] to-[#E6B88A] shadow-[0_6px_16px_rgba(92,58,33,0.28)] ${
                    isCameraActive ? "ring-2 ring-[#9A633A]" : ""
                  }`}
                >
                  <ChibiCameraIcon
                    config={activePet.cameraIconConfig}
                    className="h-9.5 w-9.5"
                  />
                </span>
                <span className="pb-1 text-[11px] font-bold">拍一下</span>
              </Link>
            </li>

            {RIGHT_NAV_ITEMS.map(renderNavLink)}
          </ul>
        </nav>

        {/* Session-gated opening splash & animation (skipped on /vets & /camera) */}
        <IntroSplashOverlay />
      </div>
    </div>
  );
}
