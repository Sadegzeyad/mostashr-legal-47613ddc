import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Building2,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileSignature,
  FileText,
  Globe,
  MessageCircle,
  Phone,
  Printer,
  Scale,
  ShieldCheck,
  UserCheck,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app-ui";
import { WHATSAPP } from "@/components/side-drawer";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { cleanWhatsappUrl, useContactInfo } from "@/lib/contact-info";
import { ensureOwnProfile } from "@/lib/ensure-profile";

export const Route = createFileRoute("/appointments")({
  head: () => ({
    meta: [
      { title: "حجز المواعيد والتوكيلات القانونية — المُستشار" },
      {
        name: "description",
        content:
          "احجز موعداً حضورياً أو هاتفياً أو مرئياً مع مكتب المحامي عصام عبدالله مرفق، واستعرض دليل التوكيلات القضائية ومولّد مسودة التوكيل الرسمية.",
      },
      { property: "og:title", content: "حجز المواعيد والتوكيلات القانونية — المُستشار" },
      {
        property: "og:description",
        content:
          "احجز موعداً حضورياً أو هاتفياً أو مرئياً مع مكتب المحامي، وجهّز مسودة التوكيل القانوني المعتمد لدى المحاكم اليمنية.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AppointmentsPage,
});

type MeetingModeId = "in_person" | "phone" | "video";
type TimePeriodId = "morning" | "evening";
type PoaTypeId = "litigation" | "management" | "realestate" | "expats";

const MEETING_MODES: Array<{
  id: MeetingModeId;
  title: string;
  subtitle: string;
  icon: typeof Building2;
}> = [
  {
    id: "in_person",
    title: "مقابلة حضورية بمقر المكتب",
    subtitle: "حضور شخصي بمقر المكتب الرئيسي في صنعاء",
    icon: Building2,
  },
  {
    id: "phone",
    title: "استشارة هاتفية مجدولة",
    subtitle: "مكالمة هاتفية مباشرة محددة الوقت والتاريخ",
    icon: Phone,
  },
  {
    id: "video",
    title: "جلسة مرئية عن بُعد",
    subtitle: "عبر Google Meet / Zoom لقضايا المحافظات والمغتربين",
    icon: Video,
  },
];

const TIME_PERIODS: Array<{
  id: TimePeriodId;
  label: string;
  range: string;
}> = [
  { id: "morning", label: "الفترة الصباحية", range: "9:00 ص - 1:00 ظ" },
  { id: "evening", label: "الفترة المسائية", range: "4:00 ع - 8:00 م" },
];

const CASE_CATEGORIES = [
  "تجاري",
  "عقاري وأراضي",
  "تركات ومنازعات ورثة",
  "جنائي",
  "أحوال شخصية",
  "شركات وعقود",
] as const;

const POA_TYPES: Array<{
  id: PoaTypeId;
  title: string;
  subtitle: string;
  scopeNote: string;
  icon: typeof Scale;
}> = [
  {
    id: "litigation",
    title: "توكيل خاص بالخصومة والمرافعة والصلح والإبراء",
    subtitle: "أمام المحاكم والنيابات بجميع درجاتها",
    scopeNote: "يشمل الحضور والمرافعة وتقديم اللوائح والطعون واستلام الأحكام والصلح والإبراء.",
    icon: Scale,
  },
  {
    id: "management",
    title: "توكيل إدارة أموال ومتابعة المعاملات الرسمية",
    subtitle: "إدارة الأعيان والإيجارات والجهات الحكومية",
    scopeNote: "يخول الوكيل إدارة الأموال وتحصيل الإيرادات ومتابعة الدوائر الرسمية.",
    icon: UserCheck,
  },
  {
    id: "realestate",
    title: "توكيل بيع وإفراغ عقارات وأراضي",
    subtitle: "التصرف العقاري، الإفراغ، ونقل الملكية",
    scopeNote: "توكيل خاص ومقيّد بحدود العقار الموصوف والثمن المتفق عليه والتسجيل.",
    icon: FileSignature,
  },
  {
    id: "expats",
    title: "توكيلات المغتربين واليمنيين في الخارج",
    subtitle: "وكالة خارجية مصدقة قنصلياً ومن وزارة الخارجية",
    scopeNote: "يُحرر عبر القنصلية اليمنية في بلد الإقامة ويُصادق عليه من الخارجية.",
    icon: Globe,
  },
];

const NOTARIZATION_REQUIREMENTS = [
  {
    title: "أصل البطاقة الشخصية الإلكترونية سارية المفعول للموكل",
    detail: "يشترط حضور الموكل شخصياً أمام أمين/قلم التوثيق بالمحكمة مع أصل الهوية السارية.",
  },
  {
    title: "حضور شاهدي عدل مع إثباتات هويتهم",
    detail: "تواجد شاهدين بالغي الأهلية للتعريف والتوقيع على محضر التوكيل الرسمي.",
  },
  {
    title: "إجراءات المغتربين واليمنيين في الخارج",
    detail:
      "التصديق على الوكالة من السفارة أو القنصلية اليمنية ثم اعتمادها من وزارة الخارجية بصنعاء أو عدن.",
  },
];

function getTomorrowIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split("T")[0];
}

function generateAppointmentCode(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `APPT-${year}-${suffix}`;
}

function buildPoaDraftText(params: {
  poaType: PoaTypeId;
  principal: string;
  agent: string;
  subject: string;
}): string {
  const principalName = params.principal.trim() || "............................";
  const agentName = params.agent.trim() || "المحامي / عصام عبدالله مرفق";
  const caseOrProperty =
    params.subject.trim() || "................................................";
  const todayLabel = new Date().toLocaleDateString("ar-YE", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  switch (params.poaType) {
    case "litigation":
      return [
        "بسم الله الرحمن الرحيم",
        "مسودة توكيل شرعي وقضائي خاص بالخصومة والمرافعة",
        "",
        `أقر أنا الموقع أدناه/ ${principalName}، بكامل أهليتي الشرعية والقانونية وطوع إرادتي واختياري، بأنني قد وكلت وأقمت مقامي المحترم/ ${agentName}،`,
        `ليقوم مقامي وينوب عني في المرافعة والمدافعة والخصومة أمام كافة المحاكم الابتدائية والاستئنافية والمحكمة العليا والنيابات وجهات الضبط والجهات الإدارية في اليمن،`,
        `وذلك فيما يتعلق بـ: (${caseOrProperty}).`,
        "",
        "وله في سبيل ذلك حق تقديم الدعاوى والدفوع واللوائح والطعون بالاستئناف والنقض والالتماس، وتقديم البينات والاعتراض عليها، والإنكار والطعن بالتزوير، وطلب الحجز التحفظي وتنفيذ الأحكام، كما فوضته بالصلح والإبراء والإقرار والتنازل وقبض الحقوق المحكوم بها بموافقة الموكل، وحق توكيل الغير فيما وُكّل فيه كلاً أو جزءاً.",
        "",
        `حرر للاعتماد لدى قلم التوثيق المختص بتاريخ: ${todayLabel}`,
        "الموكل: ............................    الشاهدان: 1- .................  2- .................",
      ].join("\n");

    case "management":
      return [
        "بسم الله الرحمن الرحيم",
        "مسودة توكيل خاص بإدارة الأموال ومتابعة المعاملات الرسمية",
        "",
        `أقر أنا/ ${principalName}، بكامل أهليتي الشرعية والقانونية، بأنني قد وكلت وأقمت مقامي/ ${agentName}،`,
        `لإدارة ومتابعة شؤون: (${caseOrProperty}).`,
        "",
        "وله بموجب هذه الوكالة حق التوقيع على عقود الإيجار وتجديدها واستلام الإيجارات وتسليم سندات القبض، ومراجعة الجهات الحكومية والأمنية والمالية والسجل العقاري ومكاتب الضرائب والأشغال والبلديات، وتقديم الطلبات واستلام الوثائق والمعاملات الرسمية الخاصة بذلك دون حق البيع أو الرهن إلا بتفويض خطي لاحق.",
        "",
        `حرر للاعتماد لدى قلم التوثيق المختص بتاريخ: ${todayLabel}`,
        "الموكل: ............................    الشاهدان: 1- .................  2- .................",
      ].join("\n");

    case "realestate":
      return [
        "بسم الله الرحمن الرحيم",
        "مسودة توكيل خاص ببيع وإفراغ عقار / أرض",
        "",
        `أقر أنا المالك والموقع أدناه/ ${principalName}، بكامل أهليتي الشرعية والقانونية، بأنني قد وكلت/ ${agentName}،`,
        `ببيع وإفراغ ونقل ملكية العقار الموصوف بـ: (${caseOrProperty})،`,
        "وفقاً لوثائق الملكية والبصائر الشرعية المرفقة، وله حق التفاوض وتوقيع عقد البيع الابتدائي والنهائي أمام قلم التوثيق والسجل العقاري، واستلام الثمن المتفق عليه، وتسليم أصل البصائر والمستندات للمشتري بعد تمام السداد.",
        "",
        "تنبيه نظامي: يظل هذا التوكيل مقيداً بالعين العقارية المحددة أعلاه فقط ولا ينصرف إلى غيرها.",
        `حرر للاعتماد لدى قلم التوثيق المختص بتاريخ: ${todayLabel}`,
        "الموكل: ............................    الشاهدان: 1- .................  2- .................",
      ].join("\n");

    case "expats":
      return [
        "بسم الله الرحمن الرحيم",
        "مسودة توكيل مغترب معتمد للتصديق القنصلي",
        "",
        `أقر أنا المواطن اليمني المقيم في الخارج/ ${principalName}، بكامل أهليتي الشرعية والقانونية، بأنني قد وكلت وأقمت مقامي في الجمهورية اليمنية المحترم/ ${agentName}،`,
        `وذلك للقيام بمهام المتابعة والمرافعة وإدارة الشأن المحدد في: (${caseOrProperty})،`,
        "أمام كافة المحاكم والنيابات والجهات الرسمية والسجل العقاري ومكاتب التوثيق، وله كافة صلاحيات الحضور وتقديم الطلبات واللوائح واستلام المستندات والتمثيل القانوني الكامل نيابة عني طوال مدة غيابي.",
        "",
        "إجراء الاعتماد: يُصدّق هذا المحرر لدى السفارة أو القنصلية اليمنية في بلد الإقامة، ثم يُعمد لدى وزارة الخارجية بالجمهورية اليمنية (صنعاء / عدن).",
        `التاريخ: ${todayLabel}`,
        "الموكل: ............................    المصادقة القنصلية: ............................",
      ].join("\n");
  }
}

export function AppointmentsPage() {
  const { user } = useAuth();
  const { data: contact } = useContactInfo();
  const primaryWa = contact.whatsappPrimary || WHATSAPP;

  const [activeTab, setActiveTab] = useState<"appointments" | "poa">("appointments");

  // حالة حجز المواعيد
  const [meetingMode, setMeetingMode] = useState<MeetingModeId>("in_person");
  const [preferredDate, setPreferredDate] = useState<string>(getTomorrowIsoDate);
  const [timePeriod, setTimePeriod] = useState<TimePeriodId>("morning");
  const [caseCategory, setCaseCategory] = useState<string>(CASE_CATEGORIES[0]);
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [summary, setSummary] = useState("");
  const [apptError, setApptError] = useState("");
  const [isSubmittingAppt, setIsSubmittingAppt] = useState(false);
  const [bookingResult, setBookingResult] = useState<{
    code: string;
    waUrl: string;
  } | null>(null);

  // حالة التوكيلات القانونية
  const [poaType, setPoaType] = useState<PoaTypeId>("litigation");
  const [principalName, setPrincipalName] = useState("");
  const [agentName, setAgentName] = useState("المحامي / عصام عبدالله مرفق");
  const [poaSubject, setPoaSubject] = useState("");
  const [showDraft, setShowDraft] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);

  const selectedModeObj = MEETING_MODES.find((m) => m.id === meetingMode) ?? MEETING_MODES[0];
  const selectedPeriodObj = TIME_PERIODS.find((p) => p.id === timePeriod) ?? TIME_PERIODS[0];
  const selectedPoaObj = POA_TYPES.find((p) => p.id === poaType) ?? POA_TYPES[0];

  const draftText = useMemo(
    () =>
      buildPoaDraftText({
        poaType,
        principal: principalName,
        agent: agentName,
        subject: poaSubject,
      }),
    [poaType, principalName, agentName, poaSubject],
  );

  const handleConfirmAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingAppt) return;
    setApptError("");

    const cleanName = clientName.trim();
    const cleanPhone = clientPhone.trim();
    const cleanSummary = summary.trim();

    if (cleanName.length < 2) {
      setApptError("يرجى إدخال الاسم الكامل.");
      return;
    }
    if (!/^[+\d٠-٩۰-۹\s-]{7,18}$/.test(cleanPhone)) {
      setApptError("يرجى إدخال رقم هاتف صحيح للتواصل.");
      return;
    }
    if (!preferredDate) {
      setApptError("يرجى تحديد اليوم المناسب للموعد.");
      return;
    }
    if (cleanSummary.length < 8) {
      setApptError("يرجى كتابة ملخص موجز لموضوع المقابلة.");
      return;
    }

    setIsSubmittingAppt(true);
    try {
      const code = generateAppointmentCode();
      if (user) {
        await ensureOwnProfile(user);
      }
      const { error: insertErr } = await supabase.from("requests").insert({
        card_id: "appointments",
        user_id: user?.id ?? null,
        status: "new",
        notes: `${selectedModeObj.title} — ${preferredDate} (${selectedPeriodObj.label}) — ${cleanSummary}`,
        details: {
          code,
          meetingMode,
          meetingModeTitle: selectedModeObj.title,
          preferredDate,
          timePeriod,
          timePeriodRange: selectedPeriodObj.range,
          caseCategory,
          clientName: cleanName,
          clientPhone: cleanPhone,
        },
      });

      const message = [
        "السلام عليكم، أرغب في تأكيد حجز موعد قانوني:",
        `رقم الحجز: ${code}`,
        `طريقة اللقاء: ${selectedModeObj.title}`,
        `التاريخ المطلوب: ${preferredDate}`,
        `الفترة الزمنية: ${selectedPeriodObj.label} (${selectedPeriodObj.range})`,
        `نوع النزاع: ${caseCategory}`,
        `الاسم: ${cleanName}`,
        `رقم الهاتف: ${cleanPhone}`,
        `موضوع المقابلة: ${cleanSummary}`,
        "— أُرسل من بوابة حجز المواعيد في منصة المستشار",
      ].join("\n");

      const waUrl = cleanWhatsappUrl(primaryWa, message);
      setBookingResult({ code, waUrl });
      if (insertErr) {
        toast.warning(`تم تجهيز الموعد برقم ${code}؛ يمكنك إرساله مباشرة عبر واتساب.`);
      } else {
        toast.success(`تم تسجيل طلب الموعد برقم ${code} بنجاح`);
      }
    } finally {
      setIsSubmittingAppt(false);
    }
  };

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draftText);
      setCopiedDraft(true);
      toast.success("تم نسخ نص مسودة التوكيل");
      setTimeout(() => setCopiedDraft(false), 2000);
    } catch {
      toast.error("تعذّر النسخ؛ يمكنك تحديد النص ونسخه يدوياً.");
    }
  };

  const poaWhatsAppUrl = useMemo(() => {
    const message = [
      "السلام عليكم، أرغب في طلب توكيل محامي المنصة:",
      `نوع التوكيل: ${selectedPoaObj.title}`,
      principalName.trim() ? `اسم الموكل: ${principalName.trim()}` : "",
      poaSubject.trim() ? `بيانات القضية / العقار: ${poaSubject.trim()}` : "",
      "أرجو تزويدي بالبيانات الكاملة للاعتماد لدى قلم التوثيق.",
      "— أُرسل من بوابة التوكيلات في منصة المستشار",
    ]
      .filter(Boolean)
      .join("\n");
    return cleanWhatsappUrl(primaryWa, message);
  }, [primaryWa, selectedPoaObj.title, principalName, poaSubject]);

  const inputCls =
    "w-full rounded-xl border border-[var(--gold-border)] bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-[var(--gold-primary)]";

  return (
    <div className="min-h-screen pb-28">
      <div className="print:hidden">
        <PageHeader title="حجز المواعيد والتوكيلات" />
        <main className="mx-auto max-w-xl space-y-4 p-4">
          {/* شريط التبويب الثنائي العلوي */}
          <div
            role="tablist"
            aria-label="أقسام المواعيد والتوكيلات"
            className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--gold-border)] bg-card p-1.5 shadow-[var(--soft-shadow)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "appointments"}
              onClick={() => setActiveTab("appointments")}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === "appointments"
                  ? "bg-[#0F2E36] text-[#C9A24A] shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <CalendarCheck className="h-4 w-4 shrink-0" />
              <span>حجز موعد قانوني</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "poa"}
              onClick={() => setActiveTab("poa")}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === "poa"
                  ? "bg-[#0F2E36] text-[#C9A24A] shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <FileSignature className="h-4 w-4 shrink-0" />
              <span>التوكيلات القضائية والشرعية</span>
            </button>
          </div>

          {activeTab === "appointments" ? (
            <div className="space-y-4">
              {bookingResult ? (
                <section className="space-y-4 rounded-2xl border border-[var(--gold-border)] bg-card p-5 text-center shadow-[var(--soft-shadow)]">
                  <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-extrabold text-foreground">
                      تم تجهيز طلب الموعد بنجاح
                    </h2>
                    <p className="text-xs leading-6 text-muted-foreground">
                      اضغط على زر تأكيد الواتساب لإرسال تفاصيل الموعد مباشرة إلى سكرتارية المكتب.
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[#C9A24A] bg-[#C9A24A]/10 px-4 py-2.5">
                    <span className="text-xs font-semibold text-muted-foreground">رقم الحجز:</span>
                    <span
                      dir="ltr"
                      className="font-mono text-base font-extrabold tabular-nums text-[#0F2E36] dark:text-[#C9A24A]"
                    >
                      {bookingResult.code}
                    </span>
                  </div>

                  <div className="rounded-xl border border-border bg-background/70 p-3 text-right text-xs space-y-1.5">
                    <p className="font-bold text-foreground">{selectedModeObj.title}</p>
                    <p className="text-muted-foreground">
                      التاريخ:{" "}
                      <span className="font-semibold text-foreground">{preferredDate}</span> ·{" "}
                      {selectedPeriodObj.label} ({selectedPeriodObj.range})
                    </p>
                    <p className="text-muted-foreground">
                      المجال: <span className="font-semibold text-foreground">{caseCategory}</span>
                    </p>
                  </div>

                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <a
                      href={bookingResult.waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-extrabold text-white transition-opacity hover:opacity-95"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>تأكيد الحجز عبر واتساب</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setBookingResult(null)}
                      className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:border-[var(--gold-primary)] cursor-pointer"
                    >
                      حجز موعد آخر
                    </button>
                  </div>
                </section>
              ) : (
                <form onSubmit={handleConfirmAppointment} className="space-y-4">
                  {/* 1. اختيار طريقة اللقاء */}
                  <section className="space-y-3 rounded-2xl border border-[var(--gold-border)] bg-card p-4 shadow-[var(--soft-shadow)]">
                    <h2 className="text-sm font-extrabold text-foreground">
                      1. اختر طريقة اللقاء المناسبة
                    </h2>
                    <div className="grid grid-cols-1 gap-2.5">
                      {MEETING_MODES.map((mode) => {
                        const Icon = mode.icon;
                        const active = meetingMode === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setMeetingMode(mode.id)}
                            className={`flex min-h-[56px] w-full items-center gap-3 rounded-xl border p-3 text-right transition-colors cursor-pointer ${
                              active
                                ? "border-[#C9A24A] bg-[var(--gold-wash)]"
                                : "border-border bg-background/60 hover:border-[#C9A24A]/50"
                            }`}
                          >
                            <span
                              className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                                active
                                  ? "bg-[#0F2E36] text-[#C9A24A]"
                                  : "bg-muted text-[var(--gold-primary)]"
                              }`}
                            >
                              <Icon className="h-5 w-5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs sm:text-sm font-bold text-foreground">
                                {mode.title}
                              </p>
                              <p className="text-[11px] leading-5 text-muted-foreground">
                                {mode.subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* 2. التوقيت ونوع النزاع */}
                  <section className="space-y-4 rounded-2xl border border-[var(--gold-border)] bg-card p-4 shadow-[var(--soft-shadow)]">
                    <h2 className="text-sm font-extrabold text-foreground">
                      2. التوقيت ومجال الموعد
                    </h2>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="appointment-date"
                        className="flex items-center gap-1.5 text-xs font-bold text-foreground"
                      >
                        <Calendar className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
                        <span>اليوم المناسب</span>
                      </label>
                      <input
                        id="appointment-date"
                        type="date"
                        required
                        value={preferredDate}
                        onChange={(e) => setPreferredDate(e.target.value)}
                        className={inputCls}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                        <Clock className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
                        <span>الفترة الزمنية</span>
                      </span>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {TIME_PERIODS.map((period) => {
                          const active = timePeriod === period.id;
                          return (
                            <button
                              key={period.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setTimePeriod(period.id)}
                              className={`flex min-h-[48px] flex-col items-start justify-center rounded-xl border px-3.5 py-2 text-right transition-colors cursor-pointer ${
                                active
                                  ? "border-[#C9A24A] bg-[var(--gold-wash)]"
                                  : "border-border bg-background/60 hover:border-[#C9A24A]/50"
                              }`}
                            >
                              <span className="text-xs font-bold text-foreground">
                                {period.label}
                              </span>
                              <span className="text-[11px] tabular-nums text-muted-foreground">
                                {period.range}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="appointment-category"
                        className="block text-xs font-bold text-foreground"
                      >
                        نوع النزاع أو الاستشارة
                      </label>
                      <select
                        id="appointment-category"
                        value={caseCategory}
                        onChange={(e) => setCaseCategory(e.target.value)}
                        className={inputCls}
                      >
                        {CASE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </section>

                  {/* 3. البيانات الشخصية وملخص المقابلة */}
                  <section className="space-y-3 rounded-2xl border border-[var(--gold-border)] bg-card p-4 shadow-[var(--soft-shadow)]">
                    <h2 className="text-sm font-extrabold text-foreground">
                      3. بيانات التواصل وموضوع المقابلة
                    </h2>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="appointment-name"
                        className="block text-xs font-bold text-foreground"
                      >
                        الاسم الكامل
                      </label>
                      <input
                        id="appointment-name"
                        type="text"
                        required
                        placeholder="أدخل اسمك الثلاثي"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        className={inputCls}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="appointment-phone"
                        className="block text-xs font-bold text-foreground"
                      >
                        رقم الهاتف (أو الواتساب للمغتربين)
                      </label>
                      <input
                        id="appointment-phone"
                        type="tel"
                        required
                        dir="ltr"
                        placeholder="770000000"
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        className={inputCls}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="appointment-summary"
                        className="block text-xs font-bold text-foreground"
                      >
                        ملخص موجز لموضوع المقابلة
                      </label>
                      <textarea
                        id="appointment-summary"
                        required
                        rows={3}
                        placeholder="اذكر بإيجاز موضوع اللقاء والمستندات المتوفرة لديك..."
                        value={summary}
                        onChange={(e) => setSummary(e.target.value)}
                        className={inputCls}
                      />
                    </div>

                    {apptError && (
                      <p role="alert" className="text-xs font-bold text-destructive">
                        {apptError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmittingAppt}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F2E36] px-4 py-3 text-sm font-extrabold text-[#C9A24A] shadow-sm transition-colors hover:bg-[#163C46] disabled:opacity-60 cursor-pointer"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>
                        {isSubmittingAppt ? "جارٍ حفظ الموعد..." : "تأكيد الموعد عبر واتساب المكتب"}
                      </span>
                    </button>
                  </section>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* 1. أنواع التوكيلات الرسمية المعتمدة في القضاء اليمني */}
              <section className="space-y-3 rounded-2xl border border-[var(--gold-border)] bg-card p-4 shadow-[var(--soft-shadow)]">
                <div className="space-y-1">
                  <h2 className="text-sm font-extrabold text-foreground">
                    أنواع التوكيلات الرسمية المعتمدة في القضاء اليمني
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    اختر نوع التوكيل لتجهيز صيغته المعتمدة ومراجعة متطلباته النظامية.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {POA_TYPES.map((item) => {
                    const Icon = item.icon;
                    const active = poaType === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPoaType(item.id)}
                        className={`flex w-full items-start gap-3 rounded-xl border p-3 text-right transition-colors cursor-pointer ${
                          active
                            ? "border-[#C9A24A] bg-[var(--gold-wash)]"
                            : "border-border bg-background/60 hover:border-[#C9A24A]/50"
                        }`}
                      >
                        <span
                          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                            active
                              ? "bg-[#0F2E36] text-[#C9A24A]"
                              : "bg-muted text-[var(--gold-primary)]"
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-xs sm:text-sm font-bold text-foreground">
                            {item.title}
                          </p>
                          <p className="text-[11px] font-medium text-[var(--text-gold)]">
                            {item.subtitle}
                          </p>
                          <p className="text-[11px] leading-5 text-muted-foreground">
                            {item.scopeNote}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 2. دليل متطلبات التوثيق لدى قلم التوثيق بالمحكمة */}
              <section className="space-y-3 rounded-2xl border border-[var(--gold-border)] bg-card p-4 shadow-[var(--soft-shadow)]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[var(--gold-primary)]" />
                  <h2 className="text-sm font-extrabold text-foreground">
                    دليل متطلبات التوثيق لدى قلم التوثيق بالمحكمة
                  </h2>
                </div>
                <ul className="space-y-2.5 text-xs">
                  {NOTARIZATION_REQUIREMENTS.map((req) => (
                    <li
                      key={req.title}
                      className="rounded-xl border border-border bg-background/60 p-3 space-y-1"
                    >
                      <p className="font-bold text-foreground">{req.title}</p>
                      <p className="leading-5 text-muted-foreground">{req.detail}</p>
                    </li>
                  ))}
                </ul>
              </section>

              {/* 3. مولّد مسودة التوكيل */}
              <section className="space-y-3.5 rounded-2xl border border-[var(--gold-border)] bg-card p-4 shadow-[var(--soft-shadow)]">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[var(--gold-primary)]" />
                  <h2 className="text-sm font-extrabold text-foreground">مولّد مسودة التوكيل</h2>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="poa-principal"
                    className="block text-xs font-bold text-foreground"
                  >
                    اسم الموكل
                  </label>
                  <input
                    id="poa-principal"
                    type="text"
                    placeholder="الاسم الكامل للموكل كما في البطاقة الشخصية"
                    value={principalName}
                    onChange={(e) => setPrincipalName(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="poa-agent" className="block text-xs font-bold text-foreground">
                    اسم الوكيل (المحامي أو الشخص المفوض)
                  </label>
                  <input
                    id="poa-agent"
                    type="text"
                    placeholder="المحامي / عصام عبدالله مرفق"
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="poa-subject" className="block text-xs font-bold text-foreground">
                    بيانات القضية أو العقار أو الشأن الموكل فيه
                  </label>
                  <textarea
                    id="poa-subject"
                    rows={3}
                    placeholder="مثال: القضية التجارية رقم (...) أمام المحكمة التجارية بأمانة العاصمة، أو قطعة الأرض الكائنة في..."
                    value={poaSubject}
                    onChange={(e) => setPoaSubject(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setShowDraft(true)}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0F2E36] px-4 py-2.5 text-xs font-extrabold text-[#C9A24A] transition-colors hover:bg-[#163C46] cursor-pointer"
                  >
                    <FileText className="h-4 w-4" />
                    <span>عرض مسودة التوكيل المعتمدة</span>
                  </button>
                  <a
                    href={poaWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--gold-border)] bg-[var(--gold-wash)] px-4 py-2.5 text-xs font-extrabold text-[var(--text-gold)] transition-colors hover:border-[var(--gold-primary)]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>طلب توكيل محامي المنصة</span>
                  </a>
                </div>

                {showDraft && (
                  <div className="space-y-3 rounded-xl border border-[#C9A24A]/50 bg-background p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                      <span className="text-xs font-extrabold text-[var(--text-gold)]">
                        المسودة الاسترشادية — {selectedPoaObj.title}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyDraft()}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-bold text-foreground transition-colors hover:border-[var(--gold-primary)] cursor-pointer"
                        >
                          {copiedDraft ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              <span>تم النسخ</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>نسخ النص</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-bold text-foreground transition-colors hover:border-[var(--gold-primary)] cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>طباعة</span>
                        </button>
                      </div>
                    </div>
                    <pre className="whitespace-pre-wrap break-words font-sans text-xs sm:text-sm leading-7 text-foreground">
                      {draftText}
                    </pre>
                  </div>
                )}
              </section>
            </div>
          )}
        </main>
      </div>

      {/* نسخة طباعة نظيفة عند اختيار طباعة المسودة */}
      <article className="hidden p-8 text-black print:block" dir="rtl">
        <header className="mb-6 border-b border-black pb-3">
          <h1 className="text-lg font-bold">منصة المستشار القانونية — مسودة توكيل شرعي وقضائي</h1>
          <p className="text-xs">{selectedPoaObj.title}</p>
        </header>
        <pre className="whitespace-pre-wrap font-sans text-sm leading-8">{draftText}</pre>
      </article>
    </div>
  );
}
