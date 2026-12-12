import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Contact } from "@/routes/contact";
import { AdminContactSettings } from "@/components/admin/admin-contact-settings";
import {
  DEFAULT_OFFICE_CONTACT_INFO,
  cleanTelHref,
  cleanWhatsappUrl,
  normalizeContactInfo,
} from "@/lib/contact-info";
import { STATIC_CARDS } from "@/lib/static-catalog";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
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
}));

vi.mock("@/components/app-ui", () => ({
  PageHeader: ({ title }: { title: string }) => <header>{title}</header>,
}));

describe("صفحة وإعدادات تواصل معنا وعناوين المكتب", () => {
  it("الكتالوج: بطاقة تواصل معنا مضبوطة على /contact وتذكر الأرقام والتواصل الاجتماعي والعنوان", () => {
    const card = STATIC_CARDS.find((c) => c.id === "contact_lawyer");
    expect(card).toBeDefined();
    expect(card?.short_title).toBe("تواصل معنا");
    expect(card?.action).toBe("/contact");
    expect(card?.icon).toBe("Phone");
  });

  it("تنسيق وتطبيع بيانات التواصل والروابط المساعدة", () => {
    const partial = normalizeContactInfo({
      officeTitle: "مكتب مخصص",
      whatsappPrimary: "+967 777-111-222",
    });
    expect(partial.officeTitle).toBe("مكتب مخصص");
    expect(partial.whatsappPrimary).toBe("967777111222");
    expect(partial.phones.length).toBe(DEFAULT_OFFICE_CONTACT_INFO.phones.length);

    expect(cleanTelHref("+967 770 313 875")).toBe("tel:+967770313875");
    expect(cleanWhatsappUrl("+967 770 313 875", "مرحبا")).toContain(
      "https://wa.me/967770313875?text=",
    );
  });

  it("صفحة Contact تعرض عنوان المكتب وأرقام التواصل وأيقونات مواقع التواصل الاجتماعي", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <Contact />
      </QueryClientProvider>,
    );

    expect(screen.getByText(DEFAULT_OFFICE_CONTACT_INFO.officeTitle)).toBeInTheDocument();
    expect(screen.getByText(DEFAULT_OFFICE_CONTACT_INFO.officeAddress)).toBeInTheDocument();
    expect(screen.getByText("+967 770 313 875")).toBeInTheDocument();
    expect(screen.getByText("+967 1 445 566")).toBeInTheDocument();
    expect(screen.getByText("فيسبوك")).toBeInTheDocument();
    expect(screen.getByText("تيليجرام")).toBeInTheDocument();
    expect(screen.getByText("إنستغرام")).toBeInTheDocument();
  });

  it("لوحة التحكم AdminContactSettings تسمح بإضافة وتعديل الأرقام ومنصات التواصل وعنوان المكتب", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AdminContactSettings />
      </QueryClientProvider>,
    );

    expect(screen.getByText("إدارة بيانات «تواصل معنا» وعنوان المكتب")).toBeInTheDocument();

    const addPhoneBtn = screen.getByRole("button", { name: /إضافة رقم/i });
    fireEvent.click(addPhoneBtn);
    expect(screen.getByText(/أرقام الهواتف والتواصل \(3\)/)).toBeInTheDocument();

    const addSocialBtn = screen.getByRole("button", { name: /إضافة منصة/i });
    fireEvent.click(addSocialBtn);
    expect(screen.getByText(/مواقع التواصل الاجتماعي \(7\)/)).toBeInTheDocument();
  });
});
