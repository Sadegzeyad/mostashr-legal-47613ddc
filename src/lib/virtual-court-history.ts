import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type {
  AdvisorGuidance,
  AppealAdmissibilityResult,
  AppealFilingData,
  CaseAnalysisResult,
  CaseIntakeData,
  CourtMessage,
  CourtParty,
  EvidenceInspectionResult,
  JudicialReadinessState,
  VerdictData,
  VerifiedLegalCitation,
  VirtualCourtSession,
  VirtualCourtStage,
} from "@/lib/virtual-court-types";

export type { VirtualCourtSession, VirtualCourtStage };

export const COURT_TITLE_PREFIX = "[COURT] ";

export function getVirtualCourtStorageKey(userId?: string | null): string {
  return `almostashar:virtual_court_sessions:${userId || "guest"}`;
}

export function buildVirtualCourtTitle(caseData: CaseIntakeData): string {
  const roleLabel = caseData.role === "plaintiff" ? "مدعي" : "مدعى عليه";
  const factsPreview = (caseData.facts || "").trim().slice(0, 40);
  return factsPreview
    ? `${caseData.category} (${roleLabel}) — ${factsPreview}${(caseData.facts || "").trim().length > 40 ? "…" : ""}`
    : `${caseData.category} (${roleLabel})`;
}

export function sanitizeTranscript(transcript: CourtMessage[]): CourtMessage[] {
  return (transcript || []).map((m) => ({
    ...m,
    file: m.file
      ? {
          name: m.file.name,
          type: m.file.type,
        }
      : undefined,
  }));
}

function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

export function readLocalVirtualCourtSessions(userId?: string | null): VirtualCourtSession[] {
  try {
    const raw = localStorage.getItem(getVirtualCourtStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as VirtualCourtSession[]) : [];
  } catch {
    return [];
  }
}

export function writeLocalVirtualCourtSessions(
  userId: string | null | undefined,
  sessions: VirtualCourtSession[],
): void {
  try {
    const trimmed = [...sessions]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 30);
    localStorage.setItem(getVirtualCourtStorageKey(userId), JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors
  }
}

function mapStageToCaseStatus(session: VirtualCourtSession): string {
  if (session.verdict?.isAppeal) return "appeal_verdict_issued";
  if (session.appealFiling) return "appealed";
  if (session.verdict || session.stage === "verdict") return "verdict_issued";
  if (session.stage === "deliberating") return "deliberating";
  if (session.readinessState?.readyForVerdict) return "ready_for_verdict";
  if (session.stage === "courtroom") return "active";
  return "intake";
}

function mapCaseStatusToStage(status: string, hasVerdict: boolean): VirtualCourtStage {
  if (hasVerdict || status === "verdict_issued" || status === "appeal_verdict_issued") {
    return "verdict";
  }
  if (status === "deliberating") return "deliberating";
  if (status === "active" || status === "ready_for_verdict" || status === "appealed") {
    return "courtroom";
  }
  return "intake";
}

/**
 * ترحيل آمن وغير تدميري لسجلات المحكمة القديمة من conversations/messages
 * إلى الجداول المخصصة الخمسة (قراءة فقط من الجداول القديمة دون حذف أو تعديل).
 */
async function migrateLegacyCourtRecords(
  userId: string,
  existingLegacyIds: Set<string>,
): Promise<void> {
  try {
    const { data: convs, error: convErr } = await supabase
      .from("conversations")
      .select("id, title, created_at, updated_at")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(20);

    if (convErr || !Array.isArray(convs)) return;

    const courtConvs = convs.filter(
      (c) => String(c.title || "").startsWith(COURT_TITLE_PREFIX) && !existingLegacyIds.has(c.id),
    );
    if (courtConvs.length === 0) return;

    const ids = courtConvs.map((c) => c.id);
    const { data: rows } = await supabase
      .from("messages")
      .select("conversation_id, sources, created_at")
      .in("conversation_id", ids)
      .order("created_at", { ascending: false });

    if (!Array.isArray(rows)) return;

    const migratedConvIds = new Set<string>();
    for (const r of rows) {
      if (!r.conversation_id || migratedConvIds.has(r.conversation_id)) continue;
      const src = r.sources as { kind?: string; snapshot?: VirtualCourtSession } | null;
      if (src?.kind === "virtual_court_snapshot" && src.snapshot) {
        migratedConvIds.add(r.conversation_id);
        const snap = src.snapshot;
        await saveVirtualCourtSession(userId, {
          ...snap,
          id: `legacy_${r.conversation_id}`,
          userId,
          isRemote: false,
          legacyConversationId: r.conversation_id,
        });
      }
    }
  } catch {
    // Non-blocking legacy migration
  }
}

