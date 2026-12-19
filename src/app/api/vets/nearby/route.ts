import { NextResponse } from "next/server";

export interface VetHospitalItem {
  id: string;
  name: string;
  address: string;
  phone: string;
  openingHours: string;
  lat: number | null;
  lng: number | null;
  distanceKm: number | null;
  is24h: boolean;
  matchesKeyword: boolean;
  mapsUrl?: string;
}

interface NominatimPlace {
  place_id: number;
  osm_type?: string;
  osm_id?: number;
  name?: string;
  display_name?: string;
  lat: string;
  lon: string;
  category?: string;
  type?: string;
  address?: {
    city?: string;
    county?: string;
    city_district?: string;
    suburb?: string;
    town?: string;
    road?: string;
    house_number?: string;
  };
  extratags?: {
    phone?: string;
    "contact:phone"?: string;
    "contact:mobile"?: string;
    opening_hours?: string;
  };
}

interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const USER_AGENT = "PoodleLifeApp/1.0";

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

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
  return Math.round(R * c * 10) / 10;
}

function buildAddressFromNominatim(place: NominatimPlace): string {
  const a = place.address;
  const parts = [
    a?.city || a?.county,
    a?.city_district || a?.suburb || a?.town,
    a?.road,
    a?.house_number,
  ]
    .map((p) => p?.trim())
    .filter(Boolean);

  if (parts.length > 0) return parts.join("");
  return place.display_name || "地址未註明（可點導航查看）";
}

function buildAddressFromTags(tags: Record<string, string>): string {
  const full = tags["addr:full"]?.trim();
  if (full) return full;

  const parts = [
    tags["addr:city"],
    tags["addr:district"] || tags["addr:suburb"] || tags["addr:town"],
    tags["addr:street"],
    tags["addr:housenumber"],
  ]
    .map((p) => p?.trim())
    .filter(Boolean);

  if (parts.length > 0) return parts.join("");
  return tags["addr:place"]?.trim() || "地址未註明（可點導航查看）";
}

function detect24h(name: string, openingHours: string): boolean {
  const combined = `${name} ${openingHours}`.toLowerCase();
  return (
    combined.includes("24/7") ||
    combined.includes("24小時") ||
    combined.includes("24 小時") ||
    combined.includes("00:00-24:00") ||
    combined.includes("00:00–24:00") ||
    combined.includes("24h") ||
    combined.includes("急診")
  );
}

function isLikelyVetPlace(place: NominatimPlace): boolean {
  if (place.category === "amenity" && place.type === "veterinary") return true;
  const text = `${place.name || ""} ${place.display_name || ""}`.toLowerCase();
  return (
    text.includes("動物醫院") ||
    text.includes("獸醫") ||
    text.includes("寵物醫院") ||
    text.includes("veterinary") ||
    text.includes("animal hospital")
  );
}

function buildGoogleMapsQuery(
  lat: number | null,
  lng: number | null,
  conciseLocation: string,
  keyword: string,
  only24h: boolean
): string {
  const safeKeyword = keyword.trim() || "獸醫院";
  const parts: string[] = [];
  if (conciseLocation.trim()) {
    parts.push(conciseLocation.trim());
  }
  parts.push(safeKeyword);
  if (only24h && !/24|急診/i.test(safeKeyword)) {
    parts.push("24小時 急診");
  }
  if (!conciseLocation.trim() && lat !== null && lng !== null) {
    return `${lat.toFixed(5)},${lng.toFixed(5)} ${parts.join(" ")}`;
  }
  return parts.join(" ");
}

