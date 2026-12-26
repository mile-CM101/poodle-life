"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Feather,
  Flame,
  Heart,
  HeartHandshake,
  MapPin,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { PoodleAvatar } from "@/components/PoodleAvatar";
import { useAppState } from "@/context/AppContext";

const EOL_STORAGE_KEY = "poodle-life-eol-v1";

const CARE_GOALS = [
  "以舒緩疼痛與安適為主",
  "視獸醫評估支持療法",
  "積極醫療救治",
];

const PLACE_OPTIONS = [
  "在家中熟悉環境",
  "在信賴的動物醫院",
  "依當時狀況決定",
];

const RESUSCITATION_OPTIONS = [
  "不施行急救，安詳離開",
  "依獸醫現場判斷",
  "希望盡力搶救",
];

const FAREWELL_OPTIONS = [
  "個別火化（保留骨灰）",
  "團體火化",
  "樹葬／花葬環保回歸",
  "尚未決定",
];

const MEMORIAL_OPTIONS = [
  "保留一撮毛髮",
  "印製掌印／鼻紋",
  "骨灰飾品／琉璃",
  "專屬紀念相冊",
  "放進最愛小被子與玩具",
];

interface EolChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

interface EolPlanData {
  careGoal: string;
  placePreference: string;
  resuscitation: string;
  vetContact: string;
  farewellType: string;
  funeralServiceName: string;
  funeralServicePhone: string;
  memorialChoices: string[];
  checklist: EolChecklistItem[];
  bucketList: string;
  letterToPet: string;
  updatedAt: string;
}

function getDefaultChecklist(): EolChecklistItem[] {
  return [
    {
      id: "eol-c1",
      text: "存好 24 小時急診與到府安寧獸醫的聯絡電話",
      checked: false,
    },
    {
      id: "eol-c2",
      text: "準備熟悉的小毯子、柔軟睡窩與看護墊",
      checked: false,
    },
    {
      id: "eol-c3",
      text: "留存清晰的日常照片、影片與腳掌印記",
      checked: false,
    },
    {
      id: "eol-c4",
      text: "與家人先溫柔討論並達成照護共識",
      checked: false,
    },
    {
      id: "eol-c5",
      text: "備妥濕紙巾、口腔清潔棉棒與保暖用品",
      checked: false,
    },
  ];
}

function buildDefaultPlan(emergencyHospital: string): EolPlanData {
  return {
    careGoal: CARE_GOALS[0],
    placePreference: PLACE_OPTIONS[0],
    resuscitation: RESUSCITATION_OPTIONS[0],
    vetContact: emergencyHospital || "",
    farewellType: FAREWELL_OPTIONS[0],
    funeralServiceName: "",
    funeralServicePhone: "",
    memorialChoices: ["保留一撮毛髮", "印製掌印／鼻紋"],
    checklist: getDefaultChecklist(),
    bucketList: "晒溫暖的太陽、吃一口最愛的小點心、聽家人溫柔說謝謝。",
    letterToPet: "",
    updatedAt: "",
  };
}

