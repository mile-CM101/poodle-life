"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  FileText,
  Flame,
  HelpCircle,
  Hospital,
  List,
  Loader2,
  Pill,
  Plus,
  Printer,
  QrCode,
  Radio,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
import {
  DietScannerModal,
  ScannedDietPayload,
} from "@/components/DietScannerModal";
import { useAppState } from "@/context/AppContext";
import { getLifeStageInfo } from "@/lib/careCalc";
import {
  DietRecord,
  DietSource,
  ExpenseCategory,
  ExpenseItem,
  ExpenseLineItem,
  HealthRecord,
  MealType,
  RecordCategory,
} from "@/types/poodle";

const MEAL_TYPES: MealType[] = ["早餐", "午餐", "晚餐", "點心", "保健品"];

const RECORD_CATEGORIES: RecordCategory[] = [
  "健檢",
  "胃腸道",
  "牙科",
  "骨科",
  "皮膚",
  "其他",
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "看診",
  "飼料",
  "零食",
  "用品",
  "美容",
  "保險",
  "住宿相關",
  "其他",
];

function getCategoryBadge(category: RecordCategory) {
  switch (category) {
    case "健檢":
      return "bg-[#3C8E8C] text-white";
    case "胃腸道":
      return "bg-[#5D8C7B] text-white";
    case "牙科":
      return "bg-[#4B87A6] text-white";
    case "骨科":
      return "bg-[#A8754B] text-white";
    case "皮膚":
      return "bg-[#B86E78] text-white";
    default:
      return "bg-[#8A705B] text-white";
  }
}

function getExpenseBadge(category: ExpenseCategory) {
  switch (category) {
    case "看診":
      return "bg-[#C95C42] text-white";
    case "飼料":
      return "bg-[#9A633A] text-white";
    case "零食":
      return "bg-[#D18D3C] text-white";
    case "用品":
      return "bg-[#4B87A6] text-white";
    case "美容":
      return "bg-[#B86E78] text-white";
    case "保險":
      return "bg-[#3C8E8C] text-white";
    case "住宿相關":
      return "bg-[#6F6A9A] text-white";
    default:
      return "bg-[#8A705B] text-white";
  }
}

function makeLineId() {
  return `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function getLocalDateYmd(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getLocalDateSlash(d: Date = new Date()): string {
  return getLocalDateYmd(d).replaceAll("-", "/");
}

function getLocalMonthSlash(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}`;
}

function normalizeDateSlash(raw: string): string {
  return raw.trim().replaceAll("-", "/").slice(0, 10);
}

function isValidDateSlash(raw: string): boolean {
  const normalized = raw.trim().replaceAll("-", "/");
  const match = normalized.match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(year, month - 1, day);
  return (
    dt.getFullYear() === year &&
    dt.getMonth() === month - 1 &&
    dt.getDate() === day
  );
}

function RecordsContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");

  const [mainTab, setMainTab] = useState<"health" | "diet" | "expenses">(
    initialTab === "expenses" || initialTab === "diet" ? initialTab : "health"
  );

  useEffect(() => {
    if (
      initialTab === "expenses" ||
      initialTab === "health" ||
      initialTab === "diet"
    ) {
      setMainTab(initialTab);
    }
  }, [initialTab]);

  const {
    state,
    activePet,
    geminiApiKey,
    addHealthRecord,
    updateHealthRecord,
    deleteHealthRecord,
    addExpense,
    updateExpense,
    deleteExpense,
    addDietRecord,
    updateDietRecord,
    deleteDietRecord,
  } = useAppState();

  const lifeStage = useMemo(() => getLifeStageInfo(activePet), [activePet]);

  // --- Diet records state ---
  const [dietScanMode, setDietScanMode] = useState<"qrcode" | "nfc" | null>(
    null
  );
  const [showDietModal, setShowDietModal] = useState(false);
  const [editingDietId, setEditingDietId] = useState<string | null>(null);
  const [dietDate, setDietDate] = useState(() => getLocalDateSlash());
  const [dietTime, setDietTime] = useState("08:00");
  const [dietMealType, setDietMealType] = useState<MealType>("早餐");
  const [dietFoodName, setDietFoodName] = useState("");
  const [dietBrand, setDietBrand] = useState("");
  const [dietGrams, setDietGrams] = useState("");
  const [dietKcal, setDietKcal] = useState("");
  const [dietSource, setDietSource] = useState<DietSource>("manual");
  const [dietRawTag, setDietRawTag] = useState("");
  const [dietNotes, setDietNotes] = useState("");

  const petDietRecords = useMemo(() => {
    return (state.dietRecords ?? [])
      .filter((d) => d.petId === activePet.id)
      .sort((a, b) =>
        `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
      );
  }, [state.dietRecords, activePet.id]);

  const todayDietSlash = getLocalDateSlash();
  const todayDietTotals = useMemo(() => {
    const todays = petDietRecords.filter(
      (d) => normalizeDateSlash(d.date) === todayDietSlash
    );
    return {
      kcal: todays.reduce((acc, d) => acc + (Number(d.kcal) || 0), 0),
      grams: todays.reduce((acc, d) => acc + (Number(d.grams) || 0), 0),
      count: todays.length,
    };
  }, [petDietRecords, todayDietSlash]);

  const kcalTarget = useMemo(() => {
    const m = lifeStage.kcalRange.match(/(\d+)\s*[–-]\s*(\d+)/);
    if (!m) return { min: 0, max: 0 };
    return { min: Number(m[1]), max: Number(m[2]) };
  }, [lifeStage.kcalRange]);

  const kcalPct =
    kcalTarget.max > 0
      ? Math.min(
          100,
          Math.max(0, Math.round((todayDietTotals.kcal / kcalTarget.max) * 100))
        )
      : 0;
  const kcalStatus =
    kcalTarget.max <= 0
      ? "under"
      : todayDietTotals.kcal > kcalTarget.max
        ? "over"
        : todayDietTotals.kcal >= kcalTarget.min
          ? "target"
          : "under";
  const kcalBarColor =
    kcalStatus === "over"
      ? "bg-[#C95C42]"
      : kcalStatus === "target"
        ? "bg-[#497B60]"
        : "bg-[#D9964E]";
  const kcalTextColor =
    kcalStatus === "over"
      ? "text-[#B43C31]"
      : kcalStatus === "target"
        ? "text-[#2E5341]"
        : "text-[#9A633A]";
  const kcalStatusLabel =
    kcalStatus === "over"
      ? "已超過建議上限"
      : kcalStatus === "target"
        ? "符合建議區間"
        : "尚未達建議下限";

  const openBlankDiet = () => {
    const now = new Date();
    setEditingDietId(null);
    setDietDate(getLocalDateSlash(now));
    setDietTime(
      `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`
    );
    setDietMealType("早餐");
    setDietFoodName("");
    setDietBrand("");
    setDietGrams("");
    setDietKcal("");
    setDietSource("manual");
    setDietRawTag("");
    setDietNotes("");
    setShowDietModal(true);
  };

  const openEditDiet = (d: DietRecord) => {
    setEditingDietId(d.id);
    setDietDate(d.date);
    setDietTime(d.time);
    setDietMealType(d.mealType);
    setDietFoodName(d.foodName);
    setDietBrand(d.brand || "");
    setDietGrams(d.grams !== undefined && d.grams !== null ? String(d.grams) : "");
    setDietKcal(d.kcal !== undefined && d.kcal !== null ? String(d.kcal) : "");
    setDietSource(d.source);
    setDietRawTag(d.rawTag || "");
    setDietNotes(d.notes || "");
    setShowDietModal(true);
  };

  const handleDietDetected = (payload: ScannedDietPayload) => {
    const now = new Date();
    setDietScanMode(null);
    setEditingDietId(null);
    setDietDate(getLocalDateSlash(now));
    setDietTime(
      `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`
    );
    setDietMealType(payload.mealType || "晚餐");
    setDietFoodName(payload.foodName);
    setDietBrand(payload.brand || "");
    setDietGrams(
      payload.grams !== undefined && payload.grams !== null
        ? String(payload.grams)
        : ""
    );
    setDietKcal(
      payload.kcal !== undefined && payload.kcal !== null
        ? String(payload.kcal)
        : ""
    );
    setDietSource(payload.source);
    setDietRawTag(payload.rawTag);
    setDietNotes(payload.notes || "");
    setShowDietModal(true);
  };

  const handleSaveDiet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dietFoodName.trim()) return;
    const payload: Omit<DietRecord, "id" | "petId"> = {
      date: dietDate.trim()
        ? dietDate.trim().replaceAll("-", "/")
        : getLocalDateSlash(),
      time: dietTime.trim() || "08:00",
      mealType: dietMealType,
      foodName: dietFoodName.trim(),
      brand: dietBrand.trim() || undefined,
      grams:
        dietGrams.trim() !== ""
          ? Math.max(0, Number(dietGrams) || 0)
          : undefined,
      kcal:
        dietKcal.trim() !== ""
          ? Math.max(0, Number(dietKcal) || 0)
          : undefined,
      source: dietSource,
      rawTag: dietRawTag.trim() || undefined,
      notes: dietNotes.trim() || undefined,
    };
    if (editingDietId) {
      updateDietRecord({ ...payload, id: editingDietId, petId: activePet.id });
    } else {
      const newId = addDietRecord(payload);
      setNewlyAddedIds((prev) => [newId, ...prev]);
    }
    setShowDietModal(false);
  };

  // --- Health records state ---
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("全部");
  const [aiParsing, setAiParsing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showTextModal, setShowTextModal] = useState(false);
  const [rawText, setRawText] = useState("");
  const [showFormModal, setShowFormModal] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [showTip, setShowTip] = useState(false);
  const [newlyAddedIds, setNewlyAddedIds] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");

  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => getLocalDateYmd(today), [today]);
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const normalizeDateKey = (raw: string) => raw.replaceAll("/", "-").slice(0, 10);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const pad = (n: number) => String(n).padStart(2, "0");
    const cells: Array<{ day: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ day: null, dateKey: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        dateKey: `${calYear}-${pad(calMonth + 1)}-${pad(d)}`,
      });
    }
    return cells;
  }, [calYear, calMonth]);

  const handlePrevCalMonth = () => {
    if (calMonth === 0) {
      setCalYear((y) => y - 1);
      setCalMonth(11);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextCalMonth = () => {
    if (calMonth === 11) {
      setCalYear((y) => y + 1);
      setCalMonth(0);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const handleGoCalToday = () => {
    setCalYear(today.getFullYear());
    setCalMonth(today.getMonth());
    setSelectedDateKey(todayKey);
  };

  const [formState, setFormState] = useState<Omit<HealthRecord, "id" | "petId">>(() => ({
    date: getLocalDateSlash(),
    title: "",
    category: "健檢",
    hospital: "",
    diagnosis: "",
    medication: "無",
    nextFollowUp: "依醫囑追蹤",
    notes: "",
  }));

  // --- Expenses state ---
  const expenseFileInputRef = useRef<HTMLInputElement>(null);
  const expenseCameraInputRef = useRef<HTMLInputElement>(null);
  const [expenseCategoryFilter, setExpenseCategoryFilter] =
    useState<string>("全部");
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [showExpenseTextModal, setShowExpenseTextModal] = useState(false);
  const [rawExpenseText, setRawExpenseText] = useState("");
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);

  const [expDate, setExpDate] = useState(() => getLocalDateSlash());
  const [expCategory, setExpCategory] = useState<ExpenseCategory>("看診");
  const [expMerchant, setExpMerchant] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expItems, setExpItems] = useState<ExpenseLineItem[]>([]);
  const [expNotes, setExpNotes] = useState("");

  const [dietCategoryFilter, setDietCategoryFilter] = useState<"全部" | MealType>("全部");
  const [calShowCategoryList, setCalShowCategoryList] = useState(false);

  const allPetHealthRecords = useMemo(() => {
    return state.records
      .filter((r) => r.petId === activePet.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.records, activePet.id]);

  const petRecords = useMemo(() => {
    return allPetHealthRecords.filter((r) =>
      selectedCategory === "全部" ? true : r.category === selectedCategory
    );
  }, [allPetHealthRecords, selectedCategory]);

  const allPetExpenses = useMemo(() => {
    return (state.expenses ?? [])
      .filter((e) => e.petId === activePet.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.expenses, activePet.id]);

  const filteredExpenses = useMemo(() => {
    return allPetExpenses.filter((e) =>
      expenseCategoryFilter === "全部"
        ? true
        : e.category === expenseCategoryFilter
    );
  }, [allPetExpenses, expenseCategoryFilter]);

  const currentMonthPrefix = getLocalMonthSlash();

  const currentMonthExpenses = useMemo(() => {
    return allPetExpenses.filter((e) =>
      normalizeDateSlash(e.date).startsWith(currentMonthPrefix)
    );
  }, [allPetExpenses, currentMonthPrefix]);

  const monthTotal = useMemo(() => {
    return currentMonthExpenses.reduce(
      (acc, e) => acc + (Number(e.amount) || 0),
      0
    );
  }, [currentMonthExpenses]);

  const categoryTotals = useMemo(() => {
    const map: Partial<Record<ExpenseCategory, number>> = {};
    for (const e of currentMonthExpenses) {
      map[e.category] = (map[e.category] ?? 0) + (Number(e.amount) || 0);
    }
    return map;
  }, [currentMonthExpenses]);

  // --- Health record handlers ---
  const openBlankForm = () => {
    setEditingId(null);
    setFormError(null);
    setFormState({
      date: getLocalDateSlash(),
      title: "",
      category: "健檢",
      hospital: "",
      diagnosis: "",
      medication: "無",
      nextFollowUp: "依醫囑追蹤",
      notes: "",
    });
    setShowFormModal(true);
  };

  const openEditForm = (record: HealthRecord) => {
    setEditingId(record.id);
    setFormError(null);
    setFormState({
      date: record.date,
      title: record.title,
      category: record.category,
      hospital: record.hospital,
      diagnosis: record.diagnosis,
      medication: record.medication,
      nextFollowUp: record.nextFollowUp,
      notes: record.notes || "",
    });
    setShowFormModal(true);
  };

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.title.trim()) {
      setFormError("請輸入就診標題。");
      return;
    }
    const normalizedDate = formState.date.trim().replaceAll("-", "/");
    if (!isValidDateSlash(normalizedDate)) {
      setFormError("日期格式錯誤或無效，請輸入正確日期（例：2026/12/26）。");
      return;
    }
    setFormError(null);
    const nextRecord: Omit<HealthRecord, "id" | "petId"> = {
      ...formState,
      date: normalizedDate,
      title: formState.title.trim(),
      notes: formState.notes?.trim() || "",
    };
    if (editingId) {
      updateHealthRecord({
        ...nextRecord,
        id: editingId,
        petId: activePet.id,
      });
    } else {
      const newId = addHealthRecord(nextRecord);
      setNewlyAddedIds((prev) => [newId, ...prev]);
    }
    setShowFormModal(false);
  };

  const callParseApi = async (payload: {
    text?: string;
    fileBase64?: string;
    mimeType?: string;
  }) => {
    setAiParsing(true);
    setAiError(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (geminiApiKey) {
        headers["x-gemini-api-key"] = geminiApiKey;
      }
      const res = await fetch("/api/ai/parse-record", {
        method: "POST",
        headers,
        body: JSON.stringify({
          ...payload,
          petName: activePet.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "無法解析病歷內容");
      }
      setEditingId(null);
      setFormError(null);
      setFormState({
        date: data.date,
        title: data.title,
        category: data.category,
        hospital: data.hospital,
        diagnosis: data.diagnosis,
        medication: data.medication,
        nextFollowUp: data.nextFollowUp,
        notes: data.notes || "",
      });
      setShowTextModal(false);
      setShowFormModal(true);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "解析失敗");
    } finally {
      setAiParsing(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      void callParseApi({
        fileBase64: base64,
        mimeType: file.type || "image/jpeg",
      });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // --- Expense handlers ---
  const openBlankExpense = () => {
    setEditingExpenseId(null);
    setExpDate(getLocalDateSlash());
    setExpCategory("看診");
    setExpMerchant("");
    setExpAmount("");
    setExpItems([{ id: makeLineId(), name: "", amount: 0 }]);
    setExpNotes("");
    setShowExpenseModal(true);
  };

  const openEditExpense = (exp: ExpenseItem) => {
    setEditingExpenseId(exp.id);
    setExpDate(exp.date);
    setExpCategory(exp.category);
    setExpMerchant(exp.merchant);
    setExpAmount(String(exp.amount));
    setExpItems(exp.items.length > 0 ? exp.items : []);
    setExpNotes(exp.notes || "");
    setShowExpenseModal(true);
  };

  const callExpenseOcrApi = async (payload: {
    text?: string;
    fileBase64?: string;
    mimeType?: string;
  }) => {
    setOcrLoading(true);
    setOcrError(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (geminiApiKey) {
        headers["x-gemini-api-key"] = geminiApiKey;
      }
      const res = await fetch("/api/ai/parse-expense", {
        method: "POST",
        headers,
        body: JSON.stringify({
          ...payload,
          petName: activePet.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "收據 OCR 辨識失敗");
      }
      setEditingExpenseId(null);
      setExpDate(data.date || getLocalDateSlash());
      setExpCategory(data.category || "其他");
      setExpMerchant(data.merchant || "");
      setExpAmount(String(data.amount ?? 0));
      setExpItems(Array.isArray(data.items) ? data.items : []);
      setExpNotes(data.notes || "");
      setShowExpenseTextModal(false);
      setShowExpenseModal(true);
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : "OCR 辨識失敗");
    } finally {
      setOcrLoading(false);
    }
  };

  const handleExpenseFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      void callExpenseOcrApi({
        fileBase64: base64,
        mimeType: file.type || "image/jpeg",
      });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleAddLineItem = () => {
    setExpItems((prev) => [...prev, { id: makeLineId(), name: "", amount: 0 }]);
  };

  const handleUpdateLineItem = (
    id: string,
    field: "name" | "amount",
    value: string
  ) => {
    setExpItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              [field]:
                field === "amount"
                  ? Math.max(0, Number(value) || 0)
                  : value,
            }
          : item
      )
    );
  };

  const handleRemoveLineItem = (id: string) => {
    setExpItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSyncTotalFromItems = () => {
    const sum = expItems.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
    setExpAmount(String(sum));
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedItems = expItems.filter(
      (it) => it.name.trim() || it.amount > 0
    );
    const itemsSum = cleanedItems.reduce(
      (acc, it) => acc + (Number(it.amount) || 0),
      0
    );
    const trimmedExpAmount = expAmount.trim();
    const parsedAmount = Number(trimmedExpAmount);
    const finalAmount =
      trimmedExpAmount !== "" &&
      Number.isFinite(parsedAmount) &&
      parsedAmount >= 0
        ? Math.round(parsedAmount)
        : itemsSum;

    const payload: Omit<ExpenseItem, "id" | "petId"> = {
      date: expDate.trim()
        ? expDate.trim().replaceAll("-", "/")
        : getLocalDateSlash(),
      category: expCategory,
      merchant: expMerchant.trim() || `${expCategory}支出`,
      amount: finalAmount,
      items: cleanedItems.map((it) => ({
        ...it,
        name: it.name.trim() || "細項",
      })),
      notes: expNotes.trim(),
    };

    if (editingExpenseId) {
      updateExpense({ ...payload, id: editingExpenseId, petId: activePet.id });
    } else {
      const newId = addExpense(payload);
      setNewlyAddedIds((prev) => [newId, ...prev]);
    }
    setShowExpenseModal(false);
  };

  const summaryPlainText = useMemo(() => {
    const header = `【Poodle Life 就診摘要】\n毛孩：${activePet.name}（${activePet.breed} / ${activePet.ageYears} 歲 / ${activePet.weightKg} kg）\n過敏／體質備註：${activePet.allergies || "無"}\n`;
    const body = allPetHealthRecords
      .map(
        (r) =>
          `\n● ${r.date}｜${r.title} [${r.category}]\n  醫院：${r.hospital}\n  診斷：${r.diagnosis}\n  用藥：${r.medication}\n  下次追蹤：${r.nextFollowUp}${r.notes ? `\n  備註：${r.notes}` : ""}`
      )
      .join("\n");
    return `${header}${body || "\n（尚無就診紀錄）"}`;
  }, [activePet, allPetHealthRecords]);

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryPlainText);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="px-4 pt-3 pb-6">
      {/* Compact Page Sub-bar (global header is sticky in AppShell) */}
      <div className="no-print mb-2.5 flex items-center justify-between">
        <span className="text-xs font-bold text-[#6E4B2E]">
          {mainTab === "health"
            ? "健康紀錄管理"
            : mainTab === "diet"
              ? "飲食紀錄管理"
              : "支出紀錄管理"}
        </span>
        <button
          type="button"
          onClick={() => setShowTip((v) => !v)}
          aria-label="使用說明"
          className="inline-flex items-center gap-1 rounded-full border border-[#EFE3D4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#7A5D47] hover:bg-[#FAF3EA]"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          <span>使用說明</span>
        </button>
      </div>

      {/* Main Segmented Toggle: 健康紀錄 | 飲食紀錄 | 支出紀錄 */}
      <div className="no-print mb-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-[#EFE3D4] bg-[#FBF2E6] p-1.5">
        <button
          type="button"
          onClick={() => setMainTab("health")}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition ${
            mainTab === "health"
              ? "bg-[#9A633A] text-white shadow-xs"
              : "text-[#7A5D47] hover:bg-white/70"
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" />
          <span>健康紀錄</span>
        </button>
        <button
          type="button"
          onClick={() => setMainTab("diet")}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition ${
            mainTab === "diet"
              ? "bg-[#9A633A] text-white shadow-xs"
              : "text-[#7A5D47] hover:bg-white/70"
          }`}
        >
          <Utensils className="h-3.5 w-3.5" />
          <span>飲食紀錄</span>
        </button>
        <button
          type="button"
          onClick={() => setMainTab("expenses")}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition ${
            mainTab === "expenses"
              ? "bg-[#9A633A] text-white shadow-xs"
              : "text-[#7A5D47] hover:bg-white/70"
          }`}
        >
          <Wallet className="h-3.5 w-3.5" />
          <span>支出紀錄</span>
        </button>
      </div>

      {showTip && (
        <div className="no-print mb-3 rounded-2xl border border-[#EBD8C3] bg-[#FFF4E5] px-3.5 py-2.5 text-xs leading-relaxed text-[#6E4B2E]">
          {mainTab === "health"
            ? "你可以直接拍下動物醫院收據或檢驗報告，讓 Gemini AI 自動整理成結構化時間軸；看診前按下方「匯出就診摘要」即可一鍵複製或列印給獸醫看！"
            : mainTab === "diet"
              ? "支援「QR Code 掃描」與「NFC 感應讀取」飼料罐／碗旁標籤快速記錄每餐克數與熱量，也能手動新增與用日曆檢視。"
              : "在「支出紀錄」頁面可以手動輸入 8 大分類與消費細項，也能直接拍照／上傳發票與收據，由 AI OCR 自動辨識細項金額！"}
        </div>
      )}

      {/* ==================== TAB 1: HEALTH RECORDS ==================== */}
      {mainTab === "health" && (
        <>
          <section className="no-print mb-4 rounded-3xl border border-[#EFE3D4] bg-[#FBF2E6] p-4 shadow-xs">
            <div className="flex items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#EBD7BE] bg-white text-[#9A633A]">
                <FileText className="h-7 w-7" />
              </div>
              <div className="min-w-0 flex-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={aiParsing}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#9A633A] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#7F4E29] disabled:opacity-60"
                >
                  {aiParsing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span>
                    {aiParsing ? "AI 正在整理病歷..." : "上傳病歷 / 檢驗報告"}
                  </span>
                </button>
                <p className="mt-1.5 flex items-center justify-center gap-1 text-[11px] font-medium text-[#8B6242]">
                  <Sparkles className="h-3 w-3" />
                  <span>AI 自動整理病史（支援照片 / PDF）</span>
                </p>
              </div>
            </div>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setAiError(null);
                  setShowTextModal(true);
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E6D3BD] bg-white py-2 text-xs font-semibold text-[#6F4B2F] hover:bg-[#FFF9F2]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#9A633A]" />
                <span>貼上文字 AI 解析</span>
              </button>
              <button
                type="button"
                onClick={openBlankForm}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E6D3BD] bg-white py-2 text-xs font-semibold text-[#6F4B2F] hover:bg-[#FFF9F2]"
              >
                <Plus className="h-3.5 w-3.5 text-[#9A633A]" />
                <span>手動新增紀錄</span>
              </button>
            </div>

            {aiError && (
              <p className="mt-2.5 rounded-xl bg-[#FDECEA] px-3 py-2 text-xs text-[#9E352B]">
                {aiError}
              </p>
            )}
          </section>

          <div className="no-print mb-3 flex items-center gap-1.5 overflow-x-auto pb-1">
            {["全部", ...RECORD_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? "bg-[#9A633A] text-white"
                    : "border border-[#EADBC9] bg-white text-[#7A5D47] hover:bg-[#FAF3EA]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4.5 w-4.5 text-[#9A633A]" />
              <h2 className="text-[15px] font-bold text-[#4A2E1A]">
                {viewMode === "calendar"
                  ? "就診日曆檢視"
                  : "就診與健康時間軸"}
              </h2>
            </div>
            <div className="no-print flex items-center gap-1 rounded-xl border border-[#EFE3D4] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  viewMode === "list"
                    ? "bg-[#9A633A] text-white"
                    : "text-[#7A5D47] hover:bg-[#FAF3EA]"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>清單</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  viewMode === "calendar"
                    ? "bg-[#9A633A] text-white"
                    : "text-[#7A5D47] hover:bg-[#FAF3EA]"
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>日曆</span>
              </button>
            </div>
          </div>

          {viewMode === "calendar" && (
            <section className="no-print mb-3 rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
              <div className="mb-2.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handlePrevCalMonth}
                  aria-label="上個月"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EFE3D4] bg-[#FFFBF6] text-[#5C3A21]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span className="text-sm font-bold text-[#4A2E1A]">
                    {calYear} 年 {calMonth + 1} 月
                  </span>
                  <span className="rounded-full bg-[#FDF3F0] px-2 py-0.5 text-[10px] font-bold text-[#9E3D26]">
                    健康紀錄日曆
                  </span>
                  <button
                    type="button"
                    onClick={handleGoCalToday}
                    className="rounded-full border border-[#E5D3BE] bg-[#FFFBF6] px-2 py-0.5 text-[10px] font-bold text-[#8B5732]"
                  >
                    今天
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleNextCalMonth}
                  aria-label="下個月"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EFE3D4] bg-[#FFFBF6] text-[#5C3A21]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="mb-2.5 flex flex-wrap items-center gap-1.5 border-b border-[#F4ECE1] pb-2.5">
                {["全部", ...RECORD_CATEGORIES].map((cat) => {
                  const count =
                    cat === "全部"
                      ? allPetHealthRecords.length
                      : allPetHealthRecords.filter((r) => r.category === cat)
                          .length;
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={`cal-cat-${cat}`}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setCalShowCategoryList(true);
                      }}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                        active
                          ? "bg-[#9A633A] text-white shadow-2xs"
                          : "border border-[#EADBC9] bg-[#FFFBF6] text-[#7A5D47] hover:bg-[#FAF3EA]"
                      }`}
                    >
                      <span>{cat}</span>
                      <span
                        className={`rounded-full px-1 text-[9px] leading-tight ${
                          active
                            ? "bg-white/25 text-white"
                            : "bg-[#F2E5D5] text-[#8B5732]"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-bold text-[#8A705B]">
                {["日", "一", "二", "三", "四", "五", "六"].map((w) => (
                  <span key={w} className="py-0.5">
                    {w}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell, idx) => {
                  if (!cell.day || !cell.dateKey) {
                    return <div key={`hc-e-${idx}`} className="h-11" />;
                  }
                  const dayRecs = petRecords.filter(
                    (r) => normalizeDateKey(r.date) === cell.dateKey
                  );
                  const hasNewRec = dayRecs.some((r) =>
                    newlyAddedIds.includes(r.id)
                  );
                  const isSel = cell.dateKey === selectedDateKey;
                  const isToday = cell.dateKey === todayKey;
                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => {
                        setSelectedDateKey(cell.dateKey!);
                        setCalShowCategoryList(false);
                      }}
                      className={`flex h-11 flex-col items-center justify-center rounded-xl border text-xs font-semibold transition ${
                        isSel
                          ? "border-[#9A633A] bg-[#9A633A] text-white"
                          : isToday
                            ? "border-[#B67E52] bg-[#FAF0E3] text-[#5C3A21]"
                            : "border-transparent bg-[#FFFDF9] text-[#4A2E1A] hover:bg-[#FAF3EA]"
                      }`}
                    >
                      <span>{cell.day}</span>
                      {dayRecs.length > 0 && (
                        <div className="mt-0.5 flex items-center gap-0.5">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSel
                                ? "bg-white"
                                : hasNewRec
                                  ? "bg-[#D97706]"
                                  : "bg-[#B67E52]"
                            }`}
                          />
                          {dayRecs.length > 1 && (
                            <span
                              className={`text-[8px] font-bold leading-none ${
                                isSel ? "text-white" : "text-[#8B5732]"
                              }`}
                            >
                              {dayRecs.length}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#F4ECE1] pt-2 text-[11px] text-[#7A5D47]">
                {calShowCategoryList ? (
                  <>
                    <span>
                      分類篩選：<strong>{selectedCategory}</strong>（點日期看單日）
                    </span>
                    <span className="shrink-0 font-bold text-[#9A633A]">
                      共 {petRecords.length} 筆
                    </span>
                  </>
                ) : (
                  <>
                    <span>已選日期：{selectedDateKey.replaceAll("-", "/")}</span>
                    <span>
                      共{" "}
                      {
                        petRecords.filter(
                          (r) => normalizeDateKey(r.date) === selectedDateKey
                        ).length
                      }{" "}
                      筆紀錄
                    </span>
                  </>
                )}
              </div>
            </section>
          )}

          {(() => {
            const displayRecords =
              viewMode === "calendar" && !calShowCategoryList
                ? petRecords.filter(
                    (r) => normalizeDateKey(r.date) === selectedDateKey
                  )
                : petRecords;
            return (
              <section className="relative pl-5">
                <div className="absolute bottom-4 left-[7px] top-3 w-[2px] bg-[#E8D7C3]" />

                {displayRecords.length === 0 ? (
                  <div className="rounded-2xl border border-[#EFE3D4] bg-white p-5 text-center text-xs text-[#8A705B]">
                    {viewMode === "calendar" && !calShowCategoryList
                      ? `${selectedDateKey.replaceAll("-", "/")} 沒有健康紀錄。`
                      : viewMode === "calendar" && calShowCategoryList
                        ? `「${selectedCategory}」分類尚無健康紀錄。`
                        : "此分類尚無健康紀錄，點擊上方按鈕新增第一筆紀錄吧！"}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {displayRecords.map((rec) => {
                      const isNew = newlyAddedIds.includes(rec.id);
                      return (
                        <article
                          key={rec.id}
                          className={`relative rounded-2xl p-3.5 transition ${
                            isNew
                              ? "border-2 border-[#D9964E] bg-[#FFF4E0] shadow-sm"
                              : "border border-[#EFE3D4] bg-white shadow-xs"
                          }`}
                        >
                          <span
                            className={`absolute -left-[18px] top-5 h-3 w-3 rounded-full border-2 border-[#FFFBF6] ${
                              isNew ? "bg-[#D97706]" : "bg-[#B67E52]"
                            }`}
                          />

                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#4A2E1A]">
                              {isNew && (
                                <span className="rounded-full bg-[#D97706] px-2 py-0.5 text-[10px] font-bold text-white">
                                  NEW 新增
                                </span>
                              )}
                              <span>{rec.date}</span>
                              <span className="text-[#B8A18D]">|</span>
                              <span>{rec.title}</span>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getCategoryBadge(
                                rec.category
                              )}`}
                            >
                              {rec.category}
                            </span>
                          </div>

                    <div className="mt-2.5 space-y-1.5 text-xs text-[#5C4432]">
                      <p className="flex items-start gap-2">
                        <Hospital className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A633A]" />
                        <span>
                          <strong className="font-semibold">醫院：</strong>
                          {rec.hospital}
                        </span>
                      </p>
                      <p className="flex items-start gap-2">
                        <Stethoscope className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A633A]" />
                        <span>
                          <strong className="font-semibold">診斷：</strong>
                          {rec.diagnosis}
                        </span>
                      </p>
                      <p className="flex items-start gap-2">
                        <Pill className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A633A]" />
                        <span>
                          <strong className="font-semibold">用藥：</strong>
                          {rec.medication}
                        </span>
                      </p>
                      <p className="flex items-start gap-2">
                        <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A633A]" />
                        <span>
                          <strong className="font-semibold">下次追蹤：</strong>
                          {rec.nextFollowUp}
                        </span>
                      </p>
                      {rec.notes && (
                        <p className="flex items-start gap-2">
                          <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A633A]" />
                          <span>
                            <strong className="font-semibold">備註：</strong>
                            {rec.notes}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="no-print mt-2.5 flex items-center justify-end gap-2 border-t border-[#F6ECE0] pt-2">
                      <button
                        type="button"
                        onClick={() => openEditForm(rec)}
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#8B5732] hover:underline"
                      >
                        <span>編輯內容</span>
                        <ChevronRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteHealthRecord(rec.id)}
                        aria-label="刪除紀錄"
                        className="rounded-lg p-1 text-[#B08A72] hover:bg-[#FDECEA] hover:text-[#B43C31]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })()}

          <div className="no-print mt-5">
            <button
              type="button"
              onClick={() => setShowSummaryModal(true)}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-[#CFAF8B] bg-white py-3 text-sm font-bold text-[#6E4423] shadow-xs transition hover:bg-[#FAF3EA]"
            >
              <FileText className="h-4.5 w-4.5" />
              <span>匯出就診摘要</span>
            </button>
          </div>
        </>
      )}

      {/* ==================== TAB 2: EXPENSES ==================== */}
      {mainTab === "expenses" && (
        <div className="space-y-4">
          {/* Monthly Summary Card */}
          <section className="rounded-3xl border border-[#EFE3D4] bg-gradient-to-br from-[#FFFDF9] to-[#F9EFE0] p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#8A705B]">
                  {currentMonthPrefix} {activePet.name} 支出總計
                </p>
                <p className="mt-0.5 text-2xl font-bold text-[#4A2E1A]">
                  NT$ {monthTotal.toLocaleString("zh-TW")}
                </p>
              </div>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F2DFC6] text-[#8B5732]">
                <Wallet className="h-5 w-5" />
              </span>
            </div>

            {Object.keys(categoryTotals).length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {EXPENSE_CATEGORIES.filter((c) => categoryTotals[c]).map((c) => (
                  <span
                    key={c}
                    className="rounded-full border border-[#EBD8C3] bg-white/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#6E4924]"
                  >
                    {c} ${(categoryTotals[c] ?? 0).toLocaleString("zh-TW")}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* OCR Receipt Upload & Manual Add Card */}
          <section className="rounded-3xl border border-[#EFE3D4] bg-[#FBF2E6] p-4 shadow-xs">
            <input
              ref={expenseCameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleExpenseFileUpload}
              className="hidden"
            />
            <input
              ref={expenseFileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={handleExpenseFileUpload}
              className="hidden"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={ocrLoading}
                onClick={() => expenseCameraInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#9A633A] px-3 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#7F4E29] disabled:opacity-60"
              >
                {ocrLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
                <span>{ocrLoading ? "辨識中..." : "拍照 OCR 辨識"}</span>
              </button>

              <button
                type="button"
                disabled={ocrLoading}
                onClick={() => expenseFileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-[#D8C1A8] bg-white px-3 py-2.5 text-xs font-bold text-[#6E4423] hover:bg-[#FFF9F2] disabled:opacity-60"
              >
                <Upload className="h-4 w-4 text-[#9A633A]" />
                <span>相簿 / PDF 上傳</span>
              </button>
            </div>

            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setOcrError(null);
                  setShowExpenseTextModal(true);
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E6D3BD] bg-white py-2 text-xs font-semibold text-[#6F4B2F] hover:bg-[#FFF9F2]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#9A633A]" />
                <span>貼上明細 AI 解析</span>
              </button>
              <button
                type="button"
                onClick={openBlankExpense}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E6D3BD] bg-white py-2 text-xs font-semibold text-[#6F4B2F] hover:bg-[#FFF9F2]"
              >
                <Plus className="h-3.5 w-3.5 text-[#9A633A]" />
                <span>手動新增支出</span>
              </button>
            </div>

            {ocrError && (
              <p className="mt-2.5 rounded-xl bg-[#FDECEA] px-3 py-2 text-xs text-[#9E352B]">
                {ocrError}
              </p>
            )}
          </section>

          {/* 8 Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {["全部", ...EXPENSE_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setExpenseCategoryFilter(cat)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  expenseCategoryFilter === cat
                    ? "bg-[#9A633A] text-white"
                    : "border border-[#EADBC9] bg-white text-[#7A5D47] hover:bg-[#FAF3EA]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Expense View Switcher: List | Calendar */}
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#4A2E1A]">
              {viewMode === "calendar"
                ? `${selectedDateKey.replaceAll("-", "/")} 支出`
                : "支出明細列表"}
            </h2>
            <div className="flex items-center gap-1 rounded-xl border border-[#EFE3D4] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  viewMode === "list"
                    ? "bg-[#9A633A] text-white"
                    : "text-[#7A5D47] hover:bg-[#FAF3EA]"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>清單</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  viewMode === "calendar"
                    ? "bg-[#9A633A] text-white"
                    : "text-[#7A5D47] hover:bg-[#FAF3EA]"
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>日曆</span>
              </button>
            </div>
          </div>

          {viewMode === "calendar" && (
            <section className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
              <div className="mb-2.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handlePrevCalMonth}
                  aria-label="上個月"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EFE3D4] bg-[#FFFBF6] text-[#5C3A21]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span className="text-sm font-bold text-[#4A2E1A]">
                    {calYear} 年 {calMonth + 1} 月
                  </span>
                  <span className="rounded-full bg-[#F5E6D3] px-2 py-0.5 text-[10px] font-bold text-[#7A4B28]">
                    支出記帳日曆
                  </span>
                  <button
                    type="button"
                    onClick={handleGoCalToday}
                    className="rounded-full border border-[#E5D3BE] bg-[#FFFBF6] px-2 py-0.5 text-[10px] font-bold text-[#8B5732]"
                  >
                    今天
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleNextCalMonth}
                  aria-label="下個月"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EFE3D4] bg-[#FFFBF6] text-[#5C3A21]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-bold text-[#8A705B]">
                {["日", "一", "二", "三", "四", "五", "六"].map((w) => (
                  <span key={w} className="py-0.5">
                    {w}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell, idx) => {
                  if (!cell.day || !cell.dateKey) {
                    return <div key={`ec-e-${idx}`} className="h-12" />;
                  }
                  const dayExps = filteredExpenses.filter(
                    (e) => normalizeDateKey(e.date) === cell.dateKey
                  );
                  const daySum = dayExps.reduce(
                    (acc, e) => acc + (Number(e.amount) || 0),
                    0
                  );
                  const hasNewExp = dayExps.some((e) =>
                    newlyAddedIds.includes(e.id)
                  );
                  const isSel = cell.dateKey === selectedDateKey;
                  const isToday = cell.dateKey === todayKey;
                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => setSelectedDateKey(cell.dateKey!)}
                      className={`flex h-12 flex-col items-center justify-center rounded-xl border text-xs font-semibold transition ${
                        isSel
                          ? "border-[#9A633A] bg-[#9A633A] text-white"
                          : isToday
                            ? "border-[#B67E52] bg-[#FAF0E3] text-[#5C3A21]"
                            : "border-transparent bg-[#FFFDF9] text-[#4A2E1A] hover:bg-[#FAF3EA]"
                      }`}
                    >
                      <span>{cell.day}</span>
                      {daySum > 0 && (
                        <span
                          className={`mt-0.5 text-[9px] font-bold leading-none ${
                            isSel
                              ? "text-[#FFE2A8]"
                              : hasNewExp
                                ? "text-[#D97706]"
                                : "text-[#9A633A]"
                          }`}
                        >
                          ${daySum > 999 ? `${(daySum / 1000).toFixed(1)}k` : daySum}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Expenses List */}
          {(() => {
            const displayExpenses =
              viewMode === "calendar"
                ? filteredExpenses.filter(
                    (e) => normalizeDateKey(e.date) === selectedDateKey
                  )
                : filteredExpenses;
            return (
              <section className="space-y-3">
                {displayExpenses.length === 0 ? (
                  <div className="rounded-2xl border border-[#EFE3D4] bg-white p-5 text-center text-xs text-[#8A705B]">
                    {viewMode === "calendar"
                      ? `${selectedDateKey.replaceAll("-", "/")} 沒有支出紀錄。`
                      : "此分類尚無支出紀錄，點擊上方「拍照 OCR 辨識」或「手動新增支出」開始記帳吧！"}
                  </div>
                ) : (
                  displayExpenses.map((exp) => {
                    const isNew = newlyAddedIds.includes(exp.id);
                    return (
                      <article
                        key={exp.id}
                        className={`rounded-2xl p-3.5 transition ${
                          isNew
                            ? "border-2 border-[#D9964E] bg-[#FFF4E0] shadow-sm"
                            : "border border-[#EFE3D4] bg-white shadow-xs"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isNew && (
                                <span className="rounded-full bg-[#D97706] px-2 py-0.5 text-[10px] font-bold text-white">
                                  NEW 新增
                                </span>
                              )}
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${getExpenseBadge(
                                  exp.category
                                )}`}
                              >
                                {exp.category}
                              </span>
                              <span className="text-[11px] font-medium text-[#8A705B]">
                                {exp.date}
                              </span>
                            </div>
                            <h3 className="mt-1 truncate text-sm font-bold text-[#4A2E1A]">
                              {exp.merchant}
                            </h3>
                          </div>
                          <p className="shrink-0 text-base font-bold text-[#9A633A]">
                            NT$ {Number(exp.amount).toLocaleString("zh-TW")}
                          </p>
                        </div>

                  {exp.items && exp.items.length > 0 && (
                    <div className="mt-2.5 space-y-1 rounded-xl border border-[#F4EAE0] bg-[#FFFBF6] px-3 py-2">
                      {exp.items.map((it) => (
                        <div
                          key={it.id}
                          className="flex items-center justify-between text-xs text-[#5C4432]"
                        >
                          <span className="truncate pr-2">{it.name}</span>
                          <span className="shrink-0 font-semibold text-[#6E4924]">
                            ${Number(it.amount).toLocaleString("zh-TW")}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {exp.notes && (
                    <p className="mt-2 text-[11px] text-[#7D634F]">
                      備註：{exp.notes}
                    </p>
                  )}

                  <div className="mt-2.5 flex items-center justify-end gap-2 border-t border-[#F6ECE0] pt-2">
                    <button
                      type="button"
                      onClick={() => openEditExpense(exp)}
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#8B5732] hover:underline"
                    >
                      <span>編輯細項</span>
                      <ChevronRight className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteExpense(exp.id)}
                      aria-label="刪除支出"
                      className="rounded-lg p-1 text-[#B08A72] hover:bg-[#FDECEA] hover:text-[#B43C31]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                      </article>
                    );
                  })
                )}
              </section>
            );
          })()}
        </div>
      )}

      {/* ==================== TAB 2: DIET RECORDS (QR Code / NFC) ==================== */}
      {mainTab === "diet" && (
        <div className="space-y-4">
          {/* Daily kcal Summary */}
          <section className="rounded-3xl border border-[#EFE3D4] bg-gradient-to-br from-[#FFFDF9] to-[#F9EFE0] p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#8A705B]">
                  今日飲食攝取（{todayDietSlash}）
                </p>
                <p className="mt-0.5 flex items-baseline gap-2 text-2xl font-bold text-[#4A2E1A]">
                  <span>{todayDietTotals.kcal} kcal</span>
                  <span className="text-xs font-semibold text-[#8A705B]">
                    / 建議 {lifeStage.kcalRange}
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-[#7D634F]">
                  共 {todayDietTotals.count} 筆紀錄・約 {todayDietTotals.grams} g
                </p>
              </div>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F2DFC6] text-[#8B5732]">
                <Flame className="h-5 w-5" />
              </span>
            </div>

            {kcalTarget.max > 0 && (
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-[11px] font-semibold">
                  <span className={kcalTextColor}>{kcalStatusLabel}</span>
                  <span className="text-[#7D634F]">{kcalPct}%</span>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFE3D4]"
                  role="progressbar"
                  aria-label="今日熱量攝取進度"
                  aria-valuenow={todayDietTotals.kcal}
                  aria-valuemin={0}
                  aria-valuemax={kcalTarget.max}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${kcalBarColor}`}
                    style={{ width: `${kcalPct}%` }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* QR Code / NFC / Manual Add Actions */}
          <section className="rounded-3xl border border-[#EFE3D4] bg-[#FBF2E6] p-4 shadow-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDietScanMode("qrcode")}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#9A633A] px-3 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#7F4E29]"
              >
                <QrCode className="h-4 w-4" />
                <span>掃描 QR Code</span>
              </button>
              <button
                type="button"
                onClick={() => setDietScanMode("nfc")}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#497B60] px-3 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#3A654E]"
              >
                <Radio className="h-4 w-4" />
                <span>NFC 感應讀取</span>
              </button>
            </div>
            <button
              type="button"
              onClick={openBlankDiet}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E6D3BD] bg-white py-2 text-xs font-bold text-[#6F4B2F] hover:bg-[#FFF9F2]"
            >
              <Plus className="h-3.5 w-3.5 text-[#9A633A]" />
              <span>手動新增飲食紀錄</span>
            </button>
          </section>

          {/* Diet Meal-Type Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(["全部", ...MEAL_TYPES] as const).map((mt) => {
              const count =
                mt === "全部"
                  ? petDietRecords.length
                  : petDietRecords.filter((d) => d.mealType === mt).length;
              const active = dietCategoryFilter === mt;
              return (
                <button
                  key={`diet-cat-${mt}`}
                  type="button"
                  onClick={() => setDietCategoryFilter(mt)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-[#9A633A] text-white"
                      : "border border-[#EADBC9] bg-white text-[#7A5D47] hover:bg-[#FAF3EA]"
                  }`}
                >
                  <span>{mt}</span>
                  <span
                    className={`rounded-full px-1 text-[9px] leading-tight ${
                      active
                        ? "bg-white/25 text-white"
                        : "bg-[#F2E5D5] text-[#8B5732]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Diet View Switcher */}
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#4A2E1A]">
              {viewMode === "calendar"
                ? `${selectedDateKey.replaceAll("-", "/")} 飲食`
                : "飲食紀錄清單"}
            </h2>
            <div className="flex items-center gap-1 rounded-xl border border-[#EFE3D4] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  viewMode === "list"
                    ? "bg-[#9A633A] text-white"
                    : "text-[#7A5D47] hover:bg-[#FAF3EA]"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>清單</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  viewMode === "calendar"
                    ? "bg-[#9A633A] text-white"
                    : "text-[#7A5D47] hover:bg-[#FAF3EA]"
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>日曆</span>
              </button>
            </div>
          </div>

          {viewMode === "calendar" && (
            <section className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
              <div className="mb-2.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handlePrevCalMonth}
                  aria-label="上個月"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EFE3D4] bg-[#FFFBF6] text-[#5C3A21]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span className="text-sm font-bold text-[#4A2E1A]">
                    {calYear} 年 {calMonth + 1} 月
                  </span>
                  <span className="rounded-full bg-[#EAF4EE] px-2 py-0.5 text-[10px] font-bold text-[#2E5341]">
                    飲食紀錄日曆
                  </span>
                  <button
                    type="button"
                    onClick={handleGoCalToday}
                    className="rounded-full border border-[#E5D3BE] bg-[#FFFBF6] px-2 py-0.5 text-[10px] font-bold text-[#8B5732]"
                  >
                    今天
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleNextCalMonth}
                  aria-label="下個月"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EFE3D4] bg-[#FFFBF6] text-[#5C3A21]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-bold text-[#8A705B]">
                {["日", "一", "二", "三", "四", "五", "六"].map((w) => (
                  <span key={w} className="py-0.5">
                    {w}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell, idx) => {
                  if (!cell.day || !cell.dateKey) {
                    return <div key={`dc-e-${idx}`} className="h-12" />;
                  }
                  const dayDiets = petDietRecords
                    .filter((d) =>
                      dietCategoryFilter === "全部"
                        ? true
                        : d.mealType === dietCategoryFilter
                    )
                    .filter((d) => normalizeDateKey(d.date) === cell.dateKey);
                  const dayKcal = dayDiets.reduce(
                    (acc, d) => acc + (Number(d.kcal) || 0),
                    0
                  );
                  const hasNewDiet = dayDiets.some((d) =>
                    newlyAddedIds.includes(d.id)
                  );
                  const isSel = cell.dateKey === selectedDateKey;
                  const isToday = cell.dateKey === todayKey;
                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => setSelectedDateKey(cell.dateKey!)}
                      className={`flex h-12 flex-col items-center justify-center rounded-xl border text-xs font-semibold transition ${
                        isSel
                          ? "border-[#9A633A] bg-[#9A633A] text-white"
                          : isToday
                            ? "border-[#B67E52] bg-[#FAF0E3] text-[#5C3A21]"
                            : "border-transparent bg-[#FFFDF9] text-[#4A2E1A] hover:bg-[#FAF3EA]"
                      }`}
                    >
                      <span>{cell.day}</span>
                      {dayDiets.length > 0 && (
                        <span
                          className={`mt-0.5 text-[9px] font-bold leading-none ${
                            isSel
                              ? "text-[#FFE2A8]"
                              : hasNewDiet
                                ? "text-[#D97706]"
                                : "text-[#497B60]"
                          }`}
                        >
                          {dayKcal > 0 ? `${dayKcal}k` : `${dayDiets.length}筆`}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {(() => {
            const filteredDiets = petDietRecords.filter((d) =>
              dietCategoryFilter === "全部"
                ? true
                : d.mealType === dietCategoryFilter
            );
            const displayDiets =
              viewMode === "calendar"
                ? filteredDiets.filter(
                    (d) => normalizeDateKey(d.date) === selectedDateKey
                  )
                : filteredDiets;
            return (
              <section className="space-y-3">
                {displayDiets.length === 0 ? (
                  <div className="rounded-2xl border border-[#EFE3D4] bg-white p-5 text-center text-xs text-[#8A705B]">
                    {viewMode === "calendar"
                      ? `${selectedDateKey.replaceAll("-", "/")} 沒有飲食紀錄。`
                      : "尚無飲食紀錄，點擊上方 QR Code、NFC 或手動新增開始記錄吧！"}
                  </div>
                ) : (
                  displayDiets.map((d) => {
                    const isNew = newlyAddedIds.includes(d.id);
                    const sourceMeta =
                      d.source === "qrcode"
                        ? {
                            label: "QR Code",
                            cls: "bg-[#E8F2F3] text-[#355256]",
                          }
                        : d.source === "nfc"
                          ? {
                              label: "NFC 感應",
                              cls: "bg-[#EAF4EE] text-[#2E5341]",
                            }
                          : {
                              label: "手動輸入",
                              cls: "bg-[#F6EFE8] text-[#6B4E37]",
                            };
                    return (
                      <article
                        key={d.id}
                        className={`rounded-2xl p-3.5 transition ${
                          isNew
                            ? "border-2 border-[#D9964E] bg-[#FFF4E0] shadow-sm"
                            : "border border-[#EFE3D4] bg-white shadow-xs"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isNew && (
                                <span className="rounded-full bg-[#D97706] px-2 py-0.5 text-[10px] font-bold text-white">
                                  NEW 新增
                                </span>
                              )}
                              <span className="rounded-full bg-[#9A633A] px-2 py-0.5 text-[10px] font-bold text-white">
                                {d.mealType}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${sourceMeta.cls}`}
                              >
                                {sourceMeta.label}
                              </span>
                              <span className="text-[11px] text-[#8A705B]">
                                {d.date} {d.time}
                              </span>
                            </div>
                            <h3 className="mt-1 text-sm font-bold text-[#4A2E1A]">
                              {d.foodName}
                            </h3>
                            {d.brand && (
                              <p className="text-[11px] text-[#7D634F]">
                                品牌：{d.brand}
                              </p>
                            )}
                          </div>
                          <div className="shrink-0 text-right">
                            {d.kcal !== undefined && (
                              <p className="text-sm font-bold text-[#9A633A]">
                                {d.kcal} kcal
                              </p>
                            )}
                            {d.grams !== undefined && (
                              <p className="text-[11px] text-[#8A705B]">
                                {d.grams} g
                              </p>
                            )}
                          </div>
                        </div>

                        {d.notes && (
                          <p className="mt-1.5 text-[11px] text-[#7D634F]">
                            備註：{d.notes}
                          </p>
                        )}

                        <div className="mt-2.5 flex items-center justify-end gap-2 border-t border-[#F6ECE0] pt-2">
                          <button
                            type="button"
                            onClick={() => openEditDiet(d)}
                            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#8B5732] hover:underline"
                          >
                            <span>編輯</span>
                            <ChevronRight className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteDietRecord(d.id)}
                            aria-label="刪除飲食紀錄"
                            className="rounded-lg p-1 text-[#B08A72] hover:bg-[#FDECEA] hover:text-[#B43C31]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
              </section>
            );
          })()}
        </div>
      )}

      {/* ==================== MODALS ==================== */}

      {/* QR Code / NFC Diet Scanner Modal */}
      <DietScannerModal
        mode={dietScanMode}
        onClose={() => setDietScanMode(null)}
        onDetected={handleDietDetected}
      />

      {/* Create/Edit Diet Record Modal */}
      {showDietModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveDiet}
            className="max-h-[90vh] w-full max-w-[395px] overflow-y-auto rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#4A2E1A]">
                {editingDietId ? "編輯飲食紀錄" : "確認並儲存飲食紀錄"}
              </h3>
              <button
                type="button"
                onClick={() => setShowDietModal(false)}
                className="rounded-full p-1 text-[#8A705B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {MEAL_TYPES.map((mt) => (
                  <button
                    key={mt}
                    type="button"
                    onClick={() => setDietMealType(mt)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      dietMealType === mt
                        ? "bg-[#9A633A] text-white"
                        : "border border-[#E5D4C1] bg-white text-[#6B4E37]"
                    }`}
                  >
                    {mt}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    日期
                  </label>
                  <input
                    value={dietDate}
                    onChange={(e) => setDietDate(e.target.value)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-xs outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    時間
                  </label>
                  <input
                    type="time"
                    value={dietTime}
                    onChange={(e) => setDietTime(e.target.value)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-xs outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  食物／飼料名稱
                </label>
                <input
                  value={dietFoodName}
                  onChange={(e) => setDietFoodName(e.target.value)}
                  placeholder="例：低敏魚肉小型犬配方"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  品牌（選填）
                </label>
                <input
                  value={dietBrand}
                  onChange={(e) => setDietBrand(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-xs outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    份量（克 g）
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={dietGrams}
                    onChange={(e) => setDietGrams(e.target.value)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    熱量（kcal）
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={dietKcal}
                    onChange={(e) => setDietKcal(e.target.value)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-xs outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  備註（選填）
                </label>
                <input
                  value={dietNotes}
                  onChange={(e) => setDietNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-xs outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDietModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#7D634F]"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#9A633A] px-5 py-2 text-xs font-bold text-white"
              >
                儲存飲食
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Paste Text AI Parse Modal (Health Record) */}
      {showTextModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-[390px] rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#4A2E1A]">
                貼上病歷 / 檢驗文字由 AI 整理
              </h3>
              <button
                type="button"
                onClick={() => setShowTextModal(false)}
                className="rounded-full p-1 text-[#8A705B] hover:bg-[#F3E7D8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="例如：2026/12/10 幸福動物醫院，因為偶爾軟便看診，醫生開了益生菌與腸胃藥5天，建議兩週後回診..."
              className="w-full rounded-2xl border border-[#E5D4C1] bg-white p-3 text-sm outline-none focus:border-[#9A633A]"
            />
            {aiError && (
              <p
                role="alert"
                className="mt-2.5 rounded-xl bg-[#FDECEA] px-3 py-2 text-xs text-[#9E352B]"
              >
                {aiError}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTextModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#7D634F]"
              >
                取消
              </button>
              <button
                type="button"
                disabled={aiParsing || !rawText.trim()}
                onClick={() => callParseApi({ text: rawText })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#9A633A] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {aiParsing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>AI 自動填入</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Health Record Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveRecord}
            className="max-h-[88vh] w-full max-w-[400px] overflow-y-auto rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#4A2E1A]">
                {editingId ? "編輯健康紀錄" : "確認並儲存健康紀錄"}
              </h3>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="rounded-full p-1 text-[#8A705B] hover:bg-[#F3E7D8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    就診日期
                  </label>
                  <input
                    value={formState.date}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, date: e.target.value }))
                    }
                    placeholder="2026/12/19"
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    分類標籤
                  </label>
                  <select
                    value={formState.category}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        category: e.target.value as RecordCategory,
                      }))
                    }
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                  >
                    {RECORD_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  就診標題
                </label>
                <input
                  value={formState.title}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, title: e.target.value }))
                  }
                  placeholder="例如：年度健檢、腸胃道追蹤"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  動物醫院
                </label>
                <input
                  value={formState.hospital}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, hospital: e.target.value }))
                  }
                  placeholder="例如：幸福動物醫院"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  診斷重點
                </label>
                <textarea
                  rows={2}
                  value={formState.diagnosis}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, diagnosis: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  用藥／保健品
                </label>
                <input
                  value={formState.medication}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, medication: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  下次追蹤
                </label>
                <input
                  value={formState.nextFollowUp}
                  onChange={(e) =>
                    setFormState((s) => ({
                      ...s,
                      nextFollowUp: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  備註（選填）
                </label>
                <textarea
                  rows={2}
                  value={formState.notes || ""}
                  onChange={(e) =>
                    setFormState((s) => ({
                      ...s,
                      notes: e.target.value,
                    }))
                  }
                  placeholder="例如：精神食慾正常、需觀察排便狀況"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                />
              </div>
            </div>

            {formError && (
              <p
                role="alert"
                className="mt-3 rounded-xl bg-[#FDECEA] px-3 py-2 text-xs text-[#9E352B]"
              >
                {formError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#7D634F]"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#9A633A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#7F4E29]"
              >
                儲存紀錄
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Paste Expense Text OCR Modal */}
      {showExpenseTextModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-[390px] rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#4A2E1A]">
                貼上收據明細由 AI OCR 整理
              </h3>
              <button
                type="button"
                onClick={() => setShowExpenseTextModal(false)}
                className="rounded-full p-1 text-[#8A705B] hover:bg-[#F3E7D8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={5}
              value={rawExpenseText}
              onChange={(e) => setRawExpenseText(e.target.value)}
              placeholder="例如：2026/12/18 樂活動物醫院 掛號費300 血檢1200 心絲蟲藥450 合計1950"
              className="w-full rounded-2xl border border-[#E5D4C1] bg-white p-3 text-sm outline-none focus:border-[#9A633A]"
            />
            {ocrError && (
              <p
                role="alert"
                className="mt-2.5 rounded-xl bg-[#FDECEA] px-3 py-2 text-xs text-[#9E352B]"
              >
                {ocrError}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowExpenseTextModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#7D634F]"
              >
                取消
              </button>
              <button
                type="button"
                disabled={ocrLoading || !rawExpenseText.trim()}
                onClick={() => callExpenseOcrApi({ text: rawExpenseText })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#9A633A] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {ocrLoading && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>AI 自動填入</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Expense Modal */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveExpense}
            className="max-h-[90vh] w-full max-w-[400px] overflow-y-auto rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#4A2E1A]">
                {editingExpenseId ? "編輯支出與細項" : "新增支出紀錄"}
              </h3>
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                className="rounded-full p-1 text-[#8A705B] hover:bg-[#F3E7D8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1.5 block font-semibold text-[#7A5D47]">
                  支出分類
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setExpCategory(cat)}
                      className={`rounded-xl border py-1.5 text-[11px] font-bold transition ${
                        expCategory === cat
                          ? "border-[#9A633A] bg-[#9A633A] text-white"
                          : "border-[#E5D4C1] bg-white text-[#6B4E37]"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    日期
                  </label>
                  <input
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    placeholder="2026/12/19"
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    總金額（NT$）
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="自動加總或手動填"
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  店家／醫院名稱
                </label>
                <input
                  value={expMerchant}
                  onChange={(e) => setExpMerchant(e.target.value)}
                  placeholder="例如：幸福動物醫院、毛孩寵物店"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A633A]"
                />
              </div>

              {/* Line Items */}
              <div className="rounded-2xl border border-[#EFE3D4] bg-white p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-bold text-[#6E4924]">支出細項</span>
                  <div className="flex items-center gap-2">
                    {expItems.length > 0 && (
                      <button
                        type="button"
                        onClick={handleSyncTotalFromItems}
                        className="text-[10px] font-semibold text-[#497B60] hover:underline"
                      >
                        依細項加總
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddLineItem}
                      className="inline-flex items-center gap-0.5 rounded-lg bg-[#FAF3EA] px-2 py-0.5 text-[10px] font-bold text-[#8B5732]"
                    >
                      <Plus className="h-3 w-3" />
                      <span>新增細項</span>
                    </button>
                  </div>
                </div>

                {expItems.length === 0 ? (
                  <p className="text-[11px] text-[#8A705B]">
                    尚未新增細項，可點「新增細項」逐筆記錄。
                  </p>
                ) : (
                  <div className="space-y-2">
                    {expItems.map((item) => (
                      <div key={item.id} className="flex items-center gap-1.5">
                        <input
                          value={item.name}
                          onChange={(e) =>
                            handleUpdateLineItem(
                              item.id,
                              "name",
                              e.target.value
                            )
                          }
                          placeholder="品項名稱"
                          className="min-w-0 flex-1 rounded-lg border border-[#E5D4C1] px-2.5 py-1.5 text-xs outline-none focus:border-[#9A633A]"
                        />
                        <input
                          type="number"
                          min="0"
                          value={item.amount}
                          onChange={(e) =>
                            handleUpdateLineItem(
                              item.id,
                              "amount",
                              e.target.value
                            )
                          }
                          placeholder="金額"
                          className="w-20 rounded-lg border border-[#E5D4C1] px-2 py-1.5 text-xs outline-none focus:border-[#9A633A]"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveLineItem(item.id)}
                          aria-label="移除細項"
                          className="rounded-lg p-1 text-[#B08A72] hover:bg-[#FDECEA] hover:text-[#B43C31]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  備註（選填）
                </label>
                <input
                  value={expNotes}
                  onChange={(e) => setExpNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-xs outline-none focus:border-[#9A633A]"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#7D634F]"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#9A633A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#7F4E29]"
              >
                儲存支出
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Export Summary Modal */}
      {showSummaryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="max-h-[88vh] w-full max-w-[400px] overflow-y-auto rounded-3xl border border-[#EFE3D4] bg-white p-5 shadow-xl">
            <div className="no-print mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#4A2E1A]">
                就診摘要（看診前提供給獸醫）
              </h3>
              <button
                type="button"
                onClick={() => setShowSummaryModal(false)}
                className="rounded-full p-1 text-[#8A705B] hover:bg-[#F3E7D8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <pre className="whitespace-pre-wrap rounded-2xl border border-[#EFE3D4] bg-[#FFFBF6] p-3.5 font-sans text-xs leading-relaxed text-[#4A2E1A]">
              {summaryPlainText}
            </pre>

            <div className="no-print mt-4 flex gap-2">
              <button
                type="button"
                onClick={handleCopySummary}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#9A633A] py-2.5 text-xs font-semibold text-white hover:bg-[#7F4E29]"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{copiedSummary ? "已複製！" : "複製文字"}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D8C1A8] bg-white py-2.5 text-xs font-semibold text-[#6E4423] hover:bg-[#FAF3EA]"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>列印 / 存 PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RecordsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-sm text-[#8A705B]">
          載入紀錄中...
        </div>
      }
    >
      <RecordsContent />
    </Suspense>
  );
}
