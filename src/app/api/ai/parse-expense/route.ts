import { NextResponse } from "next/server";
import {
  createGeminiClient,
  extractJsonFromText,
  getTaiwanDateString,
  resolveApiKey,
} from "@/lib/gemini";
import { ExpenseCategory } from "@/types/poodle";

const OCR_MODEL = "gemini-3.5-flash-lite";

const VALID_CATEGORIES: ExpenseCategory[] = [
  "看診",
  "飼料",
  "零食",
  "用品",
  "美容",
  "保險",
  "住宿相關",
  "其他",
];

interface ParsedExpensePayload {
  date?: string;
  category?: string;
  merchant?: string;
  amount?: number | string;
  items?: Array<{ name?: string; amount?: number | string }>;
  notes?: string;
}

export async function POST(request: Request) {
  try {
    const apiKey = resolveApiKey(request);
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "尚未設定 Gemini API Key。請先到「我的設定 → Gemini API Key 設定」填入 Key，或改用手動新增支出。",
        },
        { status: 400 }
      );
    }

    let body: {
      text?: unknown;
      fileBase64?: unknown;
      mimeType?: unknown;
      petName?: unknown;
    };
    try {
      const raw = await request.json();
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return NextResponse.json(
          { error: "請求格式錯誤，請提供有效的 JSON 物件。" },
          { status: 400 }
        );
      }
      body = raw as typeof body;
    } catch {
      return NextResponse.json(
        { error: "請求內容不是有效的 JSON 格式。" },
        { status: 400 }
      );
    }

    if (
      body.text !== undefined &&
      body.text !== null &&
      typeof body.text !== "string"
    ) {
      return NextResponse.json(
        { error: "消費明細文字（text）必須是字串格式。" },
        { status: 400 }
      );
    }

    const text = typeof body.text === "string" ? body.text.trim() : "";
    const fileBase64 =
      typeof body.fileBase64 === "string" ? body.fileBase64.trim() : "";
    const mimeType =
      typeof body.mimeType === "string" && body.mimeType.trim()
        ? body.mimeType.trim()
        : "image/jpeg";
    const petName =
      typeof body.petName === "string" && body.petName.trim()
        ? body.petName.trim()
        : "毛孩";

    if (!text && !fileBase64) {
      return NextResponse.json(
        { error: "請上傳收據／發票照片或 PDF，或貼上消費明細文字。" },
        { status: 400 }
      );
    }

    const promptText = `請幫毛孩「${petName}」辨識這份寵物消費收據、電子發票或帳單明細，抽取結構化 JSON。分類必須是以下 8 種之一：看診、飼料、零食、用品、美容、保險、住宿相關、其他。請盡量列出每一筆支出細項名稱與金額。`;

    const inputParts: Array<
      | { type: "text"; text: string }
      | { type: "image"; data: string; mime_type: string }
      | { type: "document"; data: string; mime_type: string }
    > = [
      {
        type: "text",
        text: text ? `${promptText}\n\n文字明細：\n${text}` : promptText,
      },
    ];

    if (fileBase64) {
      if (mimeType === "application/pdf") {
        inputParts.push({
          type: "document",
          data: fileBase64,
          mime_type: "application/pdf",
        });
      } else {
        inputParts.push({
          type: "image",
          data: fileBase64,
          mime_type: mimeType,
        });
      }
    }

    const ai = createGeminiClient(apiKey);
    const interaction = await ai.interactions.create({
      model: OCR_MODEL,
      store: false,
      system_instruction:
        "你是精準的寵物記帳 OCR 助理。請使用繁體中文抽取收據日期（YYYY/MM/DD）、分類（只能是：看診、飼料、零食、用品、美容、保險、住宿相關、其他）、店家或醫院名稱、總金額（數字）、各細項（名稱與數字金額）與簡短備註。",
      input: inputParts,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            date: { type: "string", description: "YYYY/MM/DD" },
            category: {
              type: "string",
              enum: [
                "看診",
                "飼料",
                "零食",
                "用品",
                "美容",
                "保險",
                "住宿相關",
                "其他",
              ],
            },
            merchant: { type: "string" },
            amount: { type: "number" },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  amount: { type: "number" },
                },
                required: ["name", "amount"],
              },
            },
            notes: { type: "string" },
          },
          required: ["date", "category", "merchant", "amount", "items", "notes"],
        },
      },
    });

    const parsed = extractJsonFromText<ParsedExpensePayload>(
      interaction.output_text
    );

    const safeCategory = VALID_CATEGORIES.includes(
      parsed.category as ExpenseCategory
    )
      ? (parsed.category as ExpenseCategory)
      : "其他";

    const parseNumeric = (value: unknown): number => {
      if (typeof value === "number") return value;
      const cleaned = String(value ?? "").replace(/[^\d.-]/g, "").trim();
      return cleaned ? Number(cleaned) : NaN;
    };

    const safeItems = Array.isArray(parsed.items)
      ? parsed.items
          .map((item, idx) => {
            const num = parseNumeric(item?.amount);
            return {
              id: `ocr-item-${Date.now()}-${idx}`,
              name: String(item?.name || "消費項目").trim(),
              amount: Number.isFinite(num) && num >= 0 ? Math.round(num) : 0,
            };
          })
          .filter((it) => it.name || it.amount > 0)
      : [];

    const rawAmount = parseNumeric(parsed.amount);
    const itemsSum = safeItems.reduce((acc, it) => acc + it.amount, 0);
    const finalAmount =
      Number.isFinite(rawAmount) && rawAmount > 0
        ? Math.round(rawAmount)
        : itemsSum;

    return NextResponse.json({
      date:
        parsed.date?.trim() ||
        getTaiwanDateString().replaceAll("-", "/"),
      category: safeCategory,
      merchant: parsed.merchant?.trim() || "未註明店家",
      amount: finalAmount,
      items: safeItems,
      notes: parsed.notes?.trim() || "",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "收據 OCR 辨識失敗";
    return NextResponse.json(
      { error: `收據 OCR 解析失敗：${message}` },
      { status: 500 }
    );
  }
}
