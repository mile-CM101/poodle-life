"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { DEFAULT_APP_STATE } from "@/lib/defaultData";
import { APP_THEMES, DEFAULT_THEME_ID, ThemeId } from "@/lib/themes";
import {
  AdvanceCareNote,
  AppState,
  CommunityGroup,
  DietRecord,
  ExpenseItem,
  FavoriteVet,
  HealthRecord,
  PetProfile,
  QualityCheckIn,
  ReminderItem,
  SymptomAssessment,
  WeeklyTask,
} from "@/types/poodle";

const STORAGE_KEY = "poodle-life-state-v1";
const GEMINI_KEY_STORAGE = "poodle-life-gemini-key";
const THEME_STORAGE = "poodle-life-theme-v1";

interface AppContextValue {
  state: AppState;
  hydrated: boolean;
  activePet: PetProfile;
  geminiApiKey: string;
  serverKeyConfigured: boolean;
  themeId: ThemeId;
  setThemeId: (id: ThemeId) => void;
  setGeminiApiKey: (key: string) => void;
  setActivePetId: (petId: string) => void;
  upsertPet: (pet: PetProfile) => void;
  deletePet: (petId: string) => void;
  addReminder: (reminder: Omit<ReminderItem, "id" | "petId">) => void;
  toggleReminder: (id: string) => void;
  deleteReminder: (id: string) => void;
  addHealthRecord: (record: Omit<HealthRecord, "id" | "petId">) => string;
  updateHealthRecord: (record: HealthRecord) => void;
  deleteHealthRecord: (id: string) => void;
  addAssessment: (assessment: Omit<SymptomAssessment, "id" | "petId">) => string;
  toggleVetPrepItem: (assessmentId: string, prepId: string) => void;
  toggleWeeklyTask: (taskId: string) => void;
  addWeeklyTask: (label: string) => void;
  resetWeeklyTasks: () => void;
  saveAdvanceCareNote: (note: Omit<AdvanceCareNote, "petId" | "updatedAt">) => void;
  addQualityCheckIn: (entry: Omit<QualityCheckIn, "id" | "petId">) => void;
  toggleFavoriteVet: (vet: Omit<FavoriteVet, "savedAt">) => void;
  isFavoriteVet: (id: string) => boolean;
  addExpense: (expense: Omit<ExpenseItem, "id" | "petId">) => string;
  updateExpense: (expense: ExpenseItem) => void;
  deleteExpense: (id: string) => void;
  toggleFavoriteCommunity: (group: CommunityGroup) => void;
  isFavoriteCommunity: (id: string) => boolean;
  addDietRecord: (record: Omit<DietRecord, "id" | "petId">) => string;
  updateDietRecord: (record: DietRecord) => void;
  deleteDietRecord: (id: string) => void;
  setUserName: (name: string) => void;
  importAppState: (rawJson: string) => { ok: boolean; error?: string };
  resetToDemo: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(DEFAULT_APP_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [geminiApiKey, setGeminiApiKeyState] = useState("");
  const [serverKeyConfigured, setServerKeyConfigured] = useState(false);
  const [themeId, setThemeIdState] = useState<ThemeId>(DEFAULT_THEME_ID);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<AppState>;
        if (parsed && Array.isArray(parsed.pets) && parsed.pets.length > 0) {
          setState({
            activePetId: parsed.activePetId || parsed.pets[0].id,
            pets: parsed.pets,
            reminders: parsed.reminders ?? [],
            records: parsed.records ?? [],
            assessments: parsed.assessments ?? [],
            weeklyTasks: parsed.weeklyTasks ?? [],
            advanceCareNotes: parsed.advanceCareNotes ?? [],
            qualityCheckIns: parsed.qualityCheckIns ?? [],
            favoriteVets: parsed.favoriteVets ?? [],
            expenses: parsed.expenses ?? [],
            favoriteCommunities: parsed.favoriteCommunities ?? [],
            dietRecords: parsed.dietRecords ?? [],
            userName: parsed.userName ?? "",
          });
        }
      }
      const savedKey = window.localStorage.getItem(GEMINI_KEY_STORAGE);
      if (savedKey) {
        setGeminiApiKeyState(savedKey);
      }
      const savedTheme = window.localStorage.getItem(THEME_STORAGE) as ThemeId | null;
      if (savedTheme && APP_THEMES.some((t) => t.id === savedTheme)) {
        setThemeIdState(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      } else {
        document.documentElement.setAttribute("data-theme", DEFAULT_THEME_ID);
      }
    } catch {
      // Fall back to defaults cleanly
    } finally {
      setHydrated(true);
    }

