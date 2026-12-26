"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Feather,
  Heart,
  HeartHandshake,
  ImagePlus,
  PencilLine,
  Plus,
  Stethoscope,
  Trash2,
  X,
} from "lucide-react";
import {
  AnimalStageKey,
  LifeStageAnimalIcon,
} from "@/components/LifeStageAnimalIcon";
import { useAppState } from "@/context/AppContext";
import { compressImageToDataUrl } from "@/lib/imageUtils";
import { HealthRecord, QualityCheckIn } from "@/types/poodle";

const MILESTONES_STORAGE = "poodle-life-milestones-v1";
const ENTRY_PHOTOS_STORAGE = "poodle-life-entry-photos-v1";

type LifeStageKey = AnimalStageKey;

const STAGES: Array<{
  key: LifeStageKey;
  shortLabel: string;
  range: string;
  badgeClass: string;
}> = [
  {
    key: "幼犬期",
    shortLabel: "幼犬期",
    range: "<1歲",
    badgeClass: "bg-[#FFF3E0] text-[#9A5B13]",
  },
  {
    key: "成犬期",
    shortLabel: "成犬期",
    range: "1–7歲",
    badgeClass: "bg-[#EAF4EE] text-[#2E5341]",
  },
  {
    key: "熟齡期",
    shortLabel: "熟齡期",
    range: "7–11歲",
    badgeClass: "bg-[#E8F2F3] text-[#355256]",
  },
  {
    key: "高齡期",
    shortLabel: "高齡期",
    range: "11歲+",
    badgeClass: "bg-[#FBF1E5] text-[#7A4B28]",
  },
  {
    key: "寶貝臨終",
    shortLabel: "寶貝臨終",
    range: "最後陪伴",
    badgeClass: "bg-[#FDF1EF] text-[#9E3D26]",
  },
];

interface CustomMilestone {
  id: string;
  petId: string;
  stage: LifeStageKey;
  date: string; // YYYY/MM/DD
  title: string;
  note: string;
  photos?: string[];
}

interface TimelineEntry {
  id: string;
  source: "milestone" | "record" | "quality" | "final";
  stage: LifeStageKey;
  date: string;
  sortKey: string;
  title: string;
  note: string;
  photos: string[];
  canEdit?: boolean;
  canDelete?: boolean;
}

function normalizeDateSlash(raw: string): string {
  const cleaned = raw.trim().replaceAll("-", "/");
  const match = cleaned.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (!match) return cleaned;
  return `${match[1]}/${match[2].padStart(2, "0")}/${match[3].padStart(2, "0")}`;
}

function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toDateInputValue(slashDate: string): string {
  const norm = normalizeDateSlash(slashDate);
  if (/^\d{4}\/\d{2}\/\d{2}$/.test(norm)) {
    return norm.replaceAll("/", "-");
  }
  return getLocalDateString();
}

function migrateStage(raw: string): LifeStageKey {
  if (
    raw === "幼犬期" ||
    raw === "成犬期" ||
    raw === "熟齡期" ||
    raw === "高齡期" ||
    raw === "寶貝臨終"
  ) {
    return raw;
  }
  if (raw === "寶貝善終") return "寶貝臨終";
  if (raw === "高齡與最後陪伴") return "高齡期";
  return "成犬期";
}

function getCurrentStageKey(ageYears: number): LifeStageKey {
  if (ageYears < 1) return "幼犬期";
  if (ageYears < 7) return "成犬期";
  if (ageYears < 11) return "熟齡期";
  return "高齡期";
}

function estimateStageFromDate(
  dateStr: string,
  ageYears: number
): LifeStageKey {
  const year = Number(dateStr.slice(0, 4)) || new Date().getFullYear();
  const currentYear = new Date().getFullYear();
  const birthYear = currentYear - ageYears;
  const ageAtEvent = year - birthYear;
  if (ageAtEvent < 1) return "幼犬期";
  if (ageAtEvent < 7) return "成犬期";
  if (ageAtEvent < 11) return "熟齡期";
  return "高齡期";
}

