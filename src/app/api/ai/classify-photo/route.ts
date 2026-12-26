import { NextResponse } from "next/server";
import {
  createGeminiClient,
  extractJsonFromText,
  resolveApiKey,
} from "@/lib/gemini";

const CLASSIFY_MODEL = "gemini-3.5-flash-lite";

type PhotoCategory =
  | "receipt"
  | "medical_record"
  | "symptom"
  | "pet_photo"
  | "pet_supply";

interface ClassifyResponse {
  category: PhotoCategory;
  title: string;
  summary: string;
}

const ROUTE_MAP: Record<
  PhotoCategory,
  {
    targetPath: string;
    targetLabel: string;
    secondaryPath?: string;
    secondaryLabel?: string;
  }
> = {
  receipt: {
    targetPath: "/records?tab=expenses",
    targetLabel: "前往「紀錄 → 支出紀錄」記帳 OCR",
    secondaryPath: "/records?tab=health",
    secondaryLabel: "也去看看「健康紀錄」",
  },
  medical_record: {
    targetPath: "/records?tab=health",
    targetLabel: "前往「紀錄 → 健康紀錄」整理",
    secondaryPath: "/records?tab=expenses",
    secondaryLabel: "若含金額可前往「支出紀錄」",
  },
  symptom: {
    targetPath: "/assistant?mode=symptom",
    targetLabel: "前往「一察護牠」評估",
    secondaryPath: "/vets",
    secondaryLabel: "查看「就近獸醫院」",
  },
  pet_photo: {
    targetPath: "/",
    targetLabel: "回到「首頁」查看毛孩檔案",
    secondaryPath: "/assistant?mode=community",
    secondaryLabel: "逛逛「經驗社群」分享",
  },
  pet_supply: {
    targetPath: "/assistant?mode=care",
    targetLabel: "前往「照護助手 / 補貨助手」",
    secondaryPath: "/records?tab=expenses",
    secondaryLabel: "前往「支出紀錄」記錄花費",
  },
};

export async function POST(request: Request) {
  try {
    const apiKey = resolveApiKey(request);
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "尚未設定 Gemini API Key。你仍可直接使用下方的「快速手動指定用途」按鈕跳轉，或到「我的設定」頁面設定 Key 開啟自動辨識。",
        },
        { status: 400 }
      );
    }

    const body = (await request.json()) as {
      fileBase64?: string;
      mimeType?: string;
      petName?: string;
    };

    const fileBase64 = body.fileBase64?.trim();
    const mimeType = body.mimeType?.trim() || "image/jpeg";

    if (!fileBase64) {
      return NextResponse.json(
        { error: "請先拍照或上傳一張圖片。" },
        { status: 400 }
      );
    }

    const ai = createGeminiClient(apiKey);
    const interaction = await ai.interactions.create({
      model: CLASSIFY_MODEL,
      store: false,
      system_instruction:
        "你是寵物照護 App 的智慧相機分類助手。請判斷這張照片屬於以下 5 類之一：\n- receipt：發票、收據、消費明細、帳單\n- medical_record：病歷、藥袋、處方籤、檢驗報告、預防針手冊\n- symptom：皮膚紅腫、傷口、嘔吐物、異常排泄物、發炎等身體異常\n- pet_photo：寵物可愛日常照、大頭照、睡覺或玩耍照\n- pet_supply：飼料包裝、罐頭、零食、保健品、尿布墊、潔牙骨等寵物用品\n請使用繁體中文回傳簡短標題與摘要。",
      input: [
        {
          type: "text",
          text: `請判斷這張關於毛孩「${body.petName || "毛孩"}」的照片類型，並只輸出 JSON。`,
        },
        {
          type: "image",
          data: fileBase64,
          mime_type: mimeType,
        },
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            category: {
              type: "string",
              enum: [
                "receipt",
                "medical_record",
                "symptom",
                "pet_photo",
                "pet_supply",
              ],
            },
            title: {
              type: "string",
              description: "簡短識別結果，例如：動物醫院消費收據",
            },
            summary: {
              type: "string",
              description: "一句話說明看到了什麼以及推薦的操作",
            },
          },
          required: ["category", "title", "summary"],
        },
      },
    });

    const parsed = extractJsonFromText<ClassifyResponse>(
      interaction.output_text
    );

    const validCategories: PhotoCategory[] = [
      "receipt",
      "medical_record",
      "symptom",
      "pet_photo",
      "pet_supply",
    ];
    const safeCategory: PhotoCategory = validCategories.includes(
      parsed.category
    )
      ? parsed.category
      : "pet_photo";

    const route = ROUTE_MAP[safeCategory];

    return NextResponse.json({
      category: safeCategory,
      title: parsed.title?.trim() || "已完成照片判讀",
      summary:
        parsed.summary?.trim() || "已為你找到最適合的 App 功能頁面。",
      ...route,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "影像分類失敗";
    return NextResponse.json(
      {
        error: `AI 判讀暫時無法完成：${message}（你仍可點下方手動選擇要前往的頁面）`,
      },
      { status: 500 }
    );
  }
}