const pendingCourtSync = new Map<string, Promise<void>>();

/** يرفع إلى السحابة كل قضية محفوظة على الجهاز فقط (بما فيها قضايا الزائر قبل تسجيل الدخول). */
export function syncLocalVirtualCourtSessionsToCloud(userId: string): Promise<void> {
  const inflight = pendingCourtSync.get(userId);
  if (inflight) return inflight;
  const run = (async () => {
    const own = readLocalVirtualCourtSessions(userId);
    const guest = readLocalVirtualCourtSessions(null);
    const pending = [...own, ...guest].filter((s) => !s.isRemote || !isUuid(s.id));
    for (const session of pending) {
      await saveVirtualCourtSession(userId, { ...session, userId });
    }
    if (guest.length > 0) writeLocalVirtualCourtSessions(null, []);
  })()
    .catch(() => undefined)
    .finally(() => pendingCourtSync.delete(userId));
  pendingCourtSync.set(userId, run);
  return run;
}

export async function loadVirtualCourtSessions(
  userId?: string | null,
): Promise<VirtualCourtSession[]> {
  if (userId) await syncLocalVirtualCourtSessionsToCloud(userId);
  const local = readLocalVirtualCourtSessions(userId);
  if (!userId) return local;

  try {
    const { data: cases, error: casesErr } = await supabase
      .from("court_cases")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(30);

    if (casesErr || !Array.isArray(cases)) return local;

    const existingLegacyIds = new Set<string>(
      cases
        .map((c) => c.legacy_conversation_id)
        .filter((v): v is string => typeof v === "string" && Boolean(v)),
    );

    // Run non-destructive legacy check once if needed
    await migrateLegacyCourtRecords(userId, existingLegacyIds);

    // Reload cases in case migration inserted records
    const { data: refreshedCases } = await supabase
      .from("court_cases")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(30);

    const activeCases = Array.isArray(refreshedCases) ? refreshedCases : cases;
    if (activeCases.length === 0) return local;

    const caseIds = activeCases.map((c) => c.id);
    const [hearingsRes, pleadingsRes, evidencesRes, verdictsRes] = await Promise.all([
      supabase.from("court_hearings").select("*").in("case_id", caseIds).order("hearing_number"),
      supabase.from("court_pleadings").select("*").in("case_id", caseIds).order("seq_no"),
      supabase.from("court_evidences").select("*").in("case_id", caseIds).order("created_at"),
      supabase.from("court_verdicts").select("*").in("case_id", caseIds).order("created_at"),
    ]);

    const hearingsByCase = new Map<string, NonNullable<typeof hearingsRes.data>>();
    for (const h of hearingsRes.data || []) {
      const list = hearingsByCase.get(h.case_id) || [];
      list.push(h);
      hearingsByCase.set(h.case_id, list);
    }

    const pleadingsByCase = new Map<string, NonNullable<typeof pleadingsRes.data>>();
    for (const p of pleadingsRes.data || []) {
      const list = pleadingsByCase.get(p.case_id) || [];
      list.push(p);
      pleadingsByCase.set(p.case_id, list);
    }

    const evidencesByCase = new Map<string, NonNullable<typeof evidencesRes.data>>();
    for (const ev of evidencesRes.data || []) {
      const list = evidencesByCase.get(ev.case_id) || [];
      list.push(ev);
      evidencesByCase.set(ev.case_id, list);
    }

    const verdictsByCase = new Map<string, NonNullable<typeof verdictsRes.data>>();
    for (const v of verdictsRes.data || []) {
      const list = verdictsByCase.get(v.case_id) || [];
      list.push(v);
      verdictsByCase.set(v.case_id, list);
    }

    const remoteSessions: VirtualCourtSession[] = activeCases.map((c) => {
      const caseHearings = hearingsByCase.get(c.id) || [];
      const casePleadings = pleadingsByCase.get(c.id) || [];
      const caseEvidences = evidencesByCase.get(c.id) || [];
      const caseVerdicts = verdictsByCase.get(c.id) || [];

      const transcript: CourtMessage[] = [];
      const privateAdvices: AdvisorGuidance[] = [];

      for (const p of casePleadings) {
        if (p.speaker_role === "advisor_private" || !p.included_in_record) {
          const notes = (p.procedural_notes || {}) as Partial<AdvisorGuidance>;
          privateAdvices.push({
            id: p.id,
            questionAsked: notes.questionAsked || "",
            tacticalAdvice: p.content,
            legalRisks: Array.isArray(notes.legalRisks) ? notes.legalRisks : [],
            suggestedReplies: Array.isArray(notes.suggestedReplies) ? notes.suggestedReplies : [],
            suggestedRequests: Array.isArray(notes.suggestedRequests)
              ? notes.suggestedRequests
              : [],
            citations: (p.legal_citations as unknown as VerifiedLegalCitation[]) || [],
            createdAt: p.created_at,
          });
          continue;
        }
        if (
          p.speaker_role === "user" ||
          p.speaker_role === "opponent" ||
          p.speaker_role === "judge"
        ) {
          const notes = (p.procedural_notes || {}) as {
            file?: CourtMessage["file"];
            proceduralStage?: string;
            clientTime?: string;
          };
          transcript.push({
            id: p.id,
            role: p.speaker_role,
            content: p.content,
            file: notes.file,
            proceduralStage: notes.proceduralStage,
            citations: (p.legal_citations as unknown as VerifiedLegalCitation[]) || undefined,
            timestamp:
              notes.clientTime ||
              new Date(p.created_at).toLocaleTimeString("ar-YE", {
                hour: "2-digit",
                minute: "2-digit",
              }),
          });
        }
      }

      const evidences: EvidenceInspectionResult[] = caseEvidences.map((ev) => ({
        id: ev.id,
        fileName: ev.file_name || "مستند مرفق",
        mimeType: ev.mime_type || "application/octet-stream",
        readabilityStatus: ev.readability_status as EvidenceInspectionResult["readabilityStatus"],
        extractedText: ev.extracted_text || "",
        entities: (ev.extracted_entities as unknown as EvidenceInspectionResult["entities"]) || {
          dates: [],
          amounts: [],
          names: [],
        },
        contradictions: ev.contradictions || [],
        legalNotes: ev.evidence_kind || "",
        inspectionLimits: ev.inspection_limits,
        requiresHumanExpert: ev.requires_human_expert,
        aiAnalysisStatus: ev.ai_analysis_status as EvidenceInspectionResult["aiAnalysisStatus"],
        createdAt: ev.created_at,
      }));

      const mappedVerdicts: VerdictData[] = caseVerdicts.map((v) => ({
        caseNumber: v.case_number,
        courtName: v.court_name,
        factsSummary: v.facts_summary,
        legalGrounds: v.legal_grounds,
        verdictRuling: v.verdict_ruling,
        courtCosts: v.court_costs || undefined,
        strengthScore: v.strength_score,
        strengthAnalysis: v.strength_analysis,
        recommendations: v.recommendations || [],
        verifiedCitations: (v.verified_citations as unknown as VerifiedLegalCitation[]) || [],
        isAppeal: v.verdict_type === "appeal",
        appealResult: v.appeal_result || undefined,
        appealAdmissibility:
          (v.appeal_admissibility as unknown as AppealAdmissibilityResult) || undefined,
      }));

      const appealVerdict = mappedVerdicts.find((v) => v.isAppeal);
      const firstVerdict = mappedVerdicts.find((v) => !v.isAppeal) || null;
      const latestVerdict = appealVerdict || firstVerdict;

      const appealHearing = [...caseHearings].reverse().find((h) => h.is_appeal);
      const appealFiling: AppealFilingData | null = appealHearing
        ? {
            allegedErrors: Array.isArray(appealHearing.appeal_errors)
              ? (appealHearing.appeal_errors as string[])
              : [],
            appealGrounds: appealHearing.appeal_grounds || "",
            admissibility:
              (appealHearing.admissibility_check as unknown as AppealAdmissibilityResult) ||
              undefined,
          }
        : null;

      return {
        id: c.id,
        userId,
        title: c.title,
        stage: mapCaseStatusToStage(
          c.status,
          Boolean(latestVerdict && !appealHearing?.status?.includes("open")),
        ),
        caseData: {
          role: c.user_role === "defendant" ? "defendant" : "plaintiff",
          category: c.user_category,
          facts: c.facts,
          opponentDefenses: c.opponent_defenses,
          evidenceTypes: (c.evidence_types || []) as CaseIntakeData["evidenceTypes"],
          parties: Array.isArray(c.parties) ? (c.parties as unknown as CourtParty[]) : undefined,
        },
        caseAnalysis: (c.case_analysis as unknown as CaseAnalysisResult) || null,
        readinessState: (c.readiness_state as unknown as JudicialReadinessState) || null,
        cumulativeSummary: c.cumulative_summary || "",
        transcript,
        privateAdvices,
        evidences,
        appealFiling,
        verdict: latestVerdict,
        firstInstanceVerdict: firstVerdict,
        caseStrength: c.case_strength,
        strengthTrendLabel: c.strength_trend_label || undefined,
        createdAt: c.created_at,
        updatedAt: c.updated_at,
        isRemote: true,
        legacyConversationId: c.legacy_conversation_id,
      };
    });

    const mergedMap = new Map<string, VirtualCourtSession>();
    for (const s of local) mergedMap.set(s.id, s);
    for (const s of remoteSessions) mergedMap.set(s.id, s);

    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
    writeLocalVirtualCourtSessions(userId, merged);
    return merged;
  } catch {
    return local;
  }
}