function buildDefaultMilestones(
  petId: string,
  petName: string,
  ageYears: number
): CustomMilestone[] {
  const nowYear = new Date().getFullYear();
  const birthYear = Math.max(2005, Math.floor(nowYear - ageYears));
  const list: CustomMilestone[] = [
    {
      id: `ms-init-1-${petId}`,
      petId,
      stage: "幼犬期",
      date: `${birthYear}/03/15`,
      title: `${petName} 來到家裡的第一天`,
      note: "剛到家還小小一隻，完成了基礎健檢與幼犬三劑疫苗。",
      photos: [],
    },
  ];
  if (ageYears >= 1) {
    list.push({
      id: `ms-init-2-${petId}`,
      petId,
      stage: "成犬期",
      date: `${Math.min(nowYear, birthYear + 1)}/05/01`,
      title: "滿一歲・建立日常照護節奏",
      note: "開始固定每週刷牙、梳毛與年度健檢追蹤。",
      photos: [],
    });
  }
  return list;
}

interface LifetimeJourneyTimelineProps {
  records: HealthRecord[];
  qualityLogs: QualityCheckIn[];
}

export function LifetimeJourneyTimeline({
  records,
  qualityLogs,
}: LifetimeJourneyTimelineProps) {
  const { activePet, state } = useAppState();
  const currentStage = getCurrentStageKey(activePet.ageYears);

  const [milestones, setMilestones] = useState<CustomMilestone[]>([]);
  const [entryPhotosMap, setEntryPhotosMap] = useState<Record<string, string[]>>({});
  const [hydrated, setHydrated] = useState(false);
  const [stageFilter, setStageFilter] = useState<"全部" | LifeStageKey>("全部");

  // Add Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newStage, setNewStage] = useState<LifeStageKey>(currentStage);
  const [newDate, setNewDate] = useState(() => getLocalDateString());
  const [newTitle, setNewTitle] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newPhotos, setNewPhotos] = useState<string[]>([]);
  const addPhotoRef = useRef<HTMLInputElement | null>(null);

  // View / Edit / Photos Modal
  const [selectedEntry, setSelectedEntry] = useState<TimelineEntry | null>(null);
  const [editStage, setEditStage] = useState<LifeStageKey>("成犬期");
  const [editDate, setEditDate] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editPhotos, setEditPhotos] = useState<string[]>([]);
  const editPhotoRef = useRef<HTMLInputElement | null>(null);

  // Fullscreen photo lightbox
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(MILESTONES_STORAGE);
      if (raw) {
        const parsed = JSON.parse(raw) as Array<
          Omit<CustomMilestone, "stage"> & { stage: string }
        >;
        if (Array.isArray(parsed)) {
          setMilestones(
            parsed.map((m) => ({
              ...m,
              stage: migrateStage(m.stage),
              date: normalizeDateSlash(m.date),
              photos: Array.isArray(m.photos) ? m.photos : [],
            }))
          );
        }
      }
      const rawPhotos = window.localStorage.getItem(ENTRY_PHOTOS_STORAGE);
      if (rawPhotos) {
        const parsedPhotos = JSON.parse(rawPhotos) as Record<string, string[]>;
        if (parsedPhotos && typeof parsedPhotos === "object") {
          setEntryPhotosMap(parsedPhotos);
        }
      }
    } catch {
      // Ignore storage error
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(MILESTONES_STORAGE, JSON.stringify(milestones));
    } catch {
      // Ignore storage error
    }
  }, [milestones, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        ENTRY_PHOTOS_STORAGE,
        JSON.stringify(entryPhotosMap)
      );
    } catch {
      // Ignore storage error
    }
  }, [entryPhotosMap, hydrated]);

  const petCustomMilestones = useMemo(() => {
    const own = milestones.filter((m) => m.petId === activePet.id);
    return own.length > 0
      ? own
      : buildDefaultMilestones(activePet.id, activePet.name, activePet.ageYears);
  }, [milestones, activePet.id, activePet.name, activePet.ageYears]);

  const advanceNote = useMemo(
    () => state.advanceCareNotes.find((n) => n.petId === activePet.id),
    [state.advanceCareNotes, activePet.id]
  );

  const openAddForStage = (stage: LifeStageKey) => {
    setNewStage(stage);
    setNewDate(getLocalDateString());
    setNewTitle("");
    setNewNote("");
    setNewPhotos([]);
    setShowAddModal(true);
  };

  const openEntryModal = (entry: TimelineEntry) => {
    setSelectedEntry(entry);
    setEditStage(entry.stage);
    setEditDate(toDateInputValue(entry.date));
    setEditTitle(entry.title);
    setEditNote(entry.note);
    setEditPhotos(entry.photos ?? []);
  };

  const handleUploadPhotos = async (
    e: React.ChangeEvent<HTMLInputElement>,
    current: string[],
    setter: (next: string[]) => void
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const room = Math.max(0, 4 - current.length);
    const picked = files.slice(0, room);
    const results: string[] = [];
    for (const file of picked) {
      try {
        const dataUrl = await compressImageToDataUrl(file, 820, 0.76);
        results.push(dataUrl);
      } catch {
        // Ignore single file error
      }
    }
    if (results.length > 0) {
      setter([...current, ...results]);
    }
  };

  const fullTimeline = useMemo<TimelineEntry[]>(() => {
    const entries: TimelineEntry[] = [
      ...petCustomMilestones.map((m) => {
        const norm = normalizeDateSlash(m.date);
        const photos =
          entryPhotosMap[m.id] ?? (Array.isArray(m.photos) ? m.photos : []);
        return {
          id: m.id,
          source: "milestone" as const,
          stage: m.stage,
          date: norm,
          sortKey: /^\d{4}\/\d{2}\/\d{2}$/.test(norm) ? norm : "9999/12/30",
          title: m.title,
          note: m.note,
          photos,
          canEdit: true,
          canDelete: milestones.some((x) => x.id === m.id),
        };
      }),
      ...records.map((r) => {
        const norm = normalizeDateSlash(r.date);
        const id = `rec-${r.id}`;
        return {
          id,
          source: "record" as const,
          stage: estimateStageFromDate(norm, activePet.ageYears),
          date: norm,
          sortKey: /^\d{4}\/\d{2}\/\d{2}$/.test(norm) ? norm : "9999/12/30",
          title: `[${r.category}] ${r.title}`,
          note: `${r.hospital}｜${r.diagnosis}`,
          photos: entryPhotosMap[id] ?? [],
        };
      }),
      ...qualityLogs.map((q) => {
        const norm = normalizeDateSlash(q.date);
        const id = `qol-${q.id}`;
        const total =
          q.appetite + q.energy + q.comfort + q.mobility + q.happiness;
        return {
          id,
          source: "quality" as const,
          stage: estimateStageFromDate(norm, activePet.ageYears),
          date: norm,
          sortKey: /^\d{4}\/\d{2}\/\d{2}$/.test(norm) ? norm : "9999/12/30",
          title: `生活品質紀錄（${total} / 25）`,
          note: q.note || "持續記錄日常安適狀態",
          photos: entryPhotosMap[id] ?? [],
        };
      }),
    ];

    entries.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

    const anchorDate = advanceNote?.updatedAt
      ? normalizeDateSlash(advanceNote.updatedAt)
      : "未來安心守護";
    entries.push({
      id: "final-chapter",
      source: "final",
      stage: "寶貝臨終",
      date: anchorDate,
      sortKey: "9999/12/31",
      title: "最後陪伴與預立照護意願",
      note:
        advanceNote?.medicalPreference ||
        `希望在 ${activePet.name} 生命的最後一段路，以舒緩疼痛、熟悉環境與家人陪伴為主。`,
      photos: entryPhotosMap["final-chapter"] ?? [],
    });

    return entries;
  }, [
    petCustomMilestones,
    milestones,
    records,
    qualityLogs,
    activePet,
    advanceNote,
    entryPhotosMap,
  ]);

  const countByStage = useMemo(() => {
    const map: Record<LifeStageKey, number> = {
      幼犬期: 0,
      成犬期: 0,
      熟齡期: 0,
      高齡期: 0,
      寶貝臨終: 0,
    };
    for (const e of fullTimeline) {
      map[e.stage] += 1;
    }
    return map;
  }, [fullTimeline]);

  const visibleEntries = useMemo(() => {
    if (stageFilter === "全部") return fullTimeline;
    return fullTimeline.filter((e) => e.stage === stageFilter);
  }, [fullTimeline, stageFilter]);

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const seedIfEmpty = milestones.some((m) => m.petId === activePet.id)
      ? milestones
      : [
          ...milestones,
          ...buildDefaultMilestones(
            activePet.id,
            activePet.name,
            activePet.ageYears
          ),
        ];
    const id = `ms-${Date.now()}`;
    const item: CustomMilestone = {
      id,
      petId: activePet.id,
      stage: newStage,
      date: normalizeDateSlash(newDate.trim() || getLocalDateString()),
      title: newTitle.trim(),
      note: newNote.trim() || "珍貴的陪伴紀錄。",
      photos: newPhotos,
    };
    setMilestones([...seedIfEmpty, item]);
    if (newPhotos.length > 0) {
      setEntryPhotosMap((prev) => ({ ...prev, [id]: newPhotos }));
    }
    setShowAddModal(false);
  };

  const handleSaveSelectedEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntry) return;

    // Persist related photos for ANY entry type (milestone / health record / QoL / final)
    setEntryPhotosMap((prev) => ({
      ...prev,
      [selectedEntry.id]: editPhotos,
    }));

    if (selectedEntry.source === "milestone") {
      const baseList = milestones.some((m) => m.petId === activePet.id)
        ? milestones
        : [
            ...milestones,
            ...buildDefaultMilestones(
              activePet.id,
              activePet.name,
              activePet.ageYears
            ),
          ];
      const exists = baseList.some((m) => m.id === selectedEntry.id);
      const updatedItem: CustomMilestone = {
        id: selectedEntry.id,
        petId: activePet.id,
        stage: editStage,
        date: normalizeDateSlash(editDate.trim() || getLocalDateString()),
        title: editTitle.trim() || selectedEntry.title,
        note: editNote.trim(),
        photos: editPhotos,
      };
      setMilestones(
        exists
          ? baseList.map((m) => (m.id === selectedEntry.id ? updatedItem : m))
          : [...baseList, updatedItem]
      );
    }

    setSelectedEntry(null);
  };

  const handleDeleteMilestone = (id: string) => {
    setMilestones((prev) => prev.filter((m) => m.id !== id));
    setEntryPhotosMap((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (selectedEntry?.id === id) setSelectedEntry(null);
  };

  const getStageBadge = (stage: LifeStageKey) =>
    STAGES.find((s) => s.key === stage)?.badgeClass ??
    "bg-[#FAF3EA] text-[#7A5D47]";

  const renderEntryCard = (item: TimelineEntry) => (
    <article
      key={item.id}
      className={`relative rounded-2xl border p-3 text-xs transition hover:border-[#CFA676] ${
        item.source === "final"
          ? "border-[#E6C7A3] bg-gradient-to-br from-[#FBF1E5] to-[#FFFDF9]"
          : "border-[#EFE3D4] bg-[#FFFDF9]"
      }`}
    >
      <span
        className={`absolute -left-[18px] top-4 flex h-3 w-3 items-center justify-center rounded-full border-2 border-white ${
          item.source === "record"
            ? "bg-[#497B80]"
            : item.source === "quality"
              ? "bg-[#497B60]"
              : item.source === "final"
                ? "bg-[#C9644A]"
                : "bg-[#9A633A]"
        }`}
      />
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${getStageBadge(
              item.stage
            )}`}
          >
            {item.stage}
          </span>
          <span className="text-[10px] font-semibold text-[#8A705B]">
            {item.date}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => openEntryModal(item)}
            className="inline-flex items-center gap-0.5 rounded-full border border-[#E5D3BE] bg-white px-2 py-0.5 text-[10px] font-bold text-[#7A4B28] hover:bg-[#FAF3EA]"
          >
            <PencilLine className="h-3 w-3" />
            <span>{item.canEdit ? "查看/編輯" : "查看/相片"}</span>
          </button>
          {item.canDelete && (
            <button
              type="button"
              onClick={() => handleDeleteMilestone(item.id)}
              aria-label="刪除此成長紀錄"
              className="rounded-lg p-0.5 text-[#B08A72] hover:bg-[#FDECEA] hover:text-[#B43C31]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => openEntryModal(item)}
        className="mt-1 block w-full text-left"
      >
        <h3 className="flex items-center gap-1 font-bold text-[#4A2E1A]">
          {item.source === "record" && (
            <Stethoscope className="h-3.5 w-3.5 shrink-0 text-[#497B80]" />
          )}
          {item.source === "quality" && (
            <Heart className="h-3.5 w-3.5 shrink-0 text-[#497B60]" />
          )}
          {item.source === "final" && (
            <Feather className="h-3.5 w-3.5 shrink-0 text-[#C9644A]" />
          )}
          <span>{item.title}</span>
        </h3>
        <p className="mt-0.5 line-clamp-2 leading-relaxed text-[#6B4E37]">
          {item.note}
        </p>
      </button>

      {/* Photo thumbnails preview */}
      {item.photos.length > 0 && (
        <div className="mt-2 flex items-center gap-1.5 overflow-x-auto">
          {item.photos.map((url, idx) => (
            <button
              key={`${item.id}-ph-${idx}`}
              type="button"
              onClick={() => setZoomPhoto(url)}
              className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#E5D3BE]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt="相關相片"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </article>
  );

  return (
    <section className="rounded-3xl border border-[#EED9C4] bg-white p-4 shadow-xs">
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#4A2E1A]">
            <HeartHandshake className="h-4 w-4 text-[#9A633A]" />
            <span>一生陪牠｜五大時期成長時間軸</span>
          </h2>
          <p className="mt-0.5 text-[11px] text-[#7D634F]">
            點選每個時期或紀錄可查看、編輯內容與附上相關相片，並自動依日期排序。
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            openAddForStage(stageFilter === "全部" ? currentStage : stageFilter)
          }
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#9A633A] px-2.5 py-1.5 text-[11px] font-bold text-white shadow-2xs hover:bg-[#7F4E29]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>新增紀錄</span>
        </button>
      </div>

      {/* 5-Stage Cute Age-Matched Animal Icon Strip */}
      <div className="mb-3 grid grid-cols-5 gap-1">
        {STAGES.map((st) => {
          const isCurrent = currentStage === st.key;
          const isSelected = stageFilter === st.key;
          return (
            <button
              key={st.key}
              type="button"
              onClick={() =>
                setStageFilter((prev) => (prev === st.key ? "全部" : st.key))
              }
              className={`flex flex-col items-center rounded-2xl border px-0.5 py-1.5 text-center transition ${
                isSelected
                  ? "border-[#9A633A] bg-[#FBF2E6] text-[#5C3A21] shadow-2xs"
                  : isCurrent
                    ? "border-[#D9B896] bg-[#FFF8EE] text-[#6E4423]"
                    : "border-[#EFE3D4] bg-[#FFFDF9] text-[#8A705B] hover:bg-[#FAF3EA]"
              }`}
            >
              <LifeStageAnimalIcon stage={st.key} className="mb-0.5 h-8 w-8" />
              <span className="text-[9.5px] font-bold leading-tight">
                {st.shortLabel}
              </span>
              <span className="mt-0.5 text-[8.5px] opacity-80">
                {countByStage[st.key]} 筆
              </span>
            </button>
          );
        })}
      </div>

      {/* Stage Filter Pills */}
      <div className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {(["全部", ...STAGES.map((s) => s.key)] as const).map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => setStageFilter(label)}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
              stageFilter === label
                ? "bg-[#9A633A] text-white"
                : "border border-[#EADBC9] bg-[#FFFBF6] text-[#7A5D47]"
            }`}
          >
            {label === "全部" ? "全部時期" : label}
          </button>
        ))}
      </div>

      {/* Per-Stage Grouped Timeline (全部) or Single Filtered Stage */}
      {stageFilter === "全部" ? (
        <div className="space-y-4">
          {STAGES.map((st) => {
            const stageEntries = fullTimeline
              .filter((e) => e.stage === st.key)
              .sort((a, b) => a.sortKey.localeCompare(b.sortKey));
            return (
              <div
                key={`grp-${st.key}`}
                className="rounded-2xl border border-[#F0E4D6] bg-[#FFFBF6] p-3"
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <LifeStageAnimalIcon stage={st.key} className="h-6 w-6" />
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${st.badgeClass}`}
                    >
                      {st.key}
                    </span>
                    <span className="text-[10px] text-[#8A705B]">
                      {st.range}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAddForStage(st.key)}
                    className="inline-flex items-center gap-0.5 rounded-full border border-[#E2D0BC] bg-white px-2 py-0.5 text-[10px] font-bold text-[#7A4B28] hover:bg-[#FAF3EA]"
                  >
                    <Plus className="h-3 w-3" />
                    <span>新增</span>
                  </button>
                </div>

                {stageEntries.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E2D0BC] bg-white/70 px-3 py-2 text-[11px] text-[#9B826D]">
                    此時期尚無紀錄，點擊右上角「＋新增」記錄珍貴時刻與照片。
                  </p>
                ) : (
                  <div className="relative pl-5">
                    <div className="absolute bottom-3 left-[7px] top-2 w-[2px] bg-[#E8D7C3]" />
                    <div className="space-y-2">
                      {stageEntries.map(renderEntryCard)}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#5C3A21]">
              <LifeStageAnimalIcon stage={stageFilter} className="h-6 w-6" />
              <span>
                {stageFilter}（共 {visibleEntries.length} 筆，已依時間排序）
              </span>
            </span>
            <button
              type="button"
              onClick={() => openAddForStage(stageFilter)}
              className="inline-flex items-center gap-1 rounded-full border border-[#D4B89B] bg-[#FAF3EA] px-2.5 py-1 text-[10px] font-bold text-[#6E4423]"
            >
              <Plus className="h-3 w-3" />
              <span>新增至「{stageFilter}」</span>
            </button>
          </div>
          {visibleEntries.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#E2D0BC] bg-[#FFFBF6] px-4 py-5 text-center text-xs text-[#9B826D]">
              「{stageFilter}」尚無紀錄，點擊右上角按鈕即可新增並自動依時間排序。
            </p>
          ) : (
            <div className="relative pl-5">
              <div className="absolute bottom-3 left-[7px] top-2 w-[2px] bg-[#E8D7C3]" />
              <div className="space-y-2.5">
                {visibleEntries.map(renderEntryCard)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Milestone Modal (with Photos) */}
      {showAddModal && (
        <div
          role="dialog"
          aria-label="新增成長或陪伴紀錄"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleAddMilestone}
            className="max-h-[90vh] w-full max-w-[390px] overflow-y-auto rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-base font-bold text-[#4A2E1A]">
                <LifeStageAnimalIcon stage={newStage} className="h-6 w-6" />
                <span>新增「{newStage}」紀錄</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-full p-1 text-[#8A705B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    生命時期
                  </label>
                  <select
                    value={newStage}
                    onChange={(e) => setNewStage(e.target.value as LifeStageKey)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2.5 py-2 outline-none focus:border-[#9A633A]"
                  >
                    {STAGES.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.key}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#7A5D47]">
                    日期（自動排序）
                  </label>
                  <input
                    type="date"
                    required
                    value={toDateInputValue(newDate)}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2.5 py-2 outline-none focus:border-[#9A633A]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  紀錄標題
                </label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="例如：第一次去海邊玩、12 歲生日紀念"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none focus:border-[#9A633A]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  陪伴筆記
                </label>
                <textarea
                  rows={3}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="記下當時的模樣、健康變化或想說的話..."
                  className="w-full resize-none rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none focus:border-[#9A633A]"
                />
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="font-semibold text-[#7A5D47]">
                    相關相片（最多 4 張）
                  </label>
                  <input
                    ref={addPhotoRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) =>
                      void handleUploadPhotos(e, newPhotos, setNewPhotos)
                    }
                    className="hidden"
                  />
                  {newPhotos.length < 4 && (
                    <button
                      type="button"
                      onClick={() => addPhotoRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-full bg-[#EAF4EE] px-2.5 py-1 text-[10px] font-bold text-[#2E5341]"
                    >
                      <ImagePlus className="h-3 w-3" />
                      <span>新增相片</span>
                    </button>
                  )}
                </div>
                {newPhotos.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {newPhotos.map((url, idx) => (
                      <div key={`add-ph-${idx}`} className="relative h-16 w-16">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt="預覽相片"
                          className="h-full w-full rounded-xl border border-[#E5D3BE] object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setNewPhotos((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#C9644A] text-white"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="submit"
                className="w-full rounded-full bg-[#9A633A] py-2.5 text-sm font-bold text-white hover:bg-[#7F4E29]"
              >
                加入「{newStage}」並自動排序
              </button>
            </div>
          </form>
        </div>
      )}

      {/* View / Edit / Photos Modal for ANY Timeline Entry */}
      {selectedEntry && (
        <div
          role="dialog"
          aria-label="查看與編輯紀錄內容"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleSaveSelectedEntry}
            className="max-h-[90vh] w-full max-w-[390px] overflow-y-auto rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-base font-bold text-[#4A2E1A]">
                <LifeStageAnimalIcon stage={editStage} className="h-6 w-6" />
                <span>
                  {selectedEntry.canEdit ? "查看與編輯紀錄" : "紀錄詳情與相關相片"}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                className="rounded-full p-1 text-[#8A705B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {selectedEntry.canEdit ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block font-semibold text-[#7A5D47]">
                        生命時期
                      </label>
                      <select
                        value={editStage}
                        onChange={(e) =>
                          setEditStage(e.target.value as LifeStageKey)
                        }
                        className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2.5 py-2 outline-none focus:border-[#9A633A]"
                      >
                        {STAGES.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.key}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#7A5D47]">
                        日期
                      </label>
                      <input
                        type="date"
                        required
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2.5 py-2 outline-none focus:border-[#9A633A]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#7A5D47]">
                      標題
                    </label>
                    <input
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none focus:border-[#9A633A]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#7A5D47]">
                      內容筆記
                    </label>
                    <textarea
                      rows={4}
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      className="w-full resize-none rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 outline-none focus:border-[#9A633A]"
                    />
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-[#EFE3D4] bg-white p-3">
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${getStageBadge(
                        selectedEntry.stage
                      )}`}
                    >
                      {selectedEntry.stage}
                    </span>
                    <span className="text-[11px] font-semibold text-[#8A705B]">
                      {selectedEntry.date}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#4A2E1A]">
                    {selectedEntry.title}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#6B4E37]">
                    {selectedEntry.note}
                  </p>
                  {selectedEntry.source === "record" && (
                    <Link
                      href="/records"
                      onClick={() => setSelectedEntry(null)}
                      className="mt-2 inline-block text-[11px] font-bold text-[#497B80] hover:underline"
                    >
                      前往「健康紀錄」編輯完整病歷 →
                    </Link>
                  )}
                </div>
              )}

              {/* Related Photos Management */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="flex items-center gap-1 font-semibold text-[#7A5D47]">
                    <Camera className="h-3.5 w-3.5" />
                    <span>相關相片（{editPhotos.length} / 4）</span>
                  </label>
                  <input
                    ref={editPhotoRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) =>
                      void handleUploadPhotos(e, editPhotos, setEditPhotos)
                    }
                    className="hidden"
                  />
                  {editPhotos.length < 4 && (
                    <button
                      type="button"
                      onClick={() => editPhotoRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-full bg-[#EAF4EE] px-2.5 py-1 text-[10px] font-bold text-[#2E5341]"
                    >
                      <ImagePlus className="h-3 w-3" />
                      <span>上傳相片</span>
                    </button>
                  )}
                </div>

                {editPhotos.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E2D0BC] bg-white/80 px-3 py-3 text-center text-[11px] text-[#9B826D]">
                    尚未附上相片，點擊「上傳相片」即可保存珍貴畫面。
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {editPhotos.map((url, idx) => (
                      <div key={`ed-ph-${idx}`} className="relative overflow-hidden rounded-xl border border-[#E5D3BE] bg-white">
                        <button
                          type="button"
                          onClick={() => setZoomPhoto(url)}
                          className="block w-full"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt="紀錄相關相片"
                            className="h-28 w-full object-cover"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditPhotos((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label="移除相片"
                          className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white hover:bg-[#C9644A]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                {selectedEntry.canDelete && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMilestone(selectedEntry.id)}
                    className="rounded-full border border-[#F0CBC6] bg-[#FDF1EF] px-4 py-2.5 text-xs font-bold text-[#A53A2E]"
                  >
                    刪除
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 rounded-full bg-[#9A633A] py-2.5 text-sm font-bold text-white hover:bg-[#7F4E29]"
                >
                  儲存變更
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Fullscreen Photo Lightbox */}
      {zoomPhoto && (
        <div
          role="dialog"
          aria-label="放大檢視相片"
          onClick={() => setZoomPhoto(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setZoomPhoto(null)}
            aria-label="關閉放大檢視"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomPhoto}
            alt="放大相片"
            className="max-h-[82vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </section>
  );
}
