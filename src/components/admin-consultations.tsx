import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Archive,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useConsultations, type Consultation } from "@/hooks/useConsultations";
import { StoredFile } from "@/components/consultation-files";
import { CONSULTATION_STATUS } from "@/lib/consultation-rules";
import { extractConsultationPaymentTag } from "@/lib/payment-methods";
import {
  archiveOrRestoreRecord,
  isConsultationArchived,
  type RecordArchiveAction,
} from "@/lib/record-archive";
import { supabase } from "@/integrations/supabase/client";
import { scrollToFirstError } from "@/lib/form-feedback";
import {
  FIELD_ERROR_RING,
  FieldErrorText,
  InlineFeedbackBanner,
} from "@/components/ui/action-feedback";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_SELECTED_CARD_CLS,
  ADMIN_SELECT_CLS,
  ADMIN_TEXTAREA_CLS,
  AdminEmptyState,
  AdminInlineConfirm,
  AdminKpiStrip,
  AdminPanel,
  AdminSelectedIndicator,
  AdminSplitWorkspace,
  AdminStatusText,
  AdminToolbar,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";

export function AdminConsultations({ userId }: { userId: string }) {
  const q = useConsultations(userId, true);
  const qc = useQueryClient();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openNonce, setOpenNonce] = useState(0);
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);
  const [busyArchiveId, setBusyArchiveId] = useState<string | null>(null);

  const openConsultation = (id: string) => {
    setSelectedId(id);
    setOpenNonce((n) => n + 1);
  };

  const allRows = useMemo(() => q.data ?? [], [q.data]);
  const activeRows = useMemo(() => allRows.filter((r) => !isConsultationArchived(r)), [allRows]);
  const archivedRows = useMemo(() => allRows.filter((r) => isConsultationArchived(r)), [allRows]);

  const metrics = useMemo(() => {
    const total = activeRows.length;
    const pending = activeRows.filter(
      (r) => r.status === "new" || r.status === "under_review" || r.status === "awaiting_payment",
    ).length;
    const pendingPayment = activeRows.filter(
      (r) => r.is_paid && r.payment_status === "pending_review",
    ).length;
    const answered = activeRows.filter((r) => r.status === "answered").length;
    return { total, pending, pendingPayment, answered };
  }, [activeRows]);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const sourceRows = filter === "archived" ? archivedRows : activeRows;
    return sourceRows.filter((r) => {
      if (filter !== "all" && filter !== "archived" && r.status !== filter) return false;
      if (!needle) return true;
      return (
        r.full_name.toLowerCase().includes(needle) ||
        r.tracking_number.toLowerCase().includes(needle) ||
        r.phone.toLowerCase().includes(needle) ||
        r.question.toLowerCase().includes(needle)
      );
    });
  }, [activeRows, archivedRows, filter, search]);

  const selectedConsultation = useMemo(
    () => allRows.find((r) => r.id === selectedId) ?? null,
    [allRows, selectedId],
  );

  const handleArchiveAction = async (row: Consultation, action: RecordArchiveAction) => {
    if (busyArchiveId) return;
    setBusyArchiveId(row.id);
    try {
      await archiveOrRestoreRecord({
        recordType: "consultation",
        id: row.id,
        action,
        actorRole: "admin",
        userId,
        previousStatus: row.status,
      });
      setConfirmArchiveId(null);
      if (action === "archive" && selectedId === row.id) {
        setSelectedId(null);
      }
      toast.success(
        action === "archive"
          ? "تم إلغاء وأرشفة الاستشارة وإخفاؤها من القائمة النشطة."
          : "تمت استعادة الاستشارة من الأرشيف بنجاح.",
      );
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["consultations"] }),
        qc.invalidateQueries({ queryKey: ["admin-nav-badges"] }),
        qc.invalidateQueries({ queryKey: ["admin-executive-overview"] }),
      ]);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "تعذّر تنفيذ عملية الأرشفة؛ يرجى المحاولة مجدداً.",
      );
    } finally {
      setBusyArchiveId(null);
    }
  };

  if (q.isPending) {
    return (
      <div className="rounded-xl border border-border bg-card p-10 text-center text-xs text-muted-foreground">
        جارٍ تحميل الاستشارات…
      </div>
    );
  }

  if (q.isError) {
    return (
      <AdminPanel>
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <p role="alert" className="text-xs font-bold text-destructive">
            تعذّر تحميل الاستشارات.
          </p>
          <button type="button" onClick={() => void q.refetch()} className={ADMIN_BTN_PRIMARY_CLS}>
            إعادة المحاولة
          </button>
        </div>
      </AdminPanel>
    );
  }

  return (
    <div className="space-y-4">
      <AdminKpiStrip
        columns={4}
        items={[
          {
            id: "all",
            label: "إجمالي الاستشارات",
            value: metrics.total,
            icon: <MessageSquareText className="h-3.5 w-3.5" />,
            active: filter === "all",
            onClick: () => setFilter("all"),
          },
          {
            id: "pending",
            label: "بانتظار المراجعة",
            value: metrics.pending,
            tone: metrics.pending > 0 ? "warning" : "default",
            icon: <Clock className="h-3.5 w-3.5" />,
            active: filter === "new" || filter === "under_review",
            onClick: () => setFilter((f) => (f === "new" ? "all" : "new")),
          },
          {
            id: "payments",
            label: "مدفوعة قيد التحقق",
            value: metrics.pendingPayment,
            tone: metrics.pendingPayment > 0 ? "gold" : "default",
            icon: <CreditCard className="h-3.5 w-3.5" />,
            active: filter === "awaiting_payment",
            onClick: () =>
              setFilter((f) => (f === "awaiting_payment" ? "all" : "awaiting_payment")),
          },
          {
            id: "answered",
            label: "استشارات مجاب عليها",
            value: metrics.answered,
            tone: "success",
            icon: <CheckCircle2 className="h-3.5 w-3.5" />,
            active: filter === "answered",
            onClick: () => setFilter((f) => (f === "answered" ? "all" : "answered")),
          },
        ]}
      />

      <AdminToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ابحث برقم التتبع، اسم الموكل، الجوال، أو نص الاستشارة..."
        actions={
          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
            <div className="flex-1 sm:flex-initial min-w-[165px]">
              <select
                aria-label="تصفية الاستشارات"
                className={ADMIN_SELECT_CLS}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="all">حالة الاستشارة: الكل</option>
                {Object.entries(CONSULTATION_STATUS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
                <option value="archived">الأرشيف (المؤرشفة) ({archivedRows.length})</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => setFilter((f) => (f === "archived" ? "all" : "archived"))}
              className={`shrink-0 ${filter === "archived" ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS}`}
            >
              <Archive className="h-3.5 w-3.5" />
              <span>الأرشيف ({archivedRows.length})</span>
            </button>
          </div>
        }
      />

      <AdminSplitWorkspace
        hasDetail={Boolean(selectedConsultation)}
        detailTriggerKey={selectedConsultation ? `${selectedConsultation.id}:${openNonce}` : null}
        selectedTitle={
          selectedConsultation
            ? `${selectedConsultation.tracking_number} · ${selectedConsultation.full_name}`
            : undefined
        }
        master={
          !rows.length ? (
            <AdminEmptyState
              icon={<MessageSquareText className="h-5 w-5" />}
              title={
                filter === "archived"
                  ? "لا توجد استشارات في الأرشيف"
                  : "لا توجد استشارات بهذه الحالة"
              }
              description={
                filter === "archived"
                  ? "الاستشارات التي يتم إلغاؤها وأرشفتها بواسطة المستخدم أو الإدارة تظهر هنا محفوظة بكامل مرفقاتها."
                  : "غيّر الفلتر أو البحث لعرض الاستشارات الواردة."
              }
            />
          ) : (
            <AdminPanel
              noPadding
              title={
                <span className="inline-flex items-center gap-2">
                  <span>
                    {filter === "archived"
                      ? "أرشيف الاستشارات القانونية"
                      : "سجل الاستشارات القانونية"}
                  </span>
                  <span className="font-mono text-xs text-[#C9A24A] tabular-nums">
                    ({rows.length})
                  </span>
                </span>
              }
              subtitle={
                filter === "archived"
                  ? "السجلات المؤرشفة مخفية عن قوائم المستخدمين مع بقاء بياناتها ومرفقاتها محفوظة ويمكن استعادتها"
                  : "اختر أي استشارة لمراجعة السؤال والمرفقات وإصدار الرأي القانوني أو أرشفتها"
              }
            >
              <div className="divide-y divide-border">
                {rows.map((r) => {
                  const isSelected = selectedConsultation?.id === r.id;
                  const archived = isConsultationArchived(r);
                  const statusLabel = archived
                    ? "مؤرشفة"
                    : (CONSULTATION_STATUS[r.status] ?? r.status);
                  const { cleanQuestion, paymentMethodTag } = extractConsultationPaymentTag(
                    r.question,
                  );
                  const isRowBusy = busyArchiveId === r.id;
                  return (
                    <article
                      key={r.id}
                      onClick={() => openConsultation(r.id)}
                      aria-current={isSelected ? "true" : undefined}
                      className={`cursor-pointer p-3.5 md:px-4 md:py-3 transition-colors ${
                        isSelected ? ADMIN_SELECTED_CARD_CLS : "hover:bg-muted/20"
                      }`}
                    >
                      <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              dir="ltr"
                              className="font-mono text-[11px] font-bold text-[#0F2E36] dark:text-[#C9A24A] tabular-nums"
                            >
                              {r.tracking_number}
                            </span>
                            <span className="font-extrabold text-foreground">{r.full_name}</span>
                            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                              · <bdi>{r.phone}</bdi>
                            </span>
                            <AdminStatusText
                              label={statusLabel}
                              tone={
                                archived
                                  ? "neutral"
                                  : r.status === "answered"
                                    ? "success"
                                    : r.status === "closed"
                                      ? "neutral"
                                      : "gold"
                              }
                            />
                          </div>

                          <p className="line-clamp-2 text-[11px] text-muted-foreground">
                            {cleanQuestion}
                          </p>

                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-semibold text-foreground">
                              {r.is_paid ? "تفصيلية — ٢٬٠٠٠ ريال" : "مجانية"}
                            </span>
                            {paymentMethodTag && (
                              <span className="font-bold text-[#0F2E36] dark:text-[#C9A24A]">
                                · {paymentMethodTag}
                              </span>
                            )}
                            {r.is_paid && (
                              <AdminStatusText
                                label={
                                  r.payment_status === "verified"
                                    ? "سداد معتمد"
                                    : r.payment_status === "rejected"
                                      ? "إيصال مرفوض"
                                      : r.payment_status === "pending_review"
                                        ? "قيد المراجعة"
                                        : "بانتظار السداد"
                                }
                                tone={
                                  r.payment_status === "verified"
                                    ? "success"
                                    : r.payment_status === "rejected"
                                      ? "danger"
                                      : "warning"
                                }
                              />
                            )}
                          </div>

                          {isSelected ? <AdminSelectedIndicator className="pt-0.5" /> : null}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openConsultation(r.id);
                            }}
                            title="فتح وكتابة الرأي القانوني"
                            className={`flex-1 md:flex-none ${
                              isSelected ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS
                            }`}
                          >
                            {isSelected ? "مفتوحة" : "فتح"}
                          </button>

                          {archived ? (
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleArchiveAction(r, "restore");
                              }}
                              title="استعادة الاستشارة من الأرشيف"
                              aria-label={`استعادة الاستشارة ${r.tracking_number}`}
                              className={ADMIN_BTN_SECONDARY_CLS}
                            >
                              {isRowBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              )}
                              <span>استعادة</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmArchiveId((cur) => (cur === r.id ? null : r.id));
                              }}
                              title="حذف وأرشفة الاستشارة"
                              aria-label={`حذف الاستشارة ${r.tracking_number}`}
                              className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] items-center justify-center rounded-xl md:rounded-lg border border-red-500/30 bg-red-500/5 p-2 text-red-600 hover:bg-red-500/15 dark:text-red-400 transition-colors"
                            >
                              <Trash2 className="h-4 w-4 md:h-3.5 md:w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {confirmArchiveId === r.id && !archived && (
                        <div className="mt-3" onClick={(e) => e.stopPropagation()}>
                          <AdminInlineConfirm
                            message="إلغاء وأرشفة هذه الاستشارة وإخفاؤها من القائمة النشطة؟ (تبقى محفوظة في الأرشيف بكامل مرفقاتها)"
                            confirmLabel={isRowBusy ? "جارٍ الأرشفة…" : "نعم، حذف وأرشفة"}
                            busy={isRowBusy}
                            onConfirm={() => void handleArchiveAction(r, "archive")}
                            onCancel={() => setConfirmArchiveId(null)}
                          />
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </AdminPanel>
          )
        }
        detail={
          selectedConsultation ? (
            <Review
              key={`${selectedConsultation.id}-${selectedConsultation.updated_at}`}
              row={selectedConsultation}
              busyArchive={busyArchiveId === selectedConsultation.id}
              onArchiveAction={(action) => void handleArchiveAction(selectedConsultation, action)}
              onClose={() => setSelectedId(null)}
            />
          ) : null
        }
      />
    </div>
  );
}