function buildGoogleMapsSearchUrl(
  lat: number | null,
  lng: number | null,
  conciseLocation: string,
  keyword: string,
  only24h: boolean
): string {
  const query = buildGoogleMapsQuery(
    lat,
    lng,
    conciseLocation,
    keyword,
    only24h
  );
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    query
  )}`;
}

function buildGoogleMapsEmbedUrl(
  lat: number | null,
  lng: number | null,
  conciseLocation: string,
  keyword: string,
  only24h: boolean
): string {
  const query = buildGoogleMapsQuery(
    lat,
    lng,
    conciseLocation,
    keyword,
    only24h
  );
  return `https://maps.google.com/maps?q=${encodeURIComponent(
    query
  )}&hl=zh-TW&z=14&output=embed`;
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

async function searchNominatimVets(params: {
  lat: number;
  lng: number;
  radiusMeters: number;
  keyword: string;
}): Promise<VetHospitalItem[]> {
  const { lat, lng, radiusMeters, keyword } = params;
  const radiusKm = radiusMeters / 1000;
  // Convert radius to approximate degrees (with slight padding, then filter precisely with Haversine)
  const latDelta = Math.max(0.025, (radiusKm / 111) * 1.25);
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const lngDelta = Math.max(0.025, (radiusKm / (111 * cosLat)) * 1.25);

  const left = (lng - lngDelta).toFixed(5);
  const top = (lat + latDelta).toFixed(5);
  const right = (lng + lngDelta).toFixed(5);
  const bottom = (lat - latDelta).toFixed(5);
  const viewbox = `${left},${top},${right},${bottom}`;

  const normalizedKeyword = keyword.toLowerCase();
  const isDefaultKeyword =
    normalizedKeyword === "獸醫院" ||
    normalizedKeyword === "動物醫院" ||
    normalizedKeyword === "vet";

  const queries = isDefaultKeyword ? ["動物醫院"] : ["動物醫院", keyword];

  const byKey = new Map<string, VetHospitalItem>();

  for (const q of queries) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=40&accept-language=zh-TW&addressdetails=1&extratags=1&bounded=1&viewbox=${encodeURIComponent(
        viewbox
      )}&q=${encodeURIComponent(q)}`;

      const res = await fetchWithTimeout(
        url,
        {
          headers: {
            "User-Agent": USER_AGENT,
            "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.5",
          },
        },
        8000
      );

      if (!res.ok) continue;
      const data = (await res.json()) as NominatimPlace[];
      if (!Array.isArray(data)) continue;

      for (const place of data) {
        if (!isLikelyVetPlace(place)) continue;
        const pLat = Number(place.lat);
        const pLng = Number(place.lon);
        if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) continue;

        const distanceKm = haversineKm(lat, lng, pLat, pLng);
        if (distanceKm > radiusKm + 0.3) continue;

        const name = (place.name || place.display_name?.split(",")[0] || "未命名獸醫院").trim();
        const dedupeKey = `${place.osm_type || "p"}-${place.osm_id || place.place_id}`;
        if (byKey.has(dedupeKey)) continue;

        const address = buildAddressFromNominatim(place);
        const openingHours = place.extratags?.opening_hours?.trim() || "";
        const phone = (
          place.extratags?.phone ||
          place.extratags?.["contact:phone"] ||
          place.extratags?.["contact:mobile"] ||
          ""
        ).trim();
        const is24h = detect24h(name, openingHours);
        const matchesKeyword = isDefaultKeyword
          ? true
          : `${name} ${address} ${openingHours}`
              .toLowerCase()
              .includes(normalizedKeyword);

        byKey.set(dedupeKey, {
          id: dedupeKey,
          name,
          address,
          phone,
          openingHours,
          lat: pLat,
          lng: pLng,
          distanceKm,
          is24h,
          matchesKeyword,
        });
      }
    } catch {
      // Continue to next query
    }
  }

  return Array.from(byKey.values());
}

