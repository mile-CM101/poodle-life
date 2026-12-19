"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function CuteCameraFab() {
  const pathname = usePathname();
  if (pathname === "/camera") return null;

  return (
    <Link
      href="/camera"
      aria-label="開啟毛小孩 AI 相機"
      title="毛小孩 AI 相機（拍收據 / 病歷 / 症狀 / 用品）"
      className="no-print fixed bottom-[84px] right-4 z-40 flex flex-col items-center gap-0.5 transition hover:-translate-y-0.5 active:scale-95 md:absolute md:bottom-[86px] md:right-4"
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#FFFBF6] bg-gradient-to-br from-[#F7E1C4] to-[#E6B88A] shadow-[0_6px_18px_rgba(92,58,33,0.28)]">
        {/* Cute Poodle holding a Camera SVG */}
        <svg viewBox="0 0 80 80" className="h-11 w-11" aria-hidden="true">
          {/* Ears */}
          <ellipse cx="20" cy="36" rx="8" ry="13" fill="#A96F43" />
          <ellipse cx="60" cy="36" rx="8" ry="13" fill="#A96F43" />
          {/* Fluffy top */}
          <circle cx="40" cy="22" r="13" fill="#C98A5B" />
          <circle cx="29" cy="24" r="9" fill="#C98A5B" />
          <circle cx="51" cy="24" r="9" fill="#C98A5B" />
          {/* Face */}
          <ellipse cx="40" cy="36" rx="16" ry="14" fill="#DC9F70" />
          {/* Muzzle */}
          <ellipse cx="40" cy="41" rx="9" ry="6.5" fill="#F8E2CC" />
          {/* Eyes */}
          <circle cx="33" cy="33" r="2.4" fill="#3B2516" />
          <circle cx="47" cy="33" r="2.4" fill="#3B2516" />
          <circle cx="32.2" cy="32.1" r="0.8" fill="#FFFFFF" />
          <circle cx="46.2" cy="32.1" r="0.8" fill="#FFFFFF" />
          {/* Nose & Blush */}
          <ellipse cx="40" cy="39" rx="2.6" ry="2" fill="#4A2D1A" />
          <ellipse cx="28" cy="38" rx="3" ry="1.6" fill="#F29F8D" opacity="0.7" />
          <ellipse cx="52" cy="38" rx="3" ry="1.6" fill="#F29F8D" opacity="0.7" />
          {/* Camera body */}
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
          <rect x="33" y="43" width="14" height="6" rx="2.5" fill="#7F4E29" />
          {/* Lens */}
          <circle cx="40" cy="59" r="7.5" fill="#E8F2F3" />
          <circle cx="40" cy="59" r="4.8" fill="#497B80" />
          <circle cx="38.2" cy="57.2" r="1.6" fill="#FFFFFF" />
          {/* Tiny flash */}
          <circle cx="51" cy="53" r="2" fill="#FFE08A" />
          {/* Paws holding camera */}
          <ellipse cx="24" cy="58" rx="4.5" ry="3.5" fill="#DC9F70" />
          <ellipse cx="56" cy="58" rx="4.5" ry="3.5" fill="#DC9F70" />
        </svg>
      </span>
      <span className="rounded-full border border-[#EED7BC] bg-[#FFFDF9] px-2 py-0.5 text-[10px] font-bold text-[#6E4423] shadow-2xs">
        AI 相機
      </span>
    </Link>
  );
}
