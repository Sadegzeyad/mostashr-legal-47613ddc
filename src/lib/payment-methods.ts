import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export interface PaymentMethod {
  id: string;
  name: string;
  icon: string;
  logo_url?: string;
  account_number: string;
  description: string;
  is_active: boolean;
  display_order: number;
}

export const DEFAULT_PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: "jawali",
    name: "محفظة جوالي",
    icon: "Smartphone",
    account_number: "770313875",
    description: "المحامي / عصام عبدالله مرفق",
    is_active: true,
    display_order: 1,
  },
  {
    id: "kuraimi",
    name: "بنك الكريمي (حساب مميز)",
    icon: "Landmark",
    account_number: "3007123456",
    description: "المحامي / عصام عبدالله مرفق (ريال يمني)",
    is_active: true,
    display_order: 2,
  },
  {
    id: "jeeb",
    name: "محفظة جيب",
    icon: "Wallet",
    account_number: "770313875",
    description: "المحامي / عصام عبدالله مرفق",
    is_active: true,
    display_order: 3,
  },
  {
    id: "floosak",
    name: "محفظة فلوسك",
    icon: "CreditCard",
    account_number: "770313875",
    description: "المحامي / عصام عبدالله مرفق",
    is_active: true,
    display_order: 4,
  },
];

export const PAYMENT_METHODS_SETTINGS_KEY = "payment_methods";

export function usePaymentMethods() {
  return useQuery({
    queryKey: ["payment_methods"],
    queryFn: async (): Promise<PaymentMethod[]> => {
      try {
        const { data, error } = await supabase
          .from("app_settings")
          .select("value")
          .eq("key", PAYMENT_METHODS_SETTINGS_KEY)
          .maybeSingle();

        if (error) {
          console.warn("Could not fetch payment methods from db, using defaults:", error.message);
          return DEFAULT_PAYMENT_METHODS;
        }

        if (data?.value && Array.isArray(data.value)) {
          return data.value as unknown as PaymentMethod[];
        }

        return DEFAULT_PAYMENT_METHODS;
      } catch (e) {
        console.warn("Exception fetching payment methods, using defaults:", e);
        return DEFAULT_PAYMENT_METHODS;
      }
    },
    staleTime: 1000 * 60 * 5, // 5 دقائق
  });
}

export function useSavePaymentMethods() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (methods: PaymentMethod[]) => {
      const { error } = await supabase.from("app_settings").upsert(
        {
          key: PAYMENT_METHODS_SETTINGS_KEY,
          value: methods as unknown as import("@/integrations/supabase/types").Json,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" },
      );

      if (error) throw error;
      return methods;
    },
    onSuccess: (updatedMethods) => {
      qc.setQueryData(["payment_methods"], updatedMethods);
      void qc.invalidateQueries({ queryKey: ["payment_methods"] });
      toast.success("تم حفظ وتحديث طرق الدفع بنجاح");
    },
    onError: (err) => {
      console.error(err);
      toast.error("تعذّر حفظ طرق الدفع في قاعدة البيانات");
    },
  });
}

export function formatPaymentChoiceLabel(
  mode: "later" | "now",
  wallet?: Pick<PaymentMethod, "name" | "account_number"> | null,
): string {
  if (mode === "later" || !wallet) {
    return "لاحقاً بعد التواصل مع المكتب";
  }
  return wallet.account_number ? `${wallet.name} (${wallet.account_number})` : wallet.name;
}

export function appendConsultationPaymentTag(
  questionText: string,
  paymentChoiceLabel: string,
): string {
  const clean = questionText.trim();
  if (!clean) return clean;
  return `${clean}\n\n[طريقة السداد المختارة: ${paymentChoiceLabel}]`;
}

export function extractConsultationPaymentTag(questionText: string): {
  cleanQuestion: string;
  paymentMethodTag: string | null;
} {
  const match = questionText.match(/\n*\s*\[طريقة السداد المختارة:\s*(.+?)\]\s*$/);
  if (!match) {
    return { cleanQuestion: questionText, paymentMethodTag: null };
  }
  return {
    cleanQuestion: questionText.slice(0, match.index).trimEnd(),
    paymentMethodTag: match[1].trim(),
  };
}
