// حاسبة مواعيد الطعن وفق القانون اليمني:
// - قانون المرافعات والتنفيذ المدني رقم (40) لسنة 2002م وتعديلاته
// - قانون الإجراءات الجزائية رقم (13) لسنة 1994م

export type YemeniAppealTypeId =
  | "civil_appeal"
  | "civil_cassation"
  | "reconsideration"
  | "urgent_appeal"
  | "criminal_appeal"
  | "criminal_cassation";

export interface YemeniAppealType {
  id: YemeniAppealTypeId;
  label: string;
  days: number;
  startDateLabel: string;
  legalBasis: string;
}

export const YEMENI_APPEAL_TYPES: readonly YemeniAppealType[] = [
  {
    id: "civil_appeal",
    label: "الاستئناف (مدني / تجاري / أحوال شخصية)",
    days: 60,
    startDateLabel: "تاريخ استلام نسخة الحكم أو الإعلان به",
    legalBasis: "المادتان (275) و(276) من قانون المرافعات والتنفيذ المدني رقم (40) لسنة 2002م",
  },
  {
    id: "civil_cassation",
    label: "الطعن بالنقض (مدني / تجاري / أحوال شخصية)",
    days: 60,
    startDateLabel: "تاريخ استلام نسخة الحكم الاستئنافي أو الإعلان به",
    legalBasis: "المادتان (275) و(292) من قانون المرافعات والتنفيذ المدني رقم (40) لسنة 2002م",
  },
  {
    id: "reconsideration",
    label: "التماس إعادة النظر",
    days: 30,
    startDateLabel: "تاريخ العلم أو ظهور سبب الالتماس",
    legalBasis: "المادتان (304) و(306) من قانون المرافعات والتنفيذ المدني رقم (40) لسنة 2002م",
  },
  {
    id: "urgent_appeal",
    label: "الاستئناف في القضايا المستعجلة والوقتية",
    days: 15,
    startDateLabel: "تاريخ استلام نسخة الحكم أو الإعلان به",
    legalBasis: "المادتان (242) و(275) من قانون المرافعات والتنفيذ المدني رقم (40) لسنة 2002م",
  },
  {
    id: "criminal_appeal",
    label: "الاستئناف الجزائي (للخصوم)",
    days: 15,
    startDateLabel: "تاريخ النطق بالحكم الحضوري أو الإعلان به",
    legalBasis: "المادة (417) من قانون الإجراءات الجزائية رقم (13) لسنة 1994م",
  },
  {
    id: "criminal_cassation",
    label: "النقض الجزائي / استئناف النيابة العامة",
    days: 40,
    startDateLabel: "تاريخ صدور الحكم أو الإعلان به",
    legalBasis: "المادتان (417) و(434) من قانون الإجراءات الجزائية رقم (13) لسنة 1994م",
  },
] as const;

export type DeadlineStatus = "active" | "last_day" | "expired";

export interface YemeniAppealDeadlineResult {
  appealType: YemeniAppealType;
  startDateIso: string;
  effectiveStartIso: string;
  rawEndDateIso: string;
  finalDeadlineIso: string;
  extendedForWeekend: boolean;
  originalWeekendDayName: string | null;
  remainingDays: number;
  status: DeadlineStatus;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const ARABIC_WEEKDAYS = [
  "الأحد",
  "الاثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
] as const;

const ARABIC_MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
] as const;

function parseIsoUtc(iso: string): Date | null {
  const match = ISO_DATE_RE.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    return null;
  }
  return dt;
}

function toIsoUtc(date: Date): string {
  const y = String(date.getUTCFullYear()).padStart(4, "0");
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysUtc(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function getTodayIsoLocal(): string {
  const now = new Date();
  const y = String(now.getFullYear()).padStart(4, "0");
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatArabicGregorianDate(iso: string): string {
  const dt = parseIsoUtc(iso);
  if (!dt) return iso;
  const weekday = ARABIC_WEEKDAYS[dt.getUTCDay()] ?? "";
  const month = ARABIC_MONTHS[dt.getUTCMonth()] ?? "";
  return `${weekday}، ${dt.getUTCDate()} ${month} ${dt.getUTCFullYear()}م`;
}

export function computeYemeniAppealDeadline(
  startDateIso: string,
  appealTypeId: YemeniAppealTypeId,
  todayIso?: string,
): YemeniAppealDeadlineResult | null {
  const appealType = YEMENI_APPEAL_TYPES.find((t) => t.id === appealTypeId);
  const startDt = parseIsoUtc(startDateIso);
  if (!appealType || !startDt) return null;

  // في القانون اليمني لا يُحسب يوم الإعلان/الاستلام، ويبدأ سريان الميعاد من اليوم التالي له
  const effectiveStartDt = addDaysUtc(startDt, 1);
  const rawEndDt = addDaysUtc(startDt, appealType.days);

  // العطلة الأسبوعية الرسمية للمحاكم في اليمن هي الجمعة (5) والسبت (6)
  // وإذا صادف آخر الميعاد عطلة رسمية يمتد تلقائياً إلى أول يوم عمل تالٍ (الأحد)
  const rawDayOfWeek = rawEndDt.getUTCDay();
  let finalDt = rawEndDt;
  let extendedForWeekend = false;
  let originalWeekendDayName: string | null = null;

  if (rawDayOfWeek === 5) {
    // الجمعة -> الأحد (+2)
    finalDt = addDaysUtc(rawEndDt, 2);
    extendedForWeekend = true;
    originalWeekendDayName = "الجمعة";
  } else if (rawDayOfWeek === 6) {
    // السبت -> الأحد (+1)
    finalDt = addDaysUtc(rawEndDt, 1);
    extendedForWeekend = true;
    originalWeekendDayName = "السبت";
  }

  const refTodayIso = todayIso ?? getTodayIsoLocal();
  const todayDt = parseIsoUtc(refTodayIso) ?? parseIsoUtc(getTodayIsoLocal())!;
  const msPerDay = 24 * 60 * 60 * 1000;
  const remainingDays = Math.round((finalDt.getTime() - todayDt.getTime()) / msPerDay);

  const status: DeadlineStatus =
    remainingDays > 0 ? "active" : remainingDays === 0 ? "last_day" : "expired";

  return {
    appealType,
    startDateIso: toIsoUtc(startDt),
    effectiveStartIso: toIsoUtc(effectiveStartDt),
    rawEndDateIso: toIsoUtc(rawEndDt),
    finalDeadlineIso: toIsoUtc(finalDt),
    extendedForWeekend,
    originalWeekendDayName,
    remainingDays,
    status,
  };
}
