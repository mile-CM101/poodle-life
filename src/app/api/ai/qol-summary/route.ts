import { NextResponse } from "next/server";
import {
  createGeminiClient,
  extractJsonFromText,
  resolveApiKey,
} from "@/lib/gemini";
import {
  AdvanceCareNote,
  HealthRecord,
  PetProfile,
  QualityCheckIn,
} from "@/types/poodle";

const QOL_MODEL = "gemini-3.5-flash-lite";

export interface QolSummaryResponse {
  trendSummary: string;
  decliningDimensions: string[];
  vetDiscussionPoints: string[];
  advanceCareBrief: string;
  source: "ai" | "local";
}

const DIM_LABELS: Array<{ key: keyof QualityCheckIn; label: string }> = [
  { key: "appetite", label: "食慾表現" },
  { key: "energy", label: "精神與活力" },
  { key: "comfort", label: "身體舒適度" },
  { key: "mobility", label: "行動與步態" },
  { key: "happiness", label: "互動意願" },
];

function buildLocalQolSummary(
  pet: PetProfile,
  checkIns: QualityCheckIn[],
  recentRecords: HealthRecord[],
  note?: AdvanceCareNote
): QolSummaryResponse {
  const sorted = [...checkIns].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1];
  const prev = sorted.length >= 2 ? sorted[sorted.length - 2] : null;

  const totalOf = (q?: QualityCheckIn) =>
    q ? q.appetite + q.energy + q.comfort + q.mobility + q.happiness : 0;

  const latestTotal = totalOf(latest);
  const prevTotal = prev ? totalOf(prev) : null;
  const declining: string[] = [];

  if (latest) {
    for (const d of DIM_LABELS) {
      const val = Number(latest[d.key]) || 0;
      const prevVal = prev ? Number(prev[d.key]) || 0 : val;
      if (val <= 2 || (prev && val < prevVal)) {
        declining.push(`${d.label}（${val}/5）`);
      }
    }
  }

  let trendSummary = `目前尚無足夠生活品質評估紀錄，建議每週固定記錄一次 5 維度分數，以利追蹤 ${pet.name} 的長期變化。`;
  if (latest && prevTotal !== null) {
    const diff = latestTotal - prevTotal;
    trendSummary =
      diff > 0
        ? `近兩次總分由 ${prevTotal}/25 上升至 ${latestTotal}/25（+${diff} 分），整體安適狀態呈現正向穩定趨勢。`
        : diff < 0
          ? `近兩次總分由 ${prevTotal}/25 下降至 ${latestTotal}/25（${diff} 分），建議加強觀察下滑項目並適時與獸醫討論。`
          : `近兩次總分皆維持於 ${latestTotal}/25，狀態平穩。`;
  } else if (latest) {
    trendSummary = `最新生活品質總分為 ${latestTotal}/25（${latest.date}）。持續累積 2–3 次紀錄後即可更清楚看見變化趨勢。`;
  }

  const vetPoints = [
    declining.length > 0
      ? `優先與獸醫確認下滑／偏低面向：${declining.join("、")}`
      : "與獸醫確認目前食慾、睡眠與疼痛控制的維持目標",
    recentRecords.length > 0
      ? `檢視近期病歷（${recentRecords[0].title}）是否需要調整追蹤頻率或用藥`
      : "討論適合現階段年齡的定期健檢與舒緩照護項目",
    "事先對齊緊急狀況發生時的聯繫順序與不施行急救邊界",
  ];

  const briefLines = [
    `【${pet.name}｜預立照護與生活品質討論摘要】`,
    `基本資料：${pet.breed} / ${pet.ageYears} 歲 / ${pet.weightKg} kg`,
    `生活品質現況：${latest ? `最新 ${latest.date} 總分 ${latestTotal}/25` : "尚無評分紀錄"}`,
    declining.length > 0 ? `需留意指標：${declining.join("、")}` : "需留意指標：目前無明顯下滑",
    `醫療偏好：${note?.medicalPreference || "尚未填寫"}`,
    `舒緩照護：${note?.comfortCarePlan || "尚未填寫"}`,
    `緊急備案醫院：${note?.emergencyHospital || "尚未填寫"}`,
    "",
    "建議看診討論重點：",
    ...vetPoints.map((p, i) => `${i + 1}. ${p}`),
  ];

  return {
    trendSummary,
    decliningDimensions: declining,
    vetDiscussionPoints: vetPoints,
    advanceCareBrief: briefLines.join("\n"),
    source: "local",
  };
}

