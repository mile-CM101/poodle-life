"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Bike,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  ExternalLink,
  HeartHandshake,
  Hospital,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  MessageSquareText,
  Navigation,
  PawPrint,
  Phone,
  Search,
  ShieldAlert,
  Star,
} from "lucide-react";
import { useAppState } from "@/context/AppContext";
import { FavoriteVet, VetComment } from "@/types/poodle";

const VetInteractiveMap = dynamic(
  () => import("@/components/VetInteractiveMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[290px] w-full items-center justify-center bg-[#F5F9F6] text-xs text-[#4C705C]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        載入互動地圖中...
      </div>
    ),
  }
);

const LAST_ADDRESS_KEY = "poodle-life-last-address";

interface VetItem {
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

interface VetDetailsData {
  carDistanceKm: number | null;
  carDurationMin: number | null;
  scooterDistanceKm: number | null;
  scooterDurationMin: number | null;
  estimated: boolean;
  openingHours: string;
  phone: string;
  petTypes: string[];
  googleRating: string;
  googleComments: VetComment[];
  googleCommentsNote: string;
  googleReviewsUrl: string;
}

interface SearchCoords {
  lat: number;
  lng: number;
}

function buildClientGoogleMapsQuery(
  coords: SearchCoords | null,
  address: string,
  keyword: string,
  only24h: boolean
): string {
  const safeKeyword = keyword.trim() || "獸醫院";
  const parts: string[] = [];
  if (address.trim()) {
    parts.push(address.trim());
  }
  parts.push(safeKeyword);
  if (only24h && !/24|急診/i.test(safeKeyword)) {
    parts.push("24小時 急診");
  }
  if (!address.trim() && coords) {
    return `${coords.lat.toFixed(5)},${coords.lng.toFixed(5)} ${parts.join(" ")}`;
  }
  return parts.join(" ");
}

function buildClientGoogleMapsUrl(
  coords: SearchCoords | null,
  address: string,
  keyword: string,
  only24h: boolean
): string {
  const query = buildClientGoogleMapsQuery(coords, address, keyword, only24h);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    query
  )}`;
}

function buildClientGoogleMapsEmbedUrl(
  coords: SearchCoords | null,
  address: string,
  keyword: string,
  only24h: boolean
): string {
  const query = buildClientGoogleMapsQuery(coords, address, keyword, only24h);
  return `https://maps.google.com/maps?q=${encodeURIComponent(
    query
  )}&hl=zh-TW&z=14&output=embed`;
}

function estimateTravel(distanceKm: number | null) {
  if (distanceKm === null || !Number.isFinite(distanceKm)) return null;
  const roadKm = Math.round(distanceKm * 1.28 * 10) / 10;
  return {
    carKm: roadKm,
    carMin: Math.max(2, Math.round((roadKm / 26) * 60)),
    scooterKm: roadKm,
    scooterMin: Math.max(2, Math.round((roadKm / 30) * 60)),
  };
}

export default function NearbyVetsPage() {
  const {
    state,
    activePet,
    geminiApiKey,
    saveAdvanceCareNote,
    toggleFavoriteVet,
    isFavoriteVet,
  } = useAppState();

  const [address, setAddress] = useState("");
  const [keyword, setKeyword] = useState("獸醫院");
  const [only24h, setOnly24h] = useState(false);
  const [radius, setRadius] = useState<number>(5000);

  const [gpsCoords, setGpsCoords] = useState<SearchCoords | null>(null);
  const [resolvedOrigin, setResolvedOrigin] = useState<SearchCoords | null>(
    null
  );
  const [locationLabel, setLocationLabel] = useState("");
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [apiGoogleMapsUrl, setApiGoogleMapsUrl] = useState<string | null>(null);
  const [apiGoogleMapsEmbedUrl, setApiGoogleMapsEmbedUrl] = useState<
    string | null
  >(null);
  const [dataSource, setDataSource] = useState<string | null>(null);
  const [mapMode, setMapMode] = useState<"interactive" | "google">("interactive");
  const [showEmbedMap, setShowEmbedMap] = useState(true);

  const [vets, setVets] = useState<VetItem[]>([]);
  const [totalBefore24h, setTotalBefore24h] = useState(0);
  const [savedEmergencyId, setSavedEmergencyId] = useState<string | null>(null);

  const [selectedVetId, setSelectedVetId] = useState<string | null>(null);
  const [detailsCache, setDetailsCache] = useState<
    Record<string, VetDetailsData>
  >({});
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);

  const resultsTopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LAST_ADDRESS_KEY);
      if (saved) setAddress(saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const favoriteVets = useMemo(
    () => state.favoriteVets ?? [],
    [state.favoriteVets]
  );

  const favoriteIds = useMemo(
    () => favoriteVets.map((v) => v.id),
    [favoriteVets]
  );

  const currentAdvanceNote = useMemo(
    () => state.advanceCareNotes.find((n) => n.petId === activePet.id),
    [state.advanceCareNotes, activePet.id]
  );

  const originCoords = gpsCoords || resolvedOrigin;

  const fetchVetDetails = useCallback(
    async (vet: {
      id: string;
      name: string;
      address: string;
      phone: string;
      openingHours: string;
      lat: number | null;
      lng: number | null;
    }) => {
      if (detailsCache[vet.id]) return;
      setLoadingDetailId(vet.id);
      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (geminiApiKey) {
          headers["x-gemini-api-key"] = geminiApiKey;
        }
        const res = await fetch("/api/vets/details", {
          method: "POST",
          headers,
          body: JSON.stringify({
            name: vet.name,
            address: vet.address,
            phone: vet.phone,
            openingHours: vet.openingHours,
            lat: vet.lat,
            lng: vet.lng,
            originLat: originCoords?.lat ?? null,
            originLng: originCoords?.lng ?? null,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as VetDetailsData;
          setDetailsCache((prev) => ({ ...prev, [vet.id]: data }));
        }
      } catch {
        // Keep base card info
      } finally {
        setLoadingDetailId((cur) => (cur === vet.id ? null : cur));
      }
    },
    [detailsCache, geminiApiKey, originCoords]
  );

  const handleSelectVet = useCallback(
    (
      vet: {
        id: string;
        name: string;
        address: string;
        phone: string;
        openingHours: string;
        lat: number | null;
        lng: number | null;
        distanceKm: number | null;
        is24h: boolean;
        mapsUrl?: string;
      },
      shouldScroll = true
    ) => {
      // If user clicked a favorite vet not currently in search results, prepend it nicely
      setVets((prev) => {
        if (prev.some((v) => v.id === vet.id)) return prev;
        return [
          {
            ...vet,
            matchesKeyword: true,
          },
          ...prev,
        ];
      });
      setSelectedVetId(vet.id);
      void fetchVetDetails(vet);
      if (shouldScroll) {
        setTimeout(() => {
          resultsTopRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }, 80);
      }
    },
    [fetchVetDetails]
  );

  const runSearch = useCallback(
    async (opts: {
      coords?: SearchCoords | null;
      addressText?: string;
      keywordText?: string;
      filter24h?: boolean;
      radiusMeters?: number;
    }) => {
      const targetCoords = opts.coords ?? null;
      const targetAddress = (opts.addressText ?? address).trim();
      const targetKeyword = (opts.keywordText ?? keyword).trim() || "獸醫院";
      const targetOnly24h = opts.filter24h ?? only24h;
      const targetRadius = opts.radiusMeters ?? radius;

      if (!targetCoords && !targetAddress) {
        setErrorMsg("請先點擊「使用目前 GPS 位置」，或輸入地址／區域後再搜尋。");
        return;
      }

      setLoading(true);
      setErrorMsg(null);
      setHasSearched(true);
      setSelectedVetId(null);

      try {
        const params = new URLSearchParams({
          keyword: targetKeyword,
          only24h: String(targetOnly24h),
          radius: String(targetRadius),
        });
        if (targetCoords) {
          params.set("lat", String(targetCoords.lat));
          params.set("lng", String(targetCoords.lng));
        } else {
          params.set("address", targetAddress);
          try {
            window.localStorage.setItem(LAST_ADDRESS_KEY, targetAddress);
          } catch {
            // Ignore
          }
        }

        const headers: Record<string, string> = {};
        if (geminiApiKey) {
          headers["x-gemini-api-key"] = geminiApiKey;
        }
        const res = await fetch(`/api/vets/nearby?${params.toString()}`, {
          headers,
        });
        const data = (await res.json()) as {
          source?: string;
          vets?: VetItem[];
          totalFoundBefore24hFilter?: number;
          googleMapsUrl?: string;
          googleMapsEmbedUrl?: string;
          location?: { lat: number | null; lng: number | null; label: string };
          error?: string;
        };

        if (data.googleMapsUrl) {
          setApiGoogleMapsUrl(data.googleMapsUrl);
        }
        if (data.googleMapsEmbedUrl) {
          setApiGoogleMapsEmbedUrl(data.googleMapsEmbedUrl);
        }
        if (data.source) {
          setDataSource(data.source);
        }
        if (data.location?.label) {
          setLocationLabel(data.location.label);
        }
        if (
          typeof data.location?.lat === "number" &&
          typeof data.location?.lng === "number"
        ) {
          setResolvedOrigin({
            lat: data.location.lat,
            lng: data.location.lng,
          });
        }
        setVets(Array.isArray(data.vets) ? data.vets : []);
        setTotalBefore24h(data.totalFoundBefore24hFilter ?? 0);

        if (!res.ok || data.error) {
          setErrorMsg(data.error || "查詢附近獸醫院時發生錯誤，請稍後再試。");
        }
      } catch {
        setErrorMsg("網路連線異常，請稍後再試或直接點下方開啟 Google 地圖。");
      } finally {
        setLoading(false);
      }
    },
    [address, keyword, only24h, radius, geminiApiKey]
  );

  const handleUseGps = () => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      setErrorMsg("此裝置瀏覽器不支援 GPS 定位，請直接輸入地址查詢。");
      return;
    }

    setLocating(true);
    setErrorMsg(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setGpsCoords(coords);
        setResolvedOrigin(coords);
        setLocationLabel(`${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`);
        setLocating(false);
        void runSearch({ coords });
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setErrorMsg(
            "GPS 定位權限已拒絕。請在瀏覽器設定允許位置存取，或直接輸入地址查詢附近獸醫院。"
          );
        } else {
          setErrorMsg("目前無法取得 GPS 位置，請改用輸入地址查詢。");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGpsCoords(null);
    void runSearch({ coords: null, addressText: address });
  };

  const handleToggle24h = () => {
    const next = !only24h;
    setOnly24h(next);
    if (gpsCoords || (hasSearched && address.trim())) {
      void runSearch({
        coords: gpsCoords,
        addressText: address,
        filter24h: next,
      });
    }
  };

  const handleChangeRadius = (nextRadius: number) => {
    setRadius(nextRadius);
    if (gpsCoords || (hasSearched && address.trim())) {
      void runSearch({
        coords: gpsCoords,
        addressText: address,
        radiusMeters: nextRadius,
      });
    }
  };

  const handleSetEmergencyHospital = (vet: {
    id: string;
    name: string;
    phone: string;
    address: string;
  }) => {
    const detail = detailsCache[vet.id];
    const phone = detail?.phone || vet.phone;
    const labelParts = [vet.name];
    if (phone) labelParts.push(phone);
    if (vet.address && !vet.address.startsWith("地址未註明")) {
      labelParts.push(vet.address);
    }
    saveAdvanceCareNote({
      medicalPreference: currentAdvanceNote?.medicalPreference ?? "",
      comfortCarePlan: currentAdvanceNote?.comfortCarePlan ?? "",
      emergencyHospital: labelParts.join("・"),
      loveLetter: currentAdvanceNote?.loveLetter ?? "",
    });
    setSavedEmergencyId(vet.id);
    setTimeout(() => setSavedEmergencyId(null), 2500);
  };

  const handleToggleFavorite = (vet: {
    id: string;
    name: string;
    address: string;
    phone: string;
    openingHours: string;
    lat: number | null;
    lng: number | null;
    is24h: boolean;
    mapsUrl?: string;
  }) => {
    const detail = detailsCache[vet.id];
    toggleFavoriteVet({
      id: vet.id,
      name: vet.name,
      address: vet.address,
      phone: detail?.phone || vet.phone,
      openingHours: detail?.openingHours || vet.openingHours,
      lat: vet.lat,
      lng: vet.lng,
      is24h: vet.is24h,
      petTypes: detail?.petTypes,
      googleRating: detail?.googleRating,
      mapsUrl: vet.mapsUrl,
    });
  };

  const effectiveLocation = locationLabel || address;

  const googleMapsUrl =
    apiGoogleMapsUrl ||
    buildClientGoogleMapsUrl(gpsCoords, effectiveLocation, keyword, only24h);

  const googleMapsEmbedUrl =
    apiGoogleMapsEmbedUrl ||
    buildClientGoogleMapsEmbedUrl(
      gpsCoords,
      effectiveLocation,
      keyword,
      only24h
    );

  const getDirectionsUrl = (vet: {
    name: string;
    address: string;
    lat: number | null;
    lng: number | null;
    mapsUrl?: string;
  }) => {
    if (vet.mapsUrl) return vet.mapsUrl;
    if (vet.lat !== null && vet.lng !== null) {
      return `https://www.google.com/maps/dir/?api=1&destination=${vet.lat},${vet.lng}`;
    }
    const dest = `${vet.name} ${vet.address}`.trim();
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
      dest
    )}`;
  };

  const getGoogleReviewsFallbackUrl = (vet: {
    name: string;
    address: string;
  }) => {
    const q = `${vet.name} ${
      vet.address && !vet.address.startsWith("地址未註明") ? vet.address : ""
    }`.trim();
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      q
    )}`;
  };

  // Pin selected vet to the top of search results so clicking a map pin displays it immediately
  const orderedVets = useMemo(() => {
    if (!selectedVetId) return vets;
    const selected = vets.find((v) => v.id === selectedVetId);
    if (!selected) return vets;
    return [selected, ...vets.filter((v) => v.id !== selectedVetId)];
  }, [vets, selectedVetId]);

  const mapCenter = originCoords ?? { lat: 25.0412, lng: 121.6115 };

  return (
    <div className="px-4 pt-5 pb-6">
      {/* Header */}
      <header className="mb-4 flex items-center justify-between">
        <Link
          href="/"
          aria-label="返回首頁"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EFE3D4] bg-white text-[#5C3A21] hover:bg-[#FAF3EA]"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div className="text-center">
          <h1 className="flex items-center justify-center gap-1.5 text-lg font-bold text-[#4A2E1A]">
            <Hospital className="h-5 w-5 text-[#497B60]" />
            <span>就近獸醫院</span>
          </h1>
          <p className="text-[11px] font-medium text-[#7D634F]">
            距離我附近的獸醫院
          </p>
        </div>
        <div className="w-9" />
      </header>

      {/* 【B】Top Favorite Vet Hospitals Section */}
      <section className="mb-4 rounded-3xl border border-[#F0D9B5] bg-[#FFF8EB] p-3.5 shadow-xs">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#6E4924]">
            <Star className="h-4 w-4 fill-[#E6A23C] text-[#E6A23C]" />
            <span>收藏的獸醫院（{favoriteVets.length}）</span>
          </h2>
          {favoriteVets.length > 0 && (
            <span className="text-[10px] font-medium text-[#8C6D46]">
              點擊醫院可查看詳情
            </span>
          )}
        </div>

        {favoriteVets.length === 0 ? (
          <p className="rounded-2xl bg-white/75 px-3 py-2 text-[11px] text-[#8A705B]">
            點擊任一醫院卡片或地圖結果上的星號，即可將常用或急診醫院置頂收藏。
          </p>
        ) : (
          <div className="space-y-2">
            {favoriteVets.map((fav: FavoriteVet) => (
              <div
                key={fav.id}
                className="flex items-center gap-2.5 rounded-2xl border border-[#EED9B8] bg-white px-3 py-2.5 shadow-2xs"
              >
                <button
                  type="button"
                  onClick={() => handleToggleFavorite({ ...fav })}
                  aria-label="取消收藏"
                  className="shrink-0 p-0.5 text-[#E6A23C] transition hover:scale-110"
                >
                  <Star className="h-4.5 w-4.5 fill-[#E6A23C]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleSelectVet({
                      ...fav,
                      distanceKm: null,
                    })
                  }
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-[#4A2E1A]">
                      {fav.name}
                    </span>
                    {fav.is24h && (
                      <span className="shrink-0 rounded-full bg-[#D14F42] px-1.5 py-0.5 text-[9px] font-bold text-white">
                        24H
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[10px] text-[#8A705B]">
                    {fav.address}
                  </p>
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  {fav.phone && (
                    <a
                      href={`tel:${fav.phone.replace(/[^\d+]/g, "")}`}
                      aria-label={`撥打給 ${fav.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5D4C1] bg-[#FFFBF6] text-[#6E4423] hover:bg-[#FAF3EA]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <a
                    href={getDirectionsUrl(fav)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`導航至 ${fav.name}`}
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#497B60] text-white hover:bg-[#3A654E]"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Search & Filter Card */}
      <section className="mb-4 rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
        <button
          type="button"
          onClick={handleUseGps}
          disabled={locating || loading}
          className="mb-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#497B60] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#3A654E] disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LocateFixed className="h-4 w-4" />
          )}
          <span>
            {locating ? "正在取得 GPS 位置..." : "使用目前 GPS 位置"}
          </span>
        </button>

        {locationLabel && (
          <div className="mb-3 flex items-center gap-1.5 rounded-xl bg-[#EEF6F1] px-3 py-2 text-xs text-[#2E5341]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#497B60]" />
            <span className="truncate">
              目前查詢位置：<strong>{locationLabel}</strong>
            </span>
          </div>
        )}

        <form onSubmit={handleAddressSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#7A5D47]">
              或輸入地址／區域
            </label>
            <div className="flex gap-2">
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="例如：台北市大安區、臺北市南港區研究院路二段"
                className="flex-1 rounded-xl border border-[#E5D4C1] bg-[#FFFDF9] px-3 py-2 text-sm outline-none focus:border-[#497B60]"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#9A633A] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#7F4E29] disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Search className="h-3.5 w-3.5" />
                )}
                <span>搜尋</span>
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#7A5D47]">
              搜尋關鍵字（預設：獸醫院）
            </label>
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="獸醫院"
              className="w-full rounded-xl border border-[#E5D4C1] bg-[#FFFDF9] px-3 py-2 text-xs outline-none focus:border-[#497B60]"
            />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[#F0D9C6] bg-[#FFF8F1] px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#C95C42]" />
              <div>
                <p className="text-xs font-bold text-[#4A2E1A]">
                  僅顯示 24 小時 / 急診獸醫院
                </p>
                <p className="text-[10px] text-[#8A705B]">
                  同步套用至下方清單與 Google 地圖搜尋
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={only24h}
              onClick={handleToggle24h}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                only24h ? "bg-[#C95C42]" : "bg-[#D9C8B6]"
              }`}
            >
              <span
                className={`block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  only24h ? "translate-x-[22px]" : "translate-x-[2px]"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#7A5D47]">
              搜尋半徑
            </span>
            <div className="flex gap-1.5">
              {[
                { label: "2 km", value: 2000 },
                { label: "5 km", value: 5000 },
                { label: "10 km", value: 10000 },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleChangeRadius(opt.value)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    radius === opt.value
                      ? "bg-[#497B60] text-white"
                      : "border border-[#E5D4C1] bg-[#FFFBF6] text-[#7A5D47] hover:bg-[#FAF3EA]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </form>

        {errorMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#FDECEA] px-3 py-2 text-xs text-[#9E352B]">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Dual-Mode Map Card: Interactive Pin Map (default) | Google Maps Preview */}
      <section className="mb-4 overflow-hidden rounded-3xl border border-[#CDE0D3] bg-[#EAF4EE] shadow-xs">
        <div className="flex items-center justify-between gap-2 p-3">
          <div className="grid flex-1 grid-cols-2 gap-1 rounded-xl bg-white/75 p-1">
            <button
              type="button"
              onClick={() => {
                setMapMode("interactive");
                setShowEmbedMap(true);
              }}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
                mapMode === "interactive"
                  ? "bg-[#2E5341] text-white shadow-xs"
                  : "text-[#3B614C] hover:bg-white"
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>互動標記地圖</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMapMode("google");
                setShowEmbedMap(true);
              }}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
                mapMode === "google"
                  ? "bg-[#2E5341] text-white shadow-xs"
                  : "text-[#3B614C] hover:bg-white"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>Google 地圖預覽</span>
            </button>
          </div>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#2E5341] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#234032]"
          >
            <span>開啟地圖</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {mapMode === "interactive" && (
          <p className="border-t border-[#CDE0D3] bg-[#F4FAF6] px-3 py-1.5 text-[10px] font-medium text-[#3B614C]">
            點擊地圖上的醫院圖釘，即可立即把該醫院置頂顯示並載入開車/機車距離、專收寵物與 Google 評論。
          </p>
        )}

        {showEmbedMap && (
          <div className="border-t border-[#CDE0D3]">
            {mapMode === "interactive" ? (
              <VetInteractiveMap
                center={mapCenter}
                vets={vets}
                selectedVetId={selectedVetId}
                favoriteIds={favoriteIds}
                onSelectVet={(vetId) => {
                  const found =
                    vets.find((v) => v.id === vetId) ||
                    favoriteVets.find((v) => v.id === vetId);
                  if (found) {
                    handleSelectVet(
                      {
                        ...found,
                        distanceKm:
                          "distanceKm" in found ? found.distanceKm : null,
                      },
                      true
                    );
                  }
                }}
              />
            ) : (
              <div className="h-[290px] w-full bg-[#F5F9F6]">
                <iframe
                  key={googleMapsEmbedUrl}
                  src={googleMapsEmbedUrl}
                  title="附近獸醫院 Google 地圖"
                  className="h-full w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowEmbedMap((v) => !v)}
          className="flex w-full items-center justify-center gap-1 border-t border-[#CDE0D3] bg-white/60 py-1.5 text-[11px] font-semibold text-[#2E5341] transition hover:bg-white/90"
        >
          {showEmbedMap ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>收合地圖</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>展開地圖</span>
            </>
          )}
        </button>
      </section>

      {/* Selected Hospital directly below map (deeper green tint) */}
      <div ref={resultsTopRef} className="scroll-mt-4">
        {selectedVetId && (() => {
          const sel = orderedVets.find((v) => v.id === selectedVetId);
          if (!sel) return null;
          const isFav = isFavoriteVet(sel.id);
          const isSavedEmerg = savedEmergencyId === sel.id;
          const detail = detailsCache[sel.id];
          const isLoadingDetail = loadingDetailId === sel.id;
          const est = estimateTravel(sel.distanceKm);
          const displayPhone = detail?.phone || sel.phone;
          const displayHours =
            detail?.openingHours ||
            sel.openingHours ||
            (sel.is24h ? "24 小時營業" : "");
          const carKm = detail?.carDistanceKm ?? est?.carKm ?? null;
          const carMin = detail?.carDurationMin ?? est?.carMin ?? null;
          const scooterKm = detail?.scooterDistanceKm ?? est?.scooterKm ?? null;
          const scooterMin =
            detail?.scooterDurationMin ?? est?.scooterMin ?? null;
          const isEstimated = detail ? detail.estimated : true;
          const petTypes = detail?.petTypes ?? [];
          const reviewsUrl =
            detail?.googleReviewsUrl || getGoogleReviewsFallbackUrl(sel);

          return (
            <article className="mb-4 rounded-3xl border-2 border-[#2E5341] bg-[#DCECE2] p-4 shadow-md transition">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#1B3B2B] px-2.5 py-0.5 text-[10px] font-bold text-white">
                      地圖已選取
                    </span>
                    <h3 className="text-[15px] font-bold text-[#1B3B2B]">
                      {sel.name}
                    </h3>
                    {sel.is24h && (
                      <span className="rounded-full bg-[#D14F42] px-2 py-0.5 text-[10px] font-bold text-white">
                        24H
                      </span>
                    )}
                  </div>
                  <p className="mt-1 flex items-start gap-1 text-[11px] font-medium text-[#2E5341]">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B3B2B]" />
                    <span>{sel.address}</span>
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {sel.distanceKm !== null && Number.isFinite(sel.distanceKm) && (
                    <span className="rounded-full bg-[#1B3B2B] px-2.5 py-0.5 text-[11px] font-bold text-white">
                      {sel.distanceKm.toFixed(1)} km
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(sel)}
                    aria-label={isFav ? "取消收藏醫院" : "加入收藏星號"}
                    title={isFav ? "取消收藏" : "加入收藏"}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                      isFav
                        ? "border-[#E6A23C] bg-[#FFF4DC] text-[#E6A23C]"
                        : "border-[#B4CEBE] bg-[#F3F9F5] text-[#6A8B77] hover:text-[#E6A23C]"
                    }`}
                  >
                    <Star
                      className={`h-4 w-4 ${isFav ? "fill-[#E6A23C]" : ""}`}
                    />
                  </button>
                </div>
              </div>

              {(carKm !== null || scooterKm !== null) && (
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-2 rounded-2xl border border-[#BBD4C4] bg-[#F3F9F5] px-3 py-2">
                    <Car className="h-4 w-4 shrink-0 text-[#1B3B2B]" />
                    <div className="min-w-0">
                      <p className="text-[10px] text-[#3B614C]">
                        開車{isEstimated ? "（預估）" : ""}
                      </p>
                      <p className="truncate font-bold text-[#1B3B2B]">
                        {carKm?.toFixed(1)} km · 約 {carMin} 分
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-2xl border border-[#BBD4C4] bg-[#F3F9F5] px-3 py-2">
                    <Bike className="h-4 w-4 shrink-0 text-[#1B3B2B]" />
                    <div className="min-w-0">
                      <p className="text-[10px] text-[#3B614C]">
                        機車{isEstimated ? "（預估）" : ""}
                      </p>
                      <p className="truncate font-bold text-[#1B3B2B]">
                        {scooterKm?.toFixed(1)} km · 約 {scooterMin} 分
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-2.5 flex items-start gap-1.5 text-xs text-[#1E3B2B]">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2E5341]" />
                <span>
                  <strong className="font-semibold">營業時間：</strong>
                  {displayHours || "尚未提供（建議點詳情或致電確認）"}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-[#BCD5C5] pt-2.5">
                <a
                  href={getDirectionsUrl(sel)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#1B3B2B] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#132B1F]"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  <span>導航前往</span>
                </a>

                {displayPhone ? (
                  <a
                    href={`tel:${displayPhone.replace(/[^\d+]/g, "")}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#2E5341] bg-[#F3F9F5] px-3 py-1.5 text-[11px] font-bold text-[#1B3B2B] hover:bg-white"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>{displayPhone}</span>
                  </a>
                ) : detail ? (
                  <a
                    href={reviewsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-[#9BBAA7] bg-[#F3F9F5] px-3 py-1.5 text-[11px] font-semibold text-[#1E3B2B] hover:bg-white"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Google 地圖查電話</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={isLoadingDetail}
                    onClick={() => void fetchVetDetails(sel)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#9BBAA7] bg-[#F3F9F5] px-3 py-1.5 text-[11px] font-semibold text-[#1E3B2B] hover:bg-white disabled:opacity-60"
                  >
                    {isLoadingDetail ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Phone className="h-3.5 w-3.5" />
                    )}
                    <span>查電話</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleSetEmergencyHospital(sel)}
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    isSavedEmerg
                      ? "bg-[#2E5341] text-white"
                      : "border border-[#9BBAA7] bg-[#F3F9F5] text-[#1E3B2B] hover:bg-white"
                  }`}
                >
                  {isSavedEmerg ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <HeartHandshake className="h-3.5 w-3.5" />
                  )}
                  <span>{isSavedEmerg ? "已設為備案" : "緊急備案"}</span>
                </button>
              </div>

              <div className="mt-3 space-y-2.5 border-t border-[#BCD5C5] pt-3">
                {isLoadingDetail ? (
                  <div className="flex items-center gap-2 rounded-2xl bg-[#F3F9F5] px-3 py-2.5 text-xs text-[#2E5341]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>
                      正在查詢實際開車/機車路線、Google 電話、專收寵物與評論...
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="rounded-2xl border border-[#BBD4C4] bg-[#F3F9F5] p-3">
                      <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#1B3B2B]">
                        <PawPrint className="h-3.5 w-3.5 text-[#2E5341]" />
                        <span>專收寵物類型</span>
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {(petTypes.length > 0
                          ? petTypes
                          : ["犬", "貓（建議撥電確認是否收治特寵）"]
                        ).map((type) => (
                          <span
                            key={type}
                            className="rounded-full bg-[#DCECE2] px-2.5 py-0.5 text-[11px] font-semibold text-[#1B3B2B]"
                          >
                            {type}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#BBD4C4] bg-[#F3F9F5] p-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#1B3B2B]">
                          <MessageSquareText className="h-3.5 w-3.5 text-[#2E5341]" />
                          <span>Google 評論重點</span>
                        </h4>
                        {detail?.googleRating && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4DC] px-2 py-0.5 text-[11px] font-bold text-[#9A6314]">
                            <Star className="h-3 w-3 fill-[#E6A23C] text-[#E6A23C]" />
                            {detail.googleRating}
                          </span>
                        )}
                      </div>

                      {detail?.googleComments &&
                      detail.googleComments.length > 0 ? (
                        <div className="space-y-2">
                          {detail.googleComments.map((c, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl border border-[#CBE0D2] bg-white px-3 py-2 text-[11px] leading-relaxed text-[#2C4738]"
                            >
                              <div className="mb-0.5 flex items-center justify-between text-[10px] font-semibold text-[#4C705C]">
                                <span>{c.author || "Google 評論者"}</span>
                                {c.rating && <span>★ {c.rating}</span>}
                              </div>
                              <p>{c.text}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] leading-relaxed text-[#3B614C]">
                          {detail?.googleCommentsNote ||
                            "點擊下方按鈕前往 Google 地圖查看最新飼主評論與評分。"}
                        </p>
                      )}

                      <a
                        href={reviewsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#1B3B2B] hover:underline"
                      >
                        <span>前往 Google 地圖查看更多評論</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </>
                )}
              </div>
            </article>
          );
        })()}
      </div>

      {/* Results List */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#4A2E1A]">
              {hasSearched
                ? `附近${only24h ? " 24 小時" : ""}${keyword.trim() || "獸醫院"}結果（${orderedVets.length} 家）`
                : "搜尋結果"}
            </h2>
            {hasSearched && dataSource === "openstreetmap" && (
              <span className="rounded-full bg-[#F5E6D3] px-2 py-0.5 text-[10px] font-bold text-[#7A4B28]">
                開放地圖資料
              </span>
            )}
          </div>
          {hasSearched && only24h && totalBefore24h > vets.length && (
            <span className="text-[11px] text-[#8A705B]">
              共找到 {totalBefore24h} 家醫院
            </span>
          )}
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-[#EFE3D4] bg-white py-10 text-xs text-[#7D634F]">
            <Loader2 className="mb-2 h-6 w-6 animate-spin text-[#497B60]" />
            <span>正在尋找距離最近的獸醫院...</span>
          </div>
        )}

        {!loading && !hasSearched && orderedVets.length === 0 && (
          <div className="rounded-3xl border border-[#EFE3D4] bg-white p-5 text-center text-xs leading-relaxed text-[#7D634F]">
            點擊上方「<strong>使用目前 GPS 位置</strong>」或輸入你的地址／區域，即可在地圖上點選附近「
            <strong>獸醫院</strong>」並查看完整 6 項資訊與收藏星號。
          </div>
        )}

        {!loading && hasSearched && orderedVets.length === 0 && (
          <div className="rounded-3xl border border-[#F0D9C6] bg-[#FFF8F1] p-5 text-center">
            <p className="text-xs font-bold text-[#6E4924]">
              {only24h
                ? "開放地圖資料中暫時沒有標註 24 小時的獸醫院"
                : "這個範圍內暫時沒有找到符合的獸醫院"}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#8A705B]">
              可試著擴大搜尋半徑到 10 km，或直接切換上方「Google 地圖預覽」查看即時名單。
            </p>
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#C95C42] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#AE4A32]"
            >
              <span>開啟 Google 地圖搜尋</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {!loading &&
          orderedVets
            .filter((vet) => vet.id !== selectedVetId)
            .map((vet) => {
              const isSelected = false;
            const isFav = isFavoriteVet(vet.id);
            const isSavedEmerg = savedEmergencyId === vet.id;
            const detail = detailsCache[vet.id];
            const isLoadingDetail = loadingDetailId === vet.id;
            const est = estimateTravel(vet.distanceKm);

            const displayPhone = detail?.phone || vet.phone;
            const displayHours =
              detail?.openingHours ||
              vet.openingHours ||
              (vet.is24h ? "24 小時營業" : "");
            const carKm = detail?.carDistanceKm ?? est?.carKm ?? null;
            const carMin = detail?.carDurationMin ?? est?.carMin ?? null;
            const scooterKm =
              detail?.scooterDistanceKm ?? est?.scooterKm ?? null;
            const scooterMin =
              detail?.scooterDurationMin ?? est?.scooterMin ?? null;
            const isEstimated = detail ? detail.estimated : true;
            const petTypes = detail?.petTypes ?? [];
            const reviewsUrl =
              detail?.googleReviewsUrl || getGoogleReviewsFallbackUrl(vet);

            return (
              <article
                key={vet.id}
                className={`rounded-3xl border p-4 shadow-xs transition ${
                  isSelected
                    ? "border-[#497B60] bg-[#F7FCF9] ring-2 ring-[#497B60]/20"
                    : "border-[#EFE3D4] bg-white"
                }`}
              >
                {/* 1. Name, Distance, Favorite Star */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isSelected && (
                        <span className="rounded-full bg-[#2E5341] px-2 py-0.5 text-[10px] font-bold text-white">
                          地圖已選取
                        </span>
                      )}
                      <h3 className="text-[15px] font-bold text-[#4A2E1A]">
                        {vet.name}
                      </h3>
                      {vet.is24h && (
                        <span className="rounded-full bg-[#D14F42] px-2 py-0.5 text-[10px] font-bold text-white">
                          24H
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex items-start gap-1 text-[11px] text-[#7D634F]">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#497B60]" />
                      <span>{vet.address}</span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {vet.distanceKm !== null &&
                      Number.isFinite(vet.distanceKm) && (
                        <span className="rounded-full bg-[#EEF6F1] px-2.5 py-0.5 text-[11px] font-bold text-[#2E5341]">
                          {vet.distanceKm.toFixed(1)} km
                        </span>
                      )}
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(vet)}
                      aria-label={isFav ? "取消收藏醫院" : "加入收藏星號"}
                      title={isFav ? "取消收藏" : "加入收藏"}
                      className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                        isFav
                          ? "border-[#E6A23C] bg-[#FFF4DC] text-[#E6A23C]"
                          : "border-[#E5D4C1] bg-[#FFFBF6] text-[#B8A18D] hover:text-[#E6A23C]"
                      }`}
                    >
                      <Star
                        className={`h-4 w-4 ${isFav ? "fill-[#E6A23C]" : ""}`}
                      />
                    </button>
                  </div>
                </div>

                {/* 2. Driving & Scooter Distance */}
                {(carKm !== null || scooterKm !== null) && (
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center gap-2 rounded-2xl border border-[#EFE3D4] bg-[#FFFBF6] px-3 py-2">
                      <Car className="h-4 w-4 shrink-0 text-[#6E4423]" />
                      <div className="min-w-0">
                        <p className="text-[10px] text-[#8A705B]">
                          開車{isEstimated ? "（預估）" : ""}
                        </p>
                        <p className="truncate font-bold text-[#4A2E1A]">
                          {carKm?.toFixed(1)} km · 約 {carMin} 分
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 rounded-2xl border border-[#EFE3D4] bg-[#FFFBF6] px-3 py-2">
                      <Bike className="h-4 w-4 shrink-0 text-[#497B60]" />
                      <div className="min-w-0">
                        <p className="text-[10px] text-[#8A705B]">
                          機車{isEstimated ? "（預估）" : ""}
                        </p>
                        <p className="truncate font-bold text-[#4A2E1A]">
                          {scooterKm?.toFixed(1)} km · 約 {scooterMin} 分
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. Opening Hours */}
                <div className="mt-2.5 flex items-start gap-1.5 text-xs text-[#5C4432]">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A633A]" />
                  <span>
                    <strong className="font-semibold">營業時間：</strong>
                    {displayHours || "尚未提供（建議點詳情或致電確認）"}
                  </span>
                </div>

                {/* 4. Phone (Click-to-call) + Directions + Details/Emergency */}
                <div className="mt-3 flex flex-wrap gap-2 border-t border-[#F4EAE0] pt-2.5">
                  <a
                    href={getDirectionsUrl(vet)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#497B60] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#3A654E]"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>導航前往</span>
                  </a>

                  {displayPhone ? (
                    <a
                      href={`tel:${displayPhone.replace(/[^\d+]/g, "")}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#D8C1A8] bg-[#FFFBF6] px-3 py-1.5 text-[11px] font-bold text-[#5C3A21] hover:bg-[#FAF3EA]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>{displayPhone}</span>
                    </a>
                  ) : (
                    <a
                      href={reviewsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E5D4C1] bg-[#FFFBF6] px-3 py-1.5 text-[11px] font-semibold text-[#7D634F] hover:bg-[#FAF3EA]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>查電話</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => handleSetEmergencyHospital(vet)}
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      isSavedEmerg
                        ? "bg-[#E6F3EE] text-[#2F735B]"
                        : "border border-[#EED9C4] bg-[#FBF2E6] text-[#7A4B28] hover:bg-[#F3E4D0]"
                    }`}
                  >
                    {isSavedEmerg ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <HeartHandshake className="h-3.5 w-3.5" />
                    )}
                    <span>{isSavedEmerg ? "已設為備案" : "緊急備案"}</span>
                  </button>

                  {!isSelected && (
                    <button
                      type="button"
                      onClick={() => handleSelectVet(vet, false)}
                      className="ml-auto inline-flex items-center gap-0.5 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-[#2E5341] hover:bg-[#EEF6F1]"
                    >
                      <span>看詳情與評論</span>
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Expanded Section: 5. Pet Types & 6. Google Comments */}
                {(isSelected || detail) && (
                  <div className="mt-3 space-y-3 border-t border-[#E6EFE9] pt-3">
                    {isLoadingDetail ? (
                      <div className="flex items-center gap-2 rounded-2xl bg-[#F4FAF6] px-3 py-2.5 text-xs text-[#3B614C]">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>
                          正在計算實際開車/機車路線，並查詢專收寵物與 Google 評論...
                        </span>
                      </div>
                    ) : (
                      <>
                        {/* 5. Accepted Pet Types */}
                        <div className="rounded-2xl border border-[#EFE3D4] bg-[#FFFDF9] p-3">
                          <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#6E4924]">
                            <PawPrint className="h-3.5 w-3.5 text-[#9A633A]" />
                            <span>專收寵物類型</span>
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {(petTypes.length > 0
                              ? petTypes
                              : ["犬", "貓（建議撥電確認是否收治特寵）"]
                            ).map((type) => (
                              <span
                                key={type}
                                className="rounded-full bg-[#F5E6D3] px-2.5 py-0.5 text-[11px] font-semibold text-[#6E4423]"
                              >
                                {type}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* 6. Google Comments */}
                        <div className="rounded-2xl border border-[#E5EDF0] bg-[#F6FAFB] p-3">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#355256]">
                              <MessageSquareText className="h-3.5 w-3.5 text-[#497B80]" />
                              <span>Google 評論重點</span>
                            </h4>
                            {detail?.googleRating && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4DC] px-2 py-0.5 text-[11px] font-bold text-[#9A6314]">
                                <Star className="h-3 w-3 fill-[#E6A23C] text-[#E6A23C]" />
                                {detail.googleRating}
                              </span>
                            )}
                          </div>

                          {detail?.googleComments &&
                          detail.googleComments.length > 0 ? (
                            <div className="space-y-2">
                              {detail.googleComments.map((c, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-xl border border-[#E2ECEF] bg-white px-3 py-2 text-[11px] leading-relaxed text-[#425B5F]"
                                >
                                  <div className="mb-0.5 flex items-center justify-between text-[10px] font-semibold text-[#6B8488]">
                                    <span>{c.author || "Google 評論者"}</span>
                                    {c.rating && <span>★ {c.rating}</span>}
                                  </div>
                                  <p>{c.text}</p>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[11px] leading-relaxed text-[#5F7B7F]">
                              {detail?.googleCommentsNote ||
                                "點擊下方按鈕前往 Google 地圖查看最新飼主評論與評分。"}
                            </p>
                          )}

                          <a
                            href={reviewsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#2E5341] hover:underline"
                          >
                            <span>前往 Google 地圖查看更多評論</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
      </section>
    </div>
  );
}
