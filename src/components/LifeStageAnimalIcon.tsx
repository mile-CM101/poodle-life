"use client";

import React from "react";

export type AnimalStageKey =
  | "幼犬期"
  | "成犬期"
  | "熟齡期"
  | "高齡期"
  | "寶貝臨終";

export function LifeStageAnimalIcon({
  stage,
  className = "h-7 w-7",
}: {
  stage: AnimalStageKey;
  className?: string;
}) {
  if (stage === "幼犬期") {
    // Tiny cute puppy with big sparkling eyes & baby bib
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <ellipse cx="16" cy="34" rx="7" ry="10" fill="#B67E52" />
        <ellipse cx="48" cy="34" rx="7" ry="10" fill="#B67E52" />
        <circle cx="32" cy="20" r="9" fill="#E3B184" />
        <circle cx="24" cy="22" r="6" fill="#E3B184" />
        <circle cx="40" cy="22" r="6" fill="#E3B184" />
        <ellipse cx="32" cy="33" rx="14" ry="12" fill="#E9BC92" />
        <ellipse cx="32" cy="38" rx="7" ry="5" fill="#FFF0E0" />
        <circle cx="26.5" cy="31" r="2.8" fill="#3B2516" />
        <circle cx="37.5" cy="31" r="2.8" fill="#3B2516" />
        <circle cx="25.5" cy="30" r="1.1" fill="#FFFFFF" />
        <circle cx="36.5" cy="30" r="1.1" fill="#FFFFFF" />
        <ellipse cx="32" cy="36" rx="2.2" ry="1.6" fill="#4A2D1A" />
        <ellipse cx="22" cy="35" rx="2.6" ry="1.4" fill="#F29F8D" opacity="0.75" />
        <ellipse cx="42" cy="35" rx="2.6" ry="1.4" fill="#F29F8D" opacity="0.75" />
        {/* Baby bib */}
        <path d="M22 44 Q32 55 42 44 Q32 47 22 44 Z" fill="#F8D2D6" stroke="#E598A2" strokeWidth="1.2" />
        <circle cx="32" cy="48.5" r="2" fill="#FFFFFF" />
      </svg>
    );
  }

  if (stage === "成犬期") {
    // Cheerful energetic adult poodle with green collar
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <ellipse cx="14" cy="32" rx="7" ry="11.5" fill="#A96F43" />
        <ellipse cx="50" cy="32" rx="7" ry="11.5" fill="#A96F43" />
        <circle cx="32" cy="18" r="10.5" fill="#DC9F70" />
        <circle cx="22" cy="21" r="7.5" fill="#DC9F70" />
        <circle cx="42" cy="21" r="7.5" fill="#DC9F70" />
        <ellipse cx="32" cy="33" rx="14.5" ry="12.5" fill="#E3AA7A" />
        <ellipse cx="32" cy="38" rx="7.5" ry="5.5" fill="#FBE5CE" />
        <circle cx="26.5" cy="30.5" r="2.2" fill="#3B2516" />
        <circle cx="37.5" cy="30.5" r="2.2" fill="#3B2516" />
        <circle cx="25.8" cy="29.7" r="0.8" fill="#FFFFFF" />
        <circle cx="36.8" cy="29.7" r="0.8" fill="#FFFFFF" />
        <ellipse cx="32" cy="36" rx="2.3" ry="1.7" fill="#4A2D1A" />
        {/* Happy smile & tiny tongue */}
        <path d="M29.5 39.5 Q32 42 34.5 39.5" fill="none" stroke="#4A2D1A" strokeWidth="1.2" strokeLinecap="round" />
        <ellipse cx="32" cy="41.5" rx="2" ry="1.8" fill="#EB8282" />
        {/* Collar */}
        <path d="M21 46 Q32 50 43 46 L42 50 Q32 54 22 50 Z" fill="#497B60" />
        <circle cx="32" cy="51.5" r="2.8" fill="#F4C24D" />
      </svg>
    );
  }

  if (stage === "熟齡期") {
    // Calm mature poodle with cozy teal scarf
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <ellipse cx="14" cy="33" rx="7" ry="12" fill="#94623C" />
        <ellipse cx="50" cy="33" rx="7" ry="12" fill="#94623C" />
        <circle cx="32" cy="18" r="10" fill="#C99265" />
        <circle cx="22.5" cy="21" r="7" fill="#C99265" />
        <circle cx="41.5" cy="21" r="7" fill="#C99265" />
        <ellipse cx="32" cy="33" rx="14.5" ry="12.5" fill="#D49E72" />
        <ellipse cx="32" cy="38" rx="7.8" ry="5.5" fill="#F7E4CE" />
        {/* Soft warm eyebrows */}
        <path d="M24 26.5 Q26.5 25 29 26.5" fill="none" stroke="#9A6B46" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M35 26.5 Q37.5 25 40 26.5" fill="none" stroke="#9A6B46" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="26.5" cy="31" r="2.1" fill="#3B2516" />
        <circle cx="37.5" cy="31" r="2.1" fill="#3B2516" />
        <ellipse cx="32" cy="36.2" rx="2.3" ry="1.7" fill="#4A2D1A" />
        <path d="M28.8 39.5 Q32 41.2 35.2 39.5" fill="none" stroke="#4A2D1A" strokeWidth="1.2" strokeLinecap="round" />
        {/* Cozy scarf */}
        <path d="M19 45 Q32 49.5 45 45 L44 50.5 Q32 54.5 20 50.5 Z" fill="#497B80" />
        <rect x="36" y="48" width="5" height="9" rx="2" fill="#3B6569" />
      </svg>
    );
  }

  if (stage === "高齡期") {
    // Sweet silver-muzzled senior poodle with round glasses
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <ellipse cx="14" cy="34" rx="7" ry="12" fill="#A6978A" />
        <ellipse cx="50" cy="34" rx="7" ry="12" fill="#A6978A" />
        <circle cx="32" cy="19" r="10" fill="#E3DAD2" />
        <circle cx="22.5" cy="22" r="7" fill="#D4C7BC" />
        <circle cx="41.5" cy="22" r="7" fill="#D4C7BC" />
        <ellipse cx="32" cy="33.5" rx="14.5" ry="12.5" fill="#C9A88C" />
        {/* Silver-cream muzzle */}
        <ellipse cx="32" cy="38.5" rx="8.5" ry="6" fill="#F5F0EB" />
        {/* Gentle round glasses */}
        <g fill="none" stroke="#6E523C" strokeWidth="1.5">
          <circle cx="26" cy="31" r="4.6" />
          <circle cx="38" cy="31" r="4.6" />
          <line x1="30.6" y1="31" x2="33.4" y2="31" />
        </g>
        <circle cx="26" cy="31" r="1.9" fill="#3B2516" />
        <circle cx="38" cy="31" r="1.9" fill="#3B2516" />
        <ellipse cx="32" cy="36.6" rx="2.2" ry="1.6" fill="#4A2D1A" />
        <path d="M29 40 Q32 41.5 35 40" fill="none" stroke="#5C4432" strokeWidth="1.2" strokeLinecap="round" />
        {/* Warm knitted collar */}
        <path d="M20 46 Q32 51 44 46 L43 52 Q32 56 21 52 Z" fill="#C98A5B" />
      </svg>
    );
  }

  // 寶貝臨終: Gentle angel-winged poodle with soft golden halo & heart
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* Soft angel wings */}
      <path d="M18 39 C6 31 5 44 16 49 C12 46 14 43 18 42 Z" fill="#FFF8EE" stroke="#E5D3BE" strokeWidth="1.2" />
      <path d="M46 39 C58 31 59 44 48 49 C52 46 50 43 46 42 Z" fill="#FFF8EE" stroke="#E5D3BE" strokeWidth="1.2" />
      {/* Golden halo */}
      <ellipse cx="32" cy="10" rx="10" ry="3.2" fill="none" stroke="#E6B24C" strokeWidth="2.2" />
      <ellipse cx="16" cy="34" rx="6.5" ry="11" fill="#C49570" />
      <ellipse cx="48" cy="34" rx="6.5" ry="11" fill="#C49570" />
      <circle cx="32" cy="21" r="9.5" fill="#E3BC9A" />
      <circle cx="23" cy="23" r="6.5" fill="#E3BC9A" />
      <circle cx="41" cy="23" r="6.5" fill="#E3BC9A" />
      <ellipse cx="32" cy="34" rx="14" ry="12" fill="#E8C7AA" />
      <ellipse cx="32" cy="39" rx="7.5" ry="5" fill="#FFF5EB" />
      {/* Peaceful closed smiling eyes */}
      <path d="M23.5 31.5 Q26.5 29 29.5 31.5" fill="none" stroke="#4A2D1A" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M34.5 31.5 Q37.5 29 40.5 31.5" fill="none" stroke="#4A2D1A" strokeWidth="1.6" strokeLinecap="round" />
      <ellipse cx="32" cy="37" rx="2.1" ry="1.5" fill="#5C3A21" />
      <ellipse cx="22.5" cy="36" rx="2.4" ry="1.3" fill="#F2A49A" opacity="0.65" />
      <ellipse cx="41.5" cy="36" rx="2.4" ry="1.3" fill="#F2A49A" opacity="0.65" />
      {/* Little heart */}
      <path
        d="M32 54 C32 54 25 49.5 25 45.8 C25 43.8 26.8 42.5 28.6 42.5 C30.1 42.5 31.3 43.4 32 44.6 C32.7 43.4 33.9 42.5 35.4 42.5 C37.2 42.5 39 43.8 39 45.8 C39 49.5 32 54 32 54 Z"
        fill="#E37A7A"
      />
    </svg>
  );
}
