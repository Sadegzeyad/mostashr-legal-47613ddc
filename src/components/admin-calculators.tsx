import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowRight,
  ArrowUp,
  Calculator,
  CheckCircle2,
  Edit3,
  Eye,
  Loader2,
  PauseCircle,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_COURT_FEES_CONFIG, publishCheck, type Config } from "@/lib/calc-engines";
import { CalcView } from "@/components/calc-view";
import { DELETED_CALCULATOR_IDS } from "@/hooks/useAppData";
import { APPROVED_CALCULATOR_IDS } from "@/lib/approved-calculators";
import { scrollToElement, scrollToFirstError } from "@/lib/form-feedback";
import {
  FIELD_ERROR_RING,
  FieldErrorText,
  InlineFeedbackBanner,
} from "@/components/ui/action-feedback";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_INPUT_CLS,
  ADMIN_SELECT_CLS,
  ADMIN_SELECTED_CARD_CLS,
  ADMIN_SELECTED_ROW_CLS,
  ADMIN_TEXTAREA_CLS,
  AdminEmptyState,
  AdminInlineConfirm,
  AdminPanel,
  AdminSelectedIndicator,
  AdminStatusText,
  AdminToolbar,
  scrollWorkspaceIntoView,
  useScrollIntoViewOnChange,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";

const ST: Record<string, string> = {
  draft: "مسودة",
  review: "قيد المراجعة",
  published: "منشورة",
  stopped: "متوقفة",
};

type Row = {
  id: string;
  title: string | null;
  description: string | null;
  status: string | null;
  draft: unknown;
  published: unknown;
};