export async function POST(request: Request) {
  let pet: PetProfile = {
    id: "default",
    name: "毛孩",
    breed: "玩具貴賓",
    ageYears: 3,
    weightKg: 2.8,
    neutered: true,
    allergies: "",
  };
  let checkIns: QualityCheckIn[] = [];
  let recentRecords: HealthRecord[] = [];
  let advanceCareNote: AdvanceCareNote | undefined;

  try {
    const body = (await request.json()) as {
      pet?: PetProfile;
      qualityCheckIns?: QualityCheckIn[];
      recentRecords?: HealthRecord[];
      advanceCareNote?: AdvanceCareNote;
    };
    if (body.pet) pet = body.pet;
    if (Array.isArray(body.qualityCheckIns)) checkIns = body.qualityCheckIns;
    if (Array.isArray(body.recentRecords)) recentRecords = body.recentRecords;
    advanceCareNote = body.advanceCareNote;

    const apiKey = resolveApiKey(request);
    if (!apiKey) {
      return NextResponse.json(
        buildLocalQolSummary(pet, checkIns, recentRecords, advanceCareNote)
      );
    }

    const qolText =
      checkIns.length > 0
        ? [...checkIns]
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(-10)
            .map(
              (q) =>
                `- ${q.date}：食慾${q.appetite}/活力${q.energy}/舒適${q.comfort}/行動${q.mobility}/互動${q.happiness}（備註：${
                  q.note || "無"
                }）`
            )
            .join("\n")
        : "尚無生活品質評分紀錄";

    const recText =
      recentRecords.length > 0
        ? recentRecords
            .slice(0, 5)
            .map((r) => `- ${r.date} [${r.category}] ${r.title}：${r.diagnosis}`)
            .join("\n")
        : "尚無近期病歷";

    const ai = createGeminiClient(apiKey);
    const interaction = await ai.interactions.create({
      model: QOL_MODEL,
      store: false,
      system_instruction:
        "你是『一生陪牠』的溫柔高齡與預立照護整理助手。請整合毛孩生活品質趨勢、近期病歷與飼主意願，用繁體中文產出溫暖且客觀的趨勢分析、需留意下降的指標、與獸醫討論重點，以及一份可直接複製帶去診間的『預立照護討論摘要』。重要規則：當分數穩定優良、沒有任何明顯下降或偏低（≤2分）的指標、或紀錄不足無法判斷下滑趨勢時，decliningDimensions 必須回傳空陣列 []，絕對不要在陣列中放入「無明顯下降」、「均維持穩定」、「暫無」等描述性文字。",
      input: `毛孩：${pet.name}（${pet.breed}、${pet.ageYears} 歲、${pet.weightKg} kg）\n\n生活品質紀錄：\n${qolText}\n\n近期病歷：\n${recText}\n\n飼主預立照護意願：\n醫療偏好：${advanceCareNote?.medicalPreference || "未填"}\n舒緩計畫：${advanceCareNote?.comfortCarePlan || "未填"}\n緊急醫院：${advanceCareNote?.emergencyHospital || "未填"}\n\n請輸出 JSON。`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            trendSummary: { type: "string" },
            decliningDimensions: {
              type: "array",
              items: { type: "string" },
              description:
                "僅列出確實下降或偏低（≤2分）的指標；若分數穩定優良、無下滑或紀錄不足，必須回傳空陣列 []。",
            },
            vetDiscussionPoints: { type: "array", items: { type: "string" } },
            advanceCareBrief: { type: "string" },
          },
          required: [
            "trendSummary",
            "decliningDimensions",
            "vetDiscussionPoints",
            "advanceCareBrief",
          ],
        },
      },
    });

    const parsed = extractJsonFromText<{
      trendSummary: string;
      decliningDimensions: string[];
      vetDiscussionPoints: string[];
      advanceCareBrief: string;
    }>(interaction.output_text);

    const nonDeclinePattern = /無明顯|穩定優良|均維持|暫無|無下滑|尚無/;
    const filteredDeclining = Array.isArray(parsed.decliningDimensions)
      ? parsed.decliningDimensions
          .map((d) => String(d).trim())
          .filter((d) => d.length > 0 && !nonDeclinePattern.test(d))
      : [];

    return NextResponse.json({
      trendSummary: parsed.trendSummary,
      decliningDimensions: filteredDeclining,
      vetDiscussionPoints: parsed.vetDiscussionPoints?.slice(0, 5) ?? [],
      advanceCareBrief: parsed.advanceCareBrief,
      source: "ai",
    } satisfies QolSummaryResponse);
  } catch {
    return NextResponse.json(
      buildLocalQolSummary(pet, checkIns, recentRecords, advanceCareNote)
    );
  }
}
