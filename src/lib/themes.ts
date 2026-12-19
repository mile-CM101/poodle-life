export type ThemeId =
  | "caramel-cream"
  | "sage-meadow"
  | "nordic-slate"
  | "rose-latte"
  | "oat-lavender"
  | "warm-matcha";

export interface AppTheme {
  id: ThemeId;
  name: string;
  subtitle: string;
  swatches: [string, string, string, string, string]; // [bg, soft, border, primary, text]
  backdrop: string;
  primaryHover: string;
  muted: string;
  contrastNote: string;
}

export const DEFAULT_THEME_ID: ThemeId = "caramel-cream";

export const APP_THEMES: AppTheme[] = [
  {
    id: "caramel-cream",
    name: "焦糖奶茶",
    subtitle: "預設溫暖奶油風",
    swatches: ["#FFFBF6", "#FAF3EA", "#EFE3D4", "#9A633A", "#3E2817"],
    backdrop: "#F3E9DC",
    primaryHover: "#7F4E29",
    muted: "#6F5846",
    contrastNote: "AAA 級清晰",
  },
  {
    id: "sage-meadow",
    name: "鼠尾草森林",
    subtitle: "清新護眼草木綠",
    swatches: ["#F6FAF7", "#EAF3EC", "#D3E4D7", "#2F6B4F", "#1B3527"],
    backdrop: "#E4EFE7",
    primaryHover: "#24543D",
    muted: "#456352",
    contrastNote: "AAA 級清晰",
  },
  {
    id: "nordic-slate",
    name: "海鹽藍莓",
    subtitle: "沉靜俐落北歐藍",
    swatches: ["#F6F9FC", "#EBF2F8", "#D3E1EE", "#2E5E8A", "#182D42"],
    backdrop: "#E3ECF5",
    primaryHover: "#23496C",
    muted: "#435D75",
    contrastNote: "AAA 級清晰",
  },
  {
    id: "rose-latte",
    name: "玫瑰拿鐵",
    subtitle: "柔和莫蘭迪莓粉",
    swatches: ["#FDF8F8", "#F7ECEC", "#EAD6D6", "#9E4B5A", "#3E1D24"],
    backdrop: "#F2E5E5",
    primaryHover: "#813A47",
    muted: "#6E4850",
    contrastNote: "AAA 級清晰",
  },
  {
    id: "oat-lavender",
    name: "燕麥薰衣草",
    subtitle: "溫柔舒緩淡紫調",
    swatches: ["#FAF8FC", "#F1ECF8", "#DFD5EC", "#634A94", "#281D3D"],
    backdrop: "#EAE3F3",
    primaryHover: "#4E3878",
    muted: "#574870",
    contrastNote: "AAA 級清晰",
  },
  {
    id: "warm-matcha",
    name: "暖日抹茶",
    subtitle: "自然療癒橄欖綠",
    swatches: ["#FAFBF5", "#F0F3E4", "#DCE3C5", "#5A6F2B", "#273112"],
    backdrop: "#E8ECD8",
    primaryHover: "#475821",
    muted: "#55613B",
    contrastNote: "AAA 級清晰",
  },
];
