import { authJsonHeaders } from "@/lib/auth-headers";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Gavel,
  User,
  Send,
  Paperclip,
  FileText,
  X,
  Scale,
  Loader2,
  Mic,
  MicOff,
  Briefcase,
  CheckCheck,
  ShieldAlert,
  AlertCircle,
  RotateCcw,
  Lightbulb,
  CheckCircle2,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { evaluateEvidenceStrength } from "@/lib/virtual-court-evidence";
import { evaluateJudicialReadiness } from "@/lib/virtual-court-readiness";
import type {
  AdvisorGuidance,
  AppealFilingData,
  CaseAnalysisResult,
  CaseIntakeData,
  CourtMessage,
  EvidenceInspectionResult,
  JudicialReadinessState,
  SanaaAdenDivergenceNote,
  VerifiedLegalCitation,
} from "@/lib/virtual-court-types";
import { WORD_FILE_ACCEPT } from "@/lib/word-document-extractor";

export type { CourtMessage };

export interface CourtroomSessionSnapshot {
  transcript: CourtMessage[];
  caseStrength: number;
  strengthTrendLabel: string;
  caseAnalysis: CaseAnalysisResult | null;
  readinessState: JudicialReadinessState;
  evidences: EvidenceInspectionResult[];
  privateAdvices: AdvisorGuidance[];
  cumulativeSummary: string;
}

interface Props {
  caseData: CaseIntakeData;
  initialMessages?: CourtMessage[];
  initialStrength?: number;
  initialTrendLabel?: string;
  initialCaseAnalysis?: CaseAnalysisResult | null;
  initialReadinessState?: JudicialReadinessState | null;
  initialEvidences?: EvidenceInspectionResult[];
  initialPrivateAdvices?: AdvisorGuidance[];
  initialCumulativeSummary?: string;
  appealFiling?: AppealFilingData | null;
  hasFirstInstanceVerdict?: boolean;
  onSessionStateChange?: (snapshot: CourtroomSessionSnapshot) => void;
  onMessagesChange?: (msgs: CourtMessage[], strength: number, trendLabel: string) => void;
  onDeliberationStart: (
    fullTranscript: CourtMessage[],
    extras?: {
      caseAnalysis: CaseAnalysisResult | null;
      readinessState: JudicialReadinessState;
      evidences: EvidenceInspectionResult[];
    },
  ) => void;
}

