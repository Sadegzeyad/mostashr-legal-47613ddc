import { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Copy,
  CreditCard,
  Edit2,
  Landmark,
  Plus,
  RotateCcw,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_PAYMENT_METHODS,
  type PaymentMethod,
  usePaymentMethods,
  useSavePaymentMethods,
} from "@/lib/payment-methods";
import { getIcon } from "@/lib/icons";
import {
  ADMIN_BTN_DANGER_CLS,
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_INPUT_CLS,
  ADMIN_SELECTED_CARD_CLS,
  AdminInlineConfirm,
  AdminPanel,
  AdminSelectedIndicator,
  AdminSplitWorkspace,
  AdminStatusText,
  AdminStickyFormBar,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";
import {
  FIELD_ERROR_RING,
  FieldErrorText,
  InlineFeedbackBanner,
} from "@/components/ui/action-feedback";
import { copyTextSafely, scrollToFirstError } from "@/lib/form-feedback";

const ICON_OPTIONS = [
  { id: "Smartphone", label: "هاتف / محفظة جوال", Icon: Smartphone },
  { id: "Landmark", label: "بنك / صراف", Icon: Landmark },
  { id: "Wallet", label: "محفظة رقمية", Icon: Wallet },
  { id: "CreditCard", label: "بطاقة دفع / فيزا", Icon: CreditCard },
  { id: "Building2", label: "مؤسسة مالية", Icon: Building2 },
];

export function AdminPaymentMethods() {
  const { data: methods = DEFAULT_PAYMENT_METHODS, isLoading } = usePaymentMethods();
  const saveMutation = useSavePaymentMethods();

  const [editingMethod, setEditingMethod] = useState<PaymentMethod | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [openNonce, setOpenNonce] = useState(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [formName, setFormName] = useState("");
  const [formIcon, setFormIcon] = useState("Smartphone");
  const [formAccountNumber, setFormAccountNumber] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formIsActive, setFormIsActive] = useState(true);
  const [fieldErrs, setFieldErrs] = useState<{ name?: string; account_number?: string }>({});
  const [formFeedback, setFormFeedback] = useState<AdminFormFeedback | null>(null);
  const [panelFeedback, setPanelFeedback] = useState<AdminFormFeedback | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const accountRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => {
    const active = methods.filter((m) => m.is_active).length;
    return {
      total: methods.length,
      active,
      hidden: methods.length - active,
    };
  }, [methods]);

  const startAdd = () => {
    setConfirmDeleteId(null);
    setFieldErrs({});
    setFormFeedback(null);
    setIsNew(true);
    setFormName("");
    setFormIcon("Smartphone");
    setFormAccountNumber("");
    setFormDescription("");
    setFormIsActive(true);
    setEditingMethod({
      id: `method_${Date.now()}`,
      name: "",
      icon: "Smartphone",
      account_number: "",
      description: "",
      is_active: true,
      display_order: methods.length + 1,
    });
    setOpenNonce((n) => n + 1);
  };

  const startEdit = (method: PaymentMethod) => {
    setConfirmDeleteId(null);
    setFieldErrs({});
    setFormFeedback(null);
    setIsNew(false);
    setEditingMethod(method);
    setFormName(method.name);
    setFormIcon(method.icon);
    setFormAccountNumber(method.account_number);
    setFormDescription(method.description);
    setFormIsActive(method.is_active);
    setOpenNonce((n) => n + 1);
  };

  const cancelEdit = () => {
    if (saveMutation.isPending) return;
    setEditingMethod(null);
    setIsNew(false);
    setFieldErrs({});
    setFormFeedback(null);
  };

  const saveFormAction = async () => {
    if (saveMutation.isPending) return;
    const errs: { name?: string; account_number?: string } = {};
    if (!formName.trim()) {
      errs.name = "اسم المحفظة أو البنك مطلوب.";
    }
    if (!formAccountNumber.trim()) {
      errs.account_number = "رقم الحساب أو المحفظة مطلوب.";
    }
    setFieldErrs(errs);
    if (Object.keys(errs).length > 0) {
      setFormFeedback({
        tone: "error",
        message: "يرجى تصحيح الحقول المظللة قبل الحفظ.",
      });
      scrollToFirstError(["name", "account_number"], {
        name: nameRef.current,
        account_number: accountRef.current,
      });
      return;
    }

    setFormFeedback(null);
    const updatedItem: PaymentMethod = {
      id: editingMethod?.id || `method_${Date.now()}`,
      name: formName.trim(),
      icon: formIcon,
      account_number: formAccountNumber.trim(),
      description: formDescription.trim(),
      is_active: formIsActive,
      display_order: editingMethod?.display_order || methods.length + 1,
    };

    const nextList = isNew
      ? [...methods, updatedItem]
      : methods.map((m) => (m.id === updatedItem.id ? updatedItem : m));

    try {
      await saveMutation.mutateAsync(nextList);
      setEditingMethod(updatedItem);
      setIsNew(false);
      setFormFeedback({
        tone: "success",
        message: isNew
          ? "تمت إضافة المحفظة وحفظها في قاعدة البيانات بنجاح."
          : "تم حفظ تعديلات المحفظة بنجاح.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "تعذّر حفظ بيانات المحفظة";
      setFormFeedback({
        tone: "error",
        message: `تعذّر الحفظ: ${msg}`,
        onRetry: () => void saveFormAction(),
      });
    }
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    void saveFormAction();
  };

  const toggleActive = async (id: string) => {
    const nextList = methods.map((m) => (m.id === id ? { ...m, is_active: !m.is_active } : m));
    try {
      await saveMutation.mutateAsync(nextList);
      setPanelFeedback({ tone: "success", message: "تم تحديث حالة تفعيل قناة الدفع." });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "تعذّر تحديث الحالة";
      setPanelFeedback({
        tone: "error",
        message: msg,
        onRetry: () => void toggleActive(id),
      });
    }
  };

  const confirmDeleteMethod = async (id: string) => {
    const nextList = methods.filter((m) => m.id !== id);
    try {
      await saveMutation.mutateAsync(nextList);
      setConfirmDeleteId(null);
      if (editingMethod?.id === id) {
        cancelEdit();
      }
      setPanelFeedback({ tone: "success", message: "تم حذف قناة الدفع بنجاح." });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "تعذّر الحذف";
      setPanelFeedback({
        tone: "error",
        message: msg,
        onRetry: () => void confirmDeleteMethod(id),
      });
    }
  };

  const moveOrder = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= methods.length) return;

    const copy = [...methods];
    const temp = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = temp;

    const reordered = copy.map((m, idx) => ({ ...m, display_order: idx + 1 }));
    try {
      await saveMutation.mutateAsync(reordered);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "تعذّر حفظ الترتيب الجديد";
      setPanelFeedback({
        tone: "error",
        message: msg,
        onRetry: () => void moveOrder(index, direction),
      });
    }
  };

  const copyToClipboard = async (account: string) => {
    const ok = await copyTextSafely(account);
    if (ok) {
      setPanelFeedback({ tone: "success", message: `تم نسخ الرقم (${account}) بنجاح.` });
      toast.success(`تم نسخ الرقم (${account}) بنجاح`);
    } else {
      setPanelFeedback({
        tone: "error",
        message: "تعذّر النسخ التلقائي، يمكنك تحديد الرقم ونسخه يدوياً.",
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* شريط العنوان والإجراءات المبسط */}
      <AdminPanel
        title="إدارة طرق الدفع والمحافظ الإلكترونية"
        subtitle={`${stats.total} قنوات دفع · ${stats.active} نشطة · ${stats.hidden} مخفية`}
        actions={
          <>
            <button type="button" onClick={startAdd} className={ADMIN_BTN_PRIMARY_CLS}>
              <Plus className="h-3.5 w-3.5" />
              <span>إضافة محفظة / بنك جديد</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset((v) => !v)}
              className={ADMIN_BTN_SECONDARY_CLS}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>استعادة الافتراضي</span>
            </button>
          </>
        }
      >
        {(panelFeedback || confirmReset) && (
          <div className="space-y-3">
            {panelFeedback ? (
              <InlineFeedbackBanner
                tone={panelFeedback.tone}
                message={panelFeedback.message}
                onRetry={panelFeedback.onRetry}
                onDismiss={() => setPanelFeedback(null)}
              />
            ) : null}

            {confirmReset && (
              <AdminInlineConfirm
                tone="warning"
                message="استعادة طرق الدفع الافتراضية (كريمي، جوالي، جيب، فلوسك)؟ سيتم استبدال القائمة الحالية."
                confirmLabel="نعم، استعادة الافتراضي"
                busy={saveMutation.isPending}
                onConfirm={async () => {
                  try {
                    await saveMutation.mutateAsync(DEFAULT_PAYMENT_METHODS);
                    setConfirmReset(false);
                    setPanelFeedback({
                      tone: "success",
                      message: "تمت استعادة طرق الدفع الافتراضية.",
                    });
                  } catch (err) {
                    setPanelFeedback({
                      tone: "error",
                      message: err instanceof Error ? err.message : "تعذّرت استعادة الافتراضي.",
                    });
                  }
                }}
                onCancel={() => setConfirmReset(false)}
              />
            )}
          </div>
        )}
      </AdminPanel>

      <AdminSplitWorkspace
        hasDetail={Boolean(editingMethod)}
        detailTriggerKey={editingMethod ? `${editingMethod.id}:${openNonce}` : null}
        selectedTitle={
          editingMethod
            ? isNew
              ? "إضافة محفظة / بنك جديد"
              : editingMethod.name || "تعديل محفظة"
            : undefined
        }
        master={
          isLoading ? (
            <div className="rounded-xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
              جارٍ تحميل طرق الدفع...
            </div>
          ) : (
            <AdminPanel
              noPadding
              title="قائمة المحافظ والحسابات البنكية"
              subtitle="اضغط على تعديل لفتح النموذج بالأسفل مباشرة"
            >
              <div className="divide-y divide-border">
                {methods.map((method, index) => {
                  const MethodIcon = getIcon(method.icon);
                  const isSelected = editingMethod?.id === method.id;
                  return (
                    <article
                      key={method.id}
                      aria-current={isSelected ? "true" : undefined}
                      className={`p-3.5 md:px-4 md:py-3 transition-colors ${
                        isSelected
                          ? ADMIN_SELECTED_CARD_CLS
                          : !method.is_active
                            ? "opacity-70 hover:bg-muted/20"
                            : "hover:bg-muted/20"
                      }`}
                    >
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/40 text-[#0F2E36] dark:text-[#C9A24A]">
                            <MethodIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-xs font-extrabold text-foreground">
                                {method.name}
                              </p>
                              <AdminStatusText
                                label={method.is_active ? "نشطة" : "مخفية"}
                                tone={method.is_active ? "success" : "neutral"}
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                dir="ltr"
                                className="font-mono text-[11px] font-bold text-[#0F2E36] dark:text-[#C9A24A] tabular-nums"
                              >
                                {method.account_number}
                              </span>
                              {method.description ? (
                                <span className="text-[11px] text-muted-foreground truncate">
                                  · {method.description}
                                </span>
                              ) : null}
                            </div>
                            {isSelected ? <AdminSelectedIndicator className="pt-0.5" /> : null}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveOrder(index, "up")}
                            aria-label="تحريك لأعلى"
                            title="تحريك لأعلى"
                            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === methods.length - 1}
                            onClick={() => moveOrder(index, "down")}
                            aria-label="تحريك لأسفل"
                            title="تحريك لأسفل"
                            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(method.account_number)}
                            aria-label="نسخ رقم الحساب"
                            title="نسخ رقم الحساب"
                            className={ADMIN_BTN_SECONDARY_CLS}
                          >
                            <Copy className="h-3.5 w-3.5 text-[#C9A24A]" />
                            <span>نسخ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleActive(method.id)}
                            className={ADMIN_BTN_SECONDARY_CLS}
                          >
                            <span>{method.is_active ? "تعطيل" : "تفعيل"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(method)}
                            className={`flex-1 md:flex-none ${
                              isSelected ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS
                            }`}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            <span>{isSelected ? "قيد التعديل" : "تعديل"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteId((cur) => (cur === method.id ? null : method.id))
                            }
                            aria-label="حذف طريقة الدفع"
                            title="حذف طريقة الدفع"
                            className={ADMIN_BTN_DANGER_CLS}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {confirmDeleteId === method.id && (
                        <div className="pt-2.5">
                          <AdminInlineConfirm
                            message={`تأكيد حذف «${method.name}»؟`}
                            confirmLabel="حذف"
                            onConfirm={() => confirmDeleteMethod(method.id)}
                            onCancel={() => setConfirmDeleteId(null)}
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
          editingMethod ? (
            <AdminPanel
              noPadding
              title={isNew ? "إضافة محفظة أو حساب بنكي جديد" : `تعديل محفظة: ${editingMethod.name}`}
              actions={
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="rounded-lg border border-border bg-background p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              }
            >
              <form onSubmit={handleSaveForm} noValidate className="text-xs">
                <div className="space-y-3.5 p-4">
                  <div className="space-y-1">
                    <label className="block font-bold text-foreground">
                      اسم المحفظة / البنك: <span className="text-red-500">*</span>
                    </label>
                    <input
                      ref={nameRef}
                      type="text"
                      value={formName}
                      onChange={(e) => {
                        setFormName(e.target.value);
                        if (fieldErrs.name) setFieldErrs((f) => ({ ...f, name: undefined }));
                      }}
                      placeholder="مثلاً: بنك الكريمي / محفظة جوالي"
                      aria-invalid={Boolean(fieldErrs.name)}
                      className={`${ADMIN_INPUT_CLS} ${fieldErrs.name ? FIELD_ERROR_RING : ""}`}
                    />
                    <FieldErrorText message={fieldErrs.name} />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-foreground">
                      رقم الحساب / رقم المحفظة: <span className="text-red-500">*</span>
                    </label>
                    <input
                      ref={accountRef}
                      type="text"
                      dir="ltr"
                      value={formAccountNumber}
                      onChange={(e) => {
                        setFormAccountNumber(e.target.value);
                        if (fieldErrs.account_number)
                          setFieldErrs((f) => ({ ...f, account_number: undefined }));
                      }}
                      placeholder="770313875 أو رقم الحساب البنكي"
                      aria-invalid={Boolean(fieldErrs.account_number)}
                      className={`${ADMIN_INPUT_CLS} font-mono tabular-nums ${fieldErrs.account_number ? FIELD_ERROR_RING : ""}`}
                    />
                    <FieldErrorText message={fieldErrs.account_number} />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-foreground">
                      وصف قصير للمستفيد / الملاحظات:
                    </label>
                    <input
                      type="text"
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      placeholder="مثلاً: المحامي / عصام عبدالله مرفق"
                      className={ADMIN_INPUT_CLS}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-bold text-foreground">الأيقونة البصرية:</label>
                    <div className="flex flex-wrap gap-1.5">
                      {ICON_OPTIONS.map((opt) => {
                        const SelectedIcon = opt.Icon;
                        const isSelected = formIcon === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setFormIcon(opt.id)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                              isSelected
                                ? "border-[#C9A24A] bg-[#0F2E36] text-[#C9A24A]"
                                : "border-border bg-background text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            <SelectedIcon className="h-3.5 w-3.5" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-bold text-foreground">
                    <input
                      type="checkbox"
                      id="is_active_chk"
                      checked={formIsActive}
                      onChange={(e) => setFormIsActive(e.target.checked)}
                      className="h-4 w-4 accent-[#0F2E36]"
                    />
                    <span>طريقة دفع نشطة (تظهر مباشرة للمستخدم في واجهة السداد)</span>
                  </label>
                </div>

                <AdminStickyFormBar
                  saveType="submit"
                  feedback={
                    formFeedback
                      ? { ...formFeedback, onDismiss: () => setFormFeedback(null) }
                      : null
                  }
                  saveLabel="حفظ التغييرات"
                  isSaving={saveMutation.isPending}
                  onCancel={cancelEdit}
                />
              </form>
            </AdminPanel>
          ) : null
        }
      />
    </div>
  );
}
