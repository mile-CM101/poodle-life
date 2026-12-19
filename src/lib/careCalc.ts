import { PetProfile, PoodleBreed, ReminderItem } from "@/types/poodle";

export interface LifeStageInfo {
  stage: "幼犬期" | "成犬期" | "高齡期";
  ageRangeLabel: string;
  summary: string;
  mealsPerDay: string;
  kcalRange: string;
  keyFocus: string;
  breedTips: string[];
}

export function getLifeStageInfo(pet: PetProfile): LifeStageInfo {
  const safeWeight = Math.max(0.8, Math.min(20, pet.weightKg || 2.8));
  // RER = 70 * (weight_kg ^ 0.75)
  const rer = 70 * Math.pow(safeWeight, 0.75);

  let factorMin = 1.45;
  let factorMax = 1.7;
  let stage: LifeStageInfo["stage"] = "成犬期";
  let ageRangeLabel = "約 1–7 歲";
  let summary = "體力穩定，維持理想體態";
  let mealsPerDay = "2 餐";
  let keyFocus = "需留意牙齒保健與體重控制";

  if (pet.ageYears < 1) {
    stage = "幼犬期";
    ageRangeLabel = "1 歲以下";
    summary = "快速成長期，重視低血糖預防與免疫建立";
    mealsPerDay = "3–4 餐";
    factorMin = 2.0;
    factorMax = 2.5;
    keyFocus = "少量多餐防低血糖與社會化訓練";
  } else if (pet.ageYears >= 7) {
    stage = "高齡期";
    ageRangeLabel = "7 歲以上";
    summary = "熟齡緩步期，重視關節、心臟與安適生活品質";
    mealsPerDay = "2–3 餐";
    factorMin = 1.25;
    factorMax = 1.45;
    keyFocus = "保護膝關節與定期心肺牙科追蹤";
  } else if (pet.neutered) {
    factorMin = 1.4;
    factorMax = 1.65;
  }

  const minKcal = Math.round((rer * factorMin) / 10) * 10;
  const maxKcal = Math.round((rer * factorMax) / 10) * 10;

  return {
    stage,
    ageRangeLabel,
    summary,
    mealsPerDay,
    kcalRange: `${minKcal}–${maxKcal} kcal`,
    keyFocus,
    breedTips: getBreedTips(pet.breed),
  };
}

function getBreedTips(breed: PoodleBreed): string[] {
  switch (breed) {
    case "茶杯貴賓":
      return [
        "體型極嬌小，需特別注意低血糖與保暖，避免從沙發或高處跳落。",
        "建議使用極小顆粒飼料或濕糧，並分次餵食減少腸胃負擔。",
      ];
    case "玩具貴賓":
      return [
        "好發膝蓋骨異位（Patellar Luxation），居家建議鋪設防滑地墊並修剪腳底毛。",
        "齒列緊密容易累積牙結石，建議每週刷牙 3–4 次並定期口腔檢查。",
      ];
    case "迷你貴賓":
      return [
        "活動量較茶杯/玩具貴賓高，適合每日安排嗅聞遊戲與 30 分鐘穩健散步。",
        "留意垂耳通風與耳毛清潔，洗澡後務必徹底吹乾避免耳炎。",
      ];
  }
}

export interface CalendarSyncEvent {
  id: string;
  title: string;
  date?: string; // YYYY-MM-DD or YYYY/MM/DD
  time?: string; // HH:mm
  details?: string;
}

function parseEventDateRange(event: { date?: string; time?: string }) {
  const now = new Date();
  const normalizedDate = event.date?.replaceAll("/", "-").trim();
  const timeMatch = event.time?.match(/^(\d{1,2}):(\d{2})$/);

  let start = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  if (normalizedDate && /^\d{4}-\d{2}-\d{2}$/.test(normalizedDate)) {
    const [y, m, d] = normalizedDate.split("-").map(Number);
    const hh = timeMatch ? Number(timeMatch[1]) : 9;
    const mm = timeMatch ? Number(timeMatch[2]) : 0;
    start = new Date(y, m - 1, d, hh, mm, 0);
  }
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) =>
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(
      d.getHours()
    )}${pad(d.getMinutes())}00`;

  return {
    startStr: fmt(start),
    endStr: fmt(end),
    stampStr: fmt(now),
  };
}

function escapeIcsText(val: string): string {
  return val
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replace(/\r?\n/g, "\\n");
}

export function buildGoogleCalendarUrl(
  event: { title: string; date?: string; time?: string; details?: string },
  petName: string
): string {
  const { startStr, endStr } = parseEventDateRange(event);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `[${petName}] ${event.title}`,
    dates: `${startStr}/${endStr}`,
    details: event.details || "Poodle Life 照護行程提醒",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadEventsIcs(
  events: CalendarSyncEvent[],
  petName: string,
  filename: string
) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Poodle Life//Care Calendar//ZH-TW",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  for (const ev of events) {
    const { startStr, endStr, stampStr } = parseEventDateRange(ev);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.id}@poodle-life.app`,
      `DTSTAMP:${stampStr}`,
      `DTSTART:${startStr}`,
      `DTEND:${endStr}`,
      `SUMMARY:${escapeIcsText(`[${petName}] ${ev.title}`)}`,
      `DESCRIPTION:${escapeIcsText(ev.details || "Poodle Life 照護行程提醒")}`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");

  const blob = new Blob([lines.join("\r\n")], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadReminderIcs(reminder: ReminderItem, petName: string) {
  downloadEventsIcs(
    [
      {
        id: reminder.id,
        title: reminder.title,
        date: reminder.dueDate,
        time: reminder.time,
        details: `類別：${reminder.category}\n備註：${reminder.dueText}`,
      },
    ],
    petName,
    `poodle-life-${reminder.id}.ics`
  );
}
