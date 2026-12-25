import { NextResponse } from "next/server";
import {
  createGeminiClient,
  extractJsonFromText,
  resolveApiKey,
} from "@/lib/gemini";
import {
  buildFallbackRecommendations,
  HEALTH_QUIZ_QUESTIONS,
} from "@/lib/healthQuiz";
import { PersonalizedRecommendation, PetProfile } from "@/types/poodle";

const RECOMMEND_MODEL = "gemini-3.5-flash-lite";

interface AiRecommendPayload {
  summary: string;
  careFocus: string[];
  categories: PersonalizedRecommendation["categories"];
  dailyCareTips: string[];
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
  let answers: Record<string, string> = {};

  try {
    const body = (await request.json()) as {
      pet?: PetProfile;
      answers?: Record<string, string>;
    };
    if (body.pet) pet = body.pet;
    if (body.answers) answers = body.answers;

    const apiKey = resolveApiKey(request);
    if (!apiKey) {
      return NextResponse.json(buildFallbackRecommendations(pet, answers));
    }

    const answerSummary = HEALTH_QUIZ_QUESTIONS.map(
      (q) =>
        `${q.step}. [${q.dimension}] ${q.question} → ${answers[q.id] || "未作答"}`
    ).join("\n");

    const itemSchema = {
      type: "object",
      properties: {
        name: { type: "string" },
        reason: { type: "string" },
        caution: { type: "string" },
        priority: { type: "string", enum: ["高", "中"] },
      },
      required: ["name", "reason", "priority"],
    };

    const ai = createGeminiClient(apiKey);
    const interaction = await ai.interactions.create({
      model: RECOMMEND_MODEL,
      store: false,
      system_instruction:
        "你是專精貴賓犬的『一問懂牠』個人化照護與商品適配分析師。請依據飼主 13 題問卷結果，用繁體中文產出具體可執行的 5 大適配建議（營養主食、健康零食、機能保健品、益智玩具、照護配件）。切勿推銷特定誇大療效品牌或開立藥品；提醒保健品與飲食調整僅供日常參考，若有醫療疑問請諮詢獸醫。",
      input: `毛孩基本資料：${pet.name}（${pet.breed}、${pet.ageYears} 歲、${pet.weightKg} kg、結紮：${pet.neutered ? "是" : "否"}、過敏/備註：${pet.allergies || "無"}）\n\n13 題健康問卷回覆：\n${answerSummary}\n\n請只輸出符合 schema 的繁體中文 JSON。`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            careFocus: { type: "array", items: { type: "string" } },
            categories: {
              type: "object",
              properties: {
                nutrition: { type: "array", items: itemSchema },
                treats: { type: "array", items: itemSchema },
                supplements: { type: "array", items: itemSchema },
                toys: { type: "array", items: itemSchema },
                accessories: { type: "array", items: itemSchema },
              },
              required: [
                "nutrition",
                "treats",
                "supplements",
                "toys",
                "accessories",
              ],
            },
            dailyCareTips: { type: "array", items: { type: "string" } },
          },
          required: ["summary", "careFocus", "categories", "dailyCareTips"],
        },
      },
    });

    const parsed = extractJsonFromText<AiRecommendPayload>(
      interaction.output_text
    );

    return NextResponse.json({
      completedAt: new Date().toISOString(),
      answers,
      summary: parsed.summary,
      careFocus: parsed.careFocus?.slice(0, 4) ?? [],
      categories: parsed.categories,
      dailyCareTips: parsed.dailyCareTips?.slice(0, 4) ?? [],
      source: "ai",
    } satisfies PersonalizedRecommendation);
  } catch {
    // Graceful fallback ensures users always receive tailored recommendations
    return NextResponse.json(buildFallbackRecommendations(pet, answers));
  }
}
