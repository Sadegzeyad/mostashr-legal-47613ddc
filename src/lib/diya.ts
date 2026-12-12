// قواعد حاسبة الدية والأروش (ق. الجرائم والعقوبات م40 معدلة بق32/2006، م41، 42، 239)
export const DIYA_BASE = { intentional: 5_500_000, accidental: 1_600_000 } as const;
export const INJURIES: [string, string, number][] = [
  ["full_diya", "وفاة / زوال عضو مفرد أو حاسة كاملة", 1],
  ["jaifa_mamuma", "الجائفة / المأمومة / الدامغة", 1 / 3],
  ["naqila", "الناقلة", 0.15],
  ["hashima", "الهاشمة", 0.1],
  ["mowdhiha", "الموضحة", 0.05],
  ["simhaq", "السمحاق", 0.04],
  ["mutalahima", "المتلاحمة", 0.03],
  ["badhiha", "الباضعة", 0.02],
  ["damia_kubra", "الدامية الكبرى", 0.0125],
  ["damia_sughra", "الدامية الصغرى", 0.00625],
  ["kharisa", "الخارصة / الوارمة", 0.005],
  ["color_change", "تغيّر لون الجلد", 0.008],
];
export type Victim = "male" | "female" | "fetus";
export function computeDiya(crime: keyof typeof DIYA_BASE, victim: Victim, injury: string) {
  const base = DIYA_BASE[crime];
  let ratio = INJURIES.find((i) => i[0] === injury)?.[2] ?? 1;
  let amount = base * ratio;
  if (victim === "fetus") {
    ratio = 0.05;
    amount = base * 0.05;
  } // غرة الجنين
  else if (victim === "female") {
    if (injury === "full_diya")
      amount = base / 2; // نصف دية الرجل في النفس
    else if (amount > base / 3) amount = base / 3 + (amount - base / 3) / 2; // ما زاد عن الثلث يُنصّف
  }
  return { base, ratio, amount: Math.round(amount) };
}