export async function saveVirtualCourtSession(
  userId: string | null | undefined,
  session: VirtualCourtSession,
): Promise<VirtualCourtSession> {
  const now = new Date().toISOString();
  const title = session.title || buildVirtualCourtTitle(session.caseData);
  const sanitizedCaseData: CaseIntakeData = session.caseData.initialAttachments
    ? {
        ...session.caseData,
        initialAttachments: session.caseData.initialAttachments.map((att) => ({
          id: att.id,
          side: att.side,
          name: att.name,
          mimeType: att.mimeType,
        })),
      }
    : session.caseData;

  let saved: VirtualCourtSession = {
    ...session,
    caseData: sanitizedCaseData,
    userId: userId ?? null,
    title,
    transcript: sanitizeTranscript(session.transcript),
    updatedAt: now,
  };

  if (userId) {
    try {
      let caseId = saved.id;
      const status = mapStageToCaseStatus(saved);

      const baseCasePayload = {
        user_id: userId,
        legacy_conversation_id: saved.legacyConversationId ?? null,
        title,
        user_role: saved.caseData.role,
        user_category: saved.caseData.category,
        legal_classification: saved.caseAnalysis?.legalClassification ?? null,
        status,
        parties: (saved.caseData.parties || []) as unknown as NonNullable<Json>,
        facts: saved.caseData.facts,
        opponent_defenses: saved.caseData.opponentDefenses,
        evidence_types: saved.caseData.evidenceTypes || [],
        case_analysis: (saved.caseAnalysis ?? null) as unknown as Json,
        cumulative_summary: saved.cumulativeSummary || "",
        case_strength: Math.max(0, Math.min(100, Math.round(saved.caseStrength ?? 45))),
        strength_trend_label: saved.strengthTrendLabel ?? null,
        readiness_state: (saved.readinessState ?? null) as unknown as Json,
        updated_at: now,
      };

      if (!saved.isRemote || !isUuid(caseId)) {
        const { data: created, error: createErr } = await supabase
          .from("court_cases")
          .insert(baseCasePayload)
          .select("id")
          .single();

        if (!createErr && created?.id) {
          const oldId = saved.id;
          caseId = created.id;
          saved = { ...saved, id: caseId, isRemote: true };
          const filtered = readLocalVirtualCourtSessions(userId).filter((s) => s.id !== oldId);
          writeLocalVirtualCourtSessions(userId, [saved, ...filtered]);
        } else if (createErr) {
          console.warn("Could not create court_cases row:", createErr.message);
        }
      } else {
        const { error: updateErr } = await supabase
          .from("court_cases")
          .update(baseCasePayload)
          .eq("id", caseId)
          .eq("user_id", userId);
        if (updateErr) {
          console.warn("Could not update court_cases row:", updateErr.message);
        }
      }

      // Append-only cumulative persistence on dedicated tables (never wipes prior pleadings)
      if (saved.isRemote && isUuid(caseId)) {
        const { data: existingHearings } = await supabase
          .from("court_hearings")
          .select("id, hearing_number, is_appeal")
          .eq("case_id", caseId)
          .order("hearing_number", { ascending: true });

        const isAppealHearing = Boolean(saved.appealFiling);
        let activeHearingId: string | undefined = (existingHearings || []).find(
          (h) => h.is_appeal === isAppealHearing,
        )?.id;

        if (!activeHearingId) {
          const nextNum = (existingHearings?.length || 0) + 1;
          const { data: newHearing, error: hearingErr } = await supabase
            .from("court_hearings")
            .insert({
              case_id: caseId,
              user_id: userId,
              hearing_number: nextNum,
              stage: isAppealHearing ? "appeal_merits" : "merits",
              is_appeal: isAppealHearing,
              appeal_grounds: saved.appealFiling?.appealGrounds ?? null,
              appeal_errors: (saved.appealFiling?.allegedErrors ??
                []) as unknown as NonNullable<Json>,
              admissibility_check: (saved.appealFiling?.admissibility ?? null) as unknown as Json,
              status: saved.stage === "verdict" ? "closed" : "open",
            })
            .select("id")
            .single();
          if (hearingErr) {
            console.warn("Could not create court_hearings row:", hearingErr.message);
          }
          activeHearingId = newHearing?.id;
        }

        // Cumulative insert of new official pleadings (without deleting prior rows)
        const { data: existingPleadings } = await supabase
          .from("court_pleadings")
          .select("idempotency_key, seq_no")
          .eq("case_id", caseId);

        const existingKeys = new Set(
          (existingPleadings || [])
            .map((r) => r.idempotency_key)
            .filter((k): k is string => Boolean(k)),
        );
        let maxSeq = (existingPleadings || []).reduce((m, r) => Math.max(m, r.seq_no || 0), 0);

        const newPleadingsToInsert: Array<{
          case_id: string;
          hearing_id: string | null;
          user_id: string;
          seq_no: number;
          speaker_role: string;
          included_in_record: boolean;
          content: string;
          legal_citations: NonNullable<Json>;
          procedural_notes: Json;
          idempotency_key: string;
        }> = [];

        for (const msg of saved.transcript) {
          const idemKey = `${caseId}:msg:${msg.id}`;
          if (existingKeys.has(idemKey)) continue;
          maxSeq += 1;
          newPleadingsToInsert.push({
            case_id: caseId,
            hearing_id: activeHearingId ?? null,
            user_id: userId,
            seq_no: maxSeq,
            speaker_role: msg.role,
            included_in_record: true,
            content: msg.content,
            legal_citations: (msg.citations || []) as unknown as NonNullable<Json>,
            procedural_notes: {
              file: msg.file,
              proceduralStage: msg.proceduralStage,
              clientTime: msg.timestamp,
            } as unknown as Json,
            idempotency_key: idemKey,
          });
        }

        for (const adv of saved.privateAdvices || []) {
          const idemKey = `${caseId}:adv:${adv.id}`;
          if (existingKeys.has(idemKey)) continue;
          maxSeq += 1;
          newPleadingsToInsert.push({
            case_id: caseId,
            hearing_id: activeHearingId ?? null,
            user_id: userId,
            seq_no: maxSeq,
            speaker_role: "advisor_private",
            included_in_record: false,
            content: adv.tacticalAdvice,
            legal_citations: (adv.citations || []) as unknown as NonNullable<Json>,
            procedural_notes: {
              questionAsked: adv.questionAsked,
              legalRisks: adv.legalRisks,
              suggestedReplies: adv.suggestedReplies,
              suggestedRequests: adv.suggestedRequests,
            } as unknown as Json,
            idempotency_key: idemKey,
          });
        }

        if (newPleadingsToInsert.length > 0) {
          const { error: pleadingsErr } = await supabase
            .from("court_pleadings")
            .insert(newPleadingsToInsert);
          if (pleadingsErr) {
            console.warn("Could not insert court_pleadings rows:", pleadingsErr.message);
          }
        }

        // Cumulative insert of evidences
        if (saved.evidences && saved.evidences.length > 0) {
          const { data: existingEv } = await supabase
            .from("court_evidences")
            .select("file_name, created_at")
            .eq("case_id", caseId);
          const existingEvNames = new Set((existingEv || []).map((e) => e.file_name));

          const newEvidences = saved.evidences.filter((ev) => !existingEvNames.has(ev.fileName));
          if (newEvidences.length > 0) {
            const { error: evidenceErr } = await supabase.from("court_evidences").insert(
              newEvidences.map((ev) => ({
                case_id: caseId,
                hearing_id: activeHearingId ?? null,
                user_id: userId,
                evidence_kind: ev.legalNotes || ev.entities.documentType || "مستند قضائي",
                file_name: ev.fileName,
                mime_type: ev.mimeType,
                readability_status: ev.readabilityStatus,
                extracted_text: ev.extractedText,
                extracted_entities: ev.entities as unknown as Json,
                contradictions: ev.contradictions,
                inspection_limits: ev.inspectionLimits,
                requires_human_expert: ev.requiresHumanExpert,
                ai_analysis_status: ev.aiAnalysisStatus,
              })),
            );
            if (evidenceErr) {
              console.warn("Could not insert court_evidences rows:", evidenceErr.message);
            }
          }
        }

        // Cumulative insert of verdicts (first_instance & appeal)
        const verdictsToPersist = [saved.firstInstanceVerdict, saved.verdict].filter(
          (v): v is VerdictData => Boolean(v),
        );
        if (verdictsToPersist.length > 0) {
          const { data: existingVerdicts } = await supabase
            .from("court_verdicts")
            .select("verdict_type, case_number")
            .eq("case_id", caseId);
          const existingVerdictKeys = new Set(
            (existingVerdicts || []).map((v) => `${v.verdict_type}:${v.case_number}`),
          );

          for (const v of verdictsToPersist) {
            if (v.persistedServerSide) continue;
            const vType = v.isAppeal ? "appeal" : "first_instance";
            const vKey = `${vType}:${v.caseNumber}`;
            if (existingVerdictKeys.has(vKey)) continue;
            existingVerdictKeys.add(vKey);
            const { error: verdictErr } = await supabase.from("court_verdicts").insert({
              case_id: caseId,
              hearing_id: activeHearingId ?? null,
              user_id: userId,
              verdict_type: vType,
              case_number: v.caseNumber,
              court_name: v.courtName,
              facts_summary: v.factsSummary,
              legal_grounds: v.legalGrounds,
              verdict_ruling: v.verdictRuling,
              court_costs: v.courtCosts ?? null,
              strength_score: v.strengthScore,
              strength_analysis: v.strengthAnalysis,
              verified_citations: (v.verifiedCitations || []) as unknown as NonNullable<Json>,
              appeal_result: v.appealResult ?? null,
              appeal_admissibility: (v.appealAdmissibility ?? null) as unknown as Json,
              recommendations: v.recommendations || [],
            });
            if (verdictErr) {
              console.warn("Could not insert court_verdicts row:", verdictErr.message);
            }
          }
        }
      }
    } catch {
      // Safe fallback to local per-user storage without dropping session data
    }
  }

  const current = readLocalVirtualCourtSessions(userId).filter((s) => s.id !== saved.id);
  writeLocalVirtualCourtSessions(userId, [saved, ...current]);
  return saved;
}

export async function deleteVirtualCourtSession(
  userId: string | null | undefined,
  sessionId: string,
): Promise<VirtualCourtSession[]> {
  const next = readLocalVirtualCourtSessions(userId).filter((s) => s.id !== sessionId);
  writeLocalVirtualCourtSessions(userId, next);

  if (userId && isUuid(sessionId)) {
    try {
      // Clean child rows first in FK-safe order so parent deletion works even if ON DELETE CASCADE is absent
      const childTables = [
        "court_verdicts",
        "court_evidences",
        "court_pleadings",
        "court_hearings",
      ] as const;
      for (const childTable of childTables) {
        const { error: childErr } = await supabase
          .from(childTable)
          .delete()
          .eq("case_id", sessionId)
          .eq("user_id", userId);
        if (childErr) {
          console.warn(`Could not delete ${childTable} rows:`, childErr.message);
        }
      }

      const { error: caseErr } = await supabase
        .from("court_cases")
        .delete()
        .eq("id", sessionId)
        .eq("user_id", userId);
      if (caseErr) {
        console.warn("Could not delete court_cases row:", caseErr.message);
      }
    } catch {
      // ignore remote deletion error
    }
  }

  return next;
}