async function searchOverpassFallback(params: {
  lat: number;
  lng: number;
  radiusMeters: number;
  keyword: string;
}): Promise<VetHospitalItem[]> {
  const { lat, lng, radiusMeters, keyword } = params;
  const overpassQuery = `[out:json][timeout:10];(node["amenity"="veterinary"](around:${radiusMeters},${lat},${lng});way["amenity"="veterinary"](around:${radiusMeters},${lat},${lng}););out center tags 60;`;

  let ovData: { elements?: OverpassElement[] } | null = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const ovRes = await fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
            "User-Agent": USER_AGENT,
          },
          body: `data=${encodeURIComponent(overpassQuery)}`,
        },
        8000
      );
      if (!ovRes.ok) continue;
      const contentType = ovRes.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) continue;

      const parsed = (await ovRes.json()) as { elements?: OverpassElement[] };
      if (parsed && Array.isArray(parsed.elements)) {
        ovData = parsed;
        break;
      }
    } catch {
      // Try next mirror endpoint
    }
  }

  if (!ovData) return [];

  const elements = ovData.elements ?? [];
  const normalizedKeyword = keyword.toLowerCase();
  const isDefaultKeyword =
    normalizedKeyword === "獸醫院" ||
    normalizedKeyword === "動物醫院" ||
    normalizedKeyword === "vet";

  const mapped: VetHospitalItem[] = [];
  for (const el of elements) {
    const elLat = el.type === "node" ? el.lat : el.center?.lat;
    const elLng = el.type === "node" ? el.lon : el.center?.lon;
    if (typeof elLat !== "number" || typeof elLng !== "number") continue;

    const tags = el.tags ?? {};
    const name =
      tags["name:zh-Hant"] || tags["name:zh"] || tags.name || "未命名獸醫院";
    const openingHours = tags.opening_hours?.trim() || "";
    const phone = (
      tags.phone ||
      tags["contact:phone"] ||
      tags["contact:mobile"] ||
      ""
    ).trim();
    const address = buildAddressFromTags(tags);
    const is24h = detect24h(name, openingHours);
    const matchesKeyword = isDefaultKeyword
      ? true
      : `${name} ${address} ${openingHours}`
          .toLowerCase()
          .includes(normalizedKeyword);

    mapped.push({
      id: `${el.type}-${el.id}`,
      name,
      address,
      phone,
      openingHours,
      lat: elLat,
      lng: elLng,
      distanceKm: haversineKm(lat, lng, elLat, elLng),
      is24h,
      matchesKeyword,
    });
  }

  return mapped;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const latParam = searchParams.get("lat");
  const lngParam = searchParams.get("lng");
  const addressParam = (searchParams.get("address") || "").trim();
  const keyword = (searchParams.get("keyword") || "獸醫院").trim() || "獸醫院";
  const only24h = searchParams.get("only24h") === "true";
  const rawRadius = Number(searchParams.get("radius") || "5000");
  const radius = Math.min(
    15000,
    Math.max(1000, Number.isFinite(rawRadius) ? rawRadius : 5000)
  );

  let lat: number | null =
    latParam !== null && latParam !== "" ? Number(latParam) : null;
  let lng: number | null =
    lngParam !== null && lngParam !== "" ? Number(lngParam) : null;

  if (
    lat === null ||
    lng === null ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    lat = null;
    lng = null;
  }

  // Always keep a concise human-friendly location string for Google Maps & Embed
  let conciseLocation = addressParam;

  // Geocode address if no GPS coordinates provided
  if (lat === null || lng === null) {
    if (!addressParam) {
      return NextResponse.json(
        {
          error: "請先啟用 GPS 定位或輸入查詢地址。",
          vets: [],
          totalFoundBefore24hFilter: 0,
          googleMapsUrl: buildGoogleMapsSearchUrl(
            null,
            null,
            "",
            keyword,
            only24h
          ),
          googleMapsEmbedUrl: buildGoogleMapsEmbedUrl(
            null,
            null,
            "",
            keyword,
            only24h
          ),
        },
        { status: 400 }
      );
    }

    try {
      const geoRes = await fetchWithTimeout(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=zh-TW&q=${encodeURIComponent(
          addressParam
        )}`,
        {
          headers: {
            "User-Agent": USER_AGENT,
            "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.5",
          },
        },
        7000
      );

      if (geoRes.ok) {
        const geoData = (await geoRes.json()) as Array<{
          lat: string;
          lon: string;
        }>;
        if (Array.isArray(geoData) && geoData.length > 0) {
          lat = Number(geoData[0].lat);
          lng = Number(geoData[0].lon);
        }
      }
    } catch {
      // Keep conciseLocation as raw address so Google Maps & embed still work
    }
  } else {
    // Best-effort reverse geocode for concise "City + District + Road" label
    try {
      const revRes = await fetchWithTimeout(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=zh-TW&lat=${lat}&lon=${lng}`,
        {
          headers: {
            "User-Agent": USER_AGENT,
            "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.5",
          },
        },
        5000
      );
      if (revRes.ok) {
        const revData = (await revRes.json()) as {
          address?: {
            city?: string;
            county?: string;
            suburb?: string;
            city_district?: string;
            town?: string;
            road?: string;
          };
        };
        const a = revData.address;
        const shortLabel = [
          a?.city || a?.county,
          a?.city_district || a?.suburb || a?.town,
          a?.road,
        ]
          .filter(Boolean)
          .join("");
        conciseLocation = shortLabel || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      }
    } catch {
      conciseLocation = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    }
  }

  const googleMapsUrl = buildGoogleMapsSearchUrl(
    lat,
    lng,
    conciseLocation,
    keyword,
    only24h
  );
  const googleMapsEmbedUrl = buildGoogleMapsEmbedUrl(
    lat,
    lng,
    conciseLocation,
    keyword,
    only24h
  );

  if (lat === null || lng === null) {
    return NextResponse.json({
      source: "none",
      location: { lat: null, lng: null, label: conciseLocation },
      keyword,
      only24h,
      radius,
      googleMapsUrl,
      googleMapsEmbedUrl,
      vets: [],
      totalFoundBefore24hFilter: 0,
      error: `找不到「${addressParam}」的座標，請直接檢視下方內嵌 Google 地圖或點擊「開啟地圖」。`,
    });
  }

  // Primary: fast Nominatim bounded viewbox search
  let items = await searchNominatimVets({
    lat,
    lng,
    radiusMeters: radius,
    keyword,
  });

  // Secondary fallback: Overpass JSON API (validates content-type to skip HTML error pages)
  if (items.length === 0) {
    items = await searchOverpassFallback({
      lat,
      lng,
      radiusMeters: radius,
      keyword,
    });
  }

  items.sort((a, b) => {
    if (a.matchesKeyword !== b.matchesKeyword) {
      return a.matchesKeyword ? -1 : 1;
    }
    return (a.distanceKm ?? 999) - (b.distanceKm ?? 999);
  });

  const totalFoundBefore24hFilter = items.length;
  const filtered = only24h ? items.filter((v) => v.is24h) : items;

  return NextResponse.json({
    source: "openstreetmap",
    location: { lat, lng, label: conciseLocation },
    keyword,
    only24h,
    radius,
    googleMapsUrl,
    googleMapsEmbedUrl,
    vets: filtered.slice(0, 40),
    totalFoundBefore24hFilter,
  });
}
