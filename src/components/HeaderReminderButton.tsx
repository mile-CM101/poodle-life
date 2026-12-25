"use client";

import React from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { useAppState } from "@/context/AppContext";

export function HeaderReminderButton() {
  const { state, activePet } = useAppState();
  const pendingCount = state.reminders.filter(
    (r) => r.petId === activePet.id && !r.completed
  ).length;

  return (
    <Link
      href="/plan?tab=reminders"
      aria-label="查看提醒"
      title="前往提醒與日曆"
      className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EFE3D4] bg-white text-[#7A5132] shadow-xs transition hover:bg-[#FAF3EA] active:scale-95"
    >
      <Bell className="h-4.5 w-4.5" />
      {pendingCount > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C9644A] px-1 text-[10px] font-bold text-white">
          {pendingCount}
        </span>
      )}
    </Link>
  );
}
