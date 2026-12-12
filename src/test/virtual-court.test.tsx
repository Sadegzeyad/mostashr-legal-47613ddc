import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { CourtIntakeForm } from "@/components/virtual-court/court-intake-form";
import { CourtroomChat } from "@/components/virtual-court/courtroom-chat";
import { CourtDeliberation } from "@/components/virtual-court/court-deliberation";
import { CourtVerdictDoc } from "@/components/virtual-court/court-verdict-doc";
import { evaluateEvidenceStrength } from "@/lib/virtual-court-evidence";
import { STATIC_CARDS } from "@/lib/static-catalog";
import { useConsultationModal } from "@/hooks/useConsultationModal";

// موك للراوتر
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    className,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to?: string }) => (
    <a href={to} className={className} {...props}>
      {children}
    </a>
  ),
  useRouterState: () => ({ location: { pathname: "/virtual-court" } }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: "test-jwt-token" } },
      }),
    },
  },
}));

describe("المحكمة الافتراضية بالذكاء الاصطناعي (AI Virtual Court)", () => {
  beforeEach(() => {
    useConsultationModal.getState().closeModal();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("الكتالوج: بطاقة المحكمة الافتراضية مسجلة بأيقونة Gavel ومسار /virtual-court وشارة AI", () => {
    const card = STATIC_CARDS.find((c) => c.id === "virtual_court");
    expect(card).toBeDefined();
    expect(card?.icon).toBe("Gavel");
    expect(card?.action).toBe("/virtual-court");
    expect(card?.badge).toBe("جديد AI");
  });

  it("المرحلة 1 (الاستنتاج التلقائي): إزالة التعقيدات، استنتاج تصنيف النزاع والبينات من النص، وعرض التقييم أسفل زر البدء", () => {
    const onStartMock = vi.fn();
    render(<CourtIntakeForm onStartCourt={onStartMock} />);

    // التحقق من إزالة التعقيدات الإجرائية والاختيارات اليدوية
    expect(screen.queryByText(/الصفة القانونية \(المادة 75 مرافعات\)/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/تصنيف النزاع القضائي/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/تصنيف البينات المتوفرة \(قانون الإثبات اليمني/i),
    ).not.toBeInTheDocument();

    // التحقق من وجود بطاقة التقييم الأولي أسفل زر بدء الجلسة
    const startBtn = screen.getByRole("button", { name: /بدء الجلسة القضائية والمرافعة/i });
    const evalCard = screen.getByLabelText("التقييم الأولي لحجية البينات");
    expect(
      startBtn.compareDocumentPosition(evalCard) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const baseline = evaluateEvidenceStrength([], "");
    expect(screen.getByText(`المؤشر المبدئي: ${baseline.score}%`)).toBeInTheDocument();

    // إدخال وقائع تحتوي على إشارات لعقار وبصيرة معمدة وشهادة شهود
    const factsInput = screen.getByLabelText(/١\. بياناتك ووقائع الدعوى/i);
    fireEvent.change(factsInput, {
      target: {
        value:
          "لدي بصيرة معمدة رسمياً وشهادة شهود على عقد إيجار المحل التجاري ولم يلتزم المستأجر بالسداد.",
      },
    });

    const boosted = evaluateEvidenceStrength(
      ["official_docs", "customary_docs", "witness_testimony"],
      "لدي بصيرة معمدة رسمياً وشهادة شهود على عقد إيجار المحل التجاري ولم يلتزم المستأجر بالسداد.",
    );
    expect(boosted.score).toBeGreaterThan(baseline.score);
    expect(screen.getByText(`المؤشر المبدئي: ${boosted.score}%`)).toBeInTheDocument();
    expect(screen.getByText(/التكييف المستنتج:/)).toBeInTheDocument();
    expect(screen.getByText("نزاع عقاري وإيجارات")).toBeInTheDocument();
    expect(screen.getByText(/المحررات الرسمية المعمدة حجة قاطعة/)).toBeInTheDocument();
  });

  it("نموذج قيد الدعوى الموحد: إدخال بياناتك وبيانات خصمك مع الإقرار الإلزامي ثم بدء الجلسة", () => {
    const onStartMock = vi.fn();
    render(<CourtIntakeForm onStartCourt={onStartMock} />);

    expect(screen.getByText("أنا المدعي (صاحب الحق)")).toBeInTheDocument();
    expect(screen.getByLabelText(/١\. بياناتك ووقائع الدعوى/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/٢\. بيانات خصمك وموقفه/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/١\. بياناتك ووقائع الدعوى/i), {
      target: { value: "قمت ببيع بضاعة تجارية بموجب سند موقع ولم يسدد المبلغ المستحق." },
    });

    fireEvent.change(screen.getByLabelText(/٢\. بيانات خصمك وموقفه/i), {
      target: { value: "يدعي الخصم وجود عيب في البضاعة ورفض السداد." },
    });

    // محاولة البدء دون إقرار
    const startBtn = screen.getByRole("button", { name: /بدء الجلسة القضائية والمرافعة/i });
    fireEvent.click(startBtn);
    expect(onStartMock).not.toHaveBeenCalled();

    // تفعيل الإقرار
    const checkbox = screen.getByRole("checkbox");
    fireEvent.click(checkbox);
    fireEvent.click(startBtn);

    expect(onStartMock).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "plaintiff",
        facts: "قمت ببيع بضاعة تجارية بموجب سند موقع ولم يسدد المبلغ المستحق.",
        opponentDefenses: "يدعي الخصم وجود عيب في البضاعة ورفض السداد.",
        evidenceTypes: expect.arrayContaining(["customary_docs"]),
      }),
    );
  });

  it("المرفقات في قيد الدعوى: استيراد ملف نصي وإرفاق PDF لحقلي الدعوى والخصم", async () => {
    const onStartMock = vi.fn();
    render(<CourtIntakeForm onStartCourt={onStartMock} />);

    const userFileInput = screen.getByLabelText("إرفاق ملف لبياناتك ووقائع الدعوى");
    const fileContent =
      "وقائع الدعوى: تم الاتفاق بموجب عقد بيع مؤرخ في 1 يناير 2026 على تسليم العقار.";
    const txtFile = new File([fileContent], "facts.txt", { type: "text/plain" });
    Object.defineProperty(txtFile, "arrayBuffer", {
      value: async () => new TextEncoder().encode(fileContent).buffer,
    });

    fireEvent.change(userFileInput, { target: { files: [txtFile] } });

    await waitFor(() => {
      const textarea = screen.getByLabelText(/١\. بياناتك ووقائع الدعوى/i) as HTMLTextAreaElement;
      expect(textarea.value).toContain("تم الاتفاق بموجب عقد بيع");
    });

    const oppFileInput = screen.getByLabelText("إرفاق ملف لبيانات الخصم وموقفه");
    const imgFile = new File(["png-bytes"], "opponent-reply.png", { type: "image/png" });
    fireEvent.change(oppFileInput, { target: { files: [imgFile] } });

    await waitFor(() => {
      expect(screen.getByText("opponent-reply.png")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /بدء الجلسة القضائية والمرافعة/i }));

    expect(onStartMock).toHaveBeenCalledWith(
      expect.objectContaining({
        initialAttachments: expect.arrayContaining([
          expect.objectContaining({ side: "user", name: "facts.txt" }),
          expect.objectContaining({ side: "opponent", name: "opponent-reply.png" }),
        ]),
      }),
    );
  });

  it("المرحلة 2 (قاعة الجلسة الثلاثية): القاضي ومحامي الخصم ومؤشر كفة الميزان والترافع الصوتي", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          opponentReply: "ندفع شكلياً بعدم الاختصاص المكاني ونتمسك بأصل البينة.",
          judgeReply: "أثبتت المحكمة دفع الخصم. ما ردكم على الدفع الشكلي؟",
          caseStrength: 68,
          strengthTrendLabel: "كفة متوازنة مع ميل لصالحك",
          isClosing: false,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          opponentReply: "نعترض على المستند المرفق ونطلب مضاهاة التوقيع.",
          judgeReply: "تم فحص التاريخ والتعميد والشهود والأختام بالمستند. هل لديكم طلبات ختامية؟",
          caseStrength: 86,
          strengthTrendLabel: "ترجيح واضح لموقفك",
          isClosing: false,
        }),
      });

    vi.stubGlobal("fetch", fetchMock);
    Element.prototype.scrollIntoView = vi.fn();

    const onDeliberationStart = vi.fn();
    render(
      <CourtroomChat
        caseData={{
          role: "plaintiff",
          category: "نزاع عقاري وإيجارات",
          facts: "تأجير عقار بموجب عقد موقع في صنعاء",
          opponentDefenses: "إنكار السداد",
          evidenceTypes: ["official_docs"],
        }}
        onDeliberationStart={onDeliberationStart}
      />,
    );

    // ظهور القاضي + محامي الخصم + مؤشر الميزان
    await waitFor(() => {
      expect(screen.getByText("محامي الخصم الافتراضي")).toBeInTheDocument();
      expect(screen.getByText("فضيلة القاضي الافتراضي")).toBeInTheDocument();
      expect(screen.getByText("68%")).toBeInTheDocument();
    });

    // التحقق من وجود زر الترافع الصوتي وزر الإرفاق
    expect(screen.getByLabelText("تفعيل الترافع الصوتي بالميكروفون")).toBeInTheDocument();
    expect(screen.getByLabelText("إرفاق ملف Word أو صورة بينة")).toBeInTheDocument();

    // إرسال مرافعة المستخدم وتحديث مؤشر الميزان الحي
    const chatInput = screen.getByPlaceholderText(/ادحض دفع الخصم/);
    fireEvent.change(chatInput, {
      target: { value: "العقار كائن في نطاق المحكمة المختصة والعقد معمد رسمياً." },
    });
    fireEvent.click(screen.getByLabelText("إرسال المرافعة"));

    await waitFor(() => {
      expect(screen.getByText("86%")).toBeInTheDocument();
      expect(screen.getByText(/كفة الميزان: ترجيح واضح لموقفك/)).toBeInTheDocument();
    });
  });

  it("المرحلة 3: شاشة المداولة تحتوي على المطرقة وعنوان خلوة المداولة وتناوب النصوص", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    const onVerdictReady = vi.fn();
    render(
      <CourtDeliberation
        caseData={{
          role: "plaintiff",
          category: "نزاع تجاري وشركات",
          facts: "وقائع الدعوى",
          opponentDefenses: "دفوع الخصم",
        }}
        transcript={[]}
        onVerdictReady={onVerdictReady}
      />,
    );

    expect(screen.getByText("المحكمة في غرفة المداولة")).toBeInTheDocument();
    expect(screen.getByText("خلوة المداولة القضائية")).toBeInTheDocument();
    expect(screen.getByText("تم قفل باب المرافعة وحجز الدعوى للنطق بالحكم")).toBeInTheDocument();
  });

  it("المرحلة 3 و4: صك الحكم الشرعي والطباعة والنسخ والاستئناف والتحويل التلقائي للاستشارة", () => {
    const onResetMock = vi.fn();
    const onStartAppealMock = vi.fn();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    const printMock = vi.fn();

    Object.assign(navigator, { clipboard: { writeText: writeTextMock } });
    vi.stubGlobal("print", printMock);

    render(
      <CourtVerdictDoc
        caseData={{
          role: "plaintiff",
          category: "نزاع تجاري",
          facts: "وقائع الدعوى",
          opponentDefenses: "دفوع الخصم",
        }}
        verdict={{
          caseNumber: "1447/2026-م.ق",
          courtName: "محكمة المستشار الافتراضية",
          factsSummary: "ملخص وقائع الدعوى الصريحة",
          legalGrounds: "استناداً للمادة 2 من قانون الإثبات اليمني",
          verdictRuling: "حكمت المحكمة بإلزام الخصم بالسداد التام.",
          courtCosts: "إلزام الخاسر بالمصاريف القضائية وأتعاب المحاماة.",
          strengthScore: 62,
          strengthAnalysis: "موقف متوسط بنسبة 62%",
          recommendations: ["توثيق السند لدى المحكمة المختصة"],
        }}
        onResetCase={onResetMock}
        onStartAppeal={onStartAppealMock}
      />,
    );

    // التحقق من ترويسة صك الحكم والمصاريف
    expect(screen.getByText("الجمهورية اليمنية")).toBeInTheDocument();
    expect(screen.getByText("باسم الشعب")).toBeInTheDocument();
    expect(screen.getByText(/رقم القضية: 1447\/2026-م.ق/)).toBeInTheDocument();
    expect(screen.getByText("ملخص وقائع الدعوى الصريحة")).toBeInTheDocument();
    expect(screen.getByText("استناداً للمادة 2 من قانون الإثبات اليمني")).toBeInTheDocument();
    expect(screen.getByText("حكمت المحكمة بإلزام الخصم بالسداد التام.")).toBeInTheDocument();
    expect(screen.getByText(/إلزام الخاسر بالمصاريف القضائية وأتعاب المحاماة/)).toBeInTheDocument();

    // التحقق من مؤشر قوة القضية
    expect(screen.getByText("62%")).toBeInTheDocument();
    expect(screen.getByText(/موقف متوسط بنسبة 62%/)).toBeInTheDocument();

    // اختبار زر النسخ وزر الطباعة
    fireEvent.click(screen.getByRole("button", { name: /نسخ الصك/i }));
    expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining("1447/2026-م.ق"));

    fireEvent.click(screen.getByRole("button", { name: /طباعة الحكم/i }));
    expect(printMock).toHaveBeenCalled();

    // اختبار محاكاة الاستئناف أمام محكمة الاستئناف
    fireEvent.click(screen.getByRole("button", { name: /الاستئناف أمام محكمة الاستئناف/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /الخطأ في تطبيق نصوص قانون الإثبات اليمني/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: /تقديم عريضة الاستئناف/i }));
    expect(onStartAppealMock).toHaveBeenCalledWith(
      expect.objectContaining({
        allegedErrors: ["الخطأ في تطبيق نصوص قانون الإثبات اليمني"],
        appealGrounds: expect.stringContaining("الخطأ في تطبيق نصوص قانون الإثبات اليمني"),
      }),
    );

    // التحقق من جدار الدفع وزر المراجعة المحقون بالاستشارة
    const reviewBtn = screen.getByRole("button", { name: /مراجعة الحكم مع محامٍ معتمد/i });
    const paywallBtn = screen.getByText("حجز الجلسة وتوكيل المحامي");
    expect(reviewBtn).toBeInTheDocument();
    expect(paywallBtn).toBeInTheDocument();

    fireEvent.click(paywallBtn);
    expect(useConsultationModal.getState().isOpen).toBe(true);
    expect(useConsultationModal.getState().prefill?.caseNumber).toBe("1447/2026-م.ق");
    expect(useConsultationModal.getState().prefill?.question).toContain("1447/2026-م.ق");
    useConsultationModal.getState().closeModal();
  });
});
