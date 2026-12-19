"use client";

import React from "react";
import { PoodleBreed } from "@/types/poodle";

interface PoodleAvatarProps {
  name: string;
  breed?: PoodleBreed;
  avatarDataUrl?: string;
  size?: "sm" | "md" | "lg";
}

export function PoodleAvatar({
  name,
  breed = "玩具貴賓",
  avatarDataUrl,
  size = "lg",
}: PoodleAvatarProps) {
  const sizeClass =
    size === "sm"
      ? "h-11 w-11"
      : size === "md"
        ? "h-14 w-14"
        : "h-24 w-24";

  const coatPalette =
    breed === "茶杯貴賓"
      ? { ear: "#C68B59", head: "#E3A97A", face: "#ECC09A", muzzle: "#FAE6D2" }
      : breed === "迷你貴賓"
        ? { ear: "#9E643A", head: "#C28454", face: "#D1976A", muzzle: "#F4D6B8" }
        : { ear: "#B87A4B", head: "#D99B6C", face: "#E3AA7E", muzzle: "#F7DEC4" };

  if (avatarDataUrl) {
    return (
      <div
        className={`${sizeClass} relative shrink-0 overflow-hidden rounded-full border-2 border-[#EED9C0] bg-[#FAF0E4] shadow-sm`}
      >
        <img
          src={avatarDataUrl}
          alt={name}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} relative shrink-0 overflow-hidden rounded-full border-2 border-[#EED9C0] bg-gradient-to-b from-[#FFF3E3] to-[#F6E2CA] shadow-sm`}
    >
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full"
        aria-label={`${name} 頭像`}
      >
        {/* Ears */}
        <ellipse cx="32" cy="64" rx="13" ry="22" fill={coatPalette.ear} />
        <ellipse cx="88" cy="64" rx="13" ry="22" fill={coatPalette.ear} />
        <circle cx="30" cy="52" r="9" fill={coatPalette.head} />
        <circle cx="90" cy="52" r="9" fill={coatPalette.head} />
        {/* Fluffy top */}
        <circle cx="60" cy="40" r="20" fill={coatPalette.head} />
        <circle cx="46" cy="43" r="13" fill={coatPalette.head} />
        <circle cx="74" cy="43" r="13" fill={coatPalette.head} />
        {/* Face */}
        <ellipse cx="60" cy="66" rx="24" ry="23" fill={coatPalette.face} />
        {/* Muzzle */}
        <ellipse cx="60" cy="74" rx="14" ry="11" fill={coatPalette.muzzle} />
        {/* Eyes */}
        <circle cx="50" cy="62" r="3.4" fill="#3B2516" />
        <circle cx="70" cy="62" r="3.4" fill="#3B2516" />
        <circle cx="49" cy="60.8" r="1.1" fill="#FFFFFF" />
        <circle cx="69" cy="60.8" r="1.1" fill="#FFFFFF" />
        {/* Blush */}
        <ellipse cx="43" cy="69" rx="4" ry="2.2" fill="#F29F8D" opacity="0.6" />
        <ellipse cx="77" cy="69" rx="4" ry="2.2" fill="#F29F8D" opacity="0.6" />
        {/* Nose & smile */}
        <ellipse cx="60" cy="70" rx="4" ry="3" fill="#4A2D1A" />
        <path
          d="M55 76 Q60 81 65 76"
          stroke="#4A2D1A"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
        <ellipse cx="60" cy="80" rx="2.6" ry="3.2" fill="#E87A7A" />
        {/* Tiny collar */}
        <path
          d="M44 92 Q60 99 76 92"
          stroke="#9A633A"
          strokeWidth="4.5"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="60" cy="96" r="3.2" fill="#F2C166" />
      </svg>
    </div>
  );
}
