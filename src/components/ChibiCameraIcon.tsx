"use client";

import React from "react";
import { ChibiCameraConfig } from "@/types/poodle";

export const DEFAULT_CHIBI_CONFIG: ChibiCameraConfig = {
  animalType: "poodle",
  furColor: "#DC9F70",
  earColor: "#A96F43",
  muzzleColor: "#F8E2CC",
  accessory: "none",
  cameraColor: "#5C3A21",
  label: "焦糖貴賓 Q 版",
};

export function ChibiCameraIcon({
  config,
  className = "h-9.5 w-9.5",
}: {
  config?: ChibiCameraConfig;
  className?: string;
}) {
  const c = config ?? DEFAULT_CHIBI_CONFIG;
  const fur = c.furColor || DEFAULT_CHIBI_CONFIG.furColor;
  const ear = c.earColor || DEFAULT_CHIBI_CONFIG.earColor;
  const muzzle = c.muzzleColor || DEFAULT_CHIBI_CONFIG.muzzleColor;
  const cam = c.cameraColor || DEFAULT_CHIBI_CONFIG.cameraColor;
  const type = c.animalType || "poodle";

  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      {/* Ears / Head silhouette by animalType */}
      {type === "poodle" && (
        <>
          <ellipse cx="20" cy="36" rx="8.5" ry="13.5" fill={ear} />
          <ellipse cx="60" cy="36" rx="8.5" ry="13.5" fill={ear} />
          <circle cx="40" cy="22" r="13" fill={fur} />
          <circle cx="29" cy="24" r="9" fill={fur} />
          <circle cx="51" cy="24" r="9" fill={fur} />
        </>
      )}

      {type === "dog_floppy" && (
        <>
          <path
            d="M25 25 C16 27 12 41 18 48 C22 51 27 45 27 36 Z"
            fill={ear}
          />
          <path
            d="M55 25 C64 27 68 41 62 48 C58 51 53 45 53 36 Z"
            fill={ear}
          />
        </>
      )}

      {type === "dog_pointy" && (
        <>
          <polygon points="22,31 18,12 34,22" fill={ear} />
          <polygon points="24,28 21,16 31,23" fill="#F6C8C1" opacity="0.7" />
          <polygon points="58,31 62,12 46,22" fill={ear} />
          <polygon points="56,28 59,16 49,23" fill="#F6C8C1" opacity="0.7" />
          {/* Cute cheek tufts */}
          <ellipse cx="24" cy="39" rx="5.5" ry="4.5" fill={muzzle} />
          <ellipse cx="56" cy="39" rx="5.5" ry="4.5" fill={muzzle} />
        </>
      )}

      {type === "cat" && (
        <>
          <polygon points="22,32 19,11 36,23" fill={ear} />
          <polygon points="25,29 22,15 33,23" fill="#F5B8C0" />
          <polygon points="58,32 61,11 44,23" fill={ear} />
          <polygon points="55,29 58,15 47,23" fill="#F5B8C0" />
        </>
      )}

      {/* Main Face */}
      <ellipse cx="40" cy="36" rx="16.5" ry="14" fill={fur} />

      {/* Muzzle */}
      <ellipse cx="40" cy="41" rx="9" ry="6.5" fill={muzzle} />

      {/* Cat whiskers */}
      {type === "cat" && (
        <g stroke="#5C3A21" strokeWidth="1.2" strokeLinecap="round" opacity="0.65">
          <line x1="20" y1="39" x2="29" y2="40" />
          <line x1="21" y1="43" x2="29" y2="42" />
          <line x1="51" y1="40" x2="60" y2="39" />
          <line x1="51" y1="42" x2="59" y2="43" />
        </g>
      )}

      {/* Eyes */}
      <circle cx="33" cy="33" r="2.4" fill="#3B2516" />
      <circle cx="47" cy="33" r="2.4" fill="#3B2516" />
      <circle cx="32.2" cy="32.1" r="0.85" fill="#FFFFFF" />
      <circle cx="46.2" cy="32.1" r="0.85" fill="#FFFFFF" />

      {/* Nose & Blush */}
      <ellipse
        cx="40"
        cy="39"
        rx={type === "cat" ? 2.1 : 2.6}
        ry="1.9"
        fill={type === "cat" ? "#C96D7B" : "#4A2D1A"}
      />
      <ellipse cx="28" cy="38" rx="3" ry="1.6" fill="#F29F8D" opacity="0.72" />
      <ellipse cx="52" cy="38" rx="3" ry="1.6" fill="#F29F8D" opacity="0.72" />

      {/* Accessories */}
      {c.accessory === "ribbon" && (
        <g transform="translate(50,18) rotate(16)">
          <ellipse cx="-4.5" cy="0" rx="4.5" ry="3" fill="#E36D7E" />
          <ellipse cx="4.5" cy="0" rx="4.5" ry="3" fill="#E36D7E" />
          <circle cx="0" cy="0" r="2" fill="#F8C8DC" />
        </g>
      )}

      {c.accessory === "crown" && (
        <polygon
          points="30,22 33,13 40,18 47,13 50,22"
          fill="#F4C24D"
          stroke="#FFF7DF"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      )}

      {c.accessory === "glasses" && (
        <g fill="none" stroke="#4A3525" strokeWidth="1.6">
          <circle cx="33" cy="33" r="5" />
          <circle cx="47" cy="33" r="5" />
          <line x1="38" y1="33" x2="42" y2="33" />
        </g>
      )}

      {c.accessory === "scarf" && (
        <g>
          {/* Cute cozy flower/hood pet headpiece wrapping around the head */}
          <path
            d="M21 39 C17 31 19 20 28 16 C34 13 46 13 52 16 C61 20 63 31 59 39"
            fill="none"
            stroke="#F4B6C2"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          {/* Soft white fluffy trim */}
          <path
            d="M22.5 39 C19 31.5 21 21.5 29 18 C34.5 15.5 45.5 15.5 51 18 C59 21.5 61 31.5 57.5 39"
            fill="none"
            stroke="#FFF5F7"
            strokeWidth="2"
            strokeDasharray="3 3"
            strokeLinecap="round"
          />
          {/* Cute little ears on top of the hood */}
          <circle cx="26" cy="14" r="4.5" fill="#F4B6C2" />
          <circle cx="26" cy="14" r="2.2" fill="#FFE2E8" />
          <circle cx="54" cy="14" r="4.5" fill="#F4B6C2" />
          <circle cx="54" cy="14" r="2.2" fill="#FFE2E8" />
          {/* Tiny chin strap & knot */}
          <path
            d="M22 40 Q40 50 58 40"
            fill="none"
            stroke="#E38A9E"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="40" cy="45" r="2.2" fill="#FFE2E8" stroke="#E38A9E" strokeWidth="1" />
        </g>
      )}

      {/* Miniature Camera Body */}
      <rect
        x="22"
        y="47"
        width="36"
        height="24"
        rx="6"
        fill={cam}
        stroke="#FFFBF6"
        strokeWidth="2"
      />
      <rect x="33" y="43" width="14" height="6" rx="2.5" fill={cam} />
      {/* Lens */}
      <circle cx="40" cy="59" r="7.5" fill="#E8F2F3" />
      <circle cx="40" cy="59" r="4.8" fill="#497B80" />
      <circle cx="38.2" cy="57.2" r="1.6" fill="#FFFFFF" />
      {/* Flash */}
      <circle cx="51" cy="53" r="2" fill="#FFE08A" />
      {/* Cute Paws Holding Camera */}
      <ellipse cx="24" cy="58" rx="4.5" ry="3.5" fill={fur} />
      <ellipse cx="56" cy="58" rx="4.5" ry="3.5" fill={fur} />
    </svg>
  );
}
