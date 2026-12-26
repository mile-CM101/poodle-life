"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BellPlus,
  Building2,
  Check,
  Copy,
  PackageCheck,
  Plus,
  Printer,
  RotateCcw,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { PoodleAvatar } from "@/components/PoodleAvatar";
import { useAppState } from "@/context/AppContext";

const RESTOCK_STORAGE = "poodle-life-restock-v1";
const RESTOCK_INIT_STORAGE = "poodle-life-restock-init-v1";
const BOARDING_STORAGE = "poodle-life-boarding-v1";
const LOST_PET_STORAGE = "poodle-life-lost-pet-v1";

function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getDefaultBoarding(): BoardingSheet {
  return {
    feeding: "早晚各 1 餐（共 2 餐），溫水微泡軟；避免高油脂與雞肉零食。",
    medication: "晚餐後益生菌半包，請確認每日飲水量正常。",
    temperament: "親人但怕吹風機大聲，散步需繫胸背帶；請勿跳高保護膝關節。",
    emergencyContact: "",
  };
}

function getDefaultLostPoster(): LostPetPoster {
  return {
    lostTime: `${getLocalDateString().replaceAll("-", "/")} 傍晚`,
    lostLocation: "",
    features: "焦糖奶茶色捲毛、配戴棕色項圈與金色小吊牌、尾巴蓬鬆",
    chipNumber: "",
    contactPhone: "",
    rewardNote: "尋獲必有重謝，請先溫柔安撫切勿追趕",
  };
}

interface RestockItem {
  id: string;
  petId: string;
  name: string;
  daysLeft: number;
  cycleDays: number;
}

interface BoardingSheet {
  feeding: string;
  medication: string;
  temperament: string;
  emergencyContact: string;
}

interface LostPetPoster {
  lostTime: string;
  lostLocation: string;
  features: string;
  chipNumber: string;
  contactPhone: string;
  rewardNote: string;
}

function getDefaultRestock(petId: string): RestockItem[] {
  return [
    { id: "rs-1", petId, name: "主食飼料（低敏配方）", daysLeft: 12, cycleDays: 30 },
    { id: "rs-2", petId, name: "腸胃益生菌", daysLeft: 5, cycleDays: 30 },
    { id: "rs-3", petId, name: "潔牙骨／刷牙凝膠", daysLeft: 3, cycleDays: 21 },
    { id: "rs-4", petId, name: "尿布墊／清潔濕巾", daysLeft: 16, cycleDays: 30 },
    { id: "rs-5", petId, name: "心絲蟲與驅蟲預防藥", daysLeft: 6, cycleDays: 30 },
  ];
}

