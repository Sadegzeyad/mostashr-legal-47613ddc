import { useEffect, useRef, useState } from "react";
import {
  Building2,
  Clock,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  Save,
  Share2,
  Trash2,
} from "lucide-react";
import {
  DEFAULT_OFFICE_CONTACT_INFO,
  SOCIAL_PLATFORM_LABELS,
  useContactInfo,
  useSaveContactInfo,
  type ContactPhoneItem,
  type OfficeContactInfo,
  type SocialLinkItem,
  type SocialPlatform,
} from "@/lib/contact-info";
import { scrollToFirstError } from "@/lib/form-feedback";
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
  AdminPanel,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";

export function AdminContactSettings() {
  const { data: loadedInfo } = useContactInfo();
  const saveMutation = useSaveContactInfo();
  const [form, setForm] = useState<OfficeContactInfo>(loadedInfo);
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});
  const [formFeedback, setFormFeedback] = useState<AdminFormFeedback | null>(null);

  const officeTitleRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(loadedInfo);
  }, [loadedInfo]);

  const addPhone = () => {
    const newPhone: ContactPhoneItem = {
      id: `phone-${Date.now()}`,
      label: "رقم تواصل إضافي",
      number: "+967 ",
      isWhatsapp: false,
      isActive: true,
    };
    setForm((prev) => ({ ...prev, phones: [...prev.phones, newPhone] }));
  };

  const updatePhone = (id: string, patch: Partial<ContactPhoneItem>) => {
    setForm((prev) => ({
      ...prev,
      phones: prev.phones.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const removePhone = (id: string) => {
    setForm((prev) => ({
      ...prev,
      phones: prev.phones.filter((p) => p.id !== id),
    }));
  };

  const addSocial = () => {
    const newSoc: SocialLinkItem = {
      id: `soc-${Date.now()}`,
      platform: "facebook",
      label: SOCIAL_PLATFORM_LABELS.facebook,
      url: "https://",
      isActive: true,
    };
    setForm((prev) => ({ ...prev, socials: [...prev.socials, newSoc] }));
  };

  const updateSocial = (id: string, patch: Partial<SocialLinkItem>) => {
    setForm((prev) => ({
      ...prev,
      socials: prev.socials.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const removeSocial = (id: string) => {
    setForm((prev) => ({
      ...prev,
      socials: prev.socials.filter((s) => s.id !== id),
    }));
  };

  const persistContact = async () => {
    if (saveMutation.isPending) return;
    const errs: Record<string, string> = {};
    if (!form.officeTitle.trim()) {
      errs.officeTitle = "يرجى إدخال اسم المكتب أو الجهة.";
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = "صيغة البريد الإلكتروني غير صحيحة.";
    }
    setFieldErrs(errs);
    if (Object.keys(errs).length > 0) {
      setFormFeedback({
        tone: "error",
        message: "يرجى تصحيح الحقول المحددة قبل الحفظ.",
        onDismiss: () => setFormFeedback(null),
      });
      scrollToFirstError(Object.keys(errs), {
        officeTitle: officeTitleRef.current,
        email: emailRef.current,
      });
      return;
    }

    setFormFeedback(null);
    try {
      await saveMutation.mutateAsync(form);
      setFormFeedback({
        tone: "success",
        message: "تم حفظ بيانات التواصل وعنوان المكتب ومواقع التواصل بنجاح.",
        onDismiss: () => setFormFeedback(null),
      });
    } catch (err) {
      setFormFeedback({
        tone: "error",
        title: "تعذّر حفظ بيانات التواصل",
        message: err instanceof Error ? err.message : "حدث خطأ أثناء الحفظ في قاعدة البيانات.",
        onRetry: () => void persistContact(),
        onDismiss: () => setFormFeedback(null),
      });
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    void persistContact();
  };

  const handleResetDefaults = () => {
    setForm(DEFAULT_OFFICE_CONTACT_INFO);
    setFieldErrs({});
    setFormFeedback({
      tone: "info",
      message: "تمت استعادة القيم الافتراضية في النموذج؛ اضغط «حفظ بيانات التواصل» لاعتمادها.",
      onDismiss: () => setFormFeedback(null),
    });
  };

  return (
    <form onSubmit={handleSave} noValidate>
      <AdminPanel
        noPadding
        title="إدارة بيانات «تواصل معنا» وعنوان المكتب"
        subtitle="تحكم كامل في أرقام الهاتف، روابط التواصل الاجتماعي، وعنوان المكتب الظاهر للزوار."
        actions={
          <button type="button" onClick={handleResetDefaults} className={ADMIN_BTN_SECONDARY_CLS}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>استعادة الافتراضي</span>
          </button>
        }
      >
        <div className="space-y-5 p-4">
          {/* عنوان المكتب وساعات العمل والبريد */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Building2 className="h-3.5 w-3.5 text-[#0F2E36] dark:text-[#C9A24A]" />
                <span>اسم المكتب / الجهة *</span>
              </label>
              <input
                ref={officeTitleRef}
                value={form.officeTitle}
                onChange={(e) => {
                  setForm((p) => ({ ...p, officeTitle: e.target.value }));
                  if (fieldErrs.officeTitle) setFieldErrs((prev) => ({ ...prev, officeTitle: "" }));
                }}
                className={`${ADMIN_INPUT_CLS} ${fieldErrs.officeTitle ? FIELD_ERROR_RING : ""}`}
                placeholder="مكتب المحامي..."
              />
              <FieldErrorText message={fieldErrs.officeTitle} />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-foreground">
                <MapPin className="h-3.5 w-3.5 text-[#0F2E36] dark:text-[#C9A24A]" />
                <span>عنوان المكتب التفصيلي</span>
              </label>
              <input
                value={form.officeAddress}
                onChange={(e) => setForm((p) => ({ ...p, officeAddress: e.target.value }))}
                className={ADMIN_INPUT_CLS}
                placeholder="المدينة — الشارع — المعلم القريب..."
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Clock className="h-3.5 w-3.5 text-[#0F2E36] dark:text-[#C9A24A]" />
                <span>ساعات العمل الرسمية</span>
              </label>
              <input
                value={form.workingHours}
                onChange={(e) => setForm((p) => ({ ...p, workingHours: e.target.value }))}
                className={ADMIN_INPUT_CLS}
                placeholder="السبت – الخميس..."
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Globe className="h-3.5 w-3.5 text-[#0F2E36] dark:text-[#C9A24A]" />
                <span>رابط الموقع على خرائط Google (اختياري)</span>
              </label>
              <input
                dir="ltr"
                value={form.mapsUrl}
                onChange={(e) => setForm((p) => ({ ...p, mapsUrl: e.target.value }))}
                className={ADMIN_INPUT_CLS}
                placeholder="https://maps.google.com/..."
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Mail className="h-3.5 w-3.5 text-[#0F2E36] dark:text-[#C9A24A]" />
                <span>البريد الإلكتروني</span>
              </label>
              <input
                ref={emailRef}
                dir="ltr"
                type="email"
                value={form.email}
                onChange={(e) => {
                  setForm((p) => ({ ...p, email: e.target.value }));
                  if (fieldErrs.email) setFieldErrs((prev) => ({ ...prev, email: "" }));
                }}
                className={`${ADMIN_INPUT_CLS} ${fieldErrs.email ? FIELD_ERROR_RING : ""}`}
                placeholder="info@example.com"
              />
              <FieldErrorText message={fieldErrs.email} />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Phone className="h-3.5 w-3.5 text-[#0F2E36] dark:text-[#C9A24A]" />
                <span>رقم الواتساب الرئيسي للرسائل المباشرة (مع رمز الدولة)</span>
              </label>
              <input
                dir="ltr"
                value={form.whatsappPrimary}
                onChange={(e) => setForm((p) => ({ ...p, whatsappPrimary: e.target.value }))}
                className={`${ADMIN_INPUT_CLS} tabular-nums`}
                placeholder="967770313875"
              />
            </div>
          </div>

          {/* إدارة أرقام التواصل */}
          <div className="space-y-2.5 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold text-foreground">
                أرقام الهواتف والتواصل ({form.phones.length})
              </h4>
              <button type="button" onClick={addPhone} className={ADMIN_BTN_SECONDARY_CLS}>
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة رقم</span>
              </button>
            </div>

            <div className="space-y-2">
              {form.phones.map((phone) => (
                <div
                  key={phone.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-border bg-background/70 p-2.5"
                >
                  <input
                    value={phone.label}
                    onChange={(e) => updatePhone(phone.id, { label: e.target.value })}
                    placeholder="تسمية الرقم (مثال: المكتب)"
                    className={`${ADMIN_INPUT_CLS} sm:col-span-4`}
                  />
                  <input
                    dir="ltr"
                    value={phone.number}
                    onChange={(e) => updatePhone(phone.id, { number: e.target.value })}
                    placeholder="+967 770 ..."
                    className={`${ADMIN_INPUT_CLS} sm:col-span-4 tabular-nums`}
                  />
                  <label className="sm:col-span-2 flex min-h-[38px] sm:min-h-0 items-center gap-1.5 text-[11px] font-bold text-foreground cursor-pointer select-none px-1">
                    <input
                      type="checkbox"
                      checked={phone.isWhatsapp}
                      onChange={(e) => updatePhone(phone.id, { isWhatsapp: e.target.checked })}
                      className="h-4 w-4 sm:h-3.5 sm:w-3.5 accent-[#C9A24A]"
                    />
                    <span>واتساب</span>
                  </label>
                  <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2 border-t border-border/50 pt-1.5 sm:border-t-0 sm:pt-0">
                    <label className="flex min-h-[38px] sm:min-h-0 items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer px-1">
                      <input
                        type="checkbox"
                        checked={phone.isActive}
                        onChange={(e) => updatePhone(phone.id, { isActive: e.target.checked })}
                        className="h-4 w-4 sm:h-3.5 sm:w-3.5 accent-[#C9A24A]"
                      />
                      <span>ظاهر</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => removePhone(phone.id)}
                      aria-label="حذف الرقم"
                      className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg p-1.5 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* إدارة روابط ومواقع التواصل الاجتماعي */}
          <div className="space-y-2.5 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-foreground">
                <Share2 className="h-3.5 w-3.5 text-[#0F2E36] dark:text-[#C9A24A]" />
                <span>مواقع التواصل الاجتماعي ({form.socials.length})</span>
              </h4>
              <button type="button" onClick={addSocial} className={ADMIN_BTN_SECONDARY_CLS}>
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة منصة</span>
              </button>
            </div>

            <div className="space-y-2">
              {form.socials.map((soc) => (
                <div
                  key={soc.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-border bg-background/70 p-2.5"
                >
                  <select
                    value={soc.platform}
                    onChange={(e) => {
                      const platform = e.target.value as SocialPlatform;
                      updateSocial(soc.id, {
                        platform,
                        label: SOCIAL_PLATFORM_LABELS[platform],
                      });
                    }}
                    className={`${ADMIN_SELECT_CLS} sm:col-span-3`}
                  >
                    {Object.entries(SOCIAL_PLATFORM_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                  <input
                    value={soc.label}
                    onChange={(e) => updateSocial(soc.id, { label: e.target.value })}
                    placeholder="العنوان الظاهر"
                    className={`${ADMIN_INPUT_CLS} sm:col-span-3`}
                  />
                  <input
                    dir="ltr"
                    value={soc.url}
                    onChange={(e) => updateSocial(soc.id, { url: e.target.value })}
                    placeholder="https://..."
                    className={`${ADMIN_INPUT_CLS} sm:col-span-4`}
                  />
                  <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2 border-t border-border/50 pt-1.5 sm:border-t-0 sm:pt-0">
                    <label className="flex min-h-[38px] sm:min-h-0 items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer px-1">
                      <input
                        type="checkbox"
                        checked={soc.isActive}
                        onChange={(e) => updateSocial(soc.id, { isActive: e.target.checked })}
                        className="h-4 w-4 sm:h-3.5 sm:w-3.5 accent-[#C9A24A]"
                      />
                      <span>ظاهر</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => removeSocial(soc.id)}
                      aria-label="حذف المنصة"
                      className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg p-1.5 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="sm:sticky sm:bottom-0 z-10 space-y-2.5 border-t border-border bg-card/95 px-3.5 sm:px-4 py-3 backdrop-blur-sm">
          {formFeedback ? (
            <InlineFeedbackBanner
              tone={formFeedback.tone}
              title={formFeedback.title}
              message={formFeedback.message}
              onRetry={formFeedback.onRetry}
              onDismiss={formFeedback.onDismiss}
            />
          ) : null}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className={`w-full sm:w-auto ${ADMIN_BTN_PRIMARY_CLS}`}
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{saveMutation.isPending ? "جارٍ الحفظ..." : "حفظ بيانات التواصل"}</span>
            </button>
          </div>
        </div>
      </AdminPanel>
    </form>
  );
}
