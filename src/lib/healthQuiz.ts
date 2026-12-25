import { PersonalizedRecommendation, PetProfile } from "@/types/poodle";

export interface HealthQuizQuestion {
  id: string;
  step: number;
  dimension: string;
  question: string;
  options: string[];
}

export const HEALTH_QUIZ_QUESTIONS: HealthQuizQuestion[] = [
  {
    id: "activity",
    step: 1,
    dimension: "運動與代謝",
    question: "毛孩每天的散步與活動時間大約多久？",
    options: ["少於 15 分鐘", "15–30 分鐘", "30–60 分鐘", "60 分鐘以上"],
  },
  {
    id: "body_condition",
    step: 2,
    dimension: "體態評估",
    question: "摸肋骨與俯看腰身時，目前體態比較像哪一種？",
    options: ["偏瘦（肋骨明顯）", "標準理想（摸得到肋骨與腰線）", "微肉偏圓", "過重（摸不太到肋骨）"],
  },
  {
    id: "diet_habit",
    step: 3,
    dimension: "飲食習慣",
    question: "平時進食與挑食情況如何？",
    options: ["吃得快且不挑食", "偶爾挑食需拌肉/罐", "非常挑食常剩飯", "狼吞虎嚥容易噎到"],
  },
  {
    id: "water_intake",
    step: 4,
    dimension: "飲水習慣",
    question: "毛孩每天主動喝水的情況？",
    options: ["主動喝且水量足夠", "偏少需要誘導喝水", "喝很多且排尿頻繁", "不太確定"],
  },
  {
    id: "digestion",
    step: 5,
    dimension: "腸胃敏感",
    question: "近三個月有軟便、嘔吐或換糧不適的頻率？",
    options: ["幾乎沒有", "偶爾 1–2 次", "每月多次需特別顧", "長期腸胃偏敏感"],
  },
  {
    id: "skin_tear",
    step: 6,
    dimension: "皮膚與淚溝",
    question: "皮膚、耳朵或眼周淚溝目前最困擾的是？",
    options: ["大致健康清爽", "有明顯淚溝或淚痕", "容易搔癢或皮屑", "垂耳常有異味或發炎"],
  },
  {
    id: "dental",
    step: 7,
    dimension: "口腔保健",
    question: "平常幫毛孩刷牙或口腔清潔的頻率？",
    options: ["每天刷牙", "每週 3–4 次", "想到才刷／很少刷", "會抗拒不太給刷"],
  },
  {
    id: "joint_jump",
    step: 8,
    dimension: "關節保護",
    question: "毛孩有跳沙發／跳床，或偶爾抬後腳、走路咔咔聲嗎？",
    options: ["幾乎沒有跳高且步態穩", "常跳沙發但目前沒異常", "偶爾抬後腳或跳躍猶豫", "已有膝關節分級/關節問題"],
  },
  {
    id: "respiratory",
    step: 9,
    dimension: "呼吸道表現",
    question: "興奮、喝水後或半夜是否曾出現乾咳／鵝叫聲？",
    options: ["從未發生", "非常偶爾（一個月一次內）", "每週偶爾出現", "常發生需密切觀察"],
  },
  {
    id: "flooring",
    step: 10,
    dimension: "居家環境",
    question: "家中主要活動區域的地板材質是？",
    options: ["已有大面積止滑地墊/地毯", "木地板（部分止滑）", "磁磚／拋光石材（偏滑）", "多樓層常需上下樓梯"],
  },
  {
    id: "anxiety",
    step: 11,
    dimension: "情緒與壓力",
    question: "面對打雷、外出、看診或家人出門時的情緒？",
    options: ["穩定放鬆", "稍微緊張但可安撫", "明顯發抖吠叫", "疑似有分離焦慮"],
  },
  {
    id: "alone_time",
    step: 12,
    dimension: "日常互動",
    question: "毛孩每天獨處在家不跟人互動的時間？",
    options: ["幾乎有人陪（< 2 小時）", "2–5 小時", "5–8 小時", "超過 8 小時"],
  },
  {
    id: "top_goal",
    step: 13,
    dimension: "首要目標",
    question: "未來三個月，你最希望優先幫毛孩加強哪一項？",
    options: ["控制體重與改善挑食", "腸胃與皮膚淚溝穩定", "膝關節與呼吸道保健", "口腔清潔與熟齡活力"],
  },
];

