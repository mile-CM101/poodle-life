export type PoodleBreed = "玩具貴賓" | "迷你貴賓" | "茶杯貴賓";

export type RecordCategory =
  | "健檢"
  | "胃腸道"
  | "牙科"
  | "骨科"
  | "皮膚"
  | "其他";

export type ReminderCategory = "用藥" | "回診" | "美容" | "其他";

export type ReminderScope = "me" | "all";

export type ExpenseCategory =
  | "看診"
  | "飼料"
  | "零食"
  | "用品"
  | "美容"
  | "保險"
  | "住宿相關"
  | "其他";

export interface ExpenseLineItem {
  id: string;
  name: string;
  amount: number;
}

export interface ExpenseItem {
  id: string;
  petId: string;
  date: string; // YYYY/MM/DD
  category: ExpenseCategory;
  merchant: string;
  amount: number;
  items: ExpenseLineItem[];
  notes?: string;
}

export type ChibiAnimalType =
  | "poodle"
  | "dog_floppy"
  | "dog_pointy"
  | "cat";

export type ChibiAccessory =
  | "none"
  | "ribbon"
  | "scarf"
  | "crown"
  | "glasses";

export interface ChibiCameraConfig {
  animalType: ChibiAnimalType;
  furColor: string;
  earColor: string;
  muzzleColor: string;
  accessory: ChibiAccessory;
  cameraColor: string;
  label?: string;
}

export interface PetProfile {
  id: string;
  name: string;
  breed: PoodleBreed;
  ageYears: number;
  weightKg: number;
  neutered: boolean;
  allergies: string;
  avatarDataUrl?: string;
  cameraIconConfig?: ChibiCameraConfig;
}

export interface ReminderItem {
  id: string;
  petId: string;
  title: string;
  category: ReminderCategory;
  dueText: string;
  dueDate?: string; // YYYY-MM-DD
  time?: string; // HH:mm
  scope?: ReminderScope;
  completed: boolean;
}

export interface HealthRecord {
  id: string;
  petId: string;
  date: string; // YYYY/MM/DD
  title: string;
  category: RecordCategory;
  hospital: string;
  diagnosis: string;
  medication: string;
  nextFollowUp: string;
  notes?: string;
}

export interface VetPrepCheckItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface SymptomAssessment {
  id: string;
  petId: string;
  createdAt: string;
  userInput: string;
  intro: string;
  possibleChecks: string[];
  redFlags: string[];
  vetPrepChecklist: VetPrepCheckItem[];
  urgentBanner: string;
  isDemo?: boolean;
  photoDataUrl?: string;
  photoCapturedAt?: string;
  statusTag?: string;
  photoOnlyRecord?: boolean;
}

export interface RecommendationItem {
  name: string;
  reason: string;
  caution?: string;
  priority: "高" | "中";
}

export interface PersonalizedRecommendation {
  completedAt: string;
  answers: Record<string, string>;
  summary: string;
  careFocus: string[];
  categories: {
    nutrition: RecommendationItem[];
    treats: RecommendationItem[];
    supplements: RecommendationItem[];
    toys: RecommendationItem[];
    accessories: RecommendationItem[];
  };
  dailyCareTips: string[];
  source: "ai" | "local";
}

export interface WeeklyTask {
  id: string;
  petId: string;
  label: string;
  completed: boolean;
}

export interface AdvanceCareNote {
  petId: string;
  updatedAt: string;
  medicalPreference: string;
  comfortCarePlan: string;
  emergencyHospital: string;
  loveLetter: string;
}

export interface QualityCheckIn {
  id: string;
  petId: string;
  date: string;
  appetite: number; // 1-5
  energy: number; // 1-5
  comfort: number; // 1-5
  mobility: number; // 1-5
  happiness: number; // 1-5
  note?: string;
}

export interface VetComment {
  author?: string;
  rating?: string;
  text: string;
}

export interface FavoriteVet {
  id: string;
  name: string;
  address: string;
  phone: string;
  openingHours: string;
  lat: number | null;
  lng: number | null;
  is24h: boolean;
  petTypes?: string[];
  googleRating?: string;
  mapsUrl?: string;
  savedAt: string;
}

export type MealType = "早餐" | "午餐" | "晚餐" | "點心" | "保健品";

export type DietSource = "manual" | "qrcode" | "nfc";

export interface DietRecord {
  id: string;
  petId: string;
  date: string; // YYYY/MM/DD
  time: string; // HH:mm
  mealType: MealType;
  foodName: string;
  brand?: string;
  grams?: number;
  kcal?: number;
  source: DietSource;
  rawTag?: string;
  notes?: string;
}

export interface CommunityGroup {
  id: string;
  name: string;
  platform: "Facebook" | "LINE 社群" | "Dcard" | "Threads";
  badge: string;
  description: string;
  tags: string[];
  url: string;
}

export interface AppState {
  activePetId: string;
  pets: PetProfile[];
  reminders: ReminderItem[];
  records: HealthRecord[];
  assessments: SymptomAssessment[];
  weeklyTasks: WeeklyTask[];
  advanceCareNotes: AdvanceCareNote[];
  qualityCheckIns: QualityCheckIn[];
  favoriteVets?: FavoriteVet[];
  expenses?: ExpenseItem[];
  favoriteCommunities?: CommunityGroup[];
  dietRecords?: DietRecord[];
  userName?: string;
}
