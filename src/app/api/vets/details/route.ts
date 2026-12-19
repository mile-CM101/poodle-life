import { NextResponse } from "next/server";
import { createGeminiClient, resolveApiKey } from "@/lib/gemini";
import { VetComment } from "@/types/poodle";

const DETAILS_MODEL = "gemini-3.5-flash-lite";

interface DetailsRequestBody {
  name?: string;
  address?: string;
  phone?: string;
  openingHours?: string;
  lat?: number | null;
  lng?: number | null;
  originLat?: number | null;
  originLng?: number | null;
}

interface GeminiDetailsPayload {
  openingHours?: string;
  phone?: string;
  petTypes?: string[];
  googleRating?: string;
  googleComments?: Array<{
    author?: string;
    rating?: string;
    text?: string;
  }>;
}

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function parseLooseJson<T>(rawText: string | null | undefined): T | null {
  if (!rawText) return null;
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as DetailsRequestBody;
    const name = (body.name || "").trim();
    const address = (body.address || "").trim();
    const initialPhone = (body.phone || "").trim();
    const initialHours = (body.openingHours || "").trim();

    if (!name) {
      return NextResponse.json({ error: "缺少醫院名稱" }, { status: 400 });
    }

    const lat =
      typeof body.lat === "number" && Number.isFinite(body.lat)
        ? body.lat
        : null;
    const lng =
      typeof body.lng === "number" && Number.isFinite(body.lng)
        ? body.lng
        : null;
    const originLat =
      typeof body.originLat === "number" && Number.isFinite(body.originLat)
        ? body.originLat
        : null;
    const originLng =
      typeof body.originLng === "number" && Number.isFinite(body.originLng)
        ? body.originLng
        : null;

    // 1. Driving & Scooter route distance + estimated time
    let carDistanceKm: number | null = null;
    let carDurationMin: number | null = null;
    let scooterDistanceKm: number | null = null;
    let scooterDurationMin: number | null = null;
    let estimated = false;

    if (
      originLat !== null &&
      originLng !== null &&
      lat !== null &&
      lng !== null
    ) {
      try {
        const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${lng},${lat}?overview=false`;
        const osrmRes = await fetchWithTimeout(osrmUrl, {}, 5000);
        if (osrmRes.ok) {
          const osrmData = (await osrmRes.json()) as {
            routes?: Array<{ distance?: number; duration?: number }>;
          };
          const route = osrmData.routes?.[0];
          if (
            route &&
            typeof route.distance === "number" &&
            typeof route.duration === "number"
          ) {
            carDistanceKm = Math.round((route.distance / 1000) * 10) / 10;
            carDurationMin = Math.max(1, Math.round(route.duration / 60));
            scooterDistanceKm = carDistanceKm;
            scooterDurationMin = Math.max(
              2,
              Math.round(carDurationMin * 0.85)
            );
          }
        }
      } catch {
        // Fall through to Haversine estimate
      }

      if (carDistanceKm === null) {
        const straight = haversineKm(originLat, originLng, lat, lng);
        const roadEst = Math.round(straight * 1.28 * 10) / 10;
        carDistanceKm = roadEst;
        carDurationMin = Math.max(2, Math.round((roadEst / 26) * 60));
        scooterDistanceKm = roadEst;
        scooterDurationMin = Math.max(2, Math.round((roadEst / 30) * 60));
        estimated = true;
      }
    }

    const searchQuery = `${name} ${
      address && !address.startsWith("地址未註明") ? address : ""
    }`.trim();
    const googleReviewsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      searchQuery
    )}`;

    // 2. Fetch hours, phone, pet types, Google rating & comments via Gemini google_search (best-effort)
    let openingHours = initialHours;
    let phone = initialPhone;
    let petTypes: string[] = [];
    let googleRating = "";
    let googleComments: VetComment[] = [];
    let googleCommentsNote = "";

    const apiKey = resolveApiKey(request);
    if (apiKey) {
      try {
        const ai = createGeminiClient(apiKey);
        const prompt = [
          `請查詢台灣動物醫院「${name}」（地址：${address || "未提供"}）的公開營業資訊與 Google 評論重點。`,
          `請只回傳一個合法 JSON 物件，不要加其他文字：`,
          `{`,
          `  "openingHours": "營業時間（例如：週一至週六 10:00–21:00，週日休診；或 24 小時營業）",`,
          `  "phone": "聯絡電話（例如：02-2782-xxxx）",`,
          `  "petTypes": ["犬", "貓"],`,
          `  "googleRating": "4.6",`,
          `  "googleComments": [`,
          `    { "author": "飼主評論", "rating": "5", "text": "簡短真實評論重點摘要" }`,
          `  ]`,
          `}`,
          `若某項資訊查不到，字串請留空，陣列請回傳空陣列。`,
        ].join("\n");

        const callPromise = ai.interactions.create({
          model: DETAILS_MODEL,
          store: false,
          tools: [{ type: "google_search" }],
          input: prompt,
        });

        const timeoutPromise = new Promise<null>((resolve) =>
          setTimeout(() => resolve(null), 9000)
        );

        const interaction = await Promise.race([callPromise, timeoutPromise]);
        if (interaction && interaction.output_text) {
          const parsed = parseLooseJson<GeminiDetailsPayload>(
            interaction.output_text
          );
          if (parsed) {
            if (!openingHours && parsed.openingHours?.trim()) {
              openingHours = parsed.openingHours.trim();
            }
            if (!phone && parsed.phone?.trim()) {
              phone = parsed.phone.trim();
            }
            if (Array.isArray(parsed.petTypes) && parsed.petTypes.length > 0) {
              petTypes = parsed.petTypes
                .map((p) => String(p).trim())
                .filter(Boolean)
                .slice(0, 6);
            }
            if (parsed.googleRating?.trim()) {
              googleRating = parsed.googleRating.trim();
            }
            if (Array.isArray(parsed.googleComments)) {
              googleComments = parsed.googleComments
                .filter((c) => c && typeof c.text === "string" && c.text.trim())
                .map((c) => ({
                  author: c.author?.trim() || "Google 評論者",
                  rating: c.rating?.trim() || "",
                  text: c.text!.trim(),
                }))
                .slice(0, 3);
            }
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        console.warn("[vets/details] Gemini enrichment skipped:", msg);
      }
    }

    if (petTypes.length === 0) {
      petTypes = ["犬", "貓（建議撥電確認是否收治特寵）"];
    }

    if (googleComments.length === 0) {
      googleCommentsNote =
        "目前無法自動擷取 Google 評論，請點擊下方按鈕前往 Google 地圖查看最新評論";
    }

    return NextResponse.json({
      carDistanceKm,
      carDurationMin,
      scooterDistanceKm,
      scooterDurationMin,
      estimated,
      openingHours,
      phone,
      petTypes,
      googleRating,
      googleComments,
      googleCommentsNote,
      googleReviewsUrl,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "讀取獸醫院詳細資訊失敗",
      },
      { status: 500 }
    );
  }
}