type SpeechRecognitionEventLike = {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const READABILITY_LABELS: Record<EvidenceInspectionResult["readabilityStatus"], string> = {
  digital_readable: "نص رقمي مقروء",
  scanned_image: "صورة مستند ممسوحة",
  unclear_or_partial: "وضوح جزئي / غير مكتمل",
  text_file: "ملف نصي رقمي",
  not_applicable: "غير منطبق",
};

export function CourtroomChat({
  caseData,
  initialMessages,
  initialStrength,
  initialTrendLabel,
  initialCaseAnalysis = null,
  initialReadinessState = null,
  initialEvidences = [],
  initialPrivateAdvices = [],
  initialCumulativeSummary = "",
  appealFiling = null,
  hasFirstInstanceVerdict = false,
  onSessionStateChange,
  onMessagesChange,
  onDeliberationStart,
}: Props) {
  const initialEval = evaluateEvidenceStrength(caseData.evidenceTypes ?? [], caseData.facts);

  const [messages, setMessages] = useState<CourtMessage[]>(() => initialMessages ?? []);
  const [caseAnalysis, setCaseAnalysis] = useState<CaseAnalysisResult | null>(initialCaseAnalysis);
  const [evidences, setEvidences] = useState<EvidenceInspectionResult[]>(initialEvidences);
  const [privateAdvices, setPrivateAdvices] = useState<AdvisorGuidance[]>(initialPrivateAdvices);
  const [cumulativeSummary, setCumulativeSummary] = useState<string>(initialCumulativeSummary);

  const computedReadiness = useMemo(
    () =>
      evaluateJudicialReadiness({
        caseData,
        caseAnalysis,
        transcript: messages,
        evidences,
        appealFiling,
      }),
    [caseData, caseAnalysis, messages, evidences, appealFiling],
  );
  const [serverReadiness, setServerReadiness] = useState<JudicialReadinessState | null>(
    initialReadinessState,
  );
  const readinessState = serverReadiness ?? computedReadiness;

  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [inspectingFile, setInspectingFile] = useState(false);
  const [courtError, setCourtError] = useState<{
    message: string;
    retryAction: "init" | "turn";
    pendingText?: string;
  } | null>(null);

  const [caseStrength, setCaseStrength] = useState<number>(
    typeof initialStrength === "number" ? initialStrength : initialEval.score,
  );
  const [strengthTrendLabel, setStrengthTrendLabel] = useState<string>(
    initialTrendLabel || initialEval.tierLabel,
  );

  const [isListening, setIsListening] = useState(false);
  const [isClosingSession, setIsClosingSession] = useState(false);
  const [showReadinessPanel, setShowReadinessPanel] = useState(false);
  const [showAdvisorPanel, setShowAdvisorPanel] = useState(false);
  const [inspectingCitations, setInspectingCitations] = useState<{
    speaker: string;
    citations: VerifiedLegalCitation[];
  } | null>(null);
  const [divergences, setDivergences] = useState<SanaaAdenDivergenceNote[]>([]);
  const [showDivergenceDetails, setShowDivergenceDetails] = useState(false);
  const [advisorQuestion, setAdvisorQuestion] = useState("");
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [advisorError, setAdvisorError] = useState<string | null>(null);

  const [attachedFile, setAttachedFile] = useState<{
    file: File;
    name: string;
    type: string;
    base64: string;
    previewUrl?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const judgeQuestionsCount = messages.filter((m) => m.role === "judge").length;

  const formatTime = () =>
    new Date().toLocaleTimeString("ar-YE", {
      hour: "2-digit",
      minute: "2-digit",
    });

  const emitSnapshot = (patch: {
    transcript: CourtMessage[];
    caseStrength: number;
    strengthTrendLabel: string;
    caseAnalysis?: CaseAnalysisResult | null;
    readinessState?: JudicialReadinessState;
    evidences?: EvidenceInspectionResult[];
    privateAdvices?: AdvisorGuidance[];
    cumulativeSummary?: string;
  }) => {
    const nextAnalysis = patch.caseAnalysis !== undefined ? patch.caseAnalysis : caseAnalysis;
    const nextEvidences = patch.evidences !== undefined ? patch.evidences : evidences;
    const nextAdvices = patch.privateAdvices !== undefined ? patch.privateAdvices : privateAdvices;
    const nextSummary =
      patch.cumulativeSummary !== undefined ? patch.cumulativeSummary : cumulativeSummary;
    const nextReadiness =
      patch.readinessState ??
      evaluateJudicialReadiness({
        caseData,
        caseAnalysis: nextAnalysis,
        transcript: patch.transcript,
        evidences: nextEvidences,
        appealFiling,
      });

    onMessagesChange?.(patch.transcript, patch.caseStrength, patch.strengthTrendLabel);
    onSessionStateChange?.({
      transcript: patch.transcript,
      caseStrength: patch.caseStrength,
      strengthTrendLabel: patch.strengthTrendLabel,
      caseAnalysis: nextAnalysis,
      readinessState: nextReadiness,
      evidences: nextEvidences,
      privateAdvices: nextAdvices,
      cumulativeSummary: nextSummary,
    });
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const executeOpeningSession = async (isMountedCheck?: () => boolean) => {
    setLoading(true);
    setCourtError(null);
    const isAppeal = Boolean(appealFiling);

    try {
      let openingEvidences = evidences;
      const pendingBinaryAttachments = (caseData.initialAttachments || []).filter((att) =>
        Boolean(att.base64),
      );

      if (!isAppeal && pendingBinaryAttachments.length > 0 && evidences.length === 0) {
        const inspectedList: EvidenceInspectionResult[] = [];
        for (const att of pendingBinaryAttachments) {
          try {
            const evRes = await fetch("/api/virtual-court-evidence", {
              method: "POST",
              headers: await authJsonHeaders(),
              body: JSON.stringify({
                idempotencyKey: `init-ev:${att.side}:${att.name}:${att.base64?.length || 0}`,
                caseFacts: caseData.facts,
                fileName: att.name,
                mimeType: att.mimeType,
                base64: att.base64,
              }),
            });
            const evData = await evRes.json();
            if (evRes.ok && evData?.ok !== false && evData?.inspection) {
              inspectedList.push(evData.inspection as EvidenceInspectionResult);
            }
          } catch {
            // Non-blocking: continue opening session even if an initial attachment inspection fails
          }
        }
        if (inspectedList.length > 0) {
          openingEvidences = inspectedList;
          if (!isMountedCheck || isMountedCheck()) {
            setEvidences(inspectedList);
          }
        }
      }

      const attachmentNote =
        openingEvidences.length > 0
          ? ` تم إرفاق وفحص المستندات التالية: ${openingEvidences
              .map((ev) => `${ev.fileName} (${ev.legalNotes || ev.readabilityStatus})`)
              .join("؛ ")}.`
          : "";

      const res = await fetch("/api/virtual-court-chat", {
        method: "POST",
        headers: await authJsonHeaders(),
        body: JSON.stringify({
          action: isAppeal ? "appeal_turn" : "court_turn",
          idempotencyKey: `open:${caseData.category}:${isAppeal ? "appeal" : "first"}:${caseData.facts.slice(0, 32)}`,
          caseData,
          evidences: openingEvidences,
          messages: [],
          userMessage: isAppeal
            ? `أتقدم بعريضة الاستئناف استناداً إلى: ${appealFiling?.appealGrounds}`
            : `بسم الله نبدأ الجلسة القضائية.${attachmentNote}`,
          appealFiling,
          hasFirstInstanceVerdict,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || "تعذّر افتتاح الجلسة لدى بوابة الذكاء الاصطناعي.");
      }

      if (isMountedCheck && !isMountedCheck()) return;

      const judgeText = (data.judgeReply || data.reply || "")
        .replace(/\[\[CLOSING_ARGUMENTS\]\]/g, "")
        .trim();
      const opponentText = (data.opponentReply || "").trim();
      const now = formatTime();

      const initialMsgs: CourtMessage[] = [];
      if (opponentText) {
        initialMsgs.push({
          id: `msg-opp-1-${Date.now()}`,
          role: "opponent",
          content: opponentText,
          citations: data.opponentCitations,
          proceduralStage: data.opponentProceduralStage,
          timestamp: now,
        });
      }
      if (judgeText) {
        initialMsgs.push({
          id: `msg-judge-1-${Date.now()}`,
          role: "judge",
          content: judgeText,
          citations: data.judgeCitations,
          proceduralStage: data.judgeProceduralStage,
          timestamp: now,
        });
      }

      const nextStrength =
        typeof data.caseStrength === "number" ? data.caseStrength : initialEval.score;
      const nextTrend =
        typeof data.strengthTrendLabel === "string" && data.strengthTrendLabel.trim()
          ? data.strengthTrendLabel
          : initialEval.tierLabel;
      const nextAnalysis: CaseAnalysisResult | null = data.caseAnalysis ?? null;
      const nextReadiness: JudicialReadinessState =
        data.readinessState ??
        evaluateJudicialReadiness({
          caseData,
          caseAnalysis: nextAnalysis,
          transcript: initialMsgs,
          evidences: openingEvidences,
          appealFiling,
        });
      const nextSummary = data.cumulativeSummary || "";
      if (Array.isArray(data.jurisdictionDivergences)) {
        setDivergences(data.jurisdictionDivergences);
      }

      setMessages(initialMsgs);
      setCaseStrength(nextStrength);
      setStrengthTrendLabel(nextTrend);
      setCaseAnalysis(nextAnalysis);
      setServerReadiness(nextReadiness);
      setCumulativeSummary(nextSummary);

      emitSnapshot({
        transcript: initialMsgs,
        caseStrength: nextStrength,
        strengthTrendLabel: nextTrend,
        caseAnalysis: nextAnalysis,
        readinessState: nextReadiness,
        evidences: openingEvidences,
        cumulativeSummary: nextSummary,
      });
    } catch (err) {
      if (isMountedCheck && !isMountedCheck()) return;
      const msg =
        err instanceof Error
          ? err.message
          : "تعذّر الاتصال بخدمة المحكمة الافتراضية. يرجى إعادة المحاولة.";
      setCourtError({ message: msg, retryAction: "init" });
    } finally {
      if (!isMountedCheck || isMountedCheck()) setLoading(false);
    }
  };

  useEffect(() => {
    if (initialMessages && initialMessages.length > 0) return;
    let isMounted = true;
    void executeOpeningSession(() => isMounted);
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseData, appealFiling?.appealGrounds]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("حجم الملف كبير جداً، يرجى اختيار ملف أقل من 10 ميجابايت.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setAttachedFile({
        file,
        name: file.name,
        type: file.type,
        base64,
        previewUrl: file.type.startsWith("image/") ? base64 : undefined,
      });
    };
    reader.readAsDataURL(file);
  };

  const toggleVoiceDictation = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      toast.info("الإملاء الصوتي غير مدعوم في هذا المتصفح، يمكنك الكتابة أو لصق النص مباشرة.");
      return;
    }

    try {
      const recognition = new SpeechRecCtor();
      recognition.lang = "ar-YE";
      recognition.continuous = true;
      recognition.interimResults = true;

      let committedText = inputText ? `${inputText.trim()} ` : "";
      recognition.onresult = (event) => {
        let interim = "";
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          if (!res) continue;
          const phrase = res[0]?.transcript || "";
          if (res.isFinal) {
            committedText += `${phrase} `;
          } else {
            interim += phrase;
          }
        }
        setInputText(`${committedText}${interim}`.trimStart());
      };

      recognition.onerror = () => {
        setIsListening(false);
        toast.error("تعذّر التقاط الصوت، تأكد من صلاحية الميكروفون.");
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      toast.error("تعذّر تشغيل الإملاء الصوتي.");
    }
  };

  const triggerClosingAndDeliberation = (transcript: CourtMessage[]) => {
    if (!readinessState.readyForVerdict) {
      setShowReadinessPanel(true);
      toast.error(readinessState.blockingReasons[0] || "القضية لم تستوفِ شروط الجاهزية بعد.");
      return;
    }
    setIsClosingSession(true);
    setTimeout(() => {
      onDeliberationStart(transcript, {
        caseAnalysis,
        readinessState,
        evidences,
      });
    }, 650);
  };

  const runTurnWithPayload = async (
    nextMessages: CourtMessage[],
    turnUserText: string,
    updatedEvidences: EvidenceInspectionResult[],
  ) => {
    setLoading(true);
    setCourtError(null);
    const isAppeal = Boolean(appealFiling);

    try {
      const res = await fetch("/api/virtual-court-chat", {
        method: "POST",
        headers: await authJsonHeaders(),
        body: JSON.stringify({
          action: isAppeal ? "appeal_turn" : "court_turn",
          idempotencyKey: `turn:${nextMessages.length}:${turnUserText.slice(0, 32)}`,
          caseData,
          caseAnalysis,
          cumulativeSummary,
          evidences: updatedEvidences,
          messages: nextMessages.slice(0, -1),
          userMessage: turnUserText,
          appealFiling,
          hasFirstInstanceVerdict,
          forceAnalyze: updatedEvidences.length > evidences.length,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || "تعذّر الحصول على استجابة من المحكمة.");
      }

      const rawJudge: string = data.judgeReply || data.reply || "";
      const cleanJudge = rawJudge.replace(/\[\[CLOSING_ARGUMENTS\]\]/g, "").trim();
      const opponentText = (data.opponentReply || "").trim();
      const now = formatTime();

      const appended: CourtMessage[] = [];
      if (opponentText) {
        appended.push({
          id: `msg-opp-${Date.now() + 1}`,
          role: "opponent",
          content: opponentText,
          citations: data.opponentCitations,
          proceduralStage: data.opponentProceduralStage,
          timestamp: now,
        });
      }
      if (cleanJudge) {
        appended.push({
          id: `msg-judge-${Date.now() + 2}`,
          role: "judge",
          content: cleanJudge,
          citations: data.judgeCitations,
          proceduralStage: data.judgeProceduralStage,
          timestamp: now,
        });
      }

      const finalMessages = [...nextMessages, ...appended];
      const nextStrength = typeof data.caseStrength === "number" ? data.caseStrength : caseStrength;
      const nextTrend =
        typeof data.strengthTrendLabel === "string" && data.strengthTrendLabel.trim()
          ? data.strengthTrendLabel
          : strengthTrendLabel;
      const nextAnalysis: CaseAnalysisResult | null = data.caseAnalysis ?? caseAnalysis;
      const nextReadiness: JudicialReadinessState =
        data.readinessState ??
        evaluateJudicialReadiness({
          caseData,
          caseAnalysis: nextAnalysis,
          transcript: finalMessages,
          evidences: updatedEvidences,
          appealFiling,
        });
      const nextSummary = data.cumulativeSummary ?? cumulativeSummary;
      if (Array.isArray(data.jurisdictionDivergences) && data.jurisdictionDivergences.length > 0) {
        setDivergences(data.jurisdictionDivergences);
      }

      setMessages(finalMessages);
      setCaseStrength(nextStrength);
      setStrengthTrendLabel(nextTrend);
      setCaseAnalysis(nextAnalysis);
      setServerReadiness(nextReadiness);
      setCumulativeSummary(nextSummary);

      emitSnapshot({
        transcript: finalMessages,
        caseStrength: nextStrength,
        strengthTrendLabel: nextTrend,
        caseAnalysis: nextAnalysis,
        readinessState: nextReadiness,
        evidences: updatedEvidences,
        cumulativeSummary: nextSummary,
      });

      const serverCanClose = Boolean(data.isClosing) && nextReadiness.readyForVerdict;
      if (serverCanClose) {
        setIsClosingSession(true);
        setTimeout(() => {
          onDeliberationStart(finalMessages, {
            caseAnalysis: nextAnalysis,
            readinessState: nextReadiness,
            evidences: updatedEvidences,
          });
        }, 650);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "حدث خطأ أثناء الاتصال ببوابة الذكاء الاصطناعي. تم حفظ مرافعتك في المحضر.";
      setCourtError({
        message: msg,
        retryAction: "turn",
        pendingText: turnUserText,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async () => {
    const text = inputText.trim();
    if (!text && !attachedFile) return;
    if (loading || inspectingFile || isClosingSession) return;

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    }

    let inspectionResult: EvidenceInspectionResult | undefined;
    let nextEvidences = evidences;

    if (attachedFile) {
      setInspectingFile(true);
      setCourtError(null);
      try {
        const evRes = await fetch("/api/virtual-court-evidence", {
          method: "POST",
          headers: await authJsonHeaders(),
          body: JSON.stringify({
            idempotencyKey: `ev:${attachedFile.name}:${attachedFile.base64.length}`,
            caseFacts: caseData.facts,
            fileName: attachedFile.name,
            mimeType: attachedFile.type,
            base64: attachedFile.base64,
          }),
        });
        const evData = await evRes.json();
        if (!evRes.ok || evData.ok === false || !evData.inspection) {
          throw new Error(
            evData.error || "تعذّر فحص المستند المرفق؛ لم يتم الزعم بفحصه حرصاً على دقة الأدلة.",
          );
        }
        inspectionResult = evData.inspection as EvidenceInspectionResult;
        nextEvidences = [...evidences, inspectionResult];
        setEvidences(nextEvidences);
      } catch (err) {
        const errMsg =
          err instanceof Error
            ? err.message
            : "تعذّر تحليل المستند المرفق، يمكنك إعادة المحاولة أو إرسال مرافعة نصية.";
        setCourtError({
          message: errMsg,
          retryAction: "turn",
          pendingText: text,
        });
        setInspectingFile(false);
        return;
      } finally {
        setInspectingFile(false);
      }
    }

    const msgContent =
      text ||
      `أودعت المستند المرفق (${attachedFile?.name}) بين يدي عدالة المحكمة.${
        inspectionResult?.legalNotes ? `\n[${inspectionResult.legalNotes}]` : ""
      }`;

    const newMsg: CourtMessage = {
      id: `msg-user-${Date.now()}`,
      role: "user",
      content: msgContent,
      file: attachedFile
        ? {
            name: attachedFile.name,
            type: attachedFile.type,
            dataUrl: attachedFile.previewUrl,
          }
        : undefined,
      inspectionResult,
      timestamp: formatTime(),
    };

    const nextMessages = [...messages, newMsg];
    setMessages(nextMessages);
    setInputText("");
    setAttachedFile(null);

    const turnPrompt = inspectionResult
      ? `${msgContent}\n[نتيجة الفحص الفعلي للمستند ${inspectionResult.fileName}: حالة القراءة=${inspectionResult.readabilityStatus} | التواريخ=${inspectionResult.entities.dates.join("، ") || "لا يوجد"} | المبالغ=${inspectionResult.entities.amounts.join("، ") || "لا يوجد"} | التناقضات=${inspectionResult.contradictions.join("؛ ") || "لا يوجد"}]`
      : msgContent;

    await runTurnWithPayload(nextMessages, turnPrompt, nextEvidences);
  };

  const handleConsultPrivateAdvisor = async () => {
    if (advisorLoading) return;
    setAdvisorLoading(true);
    setAdvisorError(null);
    const question =
      advisorQuestion.trim() ||
      "ما أفضل رد قانوني واستراتيجية مواجهة لدفوع الخصم وأسئلة القاضي الحالية؟";

    try {
      const res = await fetch("/api/virtual-court-chat", {
        method: "POST",
        headers: await authJsonHeaders(),
        body: JSON.stringify({
          action: "advisor_consult",
          idempotencyKey: `adv:${messages.length}:${question.slice(0, 32)}`,
          caseData,
          caseAnalysis,
          evidences,
          messages,
          advisorQuestion: question,
          appealFiling,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.ok === false || !data.guidance) {
        throw new Error(data.error || "تعذّر الحصول على استشارة المستشار القانوني الخاص.");
      }

      const nextAdvices = [...privateAdvices, data.guidance as AdvisorGuidance];
      setPrivateAdvices(nextAdvices);
      setAdvisorQuestion("");
      emitSnapshot({
        transcript: messages,
        caseStrength,
        strengthTrendLabel,
        privateAdvices: nextAdvices,
      });
    } catch (err) {
      setAdvisorError(
        err instanceof Error ? err.message : "تعذّر الاتصال بالمستشار الخاص. أعد المحاولة.",
      );
    } finally {
      setAdvisorLoading(false);
    }
  };

  const handleRetryCourtError = () => {
    if (!courtError) return;
    if (courtError.retryAction === "init") {
      void executeOpeningSession();
    } else {
      const lastUserText =
        courtError.pendingText ||
        [...messages].reverse().find((m) => m.role === "user")?.content ||
        "متابعة المرافعة.";
      void runTurnWithPayload(messages, lastUserText, evidences);
    }
  };

  return (
    <div className="space-y-3">
      {/* الترويسة القضائية + مؤشر الجاهزية والميزان */}
      <div className="flex flex-col h-[calc(100dvh-14.5rem)] min-h-[500px] max-h-[820px] rounded-[22px] border border-[var(--gold-border)] bg-card shadow-[var(--soft-shadow)] overflow-hidden">
        <div className="border-b border-[var(--gold-border)] bg-[#0D1B2A] text-[#f7eed5] px-3.5 py-3 space-y-2.5 select-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-[12px] border border-[#d4af37]/40 bg-[#d4af37]/15 text-[#d4af37] shadow-xs transition-transform ${
                  isClosingSession ? "scale-110 -rotate-12" : ""
                }`}
              >
                <Gavel className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-black truncate">
                  {appealFiling
                    ? "الدائرة الاستئنافية — جلسة نظر الاستئناف"
                    : "قاعة الجلسة الثلاثية"}
                </h4>
                <p className="text-[11px] text-[#f7eed5]/75 truncate">
                  {caseAnalysis?.legalClassification || caseData.category} ·{" "}
                  {caseData.role === "plaintiff" ? "المدعي" : "المدعى عليه"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowReadinessPanel((v) => !v)}
                aria-expanded={showReadinessPanel}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1 rounded-[10px] border border-[#d4af37]/40 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-[#d4af37] tabular-nums hover:border-[#d4af37]"
              >
                <span>الجاهزية {readinessState.completionPercent}%</span>
                {showReadinessPanel ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                disabled={!readinessState.readyForVerdict || loading || isClosingSession}
                onClick={() => triggerClosingAndDeliberation(messages)}
                title={
                  readinessState.readyForVerdict
                    ? "قفل باب المرافعة والانتقال للمداولة"
                    : readinessState.blockingReasons[0] || "القضية غير جاهزة للحكم بعد"
                }
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1 rounded-[10px] border border-[#d4af37]/70 bg-[#d4af37] px-3 py-1 text-[11px] font-black text-[#0D1B2A] hover:opacity-95 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed transition-all whitespace-nowrap"
              >
                <CheckCheck className="h-3.5 w-3.5 shrink-0" />
                <span>طلب الحكم</span>
              </button>
            </div>
          </div>

          {/* مؤشر كفة الميزان الحي */}
          <div
            aria-label="مؤشر كفة الميزان الحي"
            className="rounded-[12px] bg-white/5 border border-[#d4af37]/25 px-3 py-2 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="flex items-center gap-1.5 font-bold text-[#f7eed5]/90 min-w-0 truncate">
                <Scale className="h-3.5 w-3.5 text-[#d4af37] shrink-0" />
                <span className="truncate">كفة الميزان: {strengthTrendLabel}</span>
              </span>
              <span className="flex items-center gap-1.5 font-black text-[#d4af37] tabular-nums shrink-0">
                <span>{caseStrength}%</span>
                <span className="text-[10px] opacity-80">
                  · جولة {Math.max(1, judgeQuestionsCount)}
                </span>
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#d4af37] to-emerald-400 transition-all duration-500 ease-out"
                style={{ width: `${Math.min(100, Math.max(8, caseStrength))}%` }}
              />
            </div>
          </div>
        </div>

        {/* تنبيه الاختلاف التشريعي (صنعاء مقابل عدن) متى ما انطبق على وقائع الدعوى */}
        {divergences.length > 0 && (
          <div className="border-b border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-extrabold text-amber-900 dark:text-amber-200 min-w-0">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="truncate">
                  مرجعية صنعاء الأساسية · {divergences.length} ملاحظة اختلاف تشريعي مع عدن
                </span>
              </span>
              <button
                type="button"
                onClick={() => setShowDivergenceDetails((v) => !v)}
                className="shrink-0 font-bold text-amber-800 dark:text-amber-300 underline underline-offset-2"
              >
                {showDivergenceDetails ? "إخفاء" : "عرض الفروقات"}
              </button>
            </div>
            {showDivergenceDetails && (
              <div className="mt-2 space-y-2 border-t border-amber-500/25 pt-2 text-[11px] leading-relaxed text-foreground">
                {divergences.map((div) => (
                  <div key={div.id} className="rounded-[10px] bg-card/80 p-2 space-y-0.5">
                    <p className="font-extrabold text-[var(--text-gold)]">
                      {div.topic} ({div.effectivePeriod})
                    </p>
                    <p>
                      <strong className="text-foreground">صنعاء (الأساس): </strong>
                      {div.sanaaRule}
                    </p>
                    <p className="text-amber-900 dark:text-amber-200">
                      <strong>ملاحظة عدن: </strong>
                      {div.adenRule}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* شريط التحليل الخلفي والجاهزية القضائية عند التوسيع */}
        {showReadinessPanel && (
          <div className="border-b border-border bg-[var(--gold-wash)] px-3.5 py-3 space-y-2.5 text-xs max-h-60 overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="font-black text-[var(--text-gold)] flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-[var(--gold-primary)]" />
                <span>معايير الجاهزية القضائية قبل إصدار الحكم</span>
              </span>
              <span className="text-[11px] font-bold tabular-nums text-muted-foreground">
                {readinessState.readyForVerdict ? "مكتملة الجاهزية" : "غير مكتملة بعد"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {readinessState.criteria.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-start gap-1.5 rounded-[12px] border p-2 text-[11px] ${
                    c.satisfied
                      ? "border-emerald-500/30 bg-emerald-500/5 text-foreground"
                      : "border-amber-500/40 bg-amber-500/10 text-foreground"
                  }`}
                >
                  {c.satisfied ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="font-extrabold">{c.label}</p>
                    <p className="text-[10px] text-muted-foreground leading-snug">{c.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            {caseAnalysis && (
              <div className="rounded-[12px] border border-[var(--gold-border)] bg-card p-2.5 text-[11px] space-y-1">
                <p className="font-extrabold text-[var(--text-gold)]">
                  التكييف القانوني الخلفي: {caseAnalysis.legalClassification}
                </p>
                {caseAnalysis.classificationDiffersFromUser &&
                  caseAnalysis.classificationReason && (
                    <p className="text-amber-700 dark:text-amber-400">
                      تنبيه تكييف: {caseAnalysis.classificationReason}
                    </p>
                  )}
                {caseAnalysis.potentialFormalDefenses.length > 0 && (
                  <p className="text-muted-foreground">
                    دفوع شكلية مرصودة: {caseAnalysis.potentialFormalDefenses.join(" · ")}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* لافتة جلسة الاستئناف */}
        {appealFiling && (
          <div className="border-b border-[var(--gold-border)] bg-[var(--gold-wash)] px-3.5 py-2 text-[11px] space-y-0.5">
            <p className="font-extrabold text-[var(--text-gold)]">
              جلسة نظر الاستئناف ({appealFiling.admissibility?.statusLabel || "قيد النظر"})
            </p>
            <p className="text-muted-foreground truncate">
              أوجه الخطأ: {appealFiling.allegedErrors.join(" · ")}
            </p>
          </div>
        )}

        {/* ساحة المرافعة الرسمية */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5 bg-[var(--bg-body)]">
          {messages.map((m) => {
            const isJudge = m.role === "judge";
            const isOpponent = m.role === "opponent";
            const isUser = m.role === "user";
            const speakerName = isJudge
              ? appealFiling
                ? "رئيس الدائرة الاستئنافية"
                : "فضيلة القاضي الافتراضي"
              : isOpponent
                ? appealFiling
                  ? "محامي المستأنف ضده"
                  : "محامي الخصم الافتراضي"
                : caseData.role === "plaintiff"
                  ? "المدعي (أنت)"
                  : "المدعى عليه (أنت)";

            return (
              <div
                key={m.id}
                className={`flex items-start gap-2.5 ${
                  isUser ? "justify-end flex-row-reverse" : "justify-start"
                }`}
              >
                <div
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-full shadow-xs ${
                    isJudge
                      ? "bg-[#0D1B2A] border border-[#d4af37] text-[#d4af37]"
                      : isOpponent
                        ? "bg-amber-950/90 border border-amber-500/60 text-amber-300"
                        : "bg-secondary text-secondary-foreground"
                  }`}
                >
                  {isJudge ? (
                    <Scale className="h-4 w-4" />
                  ) : isOpponent ? (
                    <Briefcase className="h-4 w-4" />
                  ) : (
                    <User className="h-4 w-4" />
                  )}
                </div>

                <div
                  className={`max-w-[88%] sm:max-w-[80%] rounded-[18px] p-3.5 text-xs sm:text-sm leading-relaxed shadow-xs ${
                    isJudge
                      ? "bg-[#0D1B2A] border border-[#d4af37]/45 text-[#f7eed5] rounded-tr-none"
                      : isOpponent
                        ? "bg-card border border-amber-600/35 text-foreground rounded-tr-none"
                        : "bg-card border border-[var(--gold-border)] text-foreground rounded-tl-none"
                  }`}
                >
                  <div
                    className={`flex items-center justify-between gap-3 mb-1.5 pb-1 border-b text-[10px] ${
                      isJudge ? "border-[#d4af37]/25" : "border-border/70"
                    }`}
                  >
                    <span
                      className={`font-extrabold ${
                        isJudge
                          ? "text-[#d4af37]"
                          : isOpponent
                            ? "text-amber-700 dark:text-amber-400"
                            : "text-[var(--text-gold)]"
                      }`}
                    >
                      {speakerName}
                    </span>
                    <span className="opacity-70 tabular-nums">{m.timestamp}</span>
                  </div>

                  <div className="whitespace-pre-wrap leading-relaxed font-normal">{m.content}</div>

                  {m.file && (
                    <div className="mt-2.5 rounded-[12px] border border-[var(--gold-border)] bg-[var(--gold-wash)] p-2.5 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-bold truncate">
                          <FileText className="h-4 w-4 text-[var(--gold-primary)] shrink-0" />
                          <span className="truncate">مستند مودع: {m.file.name}</span>
                        </span>
                        {m.inspectionResult && (
                          <span className="text-[10px] font-extrabold text-[var(--text-gold)] shrink-0">
                            {READABILITY_LABELS[m.inspectionResult.readabilityStatus]}
                          </span>
                        )}
                      </div>

                      {m.inspectionResult && (
                        <div className="text-[11px] space-y-1 border-t border-[var(--gold-border)] pt-1.5 text-muted-foreground">
                          <p>{m.inspectionResult.legalNotes}</p>
                          {m.inspectionResult.contradictions.length > 0 && (
                            <p className="font-bold text-destructive">
                              تعارض مرصود: {m.inspectionResult.contradictions.join(" · ")}
                            </p>
                          )}
                          <p className="text-[10px] opacity-85">
                            {m.inspectionResult.inspectionLimits}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {Array.isArray(m.citations) && m.citations.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-current/15">
                      <button
                        type="button"
                        onClick={() =>
                          setInspectingCitations({
                            speaker: speakerName,
                            citations: m.citations!,
                          })
                        }
                        className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-[10px] px-2.5 py-1 text-[11px] font-bold transition-colors ${
                          isJudge
                            ? "bg-[#d4af37]/15 text-[#d4af37] hover:bg-[#d4af37]/25"
                            : "bg-[var(--gold-wash)] text-[var(--text-gold)] hover:opacity-90"
                        }`}
                      >
                        <BookOpen className="h-3.5 w-3.5 shrink-0" />
                        <span>الأسانيد المعتمدة ({m.citations.length})</span>
                        <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {(loading || inspectingFile) && (
            <div className="flex items-center gap-2 text-xs text-[var(--text-gold)] font-bold px-3 py-2 bg-[var(--gold-wash)] border border-[var(--gold-border)] rounded-[12px] w-fit">
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              <span>
                {inspectingFile
                  ? "جاري استخلاص نص المستند وفحص بياناته..."
                  : "محامي الخصم والقاضي يراجعان المرافعة والأدلة..."}
              </span>
            </div>
          )}

          {courtError && (
            <div
              role="alert"
              className="rounded-[14px] border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-extrabold">
                    تعذّر إتمام الإجراء القضائي (لم يتم تلفيق رد بديل)
                  </p>
                  <p className="text-[11px]">{courtError.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRetryCourtError}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-[10px] bg-destructive px-3 py-1.5 text-[11px] font-extrabold text-white hover:opacity-95"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>إعادة المحاولة</span>
              </button>
            </div>
          )}

          {isClosingSession && (
            <div className="flex items-center gap-2 text-xs text-[#f7eed5] font-extrabold px-3.5 py-2.5 bg-[#0D1B2A] border border-[#d4af37] rounded-[12px] w-fit">
              <Gavel className="h-4 w-4 text-[#d4af37] shrink-0" />
              <span>قُفل باب المرافعة — جاري الانتقال لغرفة المداولة...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* شريط الإدخال: إرفاق Word/بصيرة + إملاء صوتي + إرسال */}
        <div className="p-2.5 sm:p-3 border-t border-[var(--gold-border)] bg-card space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground truncate">
              {readinessState.readyForVerdict
                ? "القضية مستوفية للجاهزية — يمكنك إكمال المرافعة أو طلب الحكم."
                : `المطلوب للجاهزية: ${readinessState.recommendedNextStep}`}
            </span>

            <button
              type="button"
              onClick={() => setShowAdvisorPanel(true)}
              aria-expanded={showAdvisorPanel}
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--gold-border)] bg-[var(--gold-wash)] px-3 py-1 text-[11px] font-extrabold text-[var(--text-gold)] hover:border-[var(--gold-primary)] shrink-0"
            >
              <Lightbulb className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
              <span>المستشار الخاص (سري)</span>
              {privateAdvices.length > 0 && (
                <span className="tabular-nums">({privateAdvices.length})</span>
              )}
            </button>
          </div>

          {isListening && (
            <div className="flex items-center justify-between gap-2 rounded-[10px] border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <span>جارٍ الاستماع لإملائك الصوتي... تكلّم بوضوح</span>
              <button
                type="button"
                onClick={toggleVoiceDictation}
                className="underline text-[11px] font-extrabold"
              >
                إيقاف
              </button>
            </div>
          )}

          {attachedFile && (
            <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--gold-border)] bg-[var(--gold-wash)] px-3 py-1.5 text-xs">
              <div className="flex items-center gap-2 truncate">
                <FileText className="h-4 w-4 text-[var(--gold-primary)] shrink-0" />
                <span className="truncate font-bold text-foreground">{attachedFile.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setAttachedFile(null)}
                aria-label="إزالة الملف المرفق"
                className="text-muted-foreground hover:text-destructive p-1"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-1.5 sm:gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept={`${WORD_FILE_ACCEPT},image/*,.txt,.md,.csv,.rtf`}
              aria-label="اختيار مستند Word أو صورة بينة للفحص"
              className="hidden"
            />

            <button
              type="button"
              title="إرفاق ملف Word (.docx/.doc) أو صورة بصيرة أو مستند نصي للفحص"
              aria-label="إرفاق ملف Word أو صورة بينة"
              onClick={() => fileInputRef.current?.click()}
              className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-[12px] border border-[var(--gold-border)] bg-background text-[var(--text-gold)] hover:bg-[var(--gold-wash)] active:scale-95 transition-all"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <button
              type="button"
              title={isListening ? "إيقاف الترافع الصوتي" : "بدء الترافع الصوتي"}
              aria-label={isListening ? "إيقاف الترافع الصوتي" : "تفعيل الترافع الصوتي بالميكروفون"}
              aria-pressed={isListening}
              onClick={toggleVoiceDictation}
              className={`grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-[12px] border active:scale-95 transition-all ${
                isListening
                  ? "border-destructive bg-destructive text-white"
                  : "border-[var(--gold-border)] bg-background text-[var(--text-gold)] hover:bg-[var(--gold-wash)]"
              }`}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            <textarea
              ref={inputRef}
              rows={2}
              value={inputText}
              disabled={loading || inspectingFile || isClosingSession}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendMessage();
                }
              }}
              placeholder="ادحض دفع الخصم وأجب عن سؤال القاضي..."
              className="flex-1 min-h-[44px] rounded-[14px] border border-border bg-background p-2.5 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-[var(--gold-primary)] resize-none leading-relaxed"
            />

            <button
              type="button"
              onClick={() => void handleSendMessage()}
              disabled={
                loading ||
                inspectingFile ||
                isClosingSession ||
                (!inputText.trim() && !attachedFile)
              }
              className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-[12px] bg-[#0D1B2A] text-[#d4af37] border border-[var(--gold-border)] shadow-xs hover:opacity-95 active:scale-95 disabled:opacity-45 transition-all"
              aria-label="إرسال المرافعة"
            >
              <Send className="h-4 w-4 rotate-180" />
            </button>
          </div>
        </div>
      </div>

      {/* درج فحص الأسانيد المعتمدة (بدلاً من تكديس كبسولات النصوص) */}
      {inspectingCitations && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="الأسانيد والمواد القانونية المعتمدة"
        >
          <button
            type="button"
            aria-label="إغلاق نافذة الأسانيد"
            onClick={() => setInspectingCitations(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
          />
          <div className="relative z-10 flex max-h-[82dvh] w-full max-w-lg flex-col rounded-t-[24px] sm:rounded-[22px] border border-[var(--gold-border)] bg-card shadow-2xl animate-in slide-in-from-bottom-6 duration-200">
            <div className="flex items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-sm font-black text-foreground">
                  الأسانيد المعتمدة ({inspectingCitations.citations.length})
                </h3>
                <p className="text-[11px] text-muted-foreground truncate">
                  وردت في مرافعة: {inspectingCitations.speaker}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingCitations(null)}
                aria-label="إغلاق الأسانيد"
                className="grid min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] shrink-0 place-items-center rounded-[10px] text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
              <ol className="divide-y divide-border/70">
                {inspectingCitations.citations.map((c, idx) => (
                  <li key={`${c.lawName}-${c.articleNumber}-${idx}`} className="py-3.5 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--text-gold)] font-bold">
                      <span>المادة ({c.articleNumber})</span>
                      <span aria-hidden="true">·</span>
                      <span>{c.lawName}</span>
                    </div>
                    {(c.lawNumber || c.officialSource) && (
                      <p className="text-[11px] text-muted-foreground">
                        {[c.lawNumber, c.officialSource].filter(Boolean).join(" · ")}
                      </p>
                    )}
                    <p className="rounded-[12px] border border-border/60 bg-background/70 p-2.5 text-xs leading-7 text-foreground whitespace-pre-line">
                      {c.excerpt}
                    </p>
                    {c.adenDivergenceNote && (
                      <div className="rounded-[10px] border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                        ⚠️ اختلاف تشريعي (صنعاء مقابل عدن): {c.adenDivergenceNote}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* درج المستشار القانوني الخاص (سري — خارج محضر الجلسة) */}
      {showAdvisorPanel && (
        <div
          className="fixed inset-0 z-50 flex justify-end print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="المستشار القانوني الخاص"
        >
          <button
            type="button"
            aria-label="إغلاق المستشار الخاص"
            onClick={() => setShowAdvisorPanel(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 flex h-dvh w-[min(90vw,400px)] flex-col border-r border-[var(--gold-border)] bg-card shadow-2xl animate-in slide-in-from-left duration-200">
            <div className="flex items-start justify-between gap-2 border-b border-border/70 px-4 py-3">
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-black text-foreground flex items-center gap-1.5">
                  <Lightbulb className="h-4 w-4 text-[var(--gold-primary)] shrink-0" />
                  <span>المستشار القانوني الخاص</span>
                </h4>
                <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                  استشارة سرية خاصة لا تُدرج في المحضر ولا يراها القاضي أو الخصم.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdvisorPanel(false)}
                aria-label="إغلاق لوحة المستشار الخاص"
                className="grid min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] shrink-0 place-items-center rounded-[10px] text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b border-border/60 p-3.5 space-y-2">
              <textarea
                rows={2}
                value={advisorQuestion}
                onChange={(e) => setAdvisorQuestion(e.target.value)}
                placeholder="اسأل مستشارك الخاص سراً: كيف أرد على دفع الخصم أو سؤال القاضي؟"
                className="w-full rounded-[12px] border border-border bg-background p-2.5 text-xs text-foreground outline-none focus:border-[var(--gold-primary)] resize-none"
              />
              <button
                type="button"
                disabled={advisorLoading}
                onClick={() => void handleConsultPrivateAdvisor()}
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-[12px] bg-[#0D1B2A] px-4 py-2 text-xs font-extrabold text-[#d4af37] border border-[var(--gold-border)] disabled:opacity-50"
              >
                {advisorLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Lightbulb className="h-3.5 w-3.5" />
                )}
                <span>اطلب مشورة المستشار الخاص</span>
              </button>
              {advisorError && <p className="text-xs font-bold text-destructive">{advisorError}</p>}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3.5 space-y-3">
              {privateAdvices.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-muted-foreground">
                  <Lightbulb className="h-7 w-7 text-[var(--gold-primary)]/60 mb-2" />
                  <p className="font-bold text-foreground">اطلب مشورة تكتيكية سرية</p>
                  <p className="mt-1 text-[11px] max-w-xs leading-relaxed">
                    سيحلل مستشارك الخاص آخر دفع للخصم وسؤال القاضي ويقترح عليك رداً جاهزاً بضغطة
                    واحدة.
                  </p>
                </div>
              ) : (
                [...privateAdvices].reverse().map((adv) => (
                  <div
                    key={adv.id}
                    className="rounded-[14px] border border-[var(--gold-border)] bg-[var(--gold-wash)] p-3 text-xs space-y-2.5"
                  >
                    <p className="font-bold text-foreground whitespace-pre-wrap leading-relaxed">
                      {adv.tacticalAdvice}
                    </p>
                    {adv.legalRisks.length > 0 && (
                      <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-snug">
                        مخاطر يجب الانتباه لها: {adv.legalRisks.join(" · ")}
                      </p>
                    )}
                    {adv.suggestedReplies.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <p className="text-[11px] font-extrabold text-[var(--text-gold)]">
                          صيغ ردود مقترحة (انقر لإدراجها في المرافعة):
                        </p>
                        <div className="flex flex-col gap-1.5">
                          {adv.suggestedReplies.map((sr, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => {
                                setInputText(sr);
                                setShowAdvisorPanel(false);
                                window.setTimeout(() => inputRef.current?.focus(), 60);
                              }}
                              className="text-right rounded-[10px] border border-[var(--gold-border)] bg-card px-2.5 py-2 text-[11px] leading-relaxed hover:border-[var(--gold-primary)]"
                            >
                              {sr}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
