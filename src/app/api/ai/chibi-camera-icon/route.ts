import { NextResponse } from "next/server";
import {
  createGeminiClient,
  extractJsonFromText,
  resolveApiKey,
} from "@/lib/gemini";
import {
  ChibiAccessory,
  ChibiAnimalType,
  ChibiCameraConfig,
} from "@/types/poodle";

const CHIBI_MODEL = "gemini-3.5-flash-lite";

const ALLOWED_TYPES: ChibiAnimalType[] = [
  "poodle",
  "dog_floppy",
  "dog_pointy",
  "cat",
];

const ALLOWED_ACCESSORIES: ChibiAccessory[] = [
  "none",
  "ribbon",
  "scarf",
  "crown",
  "glasses",
];

function sanitizeHex(raw: unknown, fallback: string): string {
  if (typeof raw === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim().toUpperCase();
  }
  return fallback;
}

function buildFallbackConfig(breed?: string): ChibiCameraConfig {
  const b = (breed || "").toLowerCase();
  if (b.includes("貓") || b.includes("cat")) {
    return {
      animalType: "cat",
      furColor: "#E5C19B",
      earColor: "#B88B61",
      muzzleColor: "#FFF5E8",
      accessory: "ribbon",
      cameraColor: "#497B80",
      label: "軟萌貓咪 Q 版",
    };
  }
  return {
    animalType: "poodle",
    furColor: "#DC9F70",
    earColor: "#A96F43",
    muzzleColor: "#F8E2CC",
    accessory: "none",
    cameraColor: "#5C3A21",
    label: "貴賓寶貝 Q 版",
  };
}

export async function POST(request: Request) {
  let breed = "";
  try {
    const body = (await request.json()) as {
      imageBase64?: string;
      mimeType?: string;
      petName?: string;
      breed?: string;
    };
    breed = body.breed || "";

    const imageBase64 = body.imageBase64?.trim() || "";
    const mimeType = body.mimeType?.trim() || "image/jpeg";

    if (!imageBase64) {
      return NextResponse.json(
        { error: "請先上傳一張寵物照片。" },
        { status: 400 }
      );
    }

    const apiKey = resolveApiKey(request);
    if (!apiKey) {
      return NextResponse.json({
        config: buildFallbackConfig(breed),
        source: "local",
      });
    }

    const ai = createGeminiClient(apiKey);
    const interaction = await ai.interactions.create({
      model: CHIBI_MODEL,
      store: false,
      system_instruction:
        "你是可愛 Q 版寵物圖示設計師。請觀察上傳的寵物照片（若照片不清楚或非動物，請參考品種欄位），抽取最適合做成 Q 版拿相機小圖示的造型與柔和配色。所有顏色請回傳 6 碼 HEX（如 #DC9F70），確保五官清晰可愛、對比度良好。若寵物戴有蝴蝶結/項圈/寵物頭套請對應 accessory。",
      input: [
        {
          type: "text",
          text: `寵物名字：${body.petName || "毛孩"}，預設品種：${breed || "玩具貴賓"}。請將照片特徵轉成 Q 版動物相機圖示設定 JSON。`,
        },
        {
          type: "image",
          data: imageBase64,
          mime_type: mimeType,
        },
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            animalType: {
              type: "string",
              enum: ["poodle", "dog_floppy", "dog_pointy", "cat"],
            },
            furColor: { type: "string" },
            earColor: { type: "string" },
            muzzleColor: { type: "string" },
            accessory: {
              type: "string",
              enum: ["none", "ribbon", "scarf", "crown", "glasses"],
            },
            cameraColor: { type: "string" },
            label: { type: "string" },
          },
          required: [
            "animalType",
            "furColor",
            "earColor",
            "muzzleColor",
            "accessory",
            "cameraColor",
            "label",
          ],
        },
      },
    });

    const parsed = extractJsonFromText<Partial<ChibiCameraConfig>>(
      interaction.output_text
    );

    const fallback = buildFallbackConfig(breed);
    const config: ChibiCameraConfig = {
      animalType: ALLOWED_TYPES.includes(parsed.animalType as ChibiAnimalType)
        ? (parsed.animalType as ChibiAnimalType)
        : fallback.animalType,
      furColor: sanitizeHex(parsed.furColor, fallback.furColor),
      earColor: sanitizeHex(parsed.earColor, fallback.earColor),
      muzzleColor: sanitizeHex(parsed.muzzleColor, fallback.muzzleColor),
      accessory: ALLOWED_ACCESSORIES.includes(parsed.accessory as ChibiAccessory)
        ? (parsed.accessory as ChibiAccessory)
        : "none",
      cameraColor: sanitizeHex(parsed.cameraColor, fallback.cameraColor),
      label:
        typeof parsed.label === "string" && parsed.label.trim()
          ? parsed.label.trim().slice(0, 16)
          : fallback.label,
    };

    return NextResponse.json({ config, source: "ai" });
  } catch {
    return NextResponse.json({
      config: buildFallbackConfig(breed),
      source: "local",
    });
  }
}
