"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bot,
  CalendarHeart,
  ClipboardList,
  Home,
  UserRound,
} from "lucide-react";
import { IntroSplashOverlay } from "@/components/IntroSplashOverlay";

const LEFT_NAV_ITEMS = [
  { href: "/", label: "首頁", icon: Home },
  { href: "/records", label: "紀錄", icon: ClipboardList },
];

const RIGHT_NAV_ITEMS = [
  { href: "/assistant", label: "助手", icon: Bot },
  { href: "/plan", label: "計畫", icon: CalendarHeart },
  { href: "/profile", label: "我的", icon: UserRound },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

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
          className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-medium transition-all ${
            isActive
              ? "bg-[#F6E8D7] font-semibold text-[#8E5329]"
              : "text-[#8A705B] hover:bg-[#FAF3EA] hover:text-[#5C3A21]"
          }`}
        >
          <Icon
            className={`h-4.5 w-4.5 ${
              isActive ? "stroke-[2.3]" : "stroke-[1.8]"
            }`}
          />
          <span className="truncate">{item.label}</span>
        </Link>
      </li>
    );
  };

  const isCameraActive = pathname.startsWith("/camera");

  return (
    <div className="min-h-screen bg-[#F3E9DC] md:flex md:items-center md:justify-center md:px-4 md:py-4">
      {/* Adaptive phone frame that fits 1280x800 laptop viewports without clipping bottom nav */}
      <div className="print-only-full relative flex min-h-screen w-full flex-col bg-[#FFFBF6] text-[#3E2817] md:h-[min(860px,calc(100vh-32px))] md:min-h-0 md:max-w-[430px] md:overflow-hidden md:rounded-[34px] md:border md:border-[#E8D8C5] md:shadow-[0_24px_60px_rgba(92,58,33,0.14)]">
        {/* Scrollable main content */}
        <main className="flex-1 overflow-y-auto pb-24">{children}</main>

        {/* Bottom Tab Bar with elevated center Poodle AI Camera action */}
        <nav
          aria-label="主導覽列"
          className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-[#EFE3D4] bg-[#FFFDF9]/95 px-1.5 pb-[max(env(safe-area-inset-bottom),8px)] pt-1.5 backdrop-blur-md md:absolute"
        >
          <ul className="mx-auto grid max-w-[430px] grid-cols-6 items-end gap-0.5">
            {LEFT_NAV_ITEMS.map(renderNavLink)}

            {/* Center elevated camera button */}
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
                  <svg
                    viewBox="0 0 80 80"
                    className="h-9.5 w-9.5"
                    aria-hidden="true"
                  >
                    <ellipse cx="20" cy="36" rx="8" ry="13" fill="#A96F43" />
                    <ellipse cx="60" cy="36" rx="8" ry="13" fill="#A96F43" />
                    <circle cx="40" cy="22" r="13" fill="#C98A5B" />
                    <circle cx="29" cy="24" r="9" fill="#C98A5B" />
                    <circle cx="51" cy="24" r="9" fill="#C98A5B" />
                    <ellipse cx="40" cy="36" rx="16" ry="14" fill="#DC9F70" />
                    <ellipse cx="40" cy="41" rx="9" ry="6.5" fill="#F8E2CC" />
                    <circle cx="33" cy="33" r="2.4" fill="#3B2516" />
                    <circle cx="47" cy="33" r="2.4" fill="#3B2516" />
                    <circle cx="32.2" cy="32.1" r="0.8" fill="#FFFFFF" />
                    <circle cx="46.2" cy="32.1" r="0.8" fill="#FFFFFF" />
                    <ellipse cx="40" cy="39" rx="2.6" ry="2" fill="#4A2D1A" />
                    <ellipse
                      cx="28"
                      cy="38"
                      rx="3"
                      ry="1.6"
                      fill="#F29F8D"
                      opacity="0.7"
                    />
                    <ellipse
                      cx="52"
                      cy="38"
                      rx="3"
                      ry="1.6"
                      fill="#F29F8D"
                      opacity="0.7"
                    />
                    <rect
                      x="22"
                      y="47"
                      width="36"
                      height="24"
                      rx="6"
                      fill="#5C3A21"
                      stroke="#FFFBF6"
                      strokeWidth="2"
                    />
                    <rect
                      x="33"
                      y="43"
                      width="14"
                      height="6"
                      rx="2.5"
                      fill="#7F4E29"
                    />
                    <circle cx="40" cy="59" r="7.5" fill="#E8F2F3" />
                    <circle cx="40" cy="59" r="4.8" fill="#497B80" />
                    <circle cx="38.2" cy="57.2" r="1.6" fill="#FFFFFF" />
                    <circle cx="51" cy="53" r="2" fill="#FFE08A" />
                    <ellipse cx="24" cy="58" rx="4.5" ry="3.5" fill="#DC9F70" />
                    <ellipse cx="56" cy="58" rx="4.5" ry="3.5" fill="#DC9F70" />
                  </svg>
                </span>
                <span className="pb-1 text-[10px] font-bold">拍一下</span>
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