export function EndOfLifePlanTab() {
  const { state, activePet } = useAppState();
  const emergencyHospital = useMemo(
    () =>
      state.advanceCareNotes.find((n) => n.petId === activePet.id)
        ?.emergencyHospital ?? "",
    [state.advanceCareNotes, activePet.id]
  );

  const [plan, setPlan] = useState<EolPlanData>(() =>
    buildDefaultPlan(emergencyHospital)
  );
  const [resourceArea, setResourceArea] = useState("台北市");
  const [hydrated, setHydrated] = useState(false);
  const [newCheckText, setNewCheckText] = useState("");
  const [copied, setCopied] = useState(false);

  const storageKey = `${EOL_STORAGE_KEY}-${activePet.id}`;

  useEffect(() => {
    setHydrated(false);
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<EolPlanData>;
        setPlan({
          ...buildDefaultPlan(emergencyHospital),
          ...parsed,
          checklist: Array.isArray(parsed.checklist)
            ? parsed.checklist
            : getDefaultChecklist(),
          memorialChoices: Array.isArray(parsed.memorialChoices)
            ? parsed.memorialChoices
            : [],
        });
      } else {
        setPlan(buildDefaultPlan(emergencyHospital));
      }
    } catch {
      setPlan(buildDefaultPlan(emergencyHospital));
    } finally {
      setHydrated(true);
    }
  }, [storageKey, emergencyHospital]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(plan));
    } catch {
      // Ignore quota errors
    }
  }, [plan, hydrated, storageKey]);

  const updatePlan = (patch: Partial<EolPlanData>) => {
    const now = new Date();
    const updatedAt = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(
      2,
      "0"
    )}/${String(now.getDate()).padStart(2, "0")}`;
    setPlan((prev) => ({ ...prev, ...patch, updatedAt }));
  };

  const toggleMemorial = (label: string) => {
    const exists = plan.memorialChoices.includes(label);
    updatePlan({
      memorialChoices: exists
        ? plan.memorialChoices.filter((m) => m !== label)
        : [...plan.memorialChoices, label],
    });
  };

  const toggleChecklist = (id: string) => {
    updatePlan({
      checklist: plan.checklist.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    });
  };

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCheckText.trim()) return;
    updatePlan({
      checklist: [
        ...plan.checklist,
        {
          id: `eol-c-${Date.now()}`,
          text: newCheckText.trim(),
          checked: false,
        },
      ],
    });
    setNewCheckText("");
  };

  const handleDeleteChecklist = (id: string) => {
    updatePlan({
      checklist: plan.checklist.filter((item) => item.id !== id),
    });
  };

  const checkedCount = plan.checklist.filter((c) => c.checked).length;

  const summaryText = useMemo(() => {
    return [
      `【${activePet.name}（${activePet.breed}）臨終與安寧照護計畫】`,
      plan.updatedAt ? `最後更新：${plan.updatedAt}` : undefined,
      ``,
      `① 醫療與安寧意願`,
      `・照護方向：${plan.careGoal}`,
      `・陪伴地點偏好：${plan.placePreference}`,
      `・侵入性急救意願：${plan.resuscitation}`,
      `・急診／到府獸醫：${plan.vetContact || "尚未填寫"}`,
      ``,
      `② 告別與身後禮儀安排`,
      `・火化／回歸方式：${plan.farewellType}`,
      plan.funeralServiceName
        ? `・禮儀單位：${plan.funeralServiceName} ${plan.funeralServicePhone}`
        : `・禮儀單位：尚未填寫`,
      `・紀念方式：${plan.memorialChoices.join("、") || "尚未選擇"}`,
      ``,
      `③ 安心準備進度：${checkedCount} / ${plan.checklist.length}`,
      ...plan.checklist.map(
        (c) => `  ${c.checked ? "☑" : "☐"} ${c.text}`
      ),
      ``,
      `④ 最後溫柔心願`,
      plan.bucketList || "（尚未填寫）",
      plan.letterToPet.trim()
        ? `\n想對 ${activePet.name} 說的話：\n${plan.letterToPet}`
        : undefined,
    ]
      .filter((line): line is string => line !== undefined)
      .join("\n");
  }, [activePet, plan, checkedCount]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-4">
      {/* Gentle Intro Banner */}
      <section className="rounded-3xl border border-[#EED9C4] bg-gradient-to-br from-[#FFFDF9] to-[#FBF0E3] p-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <PoodleAvatar
            name={activePet.name}
            breed={activePet.breed}
            avatarDataUrl={activePet.avatarDataUrl}
            size="md"
          />
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#5C3A21]">
              <HeartHandshake className="h-4.5 w-4.5 text-[#9A633A]" />
              <span>{activePet.name} 的愛的延續</span>
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#7A5D47]">
              提前溫柔規劃安寧與告別安排，是為了在最需要陪伴的時刻，能把力氣都留給 {activePet.name}。
            </p>
            {plan.updatedAt && (
              <p className="mt-1 text-[10px] text-[#9B826D]">
                自動儲存於本機（更新於 {plan.updatedAt}）
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Integrated Hospice & Aftercare Resource Finder */}
      <section className="rounded-3xl border border-[#CDE0D3] bg-[#F4FAF6] p-4 shadow-xs">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#2E5341]">
            <MapPin className="h-4 w-4 text-[#497B60]" />
            <span>安寧照護與善終資源查詢</span>
          </h3>
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#497B60]">
            一鍵地圖搜尋
          </span>
        </div>
        <p className="mb-2.5 text-[11px] leading-relaxed text-[#4C705C]">
          輸入所在縣市或區域，快速查詢附近的到府安寧獸醫、24H 急診與合法寵物善終禮儀單位。
        </p>
        <input
          value={resourceArea}
          onChange={(e) => setResourceArea(e.target.value)}
          placeholder="例如：台北市、新北市板橋區、台中市"
          className="mb-2.5 w-full rounded-xl border border-[#CDE0D3] bg-white px-3 py-2 text-xs outline-none focus:border-[#497B60]"
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {[
            {
              label: "到府安寧獸醫",
              query: `${resourceArea || "台灣"} 寵物 到府安寧 獸醫`,
            },
            {
              label: "24H 急診動物醫院",
              query: `${resourceArea || "台灣"} 24小時 急診 動物醫院`,
            },
            {
              label: "合法寵物善終禮儀",
              query: `${resourceArea || "台灣"} 合法 寵物善終 火化 禮儀`,
            },
          ].map((resItem) => (
            <a
              key={resItem.label}
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                resItem.query
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1 rounded-xl border border-[#BBD4C4] bg-white px-2.5 py-2 text-[11px] font-bold text-[#2E5341] transition hover:bg-[#EAF4EE]"
            >
              <span>{resItem.label}</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          ))}
        </div>
        <div className="mt-2.5 rounded-xl bg-white/85 px-3 py-2 text-[11px] leading-relaxed text-[#4C705C]">
          <p className="font-bold text-[#2E5341]">挑選合法單位小提醒：</p>
          <p className="mt-0.5">
            建議確認寵物善終業者具備合法登記、公開個別火化流程與價格明細，並提前將聯繫資訊填入上方欄位與家人共享。
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() =>
                updatePlan({
                  vetContact: `${resourceArea || "住家附近"}到府安寧／24H 急診獸醫（待補電話）`,
                })
              }
              className="rounded-full border border-[#CDE0D3] bg-[#EAF4EE] px-2.5 py-0.5 text-[10px] font-bold text-[#2E5341]"
            >
              帶入「急診／安寧獸醫」備忘
            </button>
            <button
              type="button"
              onClick={() =>
                updatePlan({
                  funeralServiceName: `${resourceArea || "住家附近"}合法善終禮儀（待確認）`,
                })
              }
              className="rounded-full border border-[#CDE0D3] bg-[#EAF4EE] px-2.5 py-0.5 text-[10px] font-bold text-[#2E5341]"
            >
              帶入「善終禮儀」備忘
            </button>
          </div>
        </div>
      </section>

      {/* ① Medical & Comfort Preferences */}
      <section className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs space-y-3.5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
          <ShieldCheck className="h-4 w-4 text-[#497B60]" />
          <span>1. 醫療與安寧意願</span>
        </h3>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#7A5D47]">
            照護方向
          </p>
          <div className="flex flex-wrap gap-1.5">
            {CARE_GOALS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => updatePlan({ careGoal: opt })}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  plan.careGoal === opt
                    ? "bg-[#9A633A] text-white shadow-2xs"
                    : "border border-[#E5D4C1] bg-[#FFFBF6] text-[#6B4E37] hover:bg-[#FAF3EA]"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#7A5D47]">
            陪伴地點偏好
          </p>
          <div className="flex flex-wrap gap-1.5">
            {PLACE_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => updatePlan({ placePreference: opt })}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  plan.placePreference === opt
                    ? "bg-[#497B60] text-white shadow-2xs"
                    : "border border-[#DCE8E0] bg-[#F6FAF7] text-[#355E48] hover:bg-[#EAF4EE]"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#7A5D47]">
            侵入性急救意願
          </p>
          <div className="flex flex-wrap gap-1.5">
            {RESUSCITATION_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => updatePlan({ resuscitation: opt })}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  plan.resuscitation === opt
                    ? "bg-[#7F5230] text-white shadow-2xs"
                    : "border border-[#E5D4C1] bg-[#FFFBF6] text-[#6B4E37] hover:bg-[#FAF3EA]"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#7A5D47]">
            到府安寧／24H 急診獸醫聯絡資訊
          </label>
          <input
            value={plan.vetContact}
            onChange={(e) => updatePlan({ vetContact: e.target.value })}
            placeholder="例：幸福動物醫院 02-xxxx-xxxx（可到「就近獸醫院」設定）"
            className="w-full rounded-xl border border-[#E5D4C1] bg-[#FFFDF9] px-3 py-2 text-xs outline-none focus:border-[#9A633A]"
          />
        </div>
      </section>

      {/* ② Farewell & Funeral Arrangements */}
      <section className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs space-y-3.5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
          <Flame className="h-4 w-4 text-[#C28454]" />
          <span>2. 告別與身後禮儀安排</span>
        </h3>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#7A5D47]">
            火化／回歸自然方式
          </p>
          <div className="flex flex-wrap gap-1.5">
            {FAREWELL_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => updatePlan({ farewellType: opt })}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  plan.farewellType === opt
                    ? "bg-[#9A633A] text-white shadow-2xs"
                    : "border border-[#E5D4C1] bg-[#FFFBF6] text-[#6B4E37] hover:bg-[#FAF3EA]"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#7A5D47]">
              寵物禮儀單位（選填）
            </label>
            <input
              value={plan.funeralServiceName}
              onChange={(e) =>
                updatePlan({ funeralServiceName: e.target.value })
              }
              placeholder="名稱"
              className="w-full rounded-xl border border-[#E5D4C1] bg-[#FFFDF9] px-3 py-2 text-xs outline-none focus:border-[#9A633A]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#7A5D47]">
              禮儀聯絡電話
            </label>
            <input
              value={plan.funeralServicePhone}
              onChange={(e) =>
                updatePlan({ funeralServicePhone: e.target.value })
              }
              placeholder="09xx / 02-xxxx"
              className="w-full rounded-xl border border-[#E5D4C1] bg-[#FFFDF9] px-3 py-2 text-xs outline-none focus:border-[#9A633A]"
            />
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#7A5D47]">
            紀念方式（可複選）
          </p>
          <div className="flex flex-wrap gap-1.5">
            {MEMORIAL_OPTIONS.map((opt) => {
              const selected = plan.memorialChoices.includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => toggleMemorial(opt)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? "bg-[#F2DEC5] text-[#5C3A21] border border-[#C99B6D]"
                      : "border border-[#E8DACB] bg-white text-[#8A705B] hover:bg-[#FAF3EA]"
                  }`}
                >
                  {selected && <Check className="h-3 w-3 stroke-[2.5]" />}
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ③ Preparation Checklist */}
      <section className="rounded-3xl border border-[#EFE3D4] bg-white p-4 shadow-xs">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
            <Sparkles className="h-4 w-4 text-[#9A633A]" />
            <span>3. 臨終前安心準備清單</span>
          </h3>
          <span className="rounded-full bg-[#F5E6D3] px-2.5 py-0.5 text-[11px] font-bold text-[#7A4B28]">
            {checkedCount} / {plan.checklist.length}
          </span>
        </div>

        <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-[#F3E7D8]">
          <div
            className="h-full rounded-full bg-[#9A633A] transition-all duration-300"
            style={{
              width:
                plan.checklist.length > 0
                  ? `${Math.round((checkedCount / plan.checklist.length) * 100)}%`
                  : "0%",
            }}
          />
        </div>

        <div className="space-y-1.5">
          {plan.checklist.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2 rounded-xl px-1.5 py-1 hover:bg-[#FAF3EA]"
            >
              <button
                type="button"
                onClick={() => toggleChecklist(item.id)}
                className="flex min-w-0 flex-1 items-start gap-2.5 text-left text-xs"
              >
                <span
                  className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition ${
                    item.checked
                      ? "border-[#9A633A] bg-[#9A633A] text-white"
                      : "border-[#CBB39B] bg-white"
                  }`}
                >
                  {item.checked && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
                <span
                  className={`leading-relaxed ${
                    item.checked
                      ? "text-[#8A705B] line-through"
                      : "font-medium text-[#4A2E1A]"
                  }`}
                >
                  {item.text}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleDeleteChecklist(item.id)}
                aria-label="移除項目"
                className="no-print rounded-lg p-1 text-[#B8A18D] hover:bg-[#FDECEA] hover:text-[#B43C31]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddChecklist} className="no-print mt-3 flex gap-2">
          <input
            value={newCheckText}
            onChange={(e) => setNewCheckText(e.target.value)}
            placeholder="新增自訂準備項目..."
            className="flex-1 rounded-xl border border-[#E5D4C1] bg-[#FFFDF9] px-3 py-1.5 text-xs outline-none focus:border-[#9A633A]"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#9A633A] px-3 py-1.5 text-xs font-bold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>新增</span>
          </button>
        </form>
      </section>

      {/* ④ Bucket List & Letter */}
      <section className="rounded-3xl border border-[#EED9C4] bg-[#FBF2E6] p-4 shadow-xs space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-[#4A2E1A]">
          <Feather className="h-4 w-4 text-[#9A633A]" />
          <span>4. 最後心願清單與給 {activePet.name} 的信</span>
        </h3>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#7A5D47]">
            想陪 {activePet.name} 完成的小心願
          </label>
          <textarea
            rows={2}
            value={plan.bucketList}
            onChange={(e) => updatePlan({ bucketList: e.target.value })}
            placeholder="例：一起去公園曬太陽、吃一口最愛的點心、拍一張全家福"
            className="w-full rounded-xl border border-[#E5D4C1] bg-white p-2.5 text-xs leading-relaxed outline-none focus:border-[#9A633A]"
          />
        </div>

        <div>
          <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#7A5D47]">
            <Heart className="h-3.5 w-3.5 text-[#C9644A]" />
            <span>想對 {activePet.name} 說的一段話</span>
          </label>
          <textarea
            rows={4}
            value={plan.letterToPet}
            onChange={(e) => updatePlan({ letterToPet: e.target.value })}
            placeholder={`親愛的 ${activePet.name}，謝謝妳來到我們生命裡...`}
            className="w-full rounded-xl border border-[#E5D4C1] bg-white p-2.5 text-xs leading-relaxed outline-none focus:border-[#9A633A]"
          />
        </div>
      </section>

      {/* Export Actions */}
      <div className="no-print flex gap-2.5">
        <button
          type="button"
          onClick={handleCopy}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#9A633A] py-3 text-xs font-bold text-white shadow-xs transition hover:bg-[#7F4E29]"
        >
          {copied ? (
            <Check className="h-4 w-4" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          <span>{copied ? "已複製計畫給家人！" : "複製計畫給家人"}</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex items-center justify-center gap-1.5 rounded-full border border-[#CFAF8B] bg-white px-5 py-3 text-xs font-bold text-[#6E4423] shadow-xs transition hover:bg-[#FAF3EA]"
        >
          <Printer className="h-4 w-4" />
          <span>列印 / 存 PDF</span>
        </button>
      </div>
    </div>
  );
}
