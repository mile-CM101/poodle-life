import { NextResponse } from "next/server";
import {
  createGeminiClient,
  extractJsonFromText,
  resolveApiKey,
} from "@/lib/gemini";
import { HealthRecord, PetProfile } from "@/types/poodle";

const SYMPTOM_MODEL = "gemini-3.5-flash-lite";

interface SymptomAiResponse {
  intro: string;
  possibleChecks: string[];
  redFlags: string[];
  vetPrepItems: string[];
  urgentBanner: string;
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
      symptomText?: string;
      imageBase64?: string;
      mimeType?: string;
      statusTag?: string;
      pet?: PetProfile;
      recentRecords?: HealthRecord[];
    };

    const symptomText = body.symptomText?.trim() || "";
    const imageBase64 = body.imageBase64?.trim() || "";
    const mimeType = body.mimeType?.trim() || "image/jpeg";
    const statusTag = body.statusTag?.trim() || "";

    if (!symptomText && !imageBase64) {
      return NextResponse.json(
        { error: "請先輸入毛孩目前的症狀描述，或拍攝／上傳一張狀態照片。" },
        { status: 400 }
      );
    }

    const pet = body.pet;
    const recentRecords = (body.recentRecords ?? []).slice(0, 5);
    const recordsSummary =
      recentRecords.length > 0
        ? recentRecords
            .map(
              (r) =>
                `- ${r.date} [${r.category}] ${r.title}：${r.diagnosis}（用藥：${r.medication}）`
            )
            .join("\n")
        : "尚無過去病歷紀錄";

    const prompt = [
      `毛孩資料：名字「${pet?.name ?? "毛孩"}」，品種：${pet?.breed ?? "玩具貴賓"}，年齡：${pet?.ageYears ?? 3} 歲，體重：${pet?.weightKg ?? 2.8} kg，結紮：${pet?.neutered ? "是" : "否"}，過敏/體質備註：${pet?.allergies || "無"}`,
      `近期健康紀錄：\n${recordsSummary}`,
      statusTag ? `狀態標籤分類：${statusTag}` : "",
      symptomText
        ? `飼主描述的症狀：「${symptomText}」`
        : "飼主未輸入文字描述，請根據附上的照片協助整理可見的外觀觀察重點與就醫前建議。",
      imageBase64
        ? "飼主已附上現場拍攝的毛孩狀態照片，請仔細觀察照片中可見的線索（例如顏色、範圍、乾燥/濕潤、紅腫或異物等），並明確提醒視覺觀察僅供參考，無法取代獸醫觸診與檢驗。"
        : "",
      "請以繁體中文提供結構化照護與就醫前建議。",
    ]
      .filter(Boolean)
      .join("\n\n");

    const ai = createGeminiClient(apiKey);
    const interaction = await ai.interactions.create({
      model: SYMPTOM_MODEL,
      store: false,
      system_instruction:
        "你是專精貴賓犬（茶杯貴賓、玩具貴賓、迷你貴賓）的溫柔寵物照護助手。你必須謹記：你提供的是照護觀察與就醫前準備建議，絕非獸醫診斷或處方。請考量貴賓犬常見體質（如低血糖、膝關節異位、氣管塌陷、腸胃敏感、牙周問題、皮膚與淚溝問題），若附有照片請針對可見線索謹慎說明並提醒拍攝紀錄時間變化，用簡潔好讀的繁體中文填寫 JSON 欄位。",
      input: imageBase64
        ? [
            { type: "text", text: prompt },
            { type: "image", data: imageBase64, mime_type: mimeType },
          ]
        : prompt,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            intro: {
              type: "string",
              description: "一段簡短溫柔的開場說明，提醒非診斷僅供就醫前參考",
            },
            possibleChecks: {
              type: "array",
              items: { type: "string" },
              description: "3 項飼主目前可以先在家觀察確認的重點",
            },
            redFlags: {
              type: "array",
              items: { type: "string" },
              description: "3 項出現時應立即前往動物醫院急診的警訊",
            },
            vetPrepItems: {
              type: "array",
              items: { type: "string" },
              description: "3 項看診前可勾選準備的資料或紀錄",
            },
            urgentBanner: {
              type: "string",
              description: "一句簡短明確的緊急就醫提醒短語",
            },
          },
          required: [
            "intro",
            "possibleChecks",
            "redFlags",
            "vetPrepItems",
            "urgentBanner",
          ],
        },
      },
    });

    const parsed = extractJsonFromText<SymptomAiResponse>(
      interaction.output_text
    );

    return NextResponse.json({
      intro:
        parsed.intro ||
        "已根據您描述的症狀，提供最適解說與建議（非診斷，僅供就醫前參考）。",
      possibleChecks: parsed.possibleChecks?.slice(0, 5) ?? [],
      redFlags: parsed.redFlags?.slice(0, 5) ?? [],
      vetPrepItems: parsed.vetPrepItems?.slice(0, 5) ?? [],
      urgentBanner: parsed.urgentBanner || "若症狀持續或惡化，請盡快就醫。",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "AI 症狀評估發生未知錯誤";
    return NextResponse.json(
      { error: `AI 評估失敗：${message}` },
      { status: 500 }
    );
  }
}