    fetch("/api/ai/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.serverKeyConfigured === "boolean") {
          setServerKeyConfigured(data.serverKeyConfigured);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, hydrated]);

  const setThemeId = (id: ThemeId) => {
    setThemeIdState(id);
    document.documentElement.setAttribute("data-theme", id);
    try {
      window.localStorage.setItem(THEME_STORAGE, id);
    } catch {
      // Ignore storage error
    }
  };

  const setGeminiApiKey = (key: string) => {
    const trimmed = key.trim();
    setGeminiApiKeyState(trimmed);
    try {
      if (trimmed) {
        window.localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
      } else {
        window.localStorage.removeItem(GEMINI_KEY_STORAGE);
      }
    } catch {
      // Ignore storage error
    }
  };

  const activePet = useMemo(() => {
    return (
      state.pets.find((p) => p.id === state.activePetId) ??
      state.pets[0] ??
      DEFAULT_APP_STATE.pets[0]
    );
  }, [state.pets, state.activePetId]);

  const setActivePetId = (petId: string) => {
    setState((prev) => ({ ...prev, activePetId: petId }));
  };

  const upsertPet = (pet: PetProfile) => {
    setState((prev) => {
      const exists = prev.pets.some((p) => p.id === pet.id);
      if (exists) {
        return {
          ...prev,
          pets: prev.pets.map((p) => (p.id === pet.id ? pet : p)),
        };
      }
      const newPetId = pet.id || makeId("pet");
      const newPet = { ...pet, id: newPetId };
      const starterTasks: WeeklyTask[] = [
        { id: makeId("task"), petId: newPetId, label: "刷牙（至少 3–4 次／週）", completed: false },
        { id: makeId("task"), petId: newPetId, label: "梳毛（2–3 次／週）", completed: false },
        { id: makeId("task"), petId: newPetId, label: "散步（每日 20–40 分鐘）", completed: false },
        { id: makeId("task"), petId: newPetId, label: "飲水觀察（確認飲水量正常）", completed: false },
      ];
      return {
        ...prev,
        activePetId: newPetId,
        pets: [...prev.pets, newPet],
        weeklyTasks: [...prev.weeklyTasks, ...starterTasks],
      };
    });
  };

  const deletePet = (petId: string) => {
    setState((prev) => {
      if (prev.pets.length <= 1) return prev;
      const remaining = prev.pets.filter((p) => p.id !== petId);
      const nextActive =
        prev.activePetId === petId ? remaining[0].id : prev.activePetId;
      return {
        ...prev,
        activePetId: nextActive,
        pets: remaining,
        reminders: prev.reminders.filter((r) => r.petId !== petId),
        records: prev.records.filter((r) => r.petId !== petId),
        assessments: prev.assessments.filter((a) => a.petId !== petId),
        weeklyTasks: prev.weeklyTasks.filter((t) => t.petId !== petId),
        advanceCareNotes: prev.advanceCareNotes.filter((n) => n.petId !== petId),
        qualityCheckIns: prev.qualityCheckIns.filter((q) => q.petId !== petId),
        expenses: (prev.expenses ?? []).filter((e) => e.petId !== petId),
        dietRecords: (prev.dietRecords ?? []).filter((d) => d.petId !== petId),
      };
    });
  };

  const addReminder = (reminder: Omit<ReminderItem, "id" | "petId">) => {
    setState((prev) => ({
      ...prev,
      reminders: [
        { ...reminder, id: makeId("rem"), petId: prev.activePetId },
        ...prev.reminders,
      ],
    }));
  };

  const toggleReminder = (id: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === id ? { ...r, completed: !r.completed } : r
      ),
    }));
  };

  const deleteReminder = (id: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }));
  };

  const addHealthRecord = (record: Omit<HealthRecord, "id" | "petId">) => {
    const id = makeId("rec");
    setState((prev) => ({
      ...prev,
      records: [{ ...record, id, petId: prev.activePetId }, ...prev.records],
    }));
    return id;
  };

  const updateHealthRecord = (record: HealthRecord) => {
    setState((prev) => ({
      ...prev,
      records: prev.records.map((r) => (r.id === record.id ? record : r)),
    }));
  };

  const deleteHealthRecord = (id: string) => {
    setState((prev) => ({
      ...prev,
      records: prev.records.filter((r) => r.id !== id),
    }));
  };

  const addAssessment = (assessment: Omit<SymptomAssessment, "id" | "petId">) => {
    const id = makeId("asm");
    setState((prev) => ({
      ...prev,
      assessments: [{ ...assessment, id, petId: prev.activePetId }, ...prev.assessments],
    }));
    return id;
  };

  const toggleVetPrepItem = (assessmentId: string, prepId: string) => {
    setState((prev) => ({
      ...prev,
      assessments: prev.assessments.map((a) =>
        a.id === assessmentId
          ? {
              ...a,
              vetPrepChecklist: a.vetPrepChecklist.map((item) =>
                item.id === prepId ? { ...item, checked: !item.checked } : item
              ),
            }
          : a
      ),
    }));
  };

  const toggleWeeklyTask = (taskId: string) => {
    setState((prev) => ({
      ...prev,
      weeklyTasks: prev.weeklyTasks.map((t) =>
        t.id === taskId ? { ...t, completed: !t.completed } : t
      ),
    }));
  };

  const addWeeklyTask = (label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      weeklyTasks: [
        ...prev.weeklyTasks,
        { id: makeId("task"), petId: prev.activePetId, label: trimmed, completed: false },
      ],
    }));
  };

  const resetWeeklyTasks = () => {
    setState((prev) => ({
      ...prev,
      weeklyTasks: prev.weeklyTasks.map((t) =>
        t.petId === prev.activePetId ? { ...t, completed: false } : t
      ),
    }));
  };

  const saveAdvanceCareNote = (
    note: Omit<AdvanceCareNote, "petId" | "updatedAt">
  ) => {
    const now = new Date();
    const updatedAt = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(
      2,
      "0"
    )}/${String(now.getDate()).padStart(2, "0")}`;
    setState((prev) => {
      const exists = prev.advanceCareNotes.some(
        (n) => n.petId === prev.activePetId
      );
      const nextNote: AdvanceCareNote = {
        ...note,
        petId: prev.activePetId,
        updatedAt,
      };
      return {
        ...prev,
        advanceCareNotes: exists
          ? prev.advanceCareNotes.map((n) =>
              n.petId === prev.activePetId ? nextNote : n
            )
          : [...prev.advanceCareNotes, nextNote],
      };
    });
  };

  const addQualityCheckIn = (entry: Omit<QualityCheckIn, "id" | "petId">) => {
    setState((prev) => ({
      ...prev,
      qualityCheckIns: [
        { ...entry, id: makeId("qc"), petId: prev.activePetId },
        ...prev.qualityCheckIns,
      ],
    }));
  };

  const toggleFavoriteVet = (vet: Omit<FavoriteVet, "savedAt">) => {
    setState((prev) => {
      const list = prev.favoriteVets ?? [];
      const exists = list.some((v) => v.id === vet.id);
      if (exists) {
        return {
          ...prev,
          favoriteVets: list.filter((v) => v.id !== vet.id),
        };
      }
      const now = new Date();
      const savedAt = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(
        2,
        "0"
      )}/${String(now.getDate()).padStart(2, "0")}`;
      return {
        ...prev,
        favoriteVets: [{ ...vet, savedAt }, ...list],
      };
    });
  };

  const isFavoriteVet = (id: string) => {
    return (state.favoriteVets ?? []).some((v) => v.id === id);
  };

  const addExpense = (expense: Omit<ExpenseItem, "id" | "petId">) => {
    const id = makeId("exp");
    setState((prev) => ({
      ...prev,
      expenses: [{ ...expense, id, petId: prev.activePetId }, ...(prev.expenses ?? [])],
    }));
    return id;
  };

  const updateExpense = (expense: ExpenseItem) => {
    setState((prev) => ({
      ...prev,
      expenses: (prev.expenses ?? []).map((e) =>
        e.id === expense.id ? expense : e
      ),
    }));
  };

  const deleteExpense = (id: string) => {
    setState((prev) => ({
      ...prev,
      expenses: (prev.expenses ?? []).filter((e) => e.id !== id),
    }));
  };

  const toggleFavoriteCommunity = (group: CommunityGroup) => {
    setState((prev) => {
      const list = prev.favoriteCommunities ?? [];
      const exists = list.some((g) => g.id === group.id);
      return {
        ...prev,
        favoriteCommunities: exists
          ? list.filter((g) => g.id !== group.id)
          : [group, ...list],
      };
    });
  };

  const isFavoriteCommunity = (id: string) => {
    return (state.favoriteCommunities ?? []).some((g) => g.id === id);
  };

  const addDietRecord = (record: Omit<DietRecord, "id" | "petId">) => {
    const id = makeId("diet");
    setState((prev) => ({
      ...prev,
      dietRecords: [
        { ...record, id, petId: prev.activePetId },
        ...(prev.dietRecords ?? []),
      ],
    }));
    return id;
  };

  const updateDietRecord = (record: DietRecord) => {
    setState((prev) => ({
      ...prev,
      dietRecords: (prev.dietRecords ?? []).map((d) =>
        d.id === record.id ? record : d
      ),
    }));
  };

  const deleteDietRecord = (id: string) => {
    setState((prev) => ({
      ...prev,
      dietRecords: (prev.dietRecords ?? []).filter((d) => d.id !== id),
    }));
  };

  const setUserName = (name: string) => {
    setState((prev) => ({
      ...prev,
      userName: name,
    }));
  };

  const importAppState = (rawJson: string) => {
    try {
      const parsed = JSON.parse(rawJson) as AppState;
      if (!parsed || !Array.isArray(parsed.pets) || parsed.pets.length === 0) {
        return { ok: false, error: "檔案格式不正確：缺少毛孩資料" };
      }
      setState({
        activePetId: parsed.activePetId || parsed.pets[0].id,
        pets: parsed.pets,
        reminders: parsed.reminders ?? [],
        records: parsed.records ?? [],
        assessments: parsed.assessments ?? [],
        weeklyTasks: parsed.weeklyTasks ?? [],
        advanceCareNotes: parsed.advanceCareNotes ?? [],
        qualityCheckIns: parsed.qualityCheckIns ?? [],
        favoriteVets: parsed.favoriteVets ?? [],
        expenses: parsed.expenses ?? [],
        favoriteCommunities: parsed.favoriteCommunities ?? [],
        dietRecords: parsed.dietRecords ?? [],
        userName: parsed.userName ?? "",
      });
      return { ok: true };
    } catch {
      return { ok: false, error: "無法解析 JSON 備份檔案" };
    }
  };

  const resetToDemo = () => {
    setState(DEFAULT_APP_STATE);
  };

  return (
    <AppContext.Provider
      value={{
        state,
        hydrated,
        activePet,
        geminiApiKey,
        serverKeyConfigured,
        themeId,
        setThemeId,
        setGeminiApiKey,
        setActivePetId,
        upsertPet,
        deletePet,
        addReminder,
        toggleReminder,
        deleteReminder,
        addHealthRecord,
        updateHealthRecord,
        deleteHealthRecord,
        addAssessment,
        toggleVetPrepItem,
        toggleWeeklyTask,
        addWeeklyTask,
        resetWeeklyTasks,
        saveAdvanceCareNote,
        addQualityCheckIn,
        toggleFavoriteVet,
        isFavoriteVet,
        addExpense,
        updateExpense,
        deleteExpense,
        toggleFavoriteCommunity,
        isFavoriteCommunity,
        addDietRecord,
        updateDietRecord,
        deleteDietRecord,
        setUserName,
        importAppState,
        resetToDemo,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppState must be used within AppProvider");
  }
  return ctx;
}
