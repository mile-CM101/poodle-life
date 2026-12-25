"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  Building2,
  Camera,
  Check,
  ChevronLeft,
  ClipboardCheck,
  Clock,
  Footprints,
  HeartHandshake,
  ImagePlus,
  Info,
  Loader2,
  PawPrint,
  Plus,
  Scissors,
  Search,
  Send,
  ShoppingCart,
  Sparkles,
  Stethoscope,
  User,
  Users,
  Utensils,
  X,
} from "lucide-react";
import { CareToolsModals } from "@/components/CareToolsModals";
import { CommunityAssistantTab } from "@/components/CommunityAssistantTab";
import { HealthQuizPanel } from "@/components/HealthQuizPanel";
import { SymptomCameraModal } from "@/components/SymptomCameraModal";
import { useAppState } from "@/context/AppContext";
import { getLifeStageInfo } from "@/lib/careCalc";
import { compressImageToDataUrl } from "@/lib/imageUtils";

const CARE_QA_STORAGE = "poodle-life-care-qa-v1";

const QUICK_SYMPTOMS = [
  "今天食慾下降，有點發抖，走路比較慢。",
  "半夜偶爾有鵝叫聲乾咳，喝水後比較明顯。",
  "軟便兩次但精神還可以，想確認飲食調整。",
  "後腳偶爾抬起跳著走，好像有點不舒服。",
];

const STATUS_TAGS = [
  "皮膚/毛髮",
  "眼睛/耳朵",
  "嘔吐/排泄",
  "步態/精神",
  "傷口/紅腫",
];

function formatNowTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(
    now.getDate()
  )} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

const CARE_TOPICS = [
  {
    id: "diet",
    label: "飲食與體重",
    desc: "熱量、挑食與腸胃配方",
    prompt: "我的貴賓犬最近有點挑食，想確認每日飼料份量與溫和轉換配方的方式。",
    Icon: Utensils,
    cardClass: "border-[#EDE0CA] bg-[#F7EFE0] text-[#7A542B]",
  },
  {
    id: "grooming",
    label: "美容與梳毛",
    desc: "打結、淚溝與刷牙頻率",
    prompt: "貴賓犬耳後跟腋下很容易打結，也有輕微淚溝，建議每週怎麼照護與清潔？",
    Icon: Scissors,
    cardClass: "border-[#F0D9C6] bg-[#FBF0E6] text-[#8B5230]",
  },
  {
    id: "joint",
    label: "關節與運動",
    desc: "膝關節保護與散步時間",
    prompt: "玩具貴賓要怎麼預防膝關節異位？每天散步多久跟居家環境要怎麼調整？",
    Icon: Footprints,
    cardClass: "border-[#CDE0D3] bg-[#EAF4EE] text-[#2E5341]",
  },
  {
    id: "senior",
    label: "高齡與居家照護",
    desc: "防滑、保暖與生活品質",
    prompt: "如果想提前幫貴賓犬打造友善且舒適的居家與熟齡照護環境，該從哪些小地方開始？",
    Icon: HeartHandshake,
    cardClass: "border-[#CEE1E2] bg-[#E8F2F3] text-[#355256]",
  },
];

interface CareQaEntry {
  id: string;
  petId: string;
  createdAt: string;
  topic?: string;
  question: string;
  summary: string;
  actionSteps: string[];
  poodleTips: string[];
  cautionNote: string;
  isDemo?: boolean;
}

function getDemoCareEntry(petId: string, petName: string): CareQaEntry {
  return {
    id: "care-demo-1",
    petId,
    createdAt: "示範",
    topic: "美容與梳毛",
    question: `${petName} 耳後跟腋下容易打結，每週要怎麼安排梳毛與刷牙？`,
    summary: `貴賓犬屬於捲毛不換毛的犬種，建議建立「短時間、高頻率」的輕鬆梳理與潔牙節奏，不只減少打結與牙結石，也能增進彼此信任感。`,
    actionSteps: [
      "每週 2–3 次使用針梳與排梳輕梳耳後、腋下與胸口毛結（先噴寵物順毛噴霧避免拉扯）",
      "每週至少刷牙 3–4 次，使用寵物專用酵素牙膏並重點清潔上排臼齒外側",
      "每日散步後擦拭腳底肉墊並檢查腳底毛長度，避免室內打滑傷害膝關節",
    ],
    poodleTips: [
      "貴賓犬垂耳較悶，洗完澡或玩水後務必確認耳道保持乾爽。",
      "若發現局部死結靠近皮膚，切勿硬扯或直接用剪刀貼皮修剪，建議交由美容師處理。",
    ],
    cautionNote:
      "若發現皮膚持續紅腫、頻繁抓耳甩頭有異味，或牙齦出血腫脹，建議預約獸醫檢查。",
    isDemo: true,
  };
}

