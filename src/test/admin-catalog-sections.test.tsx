import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AdminCatalog } from "@/components/admin/admin-catalog";

const callOrder: string[] = [];
let sectionsExistInDb = false;
let sectionsUpsertError: { message: string; code?: string } | null = null;
let lastSectionsPayload: unknown = null;
let lastCardsPayload: unknown = null;

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        order: async () => ({ data: [], error: null }),
        then: (resolve: (v: { data: unknown[]; error: null }) => void) =>
          resolve({ data: [], error: null }),
      }),
      upsert: async (payload: unknown) => {
        callOrder.push(`upsert:${table}`);
        if (table === "sections") {
          lastSectionsPayload = payload;
          if (!sectionsUpsertError) {
            sectionsExistInDb = true;
          }
          return { data: null, error: sectionsUpsertError };
        }
        if (table === "cards") {
          lastCardsPayload = payload;
          if (!sectionsExistInDb) {
            return {
              data: null,
              error: {
                code: "23503",
                message:
                  'insert or update on table "cards" violates foreign key constraint "cards_section_id_fkey"',
              },
            };
          }
          return { data: null, error: null };
        }
        return { data: null, error: null };
      },
      delete: () => ({
        in: async () => ({ data: null, error: null }),
      }),
    }),
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

function renderCatalog() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <AdminCatalog />
    </QueryClientProvider>,
  );
}

async function openLawsCardEditor() {
  const articles = await screen.findAllByRole("article");
  const lawsArticle = articles.find((a) => a.textContent?.includes("/library"));
  expect(lawsArticle).toBeDefined();
  const editBtn = within(lawsArticle!).getByRole("button", { name: /تعديل/ });
  fireEvent.click(editBtn);
}

describe("AdminCatalog parent sections safeguard (cards_section_id_fkey fix)", () => {
  beforeEach(() => {
    callOrder.length = 0;
    sectionsExistInDb = false;
    sectionsUpsertError = null;
    lastSectionsPayload = null;
    lastCardsPayload = null;
  });

  it("auto-seeds missing sections and retries saving card when cards_section_id_fkey occurs", async () => {
    renderCatalog();
    await openLawsCardEditor();

    const saveBtn = await screen.findByRole("button", { name: /حفظ التعديلات/ });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(callOrder).toEqual(["upsert:cards", "upsert:sections", "upsert:cards"]);
    });

    const secRows = lastSectionsPayload as Array<{ id: string }>;
    expect(secRows.map((s) => s.id)).toEqual(["legal_services", "calculators"]);
    expect((lastCardsPayload as { section_id: string }).section_id).toBe("legal_services");
    expect(
      await screen.findByText(/تم حفظ تعديلات البطاقة وتحديث العرض في المنصة/),
    ).toBeInTheDocument();
  });

  it("surfaces a clear Arabic RLS error message if auto-seeding sections is blocked by RLS", async () => {
    sectionsUpsertError = {
      message: 'new row violates row-level security policy for table "sections"',
      code: "42501",
    };

    renderCatalog();
    await openLawsCardEditor();

    const saveBtn = await screen.findByRole("button", { name: /حفظ التعديلات/ });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/لا توجد صلاحية كتابة \(RLS\) على جدول الأقسام \(sections\)/),
      ).toBeInTheDocument();
    });

    expect(callOrder).toEqual(["upsert:cards", "upsert:sections"]);
  });
});
