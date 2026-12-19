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
import { CuteCameraFab } from "@/components/CuteCameraFab";
import { IntroSplashOverlay } from "@/components/IntroSplashOverlay";

const NAV_ITEMS = [
  { href: "/", label: "首頁", icon: Home },
  { href: "/records", label: "紀錄", icon: ClipboardList },
  { href: "/assistant", label: "AI 助手", icon: Bot },
  { href: "/plan", label: "計畫", icon: CalendarHeart },
  { href: "/profile", label: "我的", icon: UserRound },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#F3E9DC] md:flex md:items-center md:justify-center md:py-5 md:px-4">
      {/* Subtle decorative desktop backdrop hint */}
      <div className="print-only-full relative flex min-h-screen w-full flex-col bg-[#FFFBF6] text-[#3E2817] md:min-h-[820px] md:h-[90vh] md:max-h-[880px] md:max-w-[430px] md:overflow-hidden md:rounded-[34px] md:border md:border-[#E8D8C5] md:shadow-[0_24px_60px_rgba(92,58,33,0.14)]">
        {/* Scrollable main content */}
        <main className="flex-1 overflow-y-auto pb-24">{children}</main>

        {/* Cute floating pet AI camera button */}
        <CuteCameraFab />

        {/* Bottom Tab Bar */}
        <nav
          aria-label="主導覽列"
          className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-[#EFE3D4] bg-[#FFFDF9]/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-md md:absolute"
        >
          <ul className="mx-auto grid max-w-[430px] grid-cols-5 items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-medium transition-all ${
                      isActive
                        ? "bg-[#F6E8D7] text-[#8E5329] font-semibold"
                        : "text-[#8A705B] hover:bg-[#FAF3EA] hover:text-[#5C3A21]"
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${
                        isActive ? "stroke-[2.3]" : "stroke-[1.8]"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* First-launch 5-second opening splash & animation */}
        <IntroSplashOverlay />
      </div>
    </div>
  );
}