function Review({
  row,
  busyArchive,
  onArchiveAction,
  onClose,
}: {
  row: Consultation;
  busyArchive: boolean;
  onArchiveAction: (action: RecordArchiveAction) => void;
  onClose: () => void;
}) {
  const archived = isConsultationArchived(row);
  const [status, setStatus] = useState(archived ? "new" : row.status);
  const [opinion, setOpinion] = useState(row.legal_opinion ?? "");
  const [payment, setPayment] = useState(row.payment_status);
  const [busy, setBusy] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});
  const [formFeedback, setFormFeedback] = useState<AdminFormFeedback | null>(null);
  const opinionRef = useRef<HTMLTextAreaElement | null>(null);
  const qc = useQueryClient();

  const executeSave = async () => {
    if (busy) return;
    setBusy(true);
    setFormFeedback(null);
    const { error } = await supabase
      .from("consultations")
      .update({ status, legal_opinion: opinion.trim() || null, payment_status: payment })
      .eq("id", row.id);
    setBusy(false);
    setConfirmPublish(false);
    if (error) {
      setFormFeedback({
        tone: "error",
        title: "تعذّر حفظ المراجعة",
        message: error.message || "يرجى التحقق من الاتصال والمحاولة مجدداً.",
        onRetry: () => void executeSave(),
        onDismiss: () => setFormFeedback(null),
      });
      toast.error("تعذّر حفظ المراجعة");
    } else {
      setFormFeedback({
        tone: "success",
        message: "تم حفظ مراجعة الاستشارة واعتماد التحديثات بنجاح.",
        onDismiss: () => setFormFeedback(null),
      });
      toast.success("تم حفظ مراجعة الاستشارة");
      await qc.invalidateQueries({ queryKey: ["consultations"] });
      await qc.invalidateQueries({ queryKey: ["admin-nav-badges"] });
      await qc.invalidateQueries({ queryKey: ["admin-executive-overview"] });
    }
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const errs: Record<string, string> = {};
    if (status === "answered" && !opinion.trim()) {
      errs.opinion = "يرجى إدخال الرأي القانوني قبل اعتماد الرد وإتاحته لصاحب الاستشارة.";
    }
    setFieldErrs(errs);
    if (Object.keys(errs).length > 0) {
      setFormFeedback({
        tone: "error",
        message: "أدخل الرأي القانوني في الحقل المحدد قبل الاعتماد.",
        onDismiss: () => setFormFeedback(null),
      });
      scrollToFirstError(["opinion"], { opinion: opinionRef.current });
      toast.error("أدخل الرأي قبل اعتماد الرد");
      return;
    }
    if (status === "answered") {
      setFormFeedback(null);
      setConfirmPublish(true);
      return;
    }
    await executeSave();
  }

  return (
    <AdminPanel
      noPadding
      title={
        <span className="inline-flex items-center gap-2">
          <span>مراجعة الاستشارة</span>
          <span dir="ltr" className="font-mono text-xs text-[#C9A24A] tabular-nums">
            {row.tracking_number}
          </span>
        </span>
      }
      subtitle={`${row.full_name} · ${row.is_paid ? "تفصيلية — ٢٬٠٠٠ ريال" : "مجانية"}${archived ? " · مؤرشفة" : ""}`}
      actions={
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق المراجعة"
          className="rounded-lg border border-border bg-background p-1.5 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      }
    >
      <form onSubmit={save} noValidate>
        <div className="space-y-4 p-4">
          {(() => {
            const { cleanQuestion, paymentMethodTag } = extractConsultationPaymentTag(row.question);
            return (
              <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span className="font-extrabold text-foreground">
                    {row.full_name} · <bdi>{row.phone}</bdi>
                  </span>
                  <span className="tabular-nums">
                    {new Date(row.created_at).toLocaleDateString("ar-YE")}
                  </span>
                </div>
                <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground">
                  {cleanQuestion}
                </p>
                {paymentMethodTag && (
                  <div className="rounded-md border border-[#C9A24A]/35 bg-[#C9A24A]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#0F2E36] dark:text-[#C9A24A]">
                    طريقة السداد المختارة: {paymentMethodTag}
                  </div>
                )}
              </div>
            );
          })()}

          {((row.attachments ?? []).length > 0 || row.payment_receipt) && (
            <div className="flex flex-wrap gap-2">
              {(row.attachments ?? []).map((p, i) => (
                <StoredFile key={p} path={p} label={`مرفق ${i + 1}`} />
              ))}
              {row.payment_receipt && (
                <StoredFile path={row.payment_receipt} label="إيصال السداد" />
              )}
            </div>
          )}

          {row.is_paid && (
            <label className="block space-y-1 text-xs font-bold text-foreground">
              <span>مراجعة السداد</span>
              <select
                aria-label="مراجعة السداد"
                className={ADMIN_SELECT_CLS}
                value={payment}
                onChange={(e) => setPayment(e.target.value)}
              >
                <option value="awaiting_payment">بانتظار السداد</option>
                <option value="pending_review">قيد المراجعة</option>
                <option value="verified" disabled={!row.payment_receipt}>
                  السداد معتمد
                </option>
                <option value="rejected">الإيصال مرفوض</option>
              </select>
            </label>
          )}

          <label className="block space-y-1 text-xs font-bold text-foreground">
            <span>الرأي القانوني</span>
            <textarea
              ref={opinionRef}
              aria-label="الرأي القانوني"
              rows={5}
              className={`${ADMIN_TEXTAREA_CLS} ${fieldErrs.opinion ? FIELD_ERROR_RING : ""}`}
              value={opinion}
              onChange={(e) => {
                setOpinion(e.target.value);
                setConfirmPublish(false);
                if (fieldErrs.opinion) setFieldErrs((prev) => ({ ...prev, opinion: "" }));
              }}
            />
            <FieldErrorText message={fieldErrs.opinion} />
          </label>

          <label className="block space-y-1 text-xs font-bold text-foreground">
            <span>الحالة</span>
            <select
              aria-label="حالة الاستشارة"
              className={ADMIN_SELECT_CLS}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setConfirmPublish(false);
                if (e.target.value !== "answered" && fieldErrs.opinion) {
                  setFieldErrs((prev) => ({ ...prev, opinion: "" }));
                }
              }}
            >
              {Object.entries(CONSULTATION_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="sticky bottom-0 z-10 space-y-2.5 border-t border-border bg-card/95 px-4 py-3 backdrop-blur-sm">
          {formFeedback ? (
            <InlineFeedbackBanner
              tone={formFeedback.tone}
              title={formFeedback.title}
              message={formFeedback.message}
              onRetry={formFeedback.onRetry}
              onDismiss={formFeedback.onDismiss}
            />
          ) : null}

          {confirmArchive ? (
            <AdminInlineConfirm
              message="إلغاء وأرشفة هذه الاستشارة وإخفاؤها من القائمة النشطة؟ (تبقى محفوظة في الأرشيف مع مرفقاتها)"
              confirmLabel={busyArchive ? "جارٍ الأرشفة…" : "نعم، حذف وأرشفة"}
              busy={busyArchive}
              onConfirm={() => {
                setConfirmArchive(false);
                onArchiveAction("archive");
              }}
              onCancel={() => setConfirmArchive(false)}
            />
          ) : confirmPublish ? (
            <AdminInlineConfirm
              tone="primary"
              message="اعتماد هذا الرد وإتاحته لصاحب الاستشارة؟"
              confirmLabel={busy ? "جارٍ الحفظ…" : "نعم، اعتماد وإتاحة الرد"}
              busy={busy}
              onConfirm={() => void executeSave()}
              onCancel={() => setConfirmPublish(false)}
            />
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={busy || busyArchive}
                className={`flex-1 ${ADMIN_BTN_PRIMARY_CLS}`}
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{busy ? "جارٍ الحفظ…" : "حفظ واعتماد المراجعة"}</span>
              </button>

              {archived ? (
                <button
                  type="button"
                  disabled={busy || busyArchive}
                  onClick={() => onArchiveAction("restore")}
                  className={ADMIN_BTN_SECONDARY_CLS}
                >
                  {busyArchive ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>استعادة من الأرشيف</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || busyArchive}
                  onClick={() => {
                    setConfirmPublish(false);
                    setConfirmArchive(true);
                  }}
                  className="inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-xl md:rounded-lg border border-red-500/35 bg-red-500/5 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-500/15 dark:text-red-400 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف وأرشفة</span>
                </button>
              )}
            </div>
          )}
        </div>
      </form>
    </AdminPanel>
  );
}
