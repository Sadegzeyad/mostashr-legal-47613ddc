import { useMemo, useRef, useState } from "react";
import {
  Gavel,
  Scale,
  AlertCircle,
  ShieldCheck,
  FileUp,
  FileText,
  Image as ImageIcon,
  X,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import {
  EVIDENCE_CATEGORIES,
  evaluateEvidenceStrength,
  inferDisputeCategory,
  inferEvidenceTypes,
} from "@/lib/virtual-court-evidence";
import { scrollToFirstError } from "@/lib/form-feedback";
import { FIELD_ERROR_RING, FieldErrorText } from "@/components/ui/action-feedback";
import {
  VIRTUAL_COURT_BENCHMARK_SCENARIOS,
  type CaseIntakeData,
  type CourtParty,
  type CourtPendingAttachment,
  type PartySide,
  type VirtualCourtBenchmarkScenario,
} from "@/lib/virtual-court-types";
import {
  extractWordDocumentText,
  isWordDocumentFile,
  WORD_FILE_ACCEPT,
} from "@/lib/word-document-extractor";

export type { CaseIntakeData };

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT_RE = /\.(txt|md|csv|rtf|log|text|doc|docx|png|jpe?g|webp|gif)$/i;
const INTAKE_FILE_ACCEPT = `${WORD_FILE_ACCEPT},.txt,.md,.csv,.rtf,.log,.text,image/*,text/plain`;

interface Props {
  onStartCourt: (data: CaseIntakeData) => void;
}

export function CourtIntakeForm({ onStartCourt }: Props) {
  const [role, setRole] = useState<PartySide>("plaintiff");
  const [facts, setFacts] = useState("");
  const [opponentDefenses, setOpponentDefenses] = useState("");
  const [selectedScenarioId, setSelectedScenarioId] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<CourtPendingAttachment[]>([]);
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});

  const userFileInputRef = useRef<HTMLInputElement>(null);
  const opponentFileInputRef = useRef<HTMLInputElement>(null);
  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});

  const handleApplyBenchmarkScenario = (scenario: VirtualCourtBenchmarkScenario) => {
    setSelectedScenarioId(scenario.id);
    setRole(scenario.role);
    setFacts(scenario.facts);
    setOpponentDefenses(scenario.opponentDefenses);
    setFieldErrs((prev) => ({ ...prev, facts: "", opponentDefenses: "" }));
    setErrorMsg("");
  };

  const inferredCategory = useMemo(
    () => inferDisputeCategory(facts, opponentDefenses),
    [facts, opponentDefenses],
  );

  const inferredEvidenceTypes = useMemo(
    () => inferEvidenceTypes(facts, opponentDefenses, attachments),
    [facts, opponentDefenses, attachments],
  );

  const evidenceEvaluation = useMemo(
    () =>
      evaluateEvidenceStrength(
        inferredEvidenceTypes,
        `${facts.trim()} ${opponentDefenses.trim()}`.trim(),
      ),
    [inferredEvidenceTypes, facts, opponentDefenses],
  );

  const decodeTextFile = async (file: File): Promise<string> => {
    if (typeof file.arrayBuffer === "function") {
      const buffer = await file.arrayBuffer();
      const utf8 = new TextDecoder("utf-8").decode(buffer);
      if (utf8.includes("\uFFFD")) {
        try {
          return new TextDecoder("windows-1256").decode(buffer);
        } catch {
          return utf8;
        }
      }
      return utf8;
    }
    return file.text();
  };

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("تعذّر قراءة الملف المرفق."));
      reader.readAsDataURL(file);
    });

  const handleAttachmentUpload = async (
    side: "user" | "opponent",
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > MAX_ATTACHMENT_BYTES) {
      setErrorMsg("حجم الملف المرفق يجب ألا يتجاوز 10 ميجابايت.");
      return;
    }

    const lower = file.name.toLowerCase();
    const mime = (file.type || "").toLowerCase();
    const isText = mime.startsWith("text/") || /\.(txt|md|csv|rtf|log|text)$/i.test(lower);
    const isWord = isWordDocumentFile({ name: file.name, type: file.type });
    const isImage = mime.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(lower);

    if (!isText && !isWord && !isImage && !ALLOWED_EXT_RE.test(lower)) {
      setErrorMsg(
        "الصيغ المدعومة هي ملفات Word (.docx / .doc) والصور والملفات النصية (.txt, .md, .csv, .rtf).",
      );
      return;
    }

    setErrorMsg("");

    if (isWord) {
      try {
        const buffer = await file.arrayBuffer();
        const wordRes = extractWordDocumentText(new Uint8Array(buffer), file.name);
        const extracted = wordRes.text.trim();
        const base64 = await readFileAsDataUrl(file);

        if (extracted) {
          if (side === "user") {
            setFacts((prev) => (prev.trim() ? `${prev.trim()}\n\n${extracted}` : extracted));
            if (fieldErrs.facts) setFieldErrs((prev) => ({ ...prev, facts: "" }));
          } else {
            setOpponentDefenses((prev) =>
              prev.trim() ? `${prev.trim()}\n\n${extracted}` : extracted,
            );
            if (fieldErrs.opponentDefenses)
              setFieldErrs((prev) => ({ ...prev, opponentDefenses: "" }));
          }
        } else if (wordRes.note) {
          setErrorMsg(wordRes.note);
        }

        const resolvedWordMime =
          file.type ||
          (lower.endsWith(".doc")
            ? "application/msword"
            : "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        setAttachments((prev) => [
          ...prev,
          {
            id: `att_${Date.now()}_${prev.length}`,
            side,
            name: file.name,
            mimeType: resolvedWordMime,
            base64,
          },
        ]);
      } catch {
        setErrorMsg("تعذّر استخراج النص من ملف Word المرفق، تأكد أن الملف غير تالف.");
      }
      return;
    }

    if (isText) {
      try {
        let content = await decodeTextFile(file);
        if (lower.endsWith(".rtf")) {
          content = content
            .replace(/\\par[d]?/g, "\n")
            .replace(/\{\*?\\[^}]+\}|\\[a-z]+\d*\s?|[{}]/g, "")
            .trim();
        }
        const cleaned = content.replace(/\r\n/g, "\n").trim();
        if (!cleaned) {
          setErrorMsg("الملف النصي المرفوع فارغ ولا يحتوي على نص مقروء.");
          return;
        }
        if (side === "user") {
          setFacts((prev) => (prev.trim() ? `${prev.trim()}\n\n${cleaned}` : cleaned));
          if (fieldErrs.facts) setFieldErrs((prev) => ({ ...prev, facts: "" }));
        } else {
          setOpponentDefenses((prev) => (prev.trim() ? `${prev.trim()}\n\n${cleaned}` : cleaned));
          if (fieldErrs.opponentDefenses)
            setFieldErrs((prev) => ({ ...prev, opponentDefenses: "" }));
        }
        setAttachments((prev) => [
          ...prev,
          {
            id: `att_${Date.now()}_${prev.length}`,
            side,
            name: file.name,
            mimeType: file.type || "text/plain",
          },
        ]);
      } catch {
        setErrorMsg("تعذّر قراءة الملف النصي، تأكد من صلاحية الملف أو انسخ النص مباشرة.");
      }
      return;
    }

    try {
      const base64 = await readFileAsDataUrl(file);
      const resolvedMime = file.type || "image/png";
      setAttachments((prev) => [
        ...prev,
        {
          id: `att_${Date.now()}_${prev.length}`,
          side,
          name: file.name,
          mimeType: resolvedMime,
          base64,
          previewUrl: isImage ? base64 : undefined,
        },
      ]);
      if (side === "user" && fieldErrs.facts) {
        setFieldErrs((prev) => ({ ...prev, facts: "" }));
      }
      if (side === "opponent" && fieldErrs.opponentDefenses) {
        setFieldErrs((prev) => ({ ...prev, opponentDefenses: "" }));
      }
    } catch {
      setErrorMsg("تعذّر تجهيز الملف المرفق، يرجى المحاولة بملف آخر.");
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  };

  const handleStartSession = () => {
    const nextErrs: Record<string, string> = {};
    const userHasAttachment = attachments.some((a) => a.side === "user");
    const opponentHasAttachment = attachments.some((a) => a.side === "opponent");

    if (!facts.trim() && !userHasAttachment) {
      nextErrs.facts = "يرجى إدخال بياناتك ووقائع الدعوى أو إرفاق ملف يوضحها.";
    } else if (facts.trim() && facts.trim().length < 15 && !userHasAttachment) {
      nextErrs.facts = "يرجى كتابة وقائع الدعوى بتفصيل كافٍ (15 حرفاً على الأقل) أو إرفاق مستند.";
    }

    if (!opponentDefenses.trim() && !opponentHasAttachment) {
      nextErrs.opponentDefenses = "يرجى إدخال بيانات الخصم وموقفه من الدعوى أو إرفاق ملف يوضحها.";
    }

    if (!disclaimerAccepted) {
      nextErrs.disclaimer = "يجب الموافقة على الإقرار الإلزامي لبدء الجلسة.";
    }

    if (Object.keys(nextErrs).length > 0) {
      setFieldErrs(nextErrs);
      setErrorMsg(
        nextErrs.facts ||
          nextErrs.opponentDefenses ||
          nextErrs.disclaimer ||
          "يرجى استكمال البيانات المطلوبة.",
      );
      scrollToFirstError(Object.keys(nextErrs), fieldRefs.current);
      return;
    }

    setErrorMsg("");
    setFieldErrs({});

    const normalizedFacts =
      facts.trim() ||
      `تم إرفاق مستندات من قبل ${role === "plaintiff" ? "المدعي" : "المدعى عليه"}: ${attachments
        .filter((a) => a.side === "user")
        .map((a) => a.name)
        .join("، ")}.`;

    const normalizedOpponent =
      opponentDefenses.trim() ||
      `تم إرفاق مستندات تخص موقف الخصم: ${attachments
        .filter((a) => a.side === "opponent")
        .map((a) => a.name)
        .join("، ")}.`;

    const opponentSide: PartySide = role === "plaintiff" ? "defendant" : "plaintiff";
    const builtParties: CourtParty[] = [
      {
        id: "primary-user",
        name: role === "plaintiff" ? "المدعي (المستخدم)" : "المدعى عليه (المستخدم)",
        side: role,
        capacity: "أصيل عن نفسه",
        isPrimaryUser: true,
      },
      {
        id: "primary-opponent",
        name: opponentSide === "defendant" ? "المدعى عليه" : "المدعي",
        side: opponentSide,
        capacity: "أصيل عن نفسه",
      },
    ];

    onStartCourt({
      role,
      category: inferredCategory,
      facts: normalizedFacts,
      opponentDefenses: normalizedOpponent,
      primaryCapacity: "أصيل عن نفسه",
      parties: builtParties,
      evidenceTypes: inferredEvidenceTypes,
      evidenceEvaluation,
      initialAttachments: attachments.length > 0 ? attachments : undefined,
    });
  };

  const userAttachments = attachments.filter((a) => a.side === "user");
  const opponentAttachments = attachments.filter((a) => a.side === "opponent");
  const inferredEvidenceTitles = inferredEvidenceTypes
    .map((id) => EVIDENCE_CATEGORIES.find((c) => c.id === id)?.title)
    .filter(Boolean) as string[];

  return (
    <div className="space-y-4">
      <section className="rounded-[22px] border border-[var(--gold-border)] bg-card p-4 sm:p-5 shadow-[var(--soft-shadow)] space-y-5">
        {/* نماذج القضايا اليمنية القياسية للمعايرة والتجربة الفورية */}
        <div className="rounded-[16px] border border-[var(--gold-border)] bg-[var(--gold-wash)] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-foreground">
              نماذج قضايا يمنية قياسية (تعبئة سريعة للمحاكاة):
            </span>
            <span className="text-[10px] font-bold text-[var(--text-gold)]">
              ٥ سيناريوهات معتمدة
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {VIRTUAL_COURT_BENCHMARK_SCENARIOS.map((scenario) => {
              const active = selectedScenarioId === scenario.id;
              return (
                <button
                  key={scenario.id}
                  type="button"
                  onClick={() => handleApplyBenchmarkScenario(scenario)}
                  className={`rounded-[10px] border px-2.5 py-1.5 text-[11px] font-bold transition-all active:scale-[0.98] ${
                    active
                      ? "border-[var(--gold-primary)] bg-[#0D1B2A] text-[#d4af37]"
                      : "border-[var(--gold-border)] bg-background text-foreground hover:border-[var(--gold-primary)]"
                  }`}
                >
                  {scenario.shortTitle}
                </button>
              );
            })}
          </div>
        </div>

        {/* اختيار الصفة الأساسية بشكل مبسط */}
        <div>
          <label className="block text-xs font-bold text-foreground mb-2">موقفك في القضية:</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setRole("plaintiff")}
              className={`flex min-h-[46px] items-center justify-center gap-2 px-3 py-2.5 rounded-[14px] border text-xs font-bold transition-all active:scale-[0.98] ${
                role === "plaintiff"
                  ? "border-[var(--gold-primary)] bg-[#0D1B2A] text-[#f7eed5] shadow-xs"
                  : "border-border bg-background text-muted-foreground hover:border-[var(--gold-primary)]"
              }`}
            >
              <Scale className="h-4 w-4 shrink-0 text-[var(--gold-primary)]" />
              <span className="whitespace-nowrap">أنا المدعي (صاحب الحق)</span>
            </button>

            <button
              type="button"
              onClick={() => setRole("defendant")}
              className={`flex min-h-[46px] items-center justify-center gap-2 px-3 py-2.5 rounded-[14px] border text-xs font-bold transition-all active:scale-[0.98] ${
                role === "defendant"
                  ? "border-[var(--gold-primary)] bg-[#0D1B2A] text-[#f7eed5] shadow-xs"
                  : "border-border bg-background text-muted-foreground hover:border-[var(--gold-primary)]"
              }`}
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--gold-primary)]" />
              <span className="whitespace-nowrap">أنا المدعى عليه (أدافع عن نفسي)</span>
            </button>
          </div>
        </div>

        {/* 1. بياناتك ووقائع الدعوى + إرفاق ملف (Word / صورة / نص) */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <div>
              <label
                htmlFor="user-case-facts"
                className="text-xs font-extrabold text-foreground block"
              >
                ١. بياناتك ووقائع الدعوى:
              </label>
              <span className="text-[11px] text-muted-foreground">
                اكتب قصتك وطلباتك بوضوح، أو أرفق ملف Word (.doc / .docx) أو صورة أو نصاً
              </span>
            </div>

            <div>
              <input
                ref={userFileInputRef}
                type="file"
                accept={INTAKE_FILE_ACCEPT}
                aria-label="إرفاق ملف لبياناتك ووقائع الدعوى"
                onChange={(e) => void handleAttachmentUpload("user", e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => userFileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--gold-border)] bg-[var(--gold-wash)] px-3 py-2 text-[11px] font-extrabold text-[var(--text-gold)] hover:border-[var(--gold-primary)] transition-colors whitespace-nowrap"
              >
                <FileUp className="h-3.5 w-3.5 shrink-0" />
                <span>إرفاق ملف (Word/صورة)</span>
              </button>
            </div>
          </div>

          {userAttachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {userAttachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--gold-border)] bg-[var(--gold-wash)] px-2.5 py-1.5 text-[11px] text-foreground max-w-full"
                >
                  {att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="h-6 w-6 rounded object-cover shrink-0"
                    />
                  ) : att.mimeType.startsWith("image/") ? (
                    <ImageIcon className="h-3.5 w-3.5 text-[var(--gold-primary)] shrink-0" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 text-[var(--gold-primary)] shrink-0" />
                  )}
                  <span className="truncate max-w-[180px] font-bold">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(att.id)}
                    aria-label={`إزالة المرفق ${att.name}`}
                    className="rounded p-0.5 text-muted-foreground hover:text-destructive shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            id="user-case-facts"
            ref={(el) => {
              fieldRefs.current.facts = el;
            }}
            rows={4}
            value={facts}
            aria-invalid={!!fieldErrs.facts}
            onChange={(e) => {
              setFacts(e.target.value);
              if (fieldErrs.facts) setFieldErrs((prev) => ({ ...prev, facts: "" }));
              if (errorMsg) setErrorMsg("");
            }}
            placeholder="مثال: قمت بتأجير المحل التجاري الكائن في صنعاء بموجب عقد إيجار مؤرخ في 2024م، وتخلف المستأجر عن سداد الأجرة لمدة 5 أشهر، وأطلب إلزامه بالسداد والإخلاء..."
            className={`w-full rounded-[14px] border border-border bg-background p-3 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-[var(--gold-primary)] resize-none leading-relaxed ${
              fieldErrs.facts ? FIELD_ERROR_RING : ""
            }`}
          />
          <FieldErrorText message={fieldErrs.facts} />
        </div>

        {/* 2. بيانات الخصم ودفوعه + إرفاق ملف (Word / صورة / نص) */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <div>
              <label
                htmlFor="opponent-case-defenses"
                className="text-xs font-extrabold text-foreground block"
              >
                ٢. بيانات خصمك وموقفه:
              </label>
              <span className="text-[11px] text-muted-foreground">
                اذكر ما يدّعيه الخصم أو أرفق ملف Word (.doc / .docx) أو صورة لمذكرته
              </span>
            </div>

            <div>
              <input
                ref={opponentFileInputRef}
                type="file"
                accept={INTAKE_FILE_ACCEPT}
                aria-label="إرفاق ملف لبيانات الخصم وموقفه"
                onChange={(e) => void handleAttachmentUpload("opponent", e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => opponentFileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--gold-border)] bg-[var(--gold-wash)] px-3 py-2 text-[11px] font-extrabold text-[var(--text-gold)] hover:border-[var(--gold-primary)] transition-colors whitespace-nowrap"
              >
                <FileUp className="h-3.5 w-3.5 shrink-0" />
                <span>إرفاق ملف للخصم</span>
              </button>
            </div>
          </div>

          {opponentAttachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {opponentAttachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--gold-border)] bg-[var(--gold-wash)] px-2.5 py-1.5 text-[11px] text-foreground max-w-full"
                >
                  {att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="h-6 w-6 rounded object-cover shrink-0"
                    />
                  ) : att.mimeType.startsWith("image/") ? (
                    <ImageIcon className="h-3.5 w-3.5 text-[var(--gold-primary)] shrink-0" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 text-[var(--gold-primary)] shrink-0" />
                  )}
                  <span className="truncate max-w-[180px] font-bold">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(att.id)}
                    aria-label={`إزالة مرفق الخصم ${att.name}`}
                    className="rounded p-0.5 text-muted-foreground hover:text-destructive shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            id="opponent-case-defenses"
            ref={(el) => {
              fieldRefs.current.opponentDefenses = el;
            }}
            rows={4}
            value={opponentDefenses}
            aria-invalid={!!fieldErrs.opponentDefenses}
            onChange={(e) => {
              setOpponentDefenses(e.target.value);
              if (fieldErrs.opponentDefenses)
                setFieldErrs((prev) => ({ ...prev, opponentDefenses: "" }));
              if (errorMsg) setErrorMsg("");
            }}
            placeholder="مثال: يدعي الخصم أنه قام بسداد دفعة نقدية بدون سند قبض، أو يدعي وجود عيوب في العين المؤجرة..."
            className={`w-full rounded-[14px] border border-border bg-background p-3 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-[var(--gold-primary)] resize-none leading-relaxed ${
              fieldErrs.opponentDefenses ? FIELD_ERROR_RING : ""
            }`}
          />
          <FieldErrorText message={fieldErrs.opponentDefenses} />
        </div>

        <label
          ref={(el) => {
            fieldRefs.current.disclaimer = el;
          }}
          className={`flex items-start gap-2.5 rounded-[14px] border bg-background p-3.5 text-xs cursor-pointer select-none min-h-[44px] ${
            fieldErrs.disclaimer ? "border-destructive ring-2 ring-destructive/20" : "border-border"
          }`}
        >
          <input
            type="checkbox"
            checked={disclaimerAccepted}
            onChange={(e) => {
              setDisclaimerAccepted(e.target.checked);
              if (fieldErrs.disclaimer) setFieldErrs((prev) => ({ ...prev, disclaimer: "" }));
              if (errorMsg) setErrorMsg("");
            }}
            className="mt-0.5 h-5 w-5 shrink-0 rounded accent-[var(--gold-primary)]"
          />
          <span className="leading-relaxed text-muted-foreground text-[11px]">
            <strong className="text-foreground">إقرار إلزامي: </strong>
            أقر بأن هذه الجلسة الافتراضية استرشادية مبنية على تقنيات الذكاء الاصطناعي وفق القانون
            اليمني ولا تعد حكماً قضائياً ملزماً صادراً عن محكمة رسمية، كما أدرك أن مكتب المحامي عصام
            عبدالله مرفق متاح للاستشارات والتمثيل القضائي الفعلي.
          </span>
        </label>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-[12px] bg-destructive/10 border border-destructive/30 p-3 text-xs font-bold text-destructive"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleStartSession}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#0D1B2A] py-3 px-4 text-xs sm:text-sm font-black text-[#f7eed5] border border-[var(--gold-border)] shadow-sm hover:opacity-95 active:scale-[0.98] transition-all"
        >
          <Gavel className="h-4 w-4 text-[#d4af37] shrink-0" />
          <span>بدء الجلسة القضائية والمرافعة</span>
        </button>

        {/* التقييم الأولي لحجية البينات أسفل زر بدء الجلسة (مستنتج تلقائياً من المدخلات) */}
        <div
          aria-label="التقييم الأولي لحجية البينات"
          className="rounded-[16px] border border-[var(--gold-border)] bg-[var(--gold-wash)] p-3.5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-[var(--gold-primary)] shrink-0" />
              <span>التقييم الأولي لحجية البينات: {evidenceEvaluation.tierLabel}</span>
            </span>
            <span className="text-xs font-black text-[var(--text-gold)] tabular-nums">
              المؤشر المبدئي: {evidenceEvaluation.score}%
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-border/60">
            <div
              className="h-full rounded-full bg-[var(--gold-primary)] transition-all duration-300"
              style={{ width: `${evidenceEvaluation.score}%` }}
            />
          </div>

          <div className="text-[11px] leading-relaxed text-muted-foreground">
            <span className="font-extrabold text-foreground">التكييف المستنتج: </span>
            <span>{inferredCategory}</span>
            {inferredEvidenceTitles.length > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-semibold text-[var(--text-gold)]">
                  {inferredEvidenceTitles.join("، ")}
                </span>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] leading-relaxed">
            <div className="space-y-1">
              <p className="font-extrabold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>نقاط القوة:</span>
              </p>
              <ul className="list-disc pr-4 space-y-0.5 text-muted-foreground">
                {evidenceEvaluation.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-1">
              <p className="font-extrabold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>ثغرات محتملة يجب التحوط لها:</span>
              </p>
              <ul className="list-disc pr-4 space-y-0.5 text-muted-foreground">
                {evidenceEvaluation.weaknesses.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          </div>

          <p className="text-[10px] text-muted-foreground border-t border-border/50 pt-1.5">
            الأساس النظامي: {evidenceEvaluation.legalBasis}
          </p>
        </div>
      </section>
    </div>
  );
}
