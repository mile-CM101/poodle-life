"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import type { QolSummaryResponse } from "@/app/api/ai/qol-summary/route";
import {
  AdvanceCareNote,
  HealthRecord,
  QualityCheckIn,
} from "@/types/poodle";

interface QualityTrendPanelProps {
  logs: QualityCheckIn[];
  recentRecords: HealthRecord[];
  advanceCareNote: AdvanceCareNote;
}

const DIM_META: Array<{ key: keyof QualityCheckIn; label: string }> = [
  { key: "appetite", label: "食慾" },
  { key: "energy", label: "活動力" },
  { key: "comfort", label: "舒適度" },
  { key: "mobility", label: "步態行動" },
  { key: "happiness", label: "互動意願" },
];

export function QualityTrendPanel({
  logs,
  recentRecords,
  advanceCareNote,
}: QualityTrendPanelProps) {
  const { activePet, geminiApiKey } = useAppState();
  const [summary, setSummary] = useState<QolSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const sorted = useMemo(
    () => [...logs].sort((a, b) => a.date.localeCompare(b.date)),
    [logs]
  );

  const chartPoints = useMemo(() => {
    const items = sorted.slice(-8);
    if (items.length === 0) return [];
    const width = 300;
    const height = 100;
    const padX = 24;
    const padY = 14;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    return items.map((q, idx) => {
      const total =
        q.appetite + q.energy + q.comfort + q.mobility + q.happiness;
      const x =
        items.length === 1
          ? width / 2
          : padX + (idx / (items.length - 1)) * innerW;
      const y = padY + innerH - ((Math.max(5, Math.min(25, total)) - 5) / 20) * innerH;
      return {
        id: q.id,
        date: q.date.slice(5),
        total,
        x,
        y,
      };
    });
  }, [sorted]);

  const dimAverages = useMemo(() => {
    if (logs.length === 0) return DIM_META.map((d) => ({ ...d, avg: 0 }));
    return DIM_META.map((d) => {
      const sum = logs.reduce((acc, q) => acc + (Number(q[d.key]) || 0), 0);
      return { ...d, avg: Number((sum / logs.length).toFixed(1)) };
    });
  }, [logs]);

  const handleGenerateSummary = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (geminiApiKey) headers["x-gemini-api-key"] = geminiApiKey;
      const res = await fetch("/api/ai/qol-summary", {
        method: "POST",
        headers,
        body: JSON.stringify({
          pet: activePet,
          qualityCheckIns: logs,
          recentRecords,
          advanceCareNote,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as QolSummaryResponse;
        setSummary(data);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopyBrief = async () => {
    if (!summary?.advanceCareBrief) return;
    try {
      await navigator.clipboard.writeText(summary.advanceCareBrief);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  const polylineStr = chartPoints.map((p) => `${p.x},${p.y}`).join(" ");
  const warningDimensions = useMemo(
    () =>
      (summary?.decliningDimensions ?? [])
        .map((dim) => String(dim).trim())
        .filter(
          (dim) =>
            dim.length > 0 &&
            !/無明顯|穩定優良|均維持|暫無|無下滑|尚無/.test(dim)
        ),
    [summary]
  );

  return (
    <div className="space-y-3.5">
      {/* SVG Trend Chart + 5-Dimension Average Mini Bars */}
      <section className="rounded-3xl border border-[#CEE1E2] bg-white p-4 shadow-xs">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#355256]">
            <TrendingUp className="h-4 w-4 text-[#497B80]" />
            <span>生活品質趨勢圖（滿分 25）</span>
          </h2>
          <span className="rounded-full bg-[#E8F2F3] px-2 py-0.5 text-[10px] font-bold text-[#355256]">
            共 {logs.length} 筆
          </span>
        </div>

        {chartPoints.length === 0 ? (
          <p className="rounded-2xl bg-[#F2F8F8] px-3 py-4 text-center text-xs text-[#5F7B7F]">
            尚無評分紀錄，填寫下方 1–5 分評估後即可自動繪製趨勢折線圖。
          </p>
        ) : (
          <div className="rounded-2xl border border-[#E5EEF0] bg-[#F9FCFC] p-2">
            <svg viewBox="0 0 300 120" className="h-32 w-full" aria-label="生活品質趨勢折線圖">
              {/* Guide lines for 25, 15, 5 */}
              {[
                { y: 14, label: "25" },
                { y: 50, label: "15" },
                { y: 86, label: "5" },
              ].map((g) => (
                <g key={g.label}>
                  <line
                    x1="22"
                    x2="282"
                    y1={g.y}
                    y2={g.y}
                    stroke="#DCE8EA"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <text
                    x="4"
                    y={g.y + 3}
                    fontSize="8"
                    fill="#7A9498"
                  >
                    {g.label}
                  </text>
                </g>
              ))}

              {chartPoints.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#497B80"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polylineStr}
                />
              )}

              {chartPoints.map((p) => (
                <g key={p.id}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="4"
                    fill="#497B80"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <text
                    x={p.x}
                    y={p.y - 7}
                    fontSize="8.5"
                    fontWeight="bold"
                    textAnchor="middle"
                    fill="#2F4A4E"
                  >
                    {p.total}
                  </text>
                  <text
                    x={p.x}
                    y="112"
                    fontSize="8"
                    textAnchor="middle"
                    fill="#6B8589"
                  >
                    {p.date}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        )}

        {/* 5-Dimension Average Mini Bars */}
        <div className="mt-3 grid grid-cols-5 gap-1.5 text-center">
          {dimAverages.map((d) => {
            const pct = Math.round((d.avg / 5) * 100);
            return (
              <div key={d.label} className="rounded-xl bg-[#F4F9F9] px-1.5 py-2">
                <p className="text-[10px] font-semibold text-[#4E6468]">
                  {d.label}
                </p>
                <div className="mx-auto mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE8EA]">
                  <div
                    className={`h-full rounded-full ${
                      d.avg > 0 && d.avg <= 2.5
                        ? "bg-[#C9644A]"
                        : "bg-[#497B80]"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1 text-[10px] font-bold text-[#2F4A4E]">
                  {d.avg || "-"} / 5
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* AI QoL Trend Analysis & Advance Care Brief Generator */}
      <section className="rounded-3xl border border-[#CDE0D3] bg-gradient-to-br from-[#F4FAF6] to-[#FFFDF9] p-4 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#2E5341]">
              <Sparkles className="h-4 w-4 text-[#497B60]" />
              <span>AI 趨勢分析 & 預立照護摘要</span>
            </h2>
            <p className="mt-0.5 text-[11px] text-[#4C705C]">
              整合生活品質分數、近期病歷與照護意願，產出診間討論重點。
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerateSummary}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#497B60] px-3 py-1.5 text-[11px] font-bold text-white shadow-2xs transition hover:bg-[#3A654E] disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{loading ? "生成中..." : "生成摘要"}</span>
          </button>
        </div>

        {summary && (
          <div className="mt-3 space-y-2.5">
            <p className="rounded-2xl border border-[#DCE8E0] bg-white px-3 py-2.5 text-xs leading-relaxed text-[#3D5246]">
              {summary.trendSummary}
            </p>

            {warningDimensions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {warningDimensions.map((dim) => (
                  <span
                    key={dim}
                    className="inline-flex items-center gap-1 rounded-full bg-[#FDF1EF] px-2.5 py-0.5 text-[10px] font-bold text-[#A53A2E]"
                  >
                    <AlertTriangle className="h-3 w-3" />
                    留意：{dim}
                  </span>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-[#EEDAC5] bg-[#FDF5EC] p-3 text-xs">
              <p className="mb-1.5 font-bold text-[#6E4924]">
                建議與獸醫討論重點：
              </p>
              <ul className="space-y-1 text-[#5C4432]">
                {summary.vetDiscussionPoints.map((pt, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B67E52]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#DCE8E0] bg-white p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#2E5341]">
                  可複製帶去診間的預立照護摘要
                </span>
                <button
                  type="button"
                  onClick={handleCopyBrief}
                  className="inline-flex items-center gap-1 rounded-full bg-[#497B60] px-2.5 py-1 text-[10px] font-bold text-white"
                >
                  {copied ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copied ? "已複製" : "複製給獸醫討論"}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-[#3D5246]">
                {summary.advanceCareBrief}
              </pre>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