function AssistantContent() {
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode");
  const [mode, setMode] = useState<
    "symptom" | "recommend" | "care" | "community"
  >(
    initialMode === "recommend" ||
      initialMode === "care" ||
      initialMode === "community"
      ? initialMode
      : "symptom"
  );
  const [showDemoSymptom, setShowDemoSymptom] = useState(false);
  const [showDemoCare, setShowDemoCare] = useState(false);
  const [activeCareTool, setActiveCareTool] = useState<
    "restock" | "boarding" | "lost" | null
  >(null);

  useEffect(() => {
    if (
      initialMode === "recommend" ||
      initialMode === "care" ||
      initialMode === "symptom" ||
      initialMode === "community"
    ) {
      setMode(initialMode);
    }
  }, [initialMode]);

  const {
    state,
    activePet,
    geminiApiKey,
    serverKeyConfigured,
    addAssessment,
    toggleVetPrepItem,
    addWeeklyTask,
  } = useAppState();

  const lifeStage = useMemo(() => getLifeStageInfo(activePet), [activePet]);
  const hasAnyKey = Boolean(geminiApiKey || serverKeyConfigured);

  // --- Symptom assistant state ---
  const petAssessments = useMemo(
    () => state.assessments.filter((a) => a.petId === activePet.id),
    [state.assessments, activePet.id]
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<{
    dataUrl: string;
    capturedAt: string;
  } | null>(null);
  const [statusTag, setStatusTag] = useState<string>("");
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    dataUrl: string;
    capturedAt?: string;
    caption?: string;
  } | null>(null);
  const symptomFileInputRef = useRef<HTMLInputElement | null>(null);
  const symptomCameraInputRef = useRef<HTMLInputElement | null>(null);

  const currentAssessment = useMemo(() => {
    if (selectedId) {
      const found = petAssessments.find((a) => a.id === selectedId);
      if (found) return found;
    }
    return petAssessments[0] ?? null;
  }, [petAssessments, selectedId]);

  const petRecentRecords = useMemo(
    () =>
      state.records
        .filter((r) => r.petId === activePet.id)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5),
    [state.records, activePet.id]
  );

  // --- Care assistant state ---
  const [careHistory, setCareHistory] = useState<CareQaEntry[]>([]);
  const [careHydrated, setCareHydrated] = useState(false);
  const [selectedCareId, setSelectedCareId] = useState<string | null>(null);
  const [careInput, setCareInput] = useState("");
  const [careTopic, setCareTopic] = useState<string>("");
  const [careLoading, setCareLoading] = useState(false);
  const [careError, setCareError] = useState<string | null>(null);
  const [addedSteps, setAddedSteps] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CARE_QA_STORAGE);
      if (saved) {
        const parsed = JSON.parse(saved) as CareQaEntry[];
        if (Array.isArray(parsed)) {
          setCareHistory(parsed);
        }
      }
    } catch {
      // Ignore storage error
    } finally {
      setCareHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!careHydrated) return;
    try {
      window.localStorage.setItem(CARE_QA_STORAGE, JSON.stringify(careHistory));
    } catch {
      // Ignore
    }
  }, [careHistory, careHydrated]);

  const petCareEntries = useMemo(() => {
    const own = careHistory.filter((c) => c.petId === activePet.id);
    return own.length > 0
      ? own
      : [getDemoCareEntry(activePet.id, activePet.name)];
  }, [careHistory, activePet.id, activePet.name]);

  const currentCareEntry = useMemo(() => {
    if (selectedCareId) {
      const found = petCareEntries.find((c) => c.id === selectedCareId);
      if (found) return found;
    }
    return petCareEntries[0];
  }, [petCareEntries, selectedCareId]);

  const handlePhotoFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErrorMsg(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 960, 0.78);
      setCapturedPhoto({ dataUrl, capturedAt: formatNowTimestamp() });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "讀取照片失敗");
    }
  };

  const handleSavePhotoOnlyStatus = () => {
    if (!capturedPhoto) return;
    const now = new Date();
    const timeLabel = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}`;
    const noteText =
      inputText.trim() ||
      (statusTag ? `已拍攝記錄「${statusTag}」狀態` : "已拍攝記錄毛孩狀態照片");

    const newId = addAssessment({
      createdAt: timeLabel,
      userInput: noteText,
      intro:
        "已為您保存此次拍攝的狀態紀錄（純影像紀錄，未呼叫 AI 分析）。建議持續定時拍下同一部位，方便看診時提供給獸醫比較前後變化。",
      possibleChecks: [
        "對照前後幾次照片，觀察範圍、顏色或形狀是否有變化",
        "一併記下拍攝前後的食慾、精神、飲水與排泄狀況",
        "若有伴隨抓癢、舔咬或疼痛表現，可於文字補記",
      ],
      redFlags: [
        "範圍快速擴大、持續出血、流膿或明顯異味",
        "伴隨發燒、嗜睡、無法站立、頻繁嘔吐或呼吸困難",
        "持續惡化超過 24 小時未改善，建議盡快就醫",
      ],
      vetPrepChecklist: [
        {
          id: `prep-${Date.now()}-0`,
          text: "保留多張不同時間點拍攝的清晰照片給獸醫比對",
          checked: false,
        },
        {
          id: `prep-${Date.now()}-1`,
          text: "記下首次發現異常的時間與頻率",
          checked: false,
        },
        {
          id: `prep-${Date.now()}-2`,
          text: "確認近期是否更換飼料、零食、洗劑或接觸環境過敏原",
          checked: false,
        },
      ],
      urgentBanner: "若發現快速惡化或精神明顯變差，請盡快攜帶照片就醫。",
      photoDataUrl: capturedPhoto.dataUrl,
      photoCapturedAt: capturedPhoto.capturedAt,
      statusTag: statusTag || undefined,
      photoOnlyRecord: true,
    });

    setSelectedId(newId);
    setInputText("");
    setCapturedPhoto(null);
    setStatusTag("");
    setErrorMsg(null);
  };

  const handleAskAi = async (symptomOverride?: string) => {
    const query = (symptomOverride ?? inputText).trim();
    if ((!query && !capturedPhoto) || loading) return;

    setLoading(true);
    setErrorMsg(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (geminiApiKey) {
        headers["x-gemini-api-key"] = geminiApiKey;
      }

      let imageBase64: string | undefined;
      let mimeType: string | undefined;
      if (capturedPhoto?.dataUrl) {
        const match = capturedPhoto.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          mimeType = match[1];
          imageBase64 = match[2];
        }
      }

      const res = await fetch("/api/ai/symptoms", {
        method: "POST",
        headers,
        body: JSON.stringify({
          symptomText: query,
          imageBase64,
          mimeType,
          statusTag: statusTag || undefined,
          pet: activePet,
          recentRecords: petRecentRecords,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "AI 評估請求失敗");
      }

      const now = new Date();
      const timeLabel = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`;

      const displayInput =
        query ||
        (statusTag
          ? `已拍攝「${statusTag}」狀態照片，請協助分析觀察重點`
          : "已拍攝毛孩狀態照片，請協助分析觀察重點");

      const newId = addAssessment({
        createdAt: timeLabel,
        userInput: displayInput,
        intro: data.intro,
        possibleChecks: data.possibleChecks,
        redFlags: data.redFlags,
        vetPrepChecklist: (data.vetPrepItems as string[]).map((text, idx) => ({
          id: `prep-${Date.now()}-${idx}`,
          text,
          checked: false,
        })),
        urgentBanner: data.urgentBanner,
        photoDataUrl: capturedPhoto?.dataUrl,
        photoCapturedAt: capturedPhoto?.capturedAt,
        statusTag: statusTag || undefined,
      });

      setSelectedId(newId);
      setInputText("");
      setCapturedPhoto(null);
      setStatusTag("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "評估時發生錯誤");
    } finally {
      setLoading(false);
    }
  };

  const handleAskCare = async (questionOverride?: string, topicOverride?: string) => {
    const query = (questionOverride ?? careInput).trim();
    if (!query || careLoading) return;

    setCareLoading(true);
    setCareError(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (geminiApiKey) {
        headers["x-gemini-api-key"] = geminiApiKey;
      }

      const res = await fetch("/api/ai/care", {
        method: "POST",
        headers,
        body: JSON.stringify({
          question: query,
          topic: topicOverride ?? careTopic,
          pet: activePet,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "照護助手回覆失敗");
      }

      const now = new Date();
      const timeLabel = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`;

      const newEntry: CareQaEntry = {
        id: `care-${Date.now()}`,
        petId: activePet.id,
        createdAt: timeLabel,
        topic: topicOverride || careTopic || "日常照護",
        question: query,
        summary: data.summary,
        actionSteps: data.actionSteps ?? [],
        poodleTips: data.poodleTips ?? [],
        cautionNote: data.cautionNote || "",
      };

      setCareHistory((prev) => [newEntry, ...prev]);
      setSelectedCareId(newEntry.id);
      setCareInput("");
    } catch (err) {
      setCareError(err instanceof Error ? err.message : "詢問失敗");
    } finally {
      setCareLoading(false);
    }
  };

  const handleAddStepToWeeklyPlan = (stepKey: string, text: string) => {
    if (addedSteps[stepKey]) return;
    addWeeklyTask(text);
    setAddedSteps((prev) => ({ ...prev, [stepKey]: true }));
  };

  return (
    <div className="px-4 pt-5 pb-6">
      {/* Header */}
      <header className="mb-3 flex items-center justify-between">
        <Link
          href="/"
          aria-label="返回首頁"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EFE3D4] bg-white text-[#5C3A21] hover:bg-[#FAF3EA]"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div className="text-center">
          <h1 className="flex items-center justify-center gap-1.5 text-lg font-bold text-[#4A2E1A]">
            <Bot className="h-5 w-5 text-[#9A633A]" />
            <span>
              {mode === "symptom"
                ? "AI 症狀助手"
                : mode === "recommend"
                  ? "一問懂牠推薦"
                  : mode === "care"
                    ? "AI 照護助手"
                    : "經驗社群庫"}
            </span>
          </h1>
          <span className="mt-0.5 inline-block rounded-full bg-[#F5E4CF] px-2.5 py-0.5 text-[11px] font-medium text-[#7F5230]">
            {mode === "symptom"
              ? "一察護牠・AI 智能評估與就醫建議"
              : mode === "recommend"
                ? "13 題健康問卷・個人化適配推薦"
                : mode === "care"
                  ? "日常照護・補貨・住宿・協尋"
                  : "飼主經驗趨勢・AI 歸類與社團"}
          </span>
        </div>
        <div className="w-9" />
      </header>

      {/* 4-Tab Mode Switcher: 症狀助手 | 懂牠推薦 | 照護助手 | 經驗社群 */}
      <div className="mb-3 grid grid-cols-4 gap-1 rounded-2xl border border-[#EFE3D4] bg-[#FBF2E6] p-1">
        <button
          type="button"
          onClick={() => setMode("symptom")}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition ${
            mode === "symptom"
              ? "bg-[#497B80] text-white shadow-xs"
              : "text-[#5F7B7F] hover:bg-white/70"
          }`}
        >
          <Stethoscope className="h-3.5 w-3.5" />
          <span>症狀助手</span>
        </button>
        <button
          type="button"
          onClick={() => setMode("recommend")}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition ${
            mode === "recommend"
              ? "bg-[#497B60] text-white shadow-xs"
              : "text-[#3B614C] hover:bg-white/70"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>懂牠推薦</span>
        </button>
        <button
          type="button"
          onClick={() => setMode("care")}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition ${
            mode === "care"
              ? "bg-[#9A633A] text-white shadow-xs"
              : "text-[#7A5D47] hover:bg-white/70"
          }`}
        >
          <HeartHandshake className="h-3.5 w-3.5" />
          <span>照護助手</span>
        </button>
        <button
          type="button"
          onClick={() => setMode("community")}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition ${
            mode === "community"
              ? "bg-[#8E5B37] text-white shadow-xs"
              : "text-[#7A5D47] hover:bg-white/70"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>經驗社群</span>
        </button>
      </div>

      {/* API Key hint when missing (shown for AI modes) */}
      {!hasAnyKey && mode !== "community" && (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-[#EED2B5] bg-[#FFF5E8] px-3.5 py-2.5 text-xs text-[#7D4F2A]">
          <span>尚未設定 Gemini API Key，目前顯示示範回覆。</span>
          <Link
            href="/profile#gemini-key"
            className="shrink-0 rounded-full bg-[#9A633A] px-2.5 py-1 text-[11px] font-semibold text-white"
          >
            前往設定
          </Link>
        </div>
      )}

      {/* ==================== MODE 1: SYMPTOM ASSISTANT ==================== */}
      {mode === "symptom" && (
        <>
          <section className="mb-4 rounded-3xl border border-[#EFE3D4] bg-white p-3.5 shadow-xs">
            <input
              ref={symptomFileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoFileSelected}
              className="hidden"
            />
            <input
              ref={symptomCameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoFileSelected}
              className="hidden"
            />

            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={`描述 ${activePet.name} 目前的狀況，或直接拍照記錄狀態...`}
                className="flex-1 resize-none rounded-2xl border border-[#EADBC9] bg-[#FFFDF9] px-3 py-2 text-sm outline-none focus:border-[#497B80]"
              />
              <button
                type="button"
                disabled={loading || (!inputText.trim() && !capturedPhoto)}
                onClick={() => handleAskAi()}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#497B80] text-white shadow-xs transition hover:bg-[#3A6469] disabled:opacity-50"
                aria-label="送出症狀給 AI 評估"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-4.5 w-4.5" />
                )}
              </button>
            </div>

            {/* Capture & Upload Toolbar */}
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCameraModal(true)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E8F2F3] px-3 py-2 text-xs font-bold text-[#355256] transition hover:bg-[#D9EAEB]"
              >
                <Camera className="h-4 w-4 text-[#497B80]" />
                <span>拍攝紀錄狀態</span>
              </button>
              <button
                type="button"
                onClick={() => symptomFileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#EADBC9] bg-[#FAF3EA] px-3 py-2 text-xs font-semibold text-[#6F4C31] transition hover:bg-[#F3E5D3]"
              >
                <ImagePlus className="h-4 w-4 text-[#9A633A]" />
                <span>相簿上傳</span>
              </button>
            </div>

            {/* Status Tag Chips */}
            <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {STATUS_TAGS.map((tag) => {
                const active = statusTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setStatusTag((prev) => (prev === tag ? "" : tag))}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? "bg-[#497B80] text-white"
                        : "border border-[#E5D7C6] bg-[#FFFBF6] text-[#7A5D47] hover:bg-[#FAF3EA]"
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>

            {/* Captured Photo Preview Card */}
            {capturedPhoto && (
              <div className="mt-3 rounded-2xl border border-[#CEE1E2] bg-[#F2F8F8] p-2.5">
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxPhoto({
                        dataUrl: capturedPhoto.dataUrl,
                        capturedAt: capturedPhoto.capturedAt,
                        caption: statusTag || "待送出狀態照片",
                      })
                    }
                    className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#CEE1E2] bg-white"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={capturedPhoto.dataUrl}
                      alt="拍攝狀態預覽"
                      className="h-full w-full object-cover"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#355256]">
                          已附加狀態照片
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-[10px] text-[#5F7B7F]">
                          <Clock className="h-3 w-3" />
                          <span>拍攝時間：{capturedPhoto.capturedAt}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCapturedPhoto(null)}
                        aria-label="移除照片"
                        className="rounded-full p-1 text-[#5F7B7F] hover:bg-white hover:text-[#A53A2E]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {statusTag && (
                        <span className="rounded-full bg-[#497B80] px-2 py-0.5 text-[10px] font-bold text-white">
                          #{statusTag}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={handleSavePhotoOnlyStatus}
                        className="ml-auto inline-flex items-center gap-1 rounded-full border border-[#B9D3D5] bg-white px-2.5 py-1 text-[11px] font-bold text-[#355256] transition hover:bg-[#E8F2F3]"
                      >
                        <Check className="h-3 w-3" />
                        <span>僅存成狀態紀錄</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {QUICK_SYMPTOMS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setInputText(q)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#EADBC9] bg-[#FAF3EA] px-2.5 py-1 text-[11px] text-[#6F4C31] hover:bg-[#F3E5D3]"
                >
                  <Sparkles className="h-3 w-3 text-[#9A633A]" />
                  <span className="max-w-[230px] truncate">{q}</span>
                </button>
              ))}
            </div>

            {errorMsg && (
              <p className="mt-2.5 rounded-xl bg-[#FDECEA] px-3 py-2 text-xs text-[#9E352B]">
                {errorMsg}
              </p>
            )}
          </section>

          {petAssessments.length > 1 && (
            <div className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-1">
              {petAssessments.map((item) => {
                const active = currentAssessment?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      active
                        ? "bg-[#497B80] text-white"
                        : "border border-[#EADBC9] bg-white text-[#7A5D47]"
                    }`}
                  >
                    {item.photoDataUrl && <Camera className="h-3 w-3 shrink-0" />}
                    <span>
                      {item.createdAt} · {item.userInput.slice(0, 10)}...
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {currentAssessment &&
            (currentAssessment.isDemo && !showDemoSymptom ? (
              <button
                type="button"
                onClick={() => setShowDemoSymptom(true)}
                className="flex w-full items-center justify-between rounded-2xl border border-[#E5D7C6] bg-[#FAF3EA] px-4 py-3 text-left text-xs font-semibold text-[#6E4B2E] transition hover:bg-[#F3E5D3]"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#9A633A]" />
                  <span>查看示範評估結果（尚未輸入實際症狀時）</span>
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#8B5732]">
                  展開
                </span>
              </button>
            ) : (
            <div className="space-y-3">
              {currentAssessment.isDemo && (
                <div className="flex items-center justify-between rounded-xl bg-[#FAF3EA] px-3 py-1.5 text-[11px] text-[#7A5D47]">
                  <span>目前顯示為示範評估範例</span>
                  <button
                    type="button"
                    onClick={() => setShowDemoSymptom(false)}
                    className="font-bold text-[#8B5732] hover:underline"
                  >
                    收合
                  </button>
                </div>
              )}
              <div className="flex items-start gap-2.5">
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EAD6C0] text-[#6E4423]">
                  <User className="h-4 w-4" />
                </span>
                <div className="flex-1 rounded-2xl border border-[#EFE3D4] bg-white px-3.5 py-2.5 shadow-2xs">
                  {(currentAssessment.statusTag ||
                    currentAssessment.photoOnlyRecord) && (
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      {currentAssessment.statusTag && (
                        <span className="rounded-full bg-[#E8F2F3] px-2 py-0.5 text-[10px] font-bold text-[#355256]">
                          #{currentAssessment.statusTag}
                        </span>
                      )}
                      {currentAssessment.photoOnlyRecord && (
                        <span className="rounded-full bg-[#FAF3EA] px-2 py-0.5 text-[10px] font-bold text-[#8B5732]">
                          純影像紀錄
                        </span>
                      )}
                    </div>
                  )}
                  <p className="text-sm font-medium text-[#3E2817]">
                    {currentAssessment.userInput}
                  </p>
                  {currentAssessment.photoDataUrl && (
                    <div className="mt-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxPhoto({
                            dataUrl: currentAssessment.photoDataUrl!,
                            capturedAt: currentAssessment.photoCapturedAt,
                            caption:
                              currentAssessment.statusTag ||
                              currentAssessment.userInput,
                          })
                        }
                        className="group relative block overflow-hidden rounded-xl border border-[#E5D7C6] bg-[#FAF3EA]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={currentAssessment.photoDataUrl}
                          alt="狀態紀錄照片"
                          className="max-h-48 w-full object-cover transition group-hover:scale-[1.02]"
                        />
                        <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                          點擊放大
                        </span>
                      </button>
                      {currentAssessment.photoCapturedAt && (
                        <p className="mt-1 flex items-center gap-1 text-[10px] text-[#8A705B]">
                          <Camera className="h-3 w-3" />
                          <span>拍攝時間：{currentAssessment.photoCapturedAt}</span>
                        </p>
                      )}
                    </div>
                  )}
                  <p className="mt-1 text-right text-[10px] text-[#9B826D]">
                    {currentAssessment.createdAt}
                    {currentAssessment.isDemo ? " · 示範紀錄" : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8F2F3] text-[#497B80]">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="flex-1 pt-0.5">
                  <span className="mb-1 inline-flex items-center gap-1 rounded-full border border-[#CDE0D3] bg-[#EAF4EE] px-2 py-0.5 text-[10px] font-bold text-[#2E5341]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#2F735B]" />
                    貴賓犬照護知識庫（RAG 參考，非獸醫診斷）
                  </span>
                  <p className="text-xs leading-relaxed text-[#5C4432]">
                    {currentAssessment.intro}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#EEDFC9] bg-[#FFFDF8] p-3.5 shadow-2xs">
                <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#6E4924]">
                  <Search className="h-4 w-4 text-[#B67E52]" />
                  <span>可能需確認</span>
                </h2>
                <ul className="space-y-1.5 text-xs leading-relaxed text-[#4A3525]">
                  {currentAssessment.possibleChecks.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B67E52]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#F2C9C4] bg-[#FDF1EF] p-3.5 shadow-2xs">
                <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#A53A2E]">
                  <AlertTriangle className="h-4 w-4 text-[#D14F42]" />
                  <span>建議立即就醫警訊</span>
                </h2>
                <ul className="space-y-1.5 text-xs leading-relaxed text-[#6E2B24]">
                  {currentAssessment.redFlags.map((flag, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D14F42]" />
                      <span>{flag}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#EEDAC5] bg-[#FDF5EC] p-3.5 shadow-2xs">
                <h2 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-[#6E4924]">
                  <ClipboardCheck className="h-4 w-4 text-[#9A633A]" />
                  <span>看診前準備</span>
                </h2>
                <div className="space-y-2">
                  {currentAssessment.vetPrepChecklist.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        toggleVetPrepItem(currentAssessment.id, item.id)
                      }
                      className="flex w-full items-start gap-2.5 text-left text-xs leading-relaxed text-[#4A3525]"
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                          item.checked
                            ? "border-[#9A633A] bg-[#9A633A] text-white"
                            : "border-[#CBB39B] bg-white"
                        }`}
                      >
                        {item.checked && (
                          <Check className="h-3 w-3 stroke-[3]" />
                        )}
                      </span>
                      <span
                        className={
                          item.checked ? "line-through opacity-60" : ""
                        }
                      >
                        {item.text}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-2xl border border-[#F0CBC6] bg-[#FCEAE7] px-3.5 py-2.5 text-xs font-bold text-[#A53A2E]">
                <Sparkles className="h-4 w-4 shrink-0 text-[#D14F42]" />
                <span>{currentAssessment.urgentBanner}</span>
              </div>

              <p className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-[#8A705B]">
                <Info className="h-3.5 w-3.5" />
                <span>本工具提供照護建議，不取代獸醫診斷。</span>
              </p>
            </div>
            ))}
        </>
      )}

      {/* ==================== MODE 1.5: 13-QUESTION QUIZ & RECOMMENDATIONS ==================== */}
      {mode === "recommend" && <HealthQuizPanel />}

      {/* ==================== MODE 2: CARE ASSISTANT ==================== */}
      {mode === "care" && (
        <div className="space-y-3.5">
          {/* Pet Context Banner */}
          <section className="flex items-center justify-between gap-2 rounded-2xl border border-[#EFE3D4] bg-gradient-to-r from-[#FFFDF9] to-[#FBF1E4] px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs text-[#5C3A21]">
              <PawPrint className="h-4 w-4 shrink-0 text-[#9A633A]" />
              <span>
                <strong>{activePet.name}</strong> · {activePet.breed} ·{" "}
                {activePet.ageYears} 歲 · {activePet.weightKg} kg
              </span>
            </div>
            <span className="shrink-0 rounded-full bg-[#F2DEC5] px-2 py-0.5 text-[10px] font-bold text-[#7A4B28]">
              {lifeStage.stage} · {lifeStage.kcalRange}
            </span>
          </section>

          {/* 【B】3 Practical Care Tools: 補貨助手 / 住宿交代單 / 協尋助手 */}
          <section className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setActiveCareTool("restock")}
              className="flex flex-col items-center justify-center rounded-2xl border border-[#EED9C4] bg-[#FFF4E5] px-2 py-3 text-center shadow-2xs transition hover:-translate-y-0.5"
            >
              <span className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#9A633A] shadow-2xs">
                <ShoppingCart className="h-4.5 w-4.5" />
              </span>
              <span className="text-xs font-bold text-[#5C3A21]">補貨助手</span>
              <span className="mt-0.5 text-[9px] text-[#8A705B]">
                剩餘天數提醒
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveCareTool("boarding")}
              className="flex flex-col items-center justify-center rounded-2xl border border-[#CDE0D3] bg-[#EAF4EE] px-2 py-3 text-center shadow-2xs transition hover:-translate-y-0.5"
            >
              <span className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#497B60] shadow-2xs">
                <Building2 className="h-4.5 w-4.5" />
              </span>
              <span className="text-xs font-bold text-[#2E5341]">住宿交代單</span>
              <span className="mt-0.5 text-[9px] text-[#4C705C]">
                寄宿複製／列印
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveCareTool("lost")}
              className="flex flex-col items-center justify-center rounded-2xl border border-[#F2C9C4] bg-[#FDF1EF] px-2 py-3 text-center shadow-2xs transition hover:-translate-y-0.5"
            >
              <span className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#C95C42] shadow-2xs">
                <AlertTriangle className="h-4.5 w-4.5" />
              </span>
              <span className="text-xs font-bold text-[#A53A2E]">協尋助手</span>
              <span className="mt-0.5 text-[9px] text-[#A85A51]">
                急尋貼文海報
              </span>
            </button>
          </section>

          {/* 4 Care Topic Quick Cards */}
          <section className="grid grid-cols-2 gap-2.5">
            {CARE_TOPICS.map((t) => {
              const Icon = t.Icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setCareTopic(t.label);
                    setCareInput(t.prompt);
                  }}
                  className={`flex flex-col items-start rounded-2xl border p-3 text-left shadow-2xs transition hover:-translate-y-0.5 ${t.cardClass}`}
                >
                  <Icon className="mb-1.5 h-4.5 w-4.5" />
                  <span className="text-xs font-bold">{t.label}</span>
                  <span className="mt-0.5 text-[10px] opacity-80">{t.desc}</span>
                </button>
              );
            })}
          </section>

          {/* Care Question Input Box */}
          <section className="rounded-3xl border border-[#EFE3D4] bg-white p-3.5 shadow-xs">
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={careInput}
                onChange={(e) => setCareInput(e.target.value)}
                placeholder={`問問 ${activePet.name} 的日常照護問題（飲食、美容、運動、防滑、保暖）...`}
                className="flex-1 resize-none rounded-2xl border border-[#EADBC9] bg-[#FFFDF9] px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
              />
              <button
                type="button"
                disabled={careLoading || !careInput.trim()}
                onClick={() => handleAskCare()}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#9A633A] text-white shadow-xs transition hover:bg-[#7F4E29] disabled:opacity-50"
                aria-label="送出照護問題"
              >
                {careLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-4.5 w-4.5" />
                )}
              </button>
            </div>
            {careError && (
              <p className="mt-2.5 rounded-xl bg-[#FDECEA] px-3 py-2 text-xs text-[#9E352B]">
                {careError}
              </p>
            )}
          </section>

          {/* Care Q&A History Pills */}
          {petCareEntries.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {petCareEntries.map((item) => {
                const active = currentCareEntry?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedCareId(item.id)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      active
                        ? "bg-[#9A633A] text-white"
                        : "border border-[#EADBC9] bg-white text-[#7A5D47]"
                    }`}
                  >
                    {item.createdAt} · {item.topic || "照護"}
                  </button>
                );
              })}
            </div>
          )}

          {/* Structured Care Response Cards */}
          {currentCareEntry &&
            (currentCareEntry.isDemo && !showDemoCare ? (
              <button
                type="button"
                onClick={() => setShowDemoCare(true)}
                className="flex w-full items-center justify-between rounded-2xl border border-[#E5D7C6] bg-[#FAF3EA] px-4 py-3 text-left text-xs font-semibold text-[#6E4B2E] transition hover:bg-[#F3E5D3]"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#9A633A]" />
                  <span>查看示範照護問答範例</span>
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#8B5732]">
                  展開
                </span>
              </button>
            ) : (
            <div className="space-y-3">
              {currentCareEntry.isDemo && (
                <div className="flex items-center justify-between rounded-xl bg-[#FAF3EA] px-3 py-1.5 text-[11px] text-[#7A5D47]">
                  <span>目前顯示為示範照護問答</span>
                  <button
                    type="button"
                    onClick={() => setShowDemoCare(false)}
                    className="font-bold text-[#8B5732] hover:underline"
                  >
                    收合
                  </button>
                </div>
              )}
              {/* User Question */}
              <div className="flex items-start gap-2.5">
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EAD6C0] text-[#6E4423]">
                  <User className="h-4 w-4" />
                </span>
                <div className="flex-1 rounded-2xl border border-[#EFE3D4] bg-white px-3.5 py-2.5 shadow-2xs">
                  {currentCareEntry.topic && (
                    <span className="mb-1 inline-block rounded-full bg-[#F5E6D3] px-2 py-0.5 text-[10px] font-bold text-[#7A4B28]">
                      {currentCareEntry.topic}
                    </span>
                  )}
                  <p className="text-sm font-medium text-[#3E2817]">
                    {currentCareEntry.question}
                  </p>
                  <p className="mt-1 text-right text-[10px] text-[#9B826D]">
                    {currentCareEntry.createdAt}
                    {currentCareEntry.isDemo ? " · 示範照護建議" : ""}
                  </p>
                </div>
              </div>

              {/* AI Summary */}
              <div className="flex items-start gap-2.5">
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5E6D3] text-[#9A633A]">
                  <HeartHandshake className="h-4 w-4" />
                </span>
                <p className="flex-1 pt-1 text-xs leading-relaxed text-[#5C4432]">
                  {currentCareEntry.summary}
                </p>
              </div>

              {/* Action Steps with One-Click Add to Weekly Plan */}
              <div className="rounded-2xl border border-[#CDE0D3] bg-[#F4FAF6] p-3.5 shadow-2xs">
                <h2 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-[#2E5341]">
                  <ClipboardCheck className="h-4 w-4 text-[#497B60]" />
                  <span>日常／每週執行步驟</span>
                </h2>
                <div className="space-y-2">
                  {currentCareEntry.actionSteps.map((step, idx) => {
                    const stepKey = `${currentCareEntry.id}-${idx}`;
                    const isAdded = Boolean(addedSteps[stepKey]);
                    return (
                      <div
                        key={stepKey}
                        className="flex flex-col gap-1.5 rounded-xl border border-[#DCE8E0] bg-white px-3 py-2 text-xs text-[#3D5246]"
                      >
                        <p className="leading-relaxed">{step}</p>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              handleAddStepToWeeklyPlan(stepKey, step)
                            }
                            disabled={isAdded}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                              isAdded
                                ? "bg-[#E6F3EE] text-[#2F735B]"
                                : "bg-[#497B60] text-white hover:bg-[#3A654E]"
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>已加入每週清單</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" />
                                <span>加到每週清單</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Poodle-specific Tips */}
              <div className="rounded-2xl border border-[#EEDAC5] bg-[#FDF5EC] p-3.5 shadow-2xs">
                <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#6E4924]">
                  <Sparkles className="h-4 w-4 text-[#9A633A]" />
                  <span>貴賓犬專屬小提醒</span>
                </h2>
                <ul className="space-y-1.5 text-xs leading-relaxed text-[#5C4432]">
                  {currentCareEntry.poodleTips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B67E52]" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Caution Note */}
              {currentCareEntry.cautionNote && (
                <div className="flex items-start gap-2 rounded-2xl border border-[#F0D9C6] bg-[#FFF4E8] px-3.5 py-2.5 text-xs text-[#7D4F2A]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#B67E52]" />
                  <span>{currentCareEntry.cautionNote}</span>
                </div>
              )}
            </div>
            ))}
        </div>
      )}

      {/* ==================== MODE 3: COMMUNITY ASSISTANT ==================== */}
      {mode === "community" && <CommunityAssistantTab />}

      {/* Care Tool Modals (Restock / Boarding Sheet / Lost Pet Poster) */}
      <CareToolsModals
        activeTool={activeCareTool}
        onClose={() => setActiveCareTool(null)}
      />

      {/* Live Symptom Camera Capture Modal */}
      <SymptomCameraModal
        open={showCameraModal}
        onClose={() => setShowCameraModal(false)}
        onCapture={(payload) => {
          setCapturedPhoto(payload);
          setShowCameraModal(false);
          setErrorMsg(null);
        }}
        onFallbackUpload={() => symptomCameraInputRef.current?.click()}
      />

      {/* Full-size Photo Lightbox */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-label="放大檢視狀態照片"
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            aria-label="關閉預覽"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-md overflow-hidden rounded-2xl border border-white/20 bg-black shadow-2xl"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxPhoto.dataUrl}
              alt="放大狀態照片"
              className="max-h-[74vh] w-full object-contain"
            />
            {(lightboxPhoto.caption || lightboxPhoto.capturedAt) && (
              <div className="bg-black/75 px-3.5 py-2 text-xs text-[#F5DEC2]">
                {lightboxPhoto.caption && (
                  <p className="font-semibold">{lightboxPhoto.caption}</p>
                )}
                {lightboxPhoto.capturedAt && (
                  <p className="mt-0.5 text-[10px] opacity-80">
                    拍攝時間：{lightboxPhoto.capturedAt}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-sm text-[#8A705B]">
          載入 AI 助手中...
        </div>
      }
    >
      <AssistantContent />
    </Suspense>
  );
}