export function buildFallbackRecommendations(
  pet: PetProfile,
  answers: Record<string, string>
): PersonalizedRecommendation {
  const isOverweight =
    answers.body_condition?.includes("微肉") ||
    answers.body_condition?.includes("過重");
  const isPicky =
    answers.diet_habit?.includes("挑食") ||
    answers.diet_habit?.includes("剩飯");
  const isFastEater = answers.diet_habit?.includes("狼吞虎嚥");
  const lowWater = answers.water_intake?.includes("偏少");
  const sensitiveGut =
    answers.digestion?.includes("每月多次") ||
    answers.digestion?.includes("長期");
  const hasTearStain = answers.skin_tear?.includes("淚溝");
  const hasSkinIssue =
    answers.skin_tear?.includes("搔癢") || answers.skin_tear?.includes("垂耳");
  const weakDental =
    answers.dental?.includes("想到才刷") ||
    answers.dental?.includes("抗拒");
  const jointRisk =
    answers.joint_jump?.includes("常跳") ||
    answers.joint_jump?.includes("抬後腳") ||
    answers.joint_jump?.includes("膝關節") ||
    pet.ageYears >= 7;
  const respRisk =
    answers.respiratory?.includes("每週") ||
    answers.respiratory?.includes("常發生");
  const slipperyFloor =
    answers.flooring?.includes("磁磚") || answers.flooring?.includes("樓梯");
  const hasAnxiety =
    answers.anxiety?.includes("發抖") || answers.anxiety?.includes("分離焦慮");
  const longAlone =
    answers.alone_time?.includes("5–8") || answers.alone_time?.includes("超過 8");

  const careFocus: string[] = [];
  if (jointRisk || slipperyFloor) careFocus.push("膝關節保護");
  if (sensitiveGut) careFocus.push("腸胃穩定");
  if (hasTearStain || hasSkinIssue) careFocus.push("淚溝／皮毛調理");
  if (weakDental) careFocus.push("日常口腔清潔");
  if (isOverweight) careFocus.push("體重熱量控制");
  if (respRisk) careFocus.push("氣管減壓照護");
  if (hasAnxiety || longAlone) careFocus.push("情緒減壓與益智互動");
  if (careFocus.length === 0) careFocus.push("全齡均衡保養");

  return {
    completedAt: new Date().toISOString(),
    answers,
    summary: `已依「${pet.name}」（${pet.breed}，${pet.ageYears} 歲，${pet.weightKg} kg）的 13 題問卷結果完成個人化適配分析。建議優先鎖定「${careFocus
      .slice(0, 3)
      .join("、")}」，先從最影響日常舒適度的項目調整，避免一次買太多重複商品。`,
    careFocus: careFocus.slice(0, 4),
    categories: {
      nutrition: [
        {
          name: isOverweight
            ? "小型犬低卡高纖主食糧（小顆粒）"
            : sensitiveGut
              ? "單一蛋白低敏腸胃配方糧"
              : "貴賓犬專屬小顆粒全齡／熟齡糧",
          priority: "高",
          reason: isOverweight
            ? "協助控制熱量密度並維持飽足感，減輕膝關節負擔。"
            : sensitiveGut
              ? "減少多蛋白過敏刺激與軟便機率。"
              : `符合 ${pet.breed} 口腔大小與 ${pet.weightKg} kg 代謝需求。`,
          caution: "換糧請採 7–10 天漸進混合比例，避免急性腹瀉。",
        },
        ...(isPicky || lowWater
          ? [
              {
                name: "無鹽低磷主食餐包／溫水拌鮮食",
                priority: "中" as const,
                reason: "提升適口性並同步補充日常水分攝取。",
                caution: "請扣除主食糧等值熱量，避免總熱量超標。",
              },
            ]
          : []),
      ],
      treats: [
        {
          name: weakDental
            ? "獸醫牙科認證（VOHC）潔牙骨（小型犬尺寸）"
            : "低敏單一肉源凍乾小丁（雞／鴨／鹿肉）",
          priority: weakDental ? "高" : "中",
          reason: weakDental
            ? "搭配不抗拒的咀嚼方式輔助減少牙菌斑累積。"
            : "體積小好控制熱量，適合做日常獎勵或訓練。",
          caution: "零食熱量不超過每日總熱量 10%，且須留意吞嚥尺寸。",
        },
        {
          name: hasTearStain ? "無人工色素天然蔬果低卡訓練點心" : "低脂雞胸肉條（無甘油調味）",
          priority: "中",
          reason: hasTearStain
            ? "避開色素與過鹹副原料，減少眼周淚痕色素沉積。"
            : "成分單純好消化，適合日常小量給予。",
        },
      ],
      supplements: [
        {
          name: jointRisk
            ? "關節保養粉（葡萄糖胺／UC-II／綠唇貽貝）"
            : "綜合益生菌（腸胃與免疫菌株）",
          priority: "高",
          reason: jointRisk
            ? "針對貴賓犬好發膝關節異位提供日常軟骨營養支持。"
            : "維持腸道菌叢平衡，改善排便型態與營養吸收。",
          caution: "保健品屬營養補充而非藥品；若有慢性病請先詢問獸醫。",
        },
        {
          name: hasTearStain || hasSkinIssue
            ? "高純度 Omega-3 深海魚油＋葉黃素"
            : respRisk
              ? "抗氧化與呼吸道日常支持營養素"
              : "寵物酵素牙膏／潔牙水",
          priority: "中",
          reason:
            hasTearStain || hasSkinIssue
              ? "支持皮毛屏障與眼周健康，減少乾燥與搔癢。"
              : respRisk
                ? "輔助維持黏膜穩定，並須同步做好體重與胸背管理。"
                : "溫和降低牙垢與口氣問題。",
        },
      ],
      toys: [
        {
          name: isFastEater || longAlone
            ? "嗅聞墊／藏食益智玩具"
            : "柔軟低衝擊布偶發聲玩具",
          priority: isFastEater || longAlone ? "高" : "中",
          reason:
            isFastEater || longAlone
              ? "放慢進食速度、消耗腦力，減少獨處焦慮與無聊吠叫。"
              : "降低激烈追逐跳躍對關節的衝擊。",
          caution: "避免給過硬牛骨或過小零件，防止牙齒斷裂或誤食。",
        },
        {
          name: hasAnxiety ? "慢食舔食墊（Lick Mat）" : "輕量繩結溫和拔河玩具",
          priority: "中",
          reason: hasAnxiety
            ? "舔食動作有助於穩定情緒，適合剪指甲或外出前安撫。"
            : "增進人犬互動，強度可控不傷膝蓋。",
        },
      ],
      accessories: [
        {
          name: respRisk
            ? "Y 型／H 型寬版減壓胸背帶（避開氣管壓迫）"
            : "輕量貼合胸背帶＋夜間反光牽繩",
          priority: respRisk ? "高" : "中",
          reason: respRisk
            ? "完全避開頸部氣管受力，大幅降低牽拉乾咳風險。"
            : "分散拉扯力量，夜間散步更安全。",
        },
        ...(slipperyFloor || jointRisk
          ? [
              {
                name: "居家高止滑地墊＋沙發上下寵物斜坡",
                priority: "高" as const,
                reason: "減少急轉打滑與跳上跳下，直接保護貴賓犬膝關節。",
              },
            ]
          : []),
        ...(lowWater
          ? [
              {
                name: "循環流動寵物飲水機（陶瓷／不鏽鋼）",
                priority: "中" as const,
                reason: "流動水源更能吸引毛孩主動多喝水，易清洗不易長粉刺。",
              },
            ]
          : []),
        ...(weakDental
          ? [
              {
                name: "超細軟毛指套牙刷＋潔牙濕巾",
                priority: "高" as const,
                reason: "從較不抗拒的觸碰開始建立每天 30 秒潔牙習慣。",
              },
            ]
          : []),
      ],
    },
    dailyCareTips: [
      `建議每日維持約 ${answers.activity || "20–40 分鐘"} 溫和散步，避免急煞急轉的丟球衝刺。`,
      weakDental
        ? "先用指套沾肉泥或酵素牙膏讓毛孩舔食，循序漸進刷上排臼齒外側。"
        : "維持每週至少 3–4 次刷牙與 2–3 次耳後／腋下梳毛防打結。",
      hasTearStain
        ? "每日早晚用無刺激溫水濕棉片輕拭眼周並擦乾毛髮，維持乾爽。"
        : "散步回家檢查肉墊並適時修剪腳底毛，預防室內打滑。",
    ],
    source: "local",
  };
}
