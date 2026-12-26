import { NextResponse } from "next/server";
import {
  createGeminiClient,
  extractJsonFromText,
  GEMINI_MODEL,
  getTaiwanDateString,
  resolveApiKey,
} from "@/lib/gemini";
import { RecordCategory } from "@/types/poodle";

interface ParsedRecordResponse {
  date: string;
  title: string;
  category: RecordCategory;
  hospital: string;
  diagnosis: string;
  medication: string;
  nextFollowUp: string;
  notes: string;
}

export async function POST(request: Request) {
  try {
    const apiKey = resolveApiKey(request);
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "尚未設定 Gemini API Key。請先到「我的設定 → Gemini API Key 設定」填入 Key，或改用手動新增病歷。",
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
        { error: "文字內容（text）必須是字串格式。" },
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
        { error: "請上傳病歷照片／PDF，或貼上檢驗文字內容。" },
        { status: 400 }
      );
    }

    const instructionText = `請幫毛孩「${petName}」整理這份動物醫院病歷、收據或檢驗報告內容，擷取結構化欄位並用繁體中文輸出 JSON。若資料中沒有寫到某欄位，請合理填寫「未註明」或「無」。`;

    const inputParts: Array<
      | { type: "text"; text: string }
      | { type: "image"; data: string; mime_type: string }
      | { type: "document"; data: string; mime_type: string }
    > = [
      {
        type: "text",
        text: text ? `${instructionText}\n\n文字內容：\n${text}` : instructionText,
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
      model: GEMINI_MODEL,
      store: false,
      system_instruction:
        "你是專業的動物醫院病歷整理助理。請精準擷取就診日期（YYYY/MM/DD 格式）、就診標題、分類（只能是：健檢、胃腸道、牙科、骨科、皮膚、其他）、醫院名稱、診斷重點、用藥與保健品、下次追蹤時程，以及簡短照護備註。",
      input: inputParts,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            date: { type: "string", description: "YYYY/MM/DD" },
            title: { type: "string", description: "簡短就診標題，例如年度健檢" },
            category: {
              type: "string",
              enum: ["健檢", "胃腸道", "牙科", "骨科", "皮膚", "其他"],
            },
            hospital: { type: "string" },
            diagnosis: { type: "string" },
            medication: { type: "string" },
            nextFollowUp: { type: "string" },
            notes: { type: "string" },
          },
          required: [
            "date",
            "title",
            "category",
            "hospital",
            "diagnosis",
            "medication",
            "nextFollowUp",
            "notes",
          ],
        },
      },
    });

    const parsed = extractJsonFromText<ParsedRecordResponse>(
      interaction.output_text
    );

    const validCategories: RecordCategory[] = [
      "健檢",
      "胃腸道",
      "牙科",
      "骨科",
      "皮膚",
      "其他",
    ];
    const safeCategory = validCategories.includes(parsed.category)
      ? parsed.category
      : "其他";

    return NextResponse.json({
      date: parsed.date || getTaiwanDateString().replaceAll("-", "/"),
      title: parsed.title || "就診紀錄",
      category: safeCategory,
      hospital: parsed.hospital || "未註明",
      diagnosis: parsed.diagnosis || "未註明",
      medication: parsed.medication || "無",
      nextFollowUp: parsed.nextFollowUp || "依醫囑追蹤",
      notes: parsed.notes || "",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "病歷解析發生未知錯誤";
    return NextResponse.json(
      { error: `病歷解析失敗：${message}` },
      { status: 500 }
    );
  }
}
