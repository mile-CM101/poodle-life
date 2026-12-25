import { NextResponse } from "next/server";
import {
  createGeminiClient,
  extractJsonFromText,
  resolveApiKey,
} from "@/lib/gemini";

const INSIGHT_MODEL = "gemini-3.5-flash-lite";

interface ExperienceInput {
  id: string;
  category: string;
  ageStage: string;
  serviceName?: string;
  content: string;
  helpfulCount: number;
  flaggedForReview?: boolean;
}

export interface InsightCluster {
  title: string;
  count: number;
  summary: string;
  ageNote: string;
  requiresVetReview: boolean;
}

export interface CommunityInsightsResponse {
  clusters: InsightCluster[];
  trendInsight: string;
  safetyReminder: string;
  source: "ai" | "local";
}

const MEDICAL_KEYWORDS = /藥|抗生素|發燒|血便|癲癇|心臟|腎臟|安樂|麻醉|處方|嘔吐|休克|抽搐/;

function buildLocalInsights(
  entries: ExperienceInput[],
  category: string
): CommunityInsightsResponse {
  const groups = new Map<string, ExperienceInput[]>();
  for (const e of entries) {
    const key = e.category || "一般照護";
    const list = groups.get(key) ?? [];
    list.push(e);
    groups.set(key, list);
  }

  const clusters: InsightCluster[] = Array.from(groups.entries()).map(
    ([cat, list]) => {
      const totalHelpful = list.reduce(
        (sum, x) => sum + (Number(x.helpfulCount) || 0),
        0
      );
      const ages = Array.from(new Set(list.map((x) => x.ageStage).filter(Boolean)));
      const hasMed = list.some(
        (x) => x.flaggedForReview || MEDICAL_KEYWORDS.test(x.content)
      );
      const topSample = [...list].sort(
        (a, b) => (b.helpfulCount || 0) - (a.helpfulCount || 0)
      )[0];
      return {
        title: cat,
        count: list.length,
        summary: topSample
          ? `共整理 ${list.length} 則去重經驗（累計 ${totalHelpful} 次共鳴），高共鳴分享：「${topSample.content.slice(
              0,
              64
            )}${topSample.content.length > 64 ? "…" : ""}」`
          : `共整理 ${list.length} 則飼主經驗。`,
        ageNote: ages.length > 0 ? `涵蓋年齡階段：${ages.join("、")}` : "全齡適用經驗",
        requiresVetReview: hasMed,
      };
    }
  );

  clusters.sort((a, b) => b.count - a.count);

  const scopeLabel = category && category !== "全部" ? `「${category}」` : "全部分類";
  return {
    clusters: clusters.slice(0, 5),
    trendInsight: `目前已完成 ${scopeLabel} 共 ${entries.length} 則飼主回報的初步歸類與去重統計。最高討論集中於「${
      clusters[0]?.title || "日常照護"
    }」。`,
    safetyReminder:
      "使用頻率高不代表醫療效果最好；飼主回報僅作經驗參考，凡涉及疾病診斷、用藥或健康處置，均須由專業獸醫與審核人員把關。",
    source: "local",
  };
}

export async function POST(request: Request) {
  let entries: ExperienceInput[] = [];
  let category = "全部";

  try {
    const body = (await request.json()) as {
      entries?: ExperienceInput[];
      category?: string;
    };
    entries = Array.isArray(body.entries) ? body.entries.slice(0, 50) : [];
    category = (body.category || "全部").trim();

    if (entries.length === 0) {
      return NextResponse.json(
        {
          clusters: [],
          trendInsight: "目前此分類尚無足夠的飼主經驗可供統計。",
          safetyReminder:
            "歡迎成為第一位分享經驗的飼主，一起累積可信的貴賓犬照護參考資料。",
          source: "local",
        } satisfies CommunityInsightsResponse
      );
    }

    const apiKey = resolveApiKey(request);
    if (!apiKey) {
      return NextResponse.json(buildLocalInsights(entries, category));
    }

    const serialized = entries
      .map(
        (e, i) =>
          `${i + 1}. [${e.category}｜${e.ageStage}｜共鳴${e.helpfulCount}${
            e.serviceName ? `｜服務：${e.serviceName}` : ""
          }] ${e.content}`
      )
      .join("\n");

    const ai = createGeminiClient(apiKey);
    const interaction = await ai.interactions.create({
      model: INSIGHT_MODEL,
      store: false,
      system_instruction:
        "你是『Poodle Life』的 AI 維運引擎。請將飼主主動回報的經驗自動分類與去重、統計趨勢與不同年齡層差異，並明確標出哪些主題涉及疾病、用藥或醫療處置（requiresVetReview=true）。切記金句：『讓飼主分享經驗，讓 AI 整理知識，讓專業把關安全。』使用繁體中文輸出 JSON。",
      input: `篩選分類：${category}\n以下是飼主回報資料（共 ${entries.length} 則）：\n${serialized}\n\n請整併相似內容並輸出 JSON。`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            clusters: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  count: { type: "number" },
                  summary: { type: "string" },
                  ageNote: { type: "string" },
                  requiresVetReview: { type: "boolean" },
                },
                required: [
                  "title",
                  "count",
                  "summary",
                  "ageNote",
                  "requiresVetReview",
                ],
              },
            },
            trendInsight: { type: "string" },
            safetyReminder: { type: "string" },
          },
          required: ["clusters", "trendInsight", "safetyReminder"],
        },
      },
    });

    const parsed = extractJsonFromText<{
      clusters: InsightCluster[];
      trendInsight: string;
      safetyReminder: string;
    }>(interaction.output_text);

    return NextResponse.json({
      clusters: parsed.clusters?.slice(0, 6) ?? [],
      trendInsight: parsed.trendInsight || "已完成 AI 分類與趨勢整理。",
      safetyReminder:
        parsed.safetyReminder ||
        "使用頻率高不代表醫療效果最好；涉醫療處置仍須由專業人員審查。",
      source: "ai",
    } satisfies CommunityInsightsResponse);
  } catch {
    return NextResponse.json(buildLocalInsights(entries, category));
  }
}