export function CareToolsModals({
  activeTool,
  onClose,
}: {
  activeTool: "restock" | "boarding" | "lost" | null;
  onClose: () => void;
}) {
  const { state, activePet, addReminder } = useAppState();

  // --- Restock state ---
  const [restockList, setRestockList] = useState<RestockItem[]>([]);
  const [restockInitPets, setRestockInitPets] = useState<string[]>([]);
  const [restockHydrated, setRestockHydrated] = useState(false);
  const [newItemName, setNewItemName] = useState("");
  const [newItemDays, setNewItemDays] = useState("14");
  const [remindedIds, setRemindedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(RESTOCK_STORAGE);
      let loadedItems: RestockItem[] = [];
      if (saved) {
        const parsed = JSON.parse(saved) as RestockItem[];
        if (Array.isArray(parsed)) {
          loadedItems = parsed;
          setRestockList(parsed);
        }
      }
      const savedInit = window.localStorage.getItem(RESTOCK_INIT_STORAGE);
      const initSet = new Set<string>(loadedItems.map((i) => i.petId));
      if (savedInit) {
        const parsedInit = JSON.parse(savedInit) as string[];
        if (Array.isArray(parsedInit)) {
          parsedInit.forEach((id) => {
            if (typeof id === "string") initSet.add(id);
          });
        }
      }
      setRestockInitPets(Array.from(initSet));
    } catch {
      // Ignore
    } finally {
      setRestockHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!restockHydrated) return;
    try {
      window.localStorage.setItem(RESTOCK_STORAGE, JSON.stringify(restockList));
      window.localStorage.setItem(
        RESTOCK_INIT_STORAGE,
        JSON.stringify(restockInitPets)
      );
    } catch {
      // Ignore
    }
  }, [restockList, restockInitPets, restockHydrated]);

  const isRestockOwned =
    restockInitPets.includes(activePet.id) ||
    restockList.some((i) => i.petId === activePet.id);
  const petRestock = isRestockOwned
    ? restockList.filter((i) => i.petId === activePet.id)
    : getDefaultRestock(activePet.id);

  const ensureRestockOwned = (nextItems: RestockItem[]) => {
    const others = restockList.filter((i) => i.petId !== activePet.id);
    setRestockList([...others, ...nextItems]);
    setRestockInitPets((prev) =>
      prev.includes(activePet.id) ? prev : [...prev, activePet.id]
    );
  };

  // --- Boarding sheet state ---
  const advanceNote = state.advanceCareNotes.find(
    (n) => n.petId === activePet.id
  );
  const [boarding, setBoarding] = useState<BoardingSheet>(() =>
    getDefaultBoarding()
  );
  const [boardingCopied, setBoardingCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        `${BOARDING_STORAGE}-${activePet.id}`
      );
      setBoarding(
        saved ? (JSON.parse(saved) as BoardingSheet) : getDefaultBoarding()
      );
    } catch {
      setBoarding(getDefaultBoarding());
    }
    setBoardingCopied(false);
  }, [activePet.id]);

  const saveBoarding = (next: BoardingSheet) => {
    setBoarding(next);
    try {
      window.localStorage.setItem(
        `${BOARDING_STORAGE}-${activePet.id}`,
        JSON.stringify(next)
      );
    } catch {
      // Ignore
    }
  };

  // --- Lost pet poster state ---
  const [lost, setLost] = useState<LostPetPoster>(() => getDefaultLostPoster());
  const [lostCopied, setLostCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        `${LOST_PET_STORAGE}-${activePet.id}`
      );
      setLost(
        saved ? (JSON.parse(saved) as LostPetPoster) : getDefaultLostPoster()
      );
    } catch {
      setLost(getDefaultLostPoster());
    }
    setLostCopied(false);
  }, [activePet.id]);

  const saveLost = (next: LostPetPoster) => {
    setLost(next);
    try {
      window.localStorage.setItem(
        `${LOST_PET_STORAGE}-${activePet.id}`,
        JSON.stringify(next)
      );
    } catch {
      // Ignore
    }
  };

  if (!activeTool) return null;

  const boardingText = [
    `【${activePet.name} 住宿／寄宿照護交代單】`,
    `基本資料：${activePet.breed}｜${activePet.ageYears} 歲｜${activePet.weightKg} kg｜結紮：${activePet.neutered ? "是" : "否"}`,
    `過敏／體質：${activePet.allergies || "無特別註明"}`,
    `緊急醫院備案：${advanceNote?.emergencyHospital || "未設定"}`,
    ``,
    `🍽 餵食方式：${boarding.feeding}`,
    `💊 用藥與保健：${boarding.medication}`,
    `🐾 個性與禁忌：${boarding.temperament}`,
    `📞 飼主緊急聯絡：${boarding.emergencyContact || "請填寫電話"}`,
  ].join("\n");

  const lostPosterText = [
    `🚨【協尋｜急尋 ${activePet.name}（${activePet.breed}）】`,
    `品種體型：${activePet.breed}（約 ${activePet.ageYears} 歲 / ${activePet.weightKg} kg）`,
    `走失時間：${lost.lostTime || "待補充"}`,
    `走失地點：${lost.lostLocation || "待補充"}`,
    `外觀特徵：${lost.features || "待補充"}`,
    lost.chipNumber ? `晶片號碼：${lost.chipNumber}` : "",
    `聯絡電話：${lost.contactPhone || "待補充"}`,
    lost.rewardNote ? `備註：${lost.rewardNote}` : "",
    ``,
    `拜託各位朋友幫忙留意與轉傳，非常感謝！`,
  ]
    .filter(Boolean)
    .join("\n");

  const handleCopy = async (text: string, type: "boarding" | "lost") => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === "boarding") {
        setBoardingCopied(true);
        setTimeout(() => setBoardingCopied(false), 2000);
      } else {
        setLostCopied(true);
        setTimeout(() => setLostCopied(false), 2000);
      }
    } catch {
      // Ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
      <div className="max-h-[88vh] w-full max-w-[410px] overflow-y-auto rounded-3xl border border-[#EFE3D4] bg-[#FFFBF6] p-5 shadow-xl">
        {/* Modal Header */}
        <div className="no-print mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#4A2E1A]">
            {activeTool === "restock" && (
              <>
                <ShoppingCart className="h-4.5 w-4.5 text-[#9A633A]" />
                <span>補貨助手</span>
              </>
            )}
            {activeTool === "boarding" && (
              <>
                <Building2 className="h-4.5 w-4.5 text-[#497B60]" />
                <span>住宿交代單</span>
              </>
            )}
            {activeTool === "lost" && (
              <>
                <AlertTriangle className="h-4.5 w-4.5 text-[#C95C42]" />
                <span>協尋助手</span>
              </>
            )}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-[#8A705B] hover:bg-[#F3E7D8]"
            aria-label="關閉"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* TOOL 1: RESTOCK ASSISTANT */}
        {activeTool === "restock" && (
          <div className="space-y-3">
            <p className="text-xs text-[#7D634F]">
              追蹤 {activePet.name} 的常用耗材剩餘天數，快用完時一鍵加入補貨提醒！
            </p>

            <div className="space-y-2">
              {petRestock.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-[#E2D0BC] bg-white/70 px-3 py-4 text-center text-xs text-[#9B826D]">
                  尚無補貨品項，可於下方新增常用耗材。
                </p>
              ) : (
                petRestock.map((item) => {
                const status =
                  item.daysLeft <= 3
                    ? { label: "需補貨", cls: "bg-[#FDECEA] text-[#A53A2E]" }
                    : item.daysLeft <= 7
                      ? { label: "快用完", cls: "bg-[#FFF3E0] text-[#9A5B13]" }
                      : { label: "充足", cls: "bg-[#E6F3EE] text-[#2F735B]" };

                const isReminded = Boolean(remindedIds[item.id]);

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#EFE3D4] bg-white p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-[#4A2E1A]">
                        {item.name}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${status.cls}`}
                      >
                        {status.label} · 剩 {item.daysLeft} 天
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const updated = petRestock.map((it) =>
                            it.id === item.id
                              ? { ...it, daysLeft: Math.max(0, it.daysLeft - 1) }
                              : it
                          );
                          ensureRestockOwned(updated);
                        }}
                        className="rounded-lg border border-[#E5D4C1] px-2 py-1 text-[10px] font-semibold text-[#6B4E37]"
                      >
                        -1 天
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = petRestock.map((it) =>
                            it.id === item.id
                              ? { ...it, daysLeft: it.cycleDays }
                              : it
                          );
                          ensureRestockOwned(updated);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#EAF4EE] px-2 py-1 text-[10px] font-bold text-[#2E5341]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>已補貨</span>
                      </button>
                      <button
                        type="button"
                        disabled={isReminded}
                        onClick={() => {
                          const d = new Date(
                            Date.now() + Math.max(1, item.daysLeft) * 86400000
                          );
                          addReminder({
                            title: `補貨：${item.name}`,
                            category: "其他",
                            scope: "all",
                            dueText: `預估剩 ${item.daysLeft} 天，記得提前補貨`,
                            dueDate: getLocalDateString(d),
                            completed: false,
                          });
                          setRemindedIds((prev) => ({
                            ...prev,
                            [item.id]: true,
                          }));
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                          isReminded
                            ? "bg-[#F5E6D3] text-[#7A4B28]"
                            : "bg-[#9A633A] text-white"
                        }`}
                      >
                        {isReminded ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <BellPlus className="h-3 w-3" />
                        )}
                        <span>{isReminded ? "已加提醒" : "加補貨提醒"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          ensureRestockOwned(
                            petRestock.filter((it) => it.id !== item.id)
                          )
                        }
                        className="ml-auto rounded-lg p-1 text-[#B08A72] hover:text-[#B43C31]"
                        aria-label="刪除品項"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newItemName.trim()) return;
                const days = Math.max(1, Number(newItemDays) || 14);
                ensureRestockOwned([
                  ...petRestock,
                  {
                    id: `rs-${Date.now()}`,
                    petId: activePet.id,
                    name: newItemName.trim(),
                    daysLeft: days,
                    cycleDays: days,
                  },
                ]);
                setNewItemName("");
              }}
              className="flex gap-1.5 border-t border-[#EFE3D4] pt-3"
            >
              <input
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                placeholder="新增耗材（例：洗毛精）"
                className="min-w-0 flex-1 rounded-xl border border-[#E5D4C1] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#9A633A]"
              />
              <input
                type="number"
                min="1"
                value={newItemDays}
                onChange={(e) => setNewItemDays(e.target.value)}
                className="w-16 rounded-xl border border-[#E5D4C1] bg-white px-2 py-1.5 text-xs outline-none"
                title="可使用天數"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-0.5 rounded-xl bg-[#9A633A] px-3 py-1.5 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>新增</span>
              </button>
            </form>
          </div>
        )}

        {/* TOOL 2: BOARDING CARE SHEET */}
        {activeTool === "boarding" && (
          <div className="space-y-3 text-xs">
            <div className="rounded-2xl border border-[#CDE0D3] bg-[#F4FAF6] p-3 text-[#2E5341]">
              <p className="font-bold">
                {activePet.name}（{activePet.breed} · {activePet.ageYears} 歲 ·{" "}
                {activePet.weightKg} kg）
              </p>
              <p className="mt-0.5 text-[11px]">
                過敏備註：{activePet.allergies || "無"}
              </p>
              <p className="mt-0.5 text-[11px]">
                緊急醫院：{advanceNote?.emergencyHospital || "尚未設定"}
              </p>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#7A5D47]">
                每日餵食方式與份量
              </label>
              <textarea
                rows={2}
                value={boarding.feeding}
                onChange={(e) =>
                  saveBoarding({ ...boarding, feeding: e.target.value })
                }
                className="w-full rounded-xl border border-[#E5D4C1] bg-white p-2.5 text-xs outline-none focus:border-[#497B60]"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#7A5D47]">
                用藥與保健品交代
              </label>
              <textarea
                rows={2}
                value={boarding.medication}
                onChange={(e) =>
                  saveBoarding({ ...boarding, medication: e.target.value })
                }
                className="w-full rounded-xl border border-[#E5D4C1] bg-white p-2.5 text-xs outline-none focus:border-[#497B60]"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#7A5D47]">
                個性、安撫方式與禁忌
              </label>
              <textarea
                rows={2}
                value={boarding.temperament}
                onChange={(e) =>
                  saveBoarding({ ...boarding, temperament: e.target.value })
                }
                className="w-full rounded-xl border border-[#E5D4C1] bg-white p-2.5 text-xs outline-none focus:border-[#497B60]"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#7A5D47]">
                飼主／家人緊急聯絡電話
              </label>
              <input
                value={boarding.emergencyContact}
                onChange={(e) =>
                  saveBoarding({
                    ...boarding,
                    emergencyContact: e.target.value,
                  })
                }
                placeholder="例：陳小姐 0912-345-678"
                className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-2 text-xs outline-none focus:border-[#497B60]"
              />
            </div>

            <div className="no-print flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleCopy(boardingText, "boarding")}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#497B60] py-2.5 text-xs font-bold text-white hover:bg-[#3A654E]"
              >
                {boardingCopied ? (
                  <PackageCheck className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span>{boardingCopied ? "已複製交代單！" : "複製交代單文字"}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D8C1A8] bg-white px-4 py-2.5 text-xs font-bold text-[#6E4423]"
              >
                <Printer className="h-4 w-4" />
                <span>列印</span>
              </button>
            </div>
          </div>
        )}

        {/* TOOL 3: LOST PET POSTER ASSISTANT */}
        {activeTool === "lost" && (
          <div className="space-y-3 text-xs">
            {/* Live Poster Preview */}
            <div className="overflow-hidden rounded-2xl border-2 border-[#D14F42] bg-white shadow-sm">
              <div className="bg-[#D14F42] px-3 py-2 text-center text-white">
                <p className="text-sm font-black tracking-wide">
                  🚨 急尋毛孩：{activePet.name}（{activePet.breed}）
                </p>
              </div>
              <div className="flex items-center gap-3 p-3">
                <PoodleAvatar
                  name={activePet.name}
                  breed={activePet.breed}
                  avatarDataUrl={activePet.avatarDataUrl}
                  size="md"
                />
                <div className="min-w-0 flex-1 space-y-0.5 text-[11px] text-[#4A2E1A]">
                  <p>
                    <strong>體型：</strong>
                    {activePet.ageYears} 歲 / {activePet.weightKg} kg
                  </p>
                  <p className="truncate">
                    <strong>地點：</strong>
                    {lost.lostLocation || "請填寫走失地點"}
                  </p>
                  <p className="truncate">
                    <strong>特徵：</strong>
                    {lost.features}
                  </p>
                  <p className="font-bold text-[#A53A2E]">
                    📞 {lost.contactPhone || "請填寫聯絡電話"}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  走失時間
                </label>
                <input
                  value={lost.lostTime}
                  onChange={(e) =>
                    saveLost({ ...lost, lostTime: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  晶片號碼（選填）
                </label>
                <input
                  value={lost.chipNumber}
                  onChange={(e) =>
                    saveLost({ ...lost, chipNumber: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#7A5D47]">
                走失地點
              </label>
              <input
                value={lost.lostLocation}
                onChange={(e) =>
                  saveLost({ ...lost, lostLocation: e.target.value })
                }
                placeholder="例：台北市南港區中研公園附近"
                className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-1.5 text-xs outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#7A5D47]">
                外觀特徵／項圈顏色
              </label>
              <input
                value={lost.features}
                onChange={(e) =>
                  saveLost({ ...lost, features: e.target.value })
                }
                className="w-full rounded-xl border border-[#E5D4C1] bg-white px-3 py-1.5 text-xs outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  聯絡電話
                </label>
                <input
                  value={lost.contactPhone}
                  onChange={(e) =>
                    saveLost({ ...lost, contactPhone: e.target.value })
                  }
                  placeholder="09xx-xxx-xxx"
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#7A5D47]">
                  備註／謝禮
                </label>
                <input
                  value={lost.rewardNote}
                  onChange={(e) =>
                    saveLost({ ...lost, rewardNote: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#E5D4C1] bg-white px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
            </div>

            <div className="no-print flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleCopy(lostPosterText, "lost")}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C95C42] py-2.5 text-xs font-bold text-white hover:bg-[#AE4A32]"
              >
                {lostCopied ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span>{lostCopied ? "已複製協尋貼文！" : "複製協尋貼文"}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D8C1A8] bg-white px-4 py-2.5 text-xs font-bold text-[#6E4423]"
              >
                <Printer className="h-4 w-4" />
                <span>列印海報</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
