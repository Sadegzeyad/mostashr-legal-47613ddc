import type {
  AppealAdmissibilityResult,
  AppealFilingData,
  CaseAnalysisResult,
  CaseIntakeData,
  CourtMessage,
  EvidenceInspectionResult,
  JudicialReadinessState,
  ReadinessCriterion,
} from "@/lib/virtual-court-types";

const FORMAL_DEFENSE_KEYWORDS = [
  "اختصاص",
  "الاختصاص",
  "الصفة",
  "صفة",
  "التقادم",
  "تحكيم",
  "شكلي",
  "الشكل",
  "ميعاد",
  "أهلية",
  "المصلحة",
];

const EVIDENCE_DISCUSSION_KEYWORDS = [
  "بصيرة",
  "عقد",
  "سند",
  "مستند",
  "شاهد",
  "شهود",
  "توقيع",
  "ختم",
  "تعميد",
  "حوالة",
  "إيصال",
  "يمين",
  "بينة",
  "مرفق",
];

function containsAnyKeyword(text: string, keywords: string[]): boolean {
  const clean = (text || "").trim();
  if (!clean) return false;
  return keywords.some((kw) => clean.includes(kw));
}

export function evaluateAppealAdmissibility(params: {
  appealFiling: AppealFilingData;
  hasFirstInstanceVerdict: boolean;
  referenceDate?: Date;
}): AppealAdmissibilityResult {
  const statutoryLimitDays = 60;
  const reasons: string[] = [];

  if (!params.hasFirstInstanceVerdict) {
    return {
      admissible: false,
      statusLabel: "غير مقبول شكلاً — لا يوجد حكم ابتدائي صادر للطعن عليه",
      statutoryLimitDays,
      reasons: ["لا يجوز رفع الاستئناف قبل صدور حكم ابتدائي مكتمل الأركان."],
      legalBasis:
        "المادتان (274، 281) من قانون المرافعات والتنفيذ المدني اليمني رقم (40) لسنة 2002م",
    };
  }

  let daysElapsed: number | undefined;
  if (params.appealFiling.judgmentNoticeDate) {
    const noticeTime = new Date(params.appealFiling.judgmentNoticeDate).getTime();
    const nowTime = (params.referenceDate ?? new Date()).getTime();
    if (!Number.isNaN(noticeTime)) {
      daysElapsed = Math.max(0, Math.floor((nowTime - noticeTime) / (1000 * 60 * 60 * 24)));
      if (daysElapsed > statutoryLimitDays) {
        reasons.push(
          `انقضت ${daysElapsed} يوماً على تاريخ العلم/التبليغ بالحكم الابتدائي، وهو ما يتجاوز الميعاد النظامي البالغ ${statutoryLimitDays} يوماً.`,
        );
      }
    }
  }

  if (!params.appealFiling.allegedErrors || params.appealFiling.allegedErrors.length === 0) {
    reasons.push("لم تُحدد أوجه الخطأ المنسوبة للحكم الابتدائي على وجه التحديد.");
  }

  if (!params.appealFiling.appealGrounds || params.appealFiling.appealGrounds.trim().length < 15) {
    reasons.push(
      "أسباب الطعن الاستئنافي غير مفصلة بالقدر الكافي لبيان وجه مخالفة القانون أو التسبيب.",
    );
  }

  const admissible = reasons.length === 0;
  return {
    admissible,
    statusLabel: admissible
      ? "مستوفٍ للشروط الشكلية لقبول الاستئناف مبدئياً"
      : "غير مستوفٍ لبعض شروط القبول الشكلي للاستئناف",
    daysElapsed,
    statutoryLimitDays,
    reasons: admissible
      ? ["توافرت عريضة استئناف محددة الأسباب وأوجه الخطأ ضمن الميعاد القانوني (60 يوماً)."]
      : reasons,
    legalBasis:
      "المواد (274، 281، 283) من قانون المرافعات والتنفيذ المدني اليمني رقم (40) لسنة 2002م وتعديلاته",
  };
}

