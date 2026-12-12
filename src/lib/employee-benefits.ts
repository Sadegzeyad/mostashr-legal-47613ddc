// حساب مستحقات العامل — قانون العمل اليمني رقم (5) لسنة 1995 (قواعد استرشادية)
export type EBInput = {
  start: string;
  end: string;
  reason: string;
  wage: number;
  freq: "monthly" | "biweekly" | "weekly";
  insured: boolean;
  notified: boolean;
  leave: number;
  otDay: number;
  otNight: number;
  deductions: number;
};
export type EBResult =
  | {
      ok: true;
      days: number;
      years: number;
      items: { label: string; value: number; note?: string | undefined }[];
      gross: number;
      net: number;
      warnings: string[];
    }
  | { ok: false; error: string };

export function computeEB(i: EBInput): EBResult {
  if (!i.start || !i.end) return { ok: false, error: "يرجى تحديد تاريخي بدء وانتهاء العمل." };
  const s = new Date(i.start),
    e = new Date(i.end);
  if (e < s) return { ok: false, error: "تاريخ الانتهاء لا يمكن أن يكون قبل تاريخ البدء." };
  if (!(i.wage > 0)) return { ok: false, error: "يرجى إدخال أجر شهري أكبر من صفر." };
  const days = Math.round((e.getTime() - s.getTime()) / 86400000);
  const years = days / 365.25;
  const daily = i.wage / 30; // الأجر اليومي = الشهري ÷ 30
  const hourly = daily / 8; // الأجر الساعي = اليومي ÷ 8
  const eos = i.insured ? 0 : i.wage * years; // أجر شهر عن كل سنة لغير المشمول
  const leave = daily * i.leave;
  const noticeDays = i.notified ? 0 : i.freq === "monthly" ? 30 : i.freq === "biweekly" ? 15 : 7;
  const notice = daily * noticeDays;
  const ot = hourly * 1.5 * i.otDay + hourly * 2 * i.otNight; // 150% نهاري، 200% ليلي/عطل
  const arb = i.reason === "arbitrary" ? i.wage * 6 : 0; // سقف أعلى 6 أشهر
  const items = [
    {
      label: "مكافأة نهاية الخدمة",
      value: eos,
      note: i.insured ? "تُصرف من التأمينات" : undefined,
    },
    { label: `بدل الإجازات (${i.leave} يوم)`, value: leave },
    { label: `بدل الإشعار (${noticeDays} يوم)`, value: notice },
    { label: "أجر العمل الإضافي", value: ot },
  ];
  if (arb) items.push({ label: "تعويض الفصل التعسفي (حد أقصى)", value: arb });
  if (i.deductions > 0) items.push({ label: "الخصومات", value: -i.deductions });
  const gross = eos + leave + notice + ot + arb;
  const warnings: string[] = [];
  if (i.insured)
    warnings.push(
      "العامل مشمول بالتأمينات: مكافأة نهاية الخدمة تُصرف من المؤسسة العامة للتأمينات الاجتماعية وفقاً للقانون رقم (26) لسنة 1991.",
    );
  if (i.leave > 90)
    warnings.push("رصيد الإجازات يتجاوز 90 يوماً؛ قد يخضع ترحيله لتقدير جهة فض النزاع.");
  if (arb)
    warnings.push(
      "هذا هو السقف الأعلى الذي يجيزه القانون، والتقدير الفعلي قد يكون أقل ويعود لجهة فض النزاع المختصة.",
    );
  if (i.deductions > 0) warnings.push("تم خصم الخصومات المثبتة من الإجمالي.");
  return { ok: true, days, years, items, gross, net: Math.max(0, gross - i.deductions), warnings };
}