export function AdminCalculators() {
  const qc = useQueryClient();
  const [sel, setSel] = useState<Row | null>(null);
  const [openNonce, setOpenNonce] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const listRef = useRef<HTMLDivElement | null>(null);
  const editorSectionRef = useRef<HTMLElement | null>(null);

  useScrollIntoViewOnChange(sel ? `${sel.id}:${openNonce}` : null, editorSectionRef, Boolean(sel));

  const { data = [] } = useQuery({
    queryKey: ["admin", "calcs"],
    queryFn: async () => {
      const rows = (
        ((
          await supabase
            .from("calculators")
            .select("id,title,description,status,draft,published")
            .order("created_at")
        ).data ?? []) as Row[]
      ).filter((r) => !DELETED_CALCULATOR_IDS.has(r.id) && APPROVED_CALCULATOR_IDS.has(r.id));

      if (!rows.some((r) => r.id === "court_fees")) {
        rows.push({
          id: "court_fees",
          title: "حاسبة الرسوم القضائية",
          description: "حساب نسبة الرسوم القضائية من قيمة المطالبة المالية.",
          status: "published",
          draft: DEFAULT_COURT_FEES_CONFIG,
          published: DEFAULT_COURT_FEES_CONFIG,
        });
      }
      return rows;
    },
  });

  const stats = useMemo(
    () => ({
      total: data.length,
      published: data.filter((r) => r.status === "published").length,
      draftOrReview: data.filter((r) => !r.status || r.status === "draft" || r.status === "review")
        .length,
      stopped: data.filter((r) => r.status === "stopped").length,
    }),
    [data],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((r) => {
      if (statusFilter !== "all" && (r.status ?? "draft") !== statusFilter) return false;
      if (!q) return true;
      return (
        (r.title ?? "").toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    });
  }, [data, statusFilter, search]);

  const openEditor = (row: Row) => {
    setSel(row);
    setOpenNonce((n) => n + 1);
  };

  return (
    <div className="space-y-5">
      <div ref={listRef} className="space-y-4 scroll-mt-20">
        <AdminToolbar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="ابحث في الحاسبات بالاسم أو المعرّف..."
          actions={
            <div className="grid w-full grid-cols-2 items-center gap-1 rounded-lg border border-border bg-background p-1 text-xs sm:inline-flex sm:w-auto sm:flex-wrap">
              {(
                [
                  ["all", `الكل (${stats.total})`],
                  ["published", `منشورة (${stats.published})`],
                  ["draft", `مسودة (${stats.draftOrReview})`],
                  ["stopped", `متوقفة (${stats.stopped})`],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setStatusFilter(k)}
                  className={`min-h-[40px] sm:min-h-0 rounded-md px-3 py-1.5 text-center font-bold transition-colors tabular-nums ${
                    statusFilter === k
                      ? "bg-[#0F2E36] text-[#C9A24A]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          }
        />

        <AdminPanel
          title={`الحاسبات القانونية (${filtered.length})`}
          subtitle="اختر أي حاسبة لفتح محرر المعادلات والمعاملات أسفل القائمة"
          noPadding
        >
          {filtered.length === 0 ? (
            <div className="p-4">
              <AdminEmptyState
                icon={<Calculator className="h-5 w-5" />}
                title="لا توجد حاسبات مطابقة"
                description="تحقق من الفلتر أو نص البحث."
              />
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-right text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                      <th className="py-2.5 px-4 font-bold">الحاسبة</th>
                      <th className="py-2.5 px-4 font-bold">الحالة</th>
                      <th className="py-2.5 px-4 font-bold text-left">تحرير</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filtered.map((r) => {
                      const st = r.status ?? "draft";
                      const isSelected = sel?.id === r.id;
                      return (
                        <tr
                          key={r.id}
                          aria-current={isSelected ? "true" : undefined}
                          className={`transition-colors ${
                            isSelected ? ADMIN_SELECTED_ROW_CLS : "hover:bg-muted/30"
                          }`}
                        >
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-foreground">{r.title}</p>
                              {isSelected ? (
                                <AdminSelectedIndicator label="قيد التحرير بالأسفل" />
                              ) : null}
                            </div>
                            {r.description ? (
                              <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                                {r.description}
                              </p>
                            ) : null}
                          </td>
                          <td className="py-3 px-4">
                            <AdminStatusText
                              tone={
                                st === "published"
                                  ? "success"
                                  : st === "stopped"
                                    ? "danger"
                                    : "warning"
                              }
                              label={ST[st] ?? st}
                            />
                          </td>
                          <td className="py-3 px-4 text-left">
                            <button
                              type="button"
                              onClick={() => openEditor(r)}
                              className={
                                isSelected ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS
                              }
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>{isSelected ? "مختارة بالأسفل" : "فتح المحرر"}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-border">
                {filtered.map((r) => {
                  const st = r.status ?? "draft";
                  const isSelected = sel?.id === r.id;
                  return (
                    <article
                      key={r.id}
                      aria-current={isSelected ? "true" : undefined}
                      className={`space-y-2.5 p-3.5 transition-colors ${
                        isSelected ? ADMIN_SELECTED_CARD_CLS : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <h4 className="text-xs font-extrabold text-foreground">{r.title}</h4>
                          {r.description ? (
                            <p className="line-clamp-2 text-[11px] text-muted-foreground">
                              {r.description}
                            </p>
                          ) : null}
                        </div>
                        <AdminStatusText
                          tone={
                            st === "published" ? "success" : st === "stopped" ? "danger" : "warning"
                          }
                          label={ST[st] ?? st}
                        />
                      </div>

                      {isSelected ? <AdminSelectedIndicator label="قيد التحرير بالأسفل" /> : null}

                      <button
                        type="button"
                        onClick={() => openEditor(r)}
                        className={`w-full ${isSelected ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS}`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>{isSelected ? "متابعة التحرير بالأسفل" : "فتح المحرر"}</span>
                      </button>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </AdminPanel>
      </div>

      {sel ? (
        <section
          ref={editorSectionRef}
          data-workspace-panel="open"
          aria-label={`محرر الحاسبة: ${sel.title || sel.id}`}
          className="scroll-mt-20 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 rounded-lg border border-[#C9A24A]/40 bg-[#0F2E36]/[0.04] px-3.5 py-2.5 dark:bg-[#C9A24A]/10">
            <span className="truncate text-xs font-extrabold text-[#0F2E36] dark:text-[#C9A24A]">
              مكان العمل: {sel.title || sel.id}
            </span>
            <div className="flex w-full sm:w-auto items-center gap-2">
              <button
                type="button"
                onClick={() => scrollWorkspaceIntoView(listRef.current, "start")}
                className="inline-flex flex-1 sm:flex-none min-h-[38px] sm:min-h-[36px] items-center justify-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted"
              >
                <ArrowUp className="h-3 w-3 text-[#C9A24A]" />
                <span>العودة للقائمة</span>
              </button>
              <button
                type="button"
                onClick={() => setSel(null)}
                aria-label="إغلاق محرر الحاسبة"
                className="inline-flex flex-1 sm:flex-none min-h-[38px] sm:min-h-[36px] items-center justify-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
                <span>إغلاق</span>
              </button>
            </div>
          </div>

          <Editor
            key={sel.id}
            row={sel}
            close={() => {
              setSel(null);
              void qc.invalidateQueries();
            }}
          />
        </section>
      ) : null}
    </div>
  );
}

function Editor({ row, close }: { row: Row; close: () => void }) {
  const [title, setTitle] = useState(row.title ?? "");
  const [desc, setDesc] = useState(row.description ?? "");
  const [c, setC] = useState<Config>(structuredClone(row.draft as Config));
  const [cmp, setCmp] = useState<Config | null>(null);
  const [preview, setPreview] = useState(false);
  const [status, setStatus] = useState(row.status ?? "draft");
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [busyAction, setBusyAction] = useState<"save" | "publish" | "status" | null>(null);
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});
  const [editorFeedback, setEditorFeedback] = useState<AdminFormFeedback | null>(null);

  const titleRef = useRef<HTMLInputElement | null>(null);
  const actionPanelRef = useRef<HTMLDivElement | null>(null);

  const { data: versions = [], refetch } = useQuery({
    queryKey: ["versions", row.id],
    queryFn: async () =>
      (
        await supabase
          .from("calculator_versions")
          .select("*")
          .eq("calculator_id", row.id)
          .order("created_at", { ascending: false })
          .limit(10)
      ).data ?? [],
  });

  const set = (p: Partial<Config>) => setC({ ...c, ...p });
  const build = (): Config | null => c;
  const fset = (i: number, p: Partial<Config["fields"][number]>) =>
    set({ fields: c.fields.map((f, j) => (j === i ? { ...f, ...p } : f)) });
  const tset = (i: number, p: Partial<Config["tests"][number]>) =>
    set({ tests: c.tests.map((t, j) => (j === i ? { ...t, ...p } : t)) });

  const log = async (action: string, after: unknown, note: string) => {
    const uid = (await supabase.auth.getUser()).data.user?.id ?? null;
    const { error: verErr } = await supabase
      .from("calculator_versions")
      .insert({ calculator_id: row.id, config: after as never, changed_by: uid, note });
    if (verErr) {
      toast.warning(`تم حفظ الحاسبة لكن تعذّر توثيق الإصدار في السجل: ${verErr.message}`);
    }
    const { error: auditErr } = await supabase.from("audit_log").insert({
      user_id: uid,
      action,
      target_type: "calculator",
      target_id: row.id,
      before: row.draft as never,
      after: after as never,
    });
    if (auditErr) {
      console.warn("Could not record calculator audit_log entry:", auditErr.message);
    }
    void refetch();
  };

  const validateBasic = (): boolean => {
    const errs: Record<string, string> = {};
    if (!title.trim()) {
      errs.title = "يرجى إدخال اسم الحاسبة قبل الحفظ أو النشر.";
    }
    setFieldErrs(errs);
    if (Object.keys(errs).length > 0) {
      setEditorFeedback({
        tone: "error",
        message: "تحقق من الحقول المطلوبة المحددة قبل المتابعة.",
      });
      scrollToFirstError(Object.keys(errs), { title: titleRef.current });
      return false;
    }
    return true;
  };

  const save = async (): Promise<void> => {
    if (busyAction || !validateBasic()) return;
    const cfg = build();
    if (!cfg) return;
    setBusyAction("save");
    setEditorFeedback(null);
    try {
      const { error } = await supabase.from("calculators").upsert(
        {
          id: row.id,
          title: title.trim(),
          description: desc,
          category: cfg.kind,
          draft: cfg as never,
          status: status === "published" ? "published" : "draft",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
      if (error) {
        setEditorFeedback({
          tone: "error",
          title: "تعذّر حفظ المسودة",
          message: error.message || "يرجى المحاولة مجدداً.",
          onRetry: () => void save(),
          onDismiss: () => setEditorFeedback(null),
        });
        toast.error(error.message);
        return;
      }
      await log("save_draft", cfg, "حفظ مسودة");
      setEditorFeedback({
        tone: "success",
        message: "تم حفظ المسودة بنجاح (النسخة المنشورة حالياً لم تتغيّر).",
        onDismiss: () => setEditorFeedback(null),
      });
      toast.success("حُفظت المسودة (النسخة المنشورة لم تتغيّر)");
    } finally {
      setBusyAction(null);
    }
  };

  const requestPublish = () => {
    if (busyAction || !validateBasic()) return;
    const cfg = build();
    if (!cfg) return;
    const errs = publishCheck(cfg);
    if (errs.length) {
      setEditorFeedback({
        tone: "error",
        title: "لا يمكن النشر — شروط التحقق غير مكتملة",
        message: errs.join(" · "),
        onDismiss: () => setEditorFeedback(null),
      });
      scrollToElement(actionPanelRef.current, "center");
      toast.error("لا يمكن النشر: " + errs.join(" | "));
      return;
    }
    setEditorFeedback(null);
    setConfirmPublish(true);
  };

  const publish = async (): Promise<void> => {
    if (busyAction) return;
    const cfg = build();
    if (!cfg) return;
    setBusyAction("publish");
    setEditorFeedback(null);
    try {
      const nowIso = new Date().toISOString();
      const { error } = await supabase.from("calculators").upsert(
        {
          id: row.id,
          title: title.trim(),
          description: desc,
          category: cfg.kind,
          draft: cfg as never,
          published: cfg as never,
          status: "published",
          visible: true,
          published_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: "id" },
      );
      if (error) {
        setConfirmPublish(false);
        setEditorFeedback({
          tone: "error",
          title: "تعذّر نشر الحاسبة",
          message: error.message || "حدث خطأ أثناء تحديث النسخة المنشورة.",
          onRetry: () => void publish(),
          onDismiss: () => setEditorFeedback(null),
        });
        toast.error(error.message);
        return;
      }
      await log("publish", cfg, "نشر");
      setStatus("published");
      setConfirmPublish(false);
      setEditorFeedback({
        tone: "success",
        message: "تم نشر الحاسبة وإتاحتها للمستخدمين بنجاح.",
        onDismiss: () => setEditorFeedback(null),
      });
      toast.success("نُشرت الحاسبة");
    } finally {
      setBusyAction(null);
    }
  };

  const setSt = async (s: string) => {
    if (busyAction) return;
    setBusyAction("status");
    setEditorFeedback(null);
    try {
      const { error } = await supabase.from("calculators").upsert(
        {
          id: row.id,
          title: title.trim() || row.title || row.id,
          description: desc,
          category: c.kind,
          draft: c as never,
          status: s,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
      if (error) {
        setEditorFeedback({
          tone: "error",
          message: error.message || "تعذّر تحديث حالة الحاسبة.",
          onRetry: () => void setSt(s),
          onDismiss: () => setEditorFeedback(null),
        });
        return;
      }
      await log("status_" + s, c, ST[s] ?? s);
      setStatus(s);
      setEditorFeedback({
        tone: "success",
        message: `تم تحديث حالة الحاسبة إلى «${ST[s] ?? s}».`,
        onDismiss: () => setEditorFeedback(null),
      });
      toast.success(ST[s] ?? s);
    } finally {
      setBusyAction(null);
    }
  };

  const restore = (cfg: Config) => {
    setC(structuredClone(cfg));
    setCmp(null);
    setEditorFeedback({
      tone: "info",
      message: "تمت استعادة الإصدار في المحرر؛ اضغط «حفظ كمسودة» أو «نشر» لاعتماده.",
      onDismiss: () => setEditorFeedback(null),
    });
    toast("استُعيد الإصدار في المحرر؛ احفظه أو انشره.");
  };

  const ref = (i: number, k: string, v: string) =>
    set({ refs: c.refs.map((r, j) => (j === i ? { ...r, [k]: v } : r)) });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={close} className={ADMIN_BTN_SECONDARY_CLS}>
            <ArrowRight className="h-3.5 w-3.5" />
            <span>إغلاق المحرر</span>
          </button>
          <div>
            <h3 className="text-sm font-extrabold text-foreground">{title || row.id}</h3>
          </div>
        </div>

        <AdminStatusText
          tone={status === "published" ? "success" : status === "stopped" ? "danger" : "warning"}
          label={ST[status] ?? status}
        />
      </div>

      <AdminPanel title="البيانات العامة">
        <div className="space-y-3">
          <L l="الاسم *">
            <input
              ref={titleRef}
              className={`${ADMIN_INPUT_CLS} ${fieldErrs.title ? FIELD_ERROR_RING : ""}`}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrs.title) setFieldErrs((prev) => ({ ...prev, title: "" }));
              }}
            />
            <FieldErrorText message={fieldErrs.title} />
          </L>
          <L l="الوصف">
            <textarea
              className={`${ADMIN_TEXTAREA_CLS} min-h-[76px]`}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </L>
          <L l="التصنيف">
            <select
              className={ADMIN_SELECT_CLS}
              value={c.kind}
              onChange={(e) => set({ kind: e.target.value as Config["kind"] })}
            >
              <option value="formula">معادلة محددة</option>
              <option value="estimate">تقدير / نطاق</option>
              <option value="info">عناصر تقدير فقط</option>
            </select>
          </L>
          <div className="grid grid-cols-2 gap-3">
            <L l="العملة">
              <input
                className={ADMIN_INPUT_CLS}
                value={c.currency ?? ""}
                onChange={(e) => set({ currency: e.target.value })}
              />
            </L>
            <L l="منازل التقريب">
              <input
                className={`${ADMIN_INPUT_CLS} tabular-nums`}
                inputMode="numeric"
                value={c.rounding ?? 0}
                onChange={(e) => set({ rounding: Number(e.target.value) || 0 })}
              />
            </L>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <L l="تاريخ السريان">
              <input
                type="date"
                className={ADMIN_INPUT_CLS}
                value={c.effective_date ?? ""}
                onChange={(e) => set({ effective_date: e.target.value })}
              />
            </L>
            <L l="آخر مراجعة">
              <input
                type="date"
                className={ADMIN_INPUT_CLS}
                value={c.reviewed_at ?? ""}
                onChange={(e) => set({ reviewed_at: e.target.value })}
              />
            </L>
          </div>
        </div>
      </AdminPanel>

      <AdminPanel title="المعاملات القانونية (نسب، مبالغ، مدد)">
        <div className="space-y-3">
          {c.params.length === 0 ? (
            <p className="text-xs text-muted-foreground">لا معاملات لهذه الحاسبة.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {c.params.map((p, i) => (
                <L key={p.key} l={`${p.label}${p.unit ? ` (${p.unit})` : ""}`}>
                  <input
                    className={`${ADMIN_INPUT_CLS} tabular-nums`}
                    inputMode="decimal"
                    placeholder="غير معتمد"
                    value={p.value ?? ""}
                    onChange={(e) =>
                      set({
                        params: c.params.map((x, j) =>
                          j === i
                            ? {
                                ...x,
                                value: e.target.value === "" ? null : Number(e.target.value),
                              }
                            : x,
                        ),
                      })
                    }
                  />
                </L>
              ))}
            </div>
          )}
        </div>
      </AdminPanel>

      <AdminPanel title={`حقول الإدخال (${c.fields.length})`}>
        <div className="space-y-3">
          {c.fields.map((f, i) => (
            <div key={i} className="space-y-2.5 rounded-lg border border-border bg-background p-3">
              <div className="grid grid-cols-2 gap-2.5">
                <L l="الرمز (لاتيني)">
                  <input
                    dir="ltr"
                    className={`${ADMIN_INPUT_CLS} font-mono`}
                    value={f.key}
                    onChange={(e) => fset(i, { key: e.target.value })}
                  />
                </L>
                <L l="النوع">
                  <select
                    className={ADMIN_SELECT_CLS}
                    value={f.type}
                    onChange={(e) => fset(i, { type: e.target.value as "number" })}
                  >
                    <option value="number">رقم</option>
                    <option value="date">تاريخ</option>
                    <option value="select">اختيار</option>
                  </select>
                </L>
              </div>
              <L l="التسمية">
                <input
                  className={ADMIN_INPUT_CLS}
                  value={f.label}
                  onChange={(e) => fset(i, { label: e.target.value })}
                />
              </L>
              <div className="grid grid-cols-2 gap-2.5">
                <L l="الوحدة">
                  <input
                    className={ADMIN_INPUT_CLS}
                    value={f.unit ?? ""}
                    onChange={(e) => fset(i, { unit: e.target.value })}
                  />
                </L>
                <L l="مساعدة">
                  <input
                    className={ADMIN_INPUT_CLS}
                    value={f.help ?? ""}
                    onChange={(e) => fset(i, { help: e.target.value })}
                  />
                </L>
              </div>
              {f.type === "select" ? (
                <L l="الخيارات (سطر لكل خيار: الرمز=التسمية)">
                  <textarea
                    className={`${ADMIN_TEXTAREA_CLS} min-h-[76px]`}
                    value={(f.options ?? []).map((o) => `${o.value}=${o.label}`).join("\n")}
                    onChange={(e) =>
                      fset(i, {
                        options: e.target.value
                          .split("\n")
                          .filter(Boolean)
                          .map((l) => {
                            const [v = "", ...r] = l.split("=");
                            return { value: v.trim(), label: r.join("=").trim() || v.trim() };
                          }),
                      })
                    }
                  />
                </L>
              ) : null}
              <button
                type="button"
                onClick={() => set({ fields: c.fields.filter((_, j) => j !== i) })}
                className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>حذف الحقل</span>
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              set({
                fields: [
                  ...c.fields,
                  { key: "f" + (c.fields.length + 1), label: "", type: "number" },
                ],
              })
            }
            className={ADMIN_BTN_SECONDARY_CLS}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة حقل</span>
          </button>
        </div>
      </AdminPanel>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AdminPanel title="العطل الرسمية (لحاسبات المدد)">
          <L l="سطر لكل عطلة: شهر-يوم ثابتة (05-22) أو تاريخ كامل (2026-03-20)">
            <textarea
              dir="ltr"
              className={`${ADMIN_TEXTAREA_CLS} min-h-[110px] font-mono`}
              value={(c.holidays ?? []).join("\n")}
              onChange={(e) =>
                set({
                  holidays: e.target.value
                    .split("\n")
                    .map((x) => x.trim())
                    .filter(Boolean),
                })
              }
            />
          </L>
        </AdminPanel>

        <AdminPanel title="الافتراضات والتنبيه">
          <div className="space-y-3">
            <L l="الافتراضات (سطر لكل افتراض)">
              <textarea
                className={`${ADMIN_TEXTAREA_CLS} min-h-[84px]`}
                value={c.assumptions.join("\n")}
                onChange={(e) => set({ assumptions: e.target.value.split("\n").filter(Boolean) })}
              />
            </L>
            <L l="تنبيه مخصص (اتركه فارغًا للتنبيه الافتراضي)">
              <textarea
                className={`${ADMIN_TEXTAREA_CLS} min-h-[68px]`}
                value={c.disclaimer ?? ""}
                onChange={(e) => set({ disclaimer: e.target.value })}
              />
            </L>
          </div>
        </AdminPanel>
      </div>

      <AdminPanel title={`السند القانوني (${c.refs.length})`}>
        <div className="space-y-3">
          {c.refs.map((r, i) => (
            <div key={i} className="space-y-2.5 rounded-lg border border-border bg-background p-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    ["law", "اسم القانون"],
                    ["number", "رقمه"],
                    ["year", "سنته"],
                    ["article", "رقم المادة"],
                    ["source", "المصدر"],
                    ["reviewed", "تاريخ آخر مراجعة"],
                  ] as const
                ).map(([k, l]) => (
                  <input
                    key={k}
                    placeholder={l}
                    className={ADMIN_INPUT_CLS}
                    value={(r as Record<string, string>)[k] ?? ""}
                    onChange={(e) => ref(i, k, e.target.value)}
                  />
                ))}
              </div>
              <textarea
                placeholder="نص المادة أو ملخصها"
                className={`${ADMIN_TEXTAREA_CLS} min-h-[68px]`}
                value={r.text}
                onChange={(e) => ref(i, "text", e.target.value)}
              />
              <button
                type="button"
                onClick={() => set({ refs: c.refs.filter((_, j) => j !== i) })}
                className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>حذف المرجع</span>
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => set({ refs: [...c.refs, { law: "", article: "", text: "" }] })}
            className={ADMIN_BTN_SECONDARY_CLS}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة مرجع</span>
          </button>
        </div>
      </AdminPanel>

      <AdminPanel title={`أمثلة الاختبار قبل النشر (${c.tests.length})`}>
        <div className="space-y-3">
          {c.tests.map((t, i) => (
            <div key={i} className="space-y-2.5 rounded-lg border border-border bg-background p-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {c.fields.map((f) => (
                  <L key={f.key} l={f.label}>
                    {f.type === "select" ? (
                      <select
                        className={ADMIN_SELECT_CLS}
                        value={t.inputs[f.key] ?? ""}
                        onChange={(e) =>
                          tset(i, { inputs: { ...t.inputs, [f.key]: e.target.value } })
                        }
                      >
                        <option value="">—</option>
                        {f.options?.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        className={ADMIN_INPUT_CLS}
                        type={f.type === "date" ? "date" : "text"}
                        value={t.inputs[f.key] ?? ""}
                        onChange={(e) =>
                          tset(i, { inputs: { ...t.inputs, [f.key]: e.target.value } })
                        }
                      />
                    )}
                  </L>
                ))}
              </div>
              <L l="النتيجة المتوقعة">
                <input
                  className={`${ADMIN_INPUT_CLS} tabular-nums`}
                  inputMode="decimal"
                  value={t.expect}
                  onChange={(e) => tset(i, { expect: Number(e.target.value) || 0 })}
                />
              </L>
              <button
                type="button"
                onClick={() => set({ tests: c.tests.filter((_, j) => j !== i) })}
                className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>حذف المثال</span>
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => set({ tests: [...c.tests, { inputs: {}, expect: 0 }] })}
            className={ADMIN_BTN_SECONDARY_CLS}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة مثال</span>
          </button>
        </div>
      </AdminPanel>

      <div
        ref={actionPanelRef}
        className="sticky bottom-0 z-10 overflow-hidden rounded-xl border border-[#C9A24A]/45 bg-card/95 backdrop-blur-sm shadow-sm"
      >
        <div className="space-y-3 p-4">
          {editorFeedback ? (
            <InlineFeedbackBanner
              tone={editorFeedback.tone}
              title={editorFeedback.title}
              message={editorFeedback.message}
              onRetry={editorFeedback.onRetry}
              onDismiss={editorFeedback.onDismiss}
            />
          ) : null}

          {confirmPublish ? (
            <AdminInlineConfirm
              tone="primary"
              message="نشر هذه الإعدادات للمستخدمين على الموقع العام؟"
              confirmLabel={busyAction === "publish" ? "جارٍ النشر..." : "تأكيد النشر الآن"}
              busy={busyAction === "publish"}
              onCancel={() => setConfirmPublish(false)}
              onConfirm={() => void publish()}
            />
          ) : null}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => void save()}
              className={ADMIN_BTN_SECONDARY_CLS}
            >
              {busyAction === "save" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{busyAction === "save" ? "جارٍ الحفظ..." : "حفظ كمسودة"}</span>
            </button>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => {
                const b = build();
                if (b) {
                  setC(b);
                  setPreview(!preview);
                }
              }}
              className={ADMIN_BTN_SECONDARY_CLS}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{preview ? "إخفاء المعاينة" : "معاينة"}</span>
            </button>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={requestPublish}
              className={ADMIN_BTN_PRIMARY_CLS}
            >
              {busyAction === "publish" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>{busyAction === "publish" ? "جارٍ النشر..." : "نشر"}</span>
            </button>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => void setSt(status === "stopped" ? "review" : "stopped")}
              className={ADMIN_BTN_SECONDARY_CLS}
            >
              {busyAction === "status" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PauseCircle className="h-3.5 w-3.5" />
              )}
              <span>{status === "stopped" ? "إعادة للمراجعة" : "إيقاف"}</span>
            </button>
          </div>
        </div>
      </div>

      {preview ? (
        <AdminPanel title="معاينة كما ستظهر للمستخدم">
          <CalcView
            title={title}
            cfg={c}
            available={
              publishCheck(c).filter(
                (e) => !e.startsWith("فشل") && !e.startsWith("أضف") && !e.startsWith("السند"),
              ).length === 0
            }
          />
        </AdminPanel>
      ) : null}

      <AdminPanel title={`سجل الإصدارات (${versions.length})`}>
        <div className="space-y-2.5">
          {versions.length === 0 ? (
            <p className="text-xs text-muted-foreground">لا إصدارات بعد.</p>
          ) : null}

          {cmp ? (
            <div className="space-y-2 rounded-lg border border-[#C9A24A]/50 bg-background p-3 text-xs">
              <p className="font-bold text-foreground">الفروق بين الإصدار المختار والمحرر الحالي</p>
              {diff(c, cmp).length ? (
                <ul className="space-y-1">
                  {diff(c, cmp).map(([k, a, b]) => (
                    <li key={k} className="rounded bg-muted/40 p-1.5">
                      <b>{k}</b>: <span className="text-red-600 line-through">{a}</span> ←{" "}
                      <span className="text-[#0F2E36] dark:text-[#C9A24A] font-semibold">{b}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">لا فروق.</p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => restore(cmp)}
                  className={ADMIN_BTN_PRIMARY_CLS}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>تأكيد الاستعادة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCmp(null)}
                  className={ADMIN_BTN_SECONDARY_CLS}
                >
                  إلغاء
                </button>
              </div>
            </div>
          ) : null}

          {versions.map((v) => (
            <div
              key={v.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2 text-xs last:border-b-0"
            >
              <span className="tabular-nums text-muted-foreground">
                <strong className="text-foreground">{v.note}</strong> ·{" "}
                {new Date(v.created_at!).toLocaleString("ar-YE")} ·{" "}
                <span className="font-mono">{String(v.changed_by).slice(0, 8)}</span>
              </span>
              <button
                type="button"
                onClick={() => setCmp(v.config as unknown as Config)}
                className="text-xs font-bold text-[#0F2E36] dark:text-[#C9A24A] hover:underline"
              >
                مقارنة واستعادة
              </button>
            </div>
          ))}
        </div>
      </AdminPanel>
    </div>
  );
}

function L({ l, children }: { l: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1 text-xs font-bold text-muted-foreground">
      <span className="block">{l}</span>
      {children}
    </label>
  );
}

function diff(a: Config, b: Config): [string, string, string][] {
  const out: [string, string, string][] = [];
  const s = (v: unknown) =>
    v === undefined || v === null
      ? "—"
      : typeof v === "object"
        ? JSON.stringify(v).slice(0, 80)
        : String(v);
  for (const p of new Set([...a.params, ...b.params].map((x) => x.key))) {
    const x = a.params.find((q) => q.key === p),
      y = b.params.find((q) => q.key === p);
    if (x?.value !== y?.value) out.push([(x ?? y)!.label, s(x?.value), s(y?.value)]);
  }
  const keys: [keyof Config, string][] = [
    ["kind", "التصنيف"],
    ["currency", "العملة"],
    ["rounding", "التقريب"],
    ["fields", "الحقول"],
    ["assumptions", "الافتراضات"],
    ["refs", "السند"],
    ["tests", "الاختبارات"],
    ["holidays", "العطل"],
    ["effective_date", "السريان"],
    ["disclaimer", "التنبيه"],
  ];
  for (const [k, l] of keys)
    if (JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null))
      out.push([l, s(a[k]), s(b[k])]);
  return out;
}