export function evaluateJudicialReadiness(params: {
  caseData: CaseIntakeData;
  caseAnalysis?: CaseAnalysisResult | null;
  transcript: CourtMessage[];
  evidences?: EvidenceInspectionResult[];
  appealFiling?: AppealFilingData | null;
}): JudicialReadinessState {
  const transcript = params.transcript || [];
  const evidences = params.evidences || [];
  const userMessages = transcript.filter((m) => m.role === "user");
  const opponentMessages = transcript.filter((m) => m.role === "opponent");
  const judgeMessages = transcript.filter((m) => m.role === "judge");

  const combinedUserText = userMessages.map((m) => m.content).join(" ");
  const combinedOpponentText = opponentMessages.map((m) => m.content).join(" ");
  const combinedJudgeText = judgeMessages.map((m) => m.content).join(" ");

  if (params.appealFiling) {
    const admissibility =
      params.appealFiling.admissibility ??
      evaluateAppealAdmissibility({
        appealFiling: params.appealFiling,
        hasFirstInstanceVerdict: true,
      });

    const appealErrorsSpecified =
      params.appealFiling.allegedErrors.length > 0 &&
      params.appealFiling.appealGrounds.trim().length >= 15;
    const appelleeResponseHeard =
      opponentMessages.length > 0 && combinedOpponentText.trim().length >= 20;
    const appealGroundsDiscussed =
      userMessages.length >= 1 && judgeMessages.length >= 1 && combinedUserText.trim().length >= 20;

    const appealCriteria: ReadinessCriterion[] = [
      {
        id: "appealAdmissibilityChecked",
        label: "فحص شروط قبول الاستئناف وميعاده",
        satisfied: admissibility.admissible,
        detail: admissibility.statusLabel,
      },
      {
        id: "appealErrorsSpecified",
        label: "تحديد أوجه الخطأ في الحكم الابتدائي",
        satisfied: appealErrorsSpecified,
        detail: appealErrorsSpecified
          ? `تم تحديد ${params.appealFiling.allegedErrors.length} من أوجه الطعن وأسبابه.`
          : "يجب تحديد أوجه الخطأ في الحكم الابتدائي وكتابة أسباب الطعن بوضوح.",
      },
      {
        id: "appelleeResponseHeard",
        label: "تمكين المستأنف ضده من الرد",
        satisfied: appelleeResponseHeard,
        detail: appelleeResponseHeard
          ? "قدّم محامي المستأنف ضده رده القانوني على عريضة الاستئناف."
          : "بانتظار رد المستأنف ضده على أسباب الاستئناف داخل الجلسة.",
      },
      {
        id: "appealGroundsDiscussed",
        label: "مناقشة أسباب الطعن أمام الدائرة الاستئنافية",
        satisfied: appealGroundsDiscussed,
        detail: appealGroundsDiscussed
          ? "تمت مناقشة أسباب الطعن وتفنيد رد الخصم أمام الدائرة الاستئنافية."
          : "يتعين تقديم مرافعة أو تعقيب استئنافي أمام الدائرة قبل قفل باب المرافعة.",
      },
    ];

    const blockingReasons = appealCriteria.filter((c) => !c.satisfied).map((c) => c.detail);
    const satisfiedCount = appealCriteria.filter((c) => c.satisfied).length;
    return {
      readyForVerdict: blockingReasons.length === 0,
      completionPercent: Math.round((satisfiedCount / appealCriteria.length) * 100),
      isAppeal: true,
      criteria: appealCriteria,
      blockingReasons,
      recommendedNextStep:
        blockingReasons[0] || "اكتملت متطلبات نظر الاستئناف؛ يمكنك طلب إصدار الحكم الاستئنافي.",
    };
  }

  // مسار المحكمة الابتدائية — 6 معايير موضوعية وإجرائية (لا يعتمد على عدد الجولات وحده)
  const factsLength = (params.caseData.facts || "").trim().length;
  const criticalOmissions = (params.caseAnalysis?.materialOmissions || []).filter((o) =>
    /مبلغ|تاريخ|طلب|وقائع|غير واضحة|نقص جوهري/i.test(o),
  );
  const factsAndClaimsClear =
    factsLength >= 30 && (userMessages.length > 0 || criticalOmissions.length === 0);

  const hasPartiesArray =
    Array.isArray(params.caseData.parties) && params.caseData.parties.length >= 2;
  const hasCapacity = Boolean(params.caseData.primaryCapacity) || hasPartiesArray;
  const partiesAndCapacityDefined =
    Boolean(params.caseData.role) &&
    (params.caseData.opponentDefenses || "").trim().length >= 8 &&
    (hasCapacity || factsLength >= 25);

  const formalRaisedInTranscript = containsAnyKeyword(
    `${combinedOpponentText} ${combinedJudgeText}`,
    FORMAL_DEFENSE_KEYWORDS,
  );
  const formalAnsweredByUser =
    userMessages.length >= 1 &&
    (containsAnyKeyword(combinedUserText, FORMAL_DEFENSE_KEYWORDS) ||
      !formalRaisedInTranscript ||
      combinedUserText.trim().length >= 45);
  const formalDefensesAddressed =
    opponentMessages.length >= 1 && userMessages.length >= 1 && formalAnsweredByUser;

  const hasSelectedEvidence = (params.caseData.evidenceTypes || []).length > 0;
  const hasFailedEvidence = evidences.some((ev) => ev.aiAnalysisStatus === "failed");
  const hasAnalyzedEvidence = evidences.some((ev) => ev.aiAnalysisStatus !== "failed");
  const evidenceDiscussedInPleadings =
    containsAnyKeyword(combinedUserText, EVIDENCE_DISCUSSION_KEYWORDS) &&
    containsAnyKeyword(
      `${combinedOpponentText} ${combinedJudgeText}`,
      EVIDENCE_DISCUSSION_KEYWORDS,
    );
  const materialEvidenceDiscussed =
    !hasFailedEvidence &&
    userMessages.length >= 1 &&
    (hasAnalyzedEvidence ||
      evidenceDiscussedInPleadings ||
      (!hasSelectedEvidence && userMessages.length >= 2 && combinedUserText.length >= 60));

  const denialsAndKeyDefensesAnswered =
    opponentMessages.length >= 1 &&
    userMessages.length >= 1 &&
    combinedUserText.trim().length >= 35;

  const disputedLegalIssuesDefined =
    Boolean(params.caseAnalysis?.legalClassification) ||
    (judgeMessages.length >= 1 &&
      opponentMessages.length >= 1 &&
      userMessages.length >= 1 &&
      (params.caseAnalysis
        ? params.caseAnalysis.disputedFacts.length > 0
        : combinedJudgeText.length >= 40));

  const criteria: ReadinessCriterion[] = [
    {
      id: "factsAndClaimsClear",
      label: "وضوح الوقائع والطلبات الختامية",
      satisfied: factsAndClaimsClear,
      detail: factsAndClaimsClear
        ? "الوقائع والطلبات محددة بصورة كافية للنظر القضائي."
        : "الوقائع أو الطلبات الختامية غير مكتملة؛ يرجى توضيح المبلغ أو العين والطلب النهائي.",
    },
    {
      id: "partiesAndCapacityDefined",
      label: "تحديد صفة الأطراف وممثليهم",
      satisfied: partiesAndCapacityDefined,
      detail: partiesAndCapacityDefined
        ? "صفة المتداعين ومواقف الأطراف محددة في ملف الدعوى."
        : "يلزم تحديد صفة الخصوم وممثليهم القانونيين بوضوح.",
    },
    {
      id: "formalDefensesAddressed",
      label: "معالجة الدفوع الشكلية",
      satisfied: formalDefensesAddressed,
      detail: formalDefensesAddressed
        ? "تم عرض الدفوع الشكلية (الاختصاص/الصفة/الميعاد) والرد عليها."
        : "يجب الرد صراحةً على الدفوع الشكلية المثارة من محامي الخصم قبل الانتقال للحكم.",
    },
    {
      id: "materialEvidenceDiscussed",
      label: "مناقشة الأدلة الجوهرية",
      satisfied: materialEvidenceDiscussed,
      detail: hasFailedEvidence
        ? "يوجد مستند لم تكتمل معالجته؛ أعد محاولة فحصه أو أودع بينة مقروءة."
        : materialEvidenceDiscussed
          ? "نوقشت الأدلة والمستندات والبينات المتاحة في محضر الجلسة."
          : "لم تُناقش الأدلة الجوهرية بعد (ارفق مستنداً أو بيّن دليلك الخطي/الشهود/اليمين في مرافعتك).",
    },
    {
      id: "denialsAndKeyDefensesAnswered",
      label: "الرد على الإنكارات والدفوع المؤثرة",
      satisfied: denialsAndKeyDefensesAnswered,
      detail: denialsAndKeyDefensesAnswered
        ? "ردّ المستخدم على إنكارات الخصم ودفوعه الموضوعية."
        : "يجب الرد على إنكار الخصم ودفعه الموضوعي بمرافعة واضحة.",
    },
    {
      id: "disputedLegalIssuesDefined",
      label: "تحديد المسائل القانونية المتنازع عليها",
      satisfied: disputedLegalIssuesDefined,
      detail: disputedLegalIssuesDefined
        ? "تحددت نقاط النزاع القانونية والتكييف القضائي للدعوى."
        : "بانتظار بلورة المسائل القانونية المتنازع عليها بين الطرفين.",
    },
  ];

  const blockingReasons = criteria.filter((c) => !c.satisfied).map((c) => c.detail);
  const satisfiedCount = criteria.filter((c) => c.satisfied).length;

  return {
    readyForVerdict: blockingReasons.length === 0,
    completionPercent: Math.round((satisfiedCount / criteria.length) * 100),
    isAppeal: false,
    criteria,
    blockingReasons,
    recommendedNextStep:
      blockingReasons[0] || "اكتملت متطلبات الجاهزية القضائية؛ يمكن الآن طلب الفصل وإصدار الحكم.",
  };
}
