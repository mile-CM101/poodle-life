import { NextResponse } from "next/server";
import {
  createGeminiClient,
  extractJsonFromText,
  resolveApiKey,
} from "@/lib/gemini";
import { PetProfile } from "@/types/poodle";

const CARE_MODEL = "gemini-3.5-flash-lite";

interface CareAiResponse {
  summary: string;
  actionSteps: string[];
  poodleTips: string[];
  cautionNote: string;
}

export async function POST(request: Request) {
  try {
    const apiKey = resolveApiKey(request);
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "尚未設定 Gemini API Key。請到「我的設定 → Gemini API Key 設定」填入 Key，或在伺服器設定 GEMINI_API_KEY 環境變數。",
        },
        { status: 400 }
      );
    }

    const body = (await request.json()) as {
      question?: string;
      topic?: string;
      pet?: PetProfile;
    };

    const question = body.question?.trim();
    if (!question) {
      return NextResponse.json(
        { error: "請先輸入想詢問的日常照護問題。" },
        { status: 400 }
      );
    }

    const pet = body.pet;
    const prompt = [
      `毛孩資料：名字「${pet?.name ?? "毛孩"}」，品種：${pet?.breed ?? "玩具貴賓"}，年齡：${pet?.ageYears ?? 3} 歲，體重：${pet?.weightKg ?? 2.8} kg，結紮：${pet?.neutered ? "是" : "否"}，過敏/體質備註：${pet?.allergies || "無"}`,
      body.topic ? `照護主題：${body.topic}` : "",
      `飼主提問：「${question}」`,
      "請以繁體中文提供溫暖、具體可執行的貴賓犬日常照護建議 JSON。",
    ]
      .filter(Boolean)
      .join("\n\n");

    const ai = createGeminiClient(apiKey);
    const interaction = await ai.interactions.create({
      model: CARE_MODEL,
      store: false,
      system_instruction:
        "你是專精貴賓犬（茶杯貴賓、玩具貴賓、迷你貴賓）全生命週期的溫暖照護助手。擅長飲食熱量管理、美容梳毛防打結與清潔淚溝、膝關節保護與運動規劃、以及高齡居家舒適調整。請提供實用、分步驟的繁體中文建議，並適時提醒何時需諮詢獸醫。",
      input: prompt,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            summary: {
              type: "string",
              description: "一段簡短溫暖的照護總結建議",
            },
            actionSteps: {
              type: "array",
              items: { type: "string" },
              description: "3 到 4 個具體可執行的日常或每週照護步驟",
            },
            poodleTips: {
              type: "array",
              items: { type: "string" },
              description: "2 到 3 個貴賓犬體型或品種專屬注意事項",
            },
            cautionNote: {
              type: "string",
              description: "一句簡短提醒，說明什麼情況應改諮詢獸醫",
            },
          },
          required: ["summary", "actionSteps", "poodleTips", "cautionNote"],
        },
      },
    });

    const parsed = extractJsonFromText<CareAiResponse>(interaction.output_text);

    return NextResponse.json({
      summary:
        parsed.summary?.trim() ||
        "已根據毛孩的體型與年齡整理出專屬日常照護建議。",
      actionSteps: (parsed.actionSteps ?? [])
        .map((s) => String(s).trim())
        .filter(Boolean)
        .slice(0, 4),
      poodleTips: (parsed.poodleTips ?? [])
        .map((s) => String(s).trim())
        .filter(Boolean)
        .slice(0, 3),
      cautionNote:
        parsed.cautionNote?.trim() ||
        "若發現食慾持續改變、疼痛或不適，請優先聯繫獸醫師確認。",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "AI 照護建議發生未知錯誤";
    return NextResponse.json(
      { error: `照護助手回覆失敗：${message}` },
      { status: 500 }
    );
  }
}
