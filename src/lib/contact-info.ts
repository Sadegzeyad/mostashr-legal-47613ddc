import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export type SocialPlatform =
  "whatsapp" | "facebook" | "twitter" | "instagram" | "youtube" | "telegram" | "tiktok" | "website";

export interface ContactPhoneItem {
  id: string;
  label: string;
  number: string;
  isWhatsapp: boolean;
  isActive: boolean;
}

export interface SocialLinkItem {
  id: string;
  platform: SocialPlatform;
  label: string;
  url: string;
  isActive: boolean;
}

export interface OfficeContactInfo {
  officeTitle: string;
  officeAddress: string;
  workingHours: string;
  mapsUrl: string;
  email: string;
  whatsappPrimary: string;
  phones: ContactPhoneItem[];
  socials: SocialLinkItem[];
}

export const CONTACT_INFO_SETTINGS_KEY = "contact_info";

export const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, string> = {
  whatsapp: "واتساب",
  facebook: "فيسبوك",
  twitter: "منصة X (تويتر)",
  instagram: "إنستغرام",
  youtube: "يوتيوب",
  telegram: "تيليجرام",
  tiktok: "تيك توك",
  website: "الموقع الإلكتروني",
};

export const DEFAULT_OFFICE_CONTACT_INFO: OfficeContactInfo = {
  officeTitle: "مكتب المحامي عصام عبدالله مرفق للمحاماة والاستشارات القانونية",
  officeAddress: "صنعاء — شارع حدة، جوار المركز التجاري، الدور الثالث",
  workingHours: "السبت – الخميس: 8:30 صباحاً – 2:00 ظهراً | 4:00 – 8:00 مساءً",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=%D8%B5%D9%86%D8%B9%D8%A7%D8%A1+%D8%B4%D8%A7%D8%B1%D8%B9+%D8%AD%D8%AF%D8%A9",
  email: "info@almustashar-law.ye",
  whatsappPrimary: "967770313875",
  phones: [
    {
      id: "phone-main",
      label: "الرقم الرئيسي / واتساب المكتب",
      number: "+967 770 313 875",
      isWhatsapp: true,
      isActive: true,
    },
    {
      id: "phone-office",
      label: "الهاتف الثابت للاستقبال والمواعيد",
      number: "+967 1 445 566",
      isWhatsapp: false,
      isActive: true,
    },
  ],
  socials: [
    {
      id: "soc-whatsapp",
      platform: "whatsapp",
      label: "واتساب",
      url: "https://wa.me/967770313875",
      isActive: true,
    },
    {
      id: "soc-facebook",
      platform: "facebook",
      label: "فيسبوك",
      url: "https://facebook.com",
      isActive: true,
    },
    {
      id: "soc-telegram",
      platform: "telegram",
      label: "تيليجرام",
      url: "https://t.me",
      isActive: true,
    },
    {
      id: "soc-twitter",
      platform: "twitter",
      label: "منصة X (تويتر)",
      url: "https://x.com",
      isActive: true,
    },
    {
      id: "soc-instagram",
      platform: "instagram",
      label: "إنستغرام",
      url: "https://instagram.com",
      isActive: true,
    },
    {
      id: "soc-youtube",
      platform: "youtube",
      label: "يوتيوب",
      url: "https://youtube.com",
      isActive: true,
    },
  ],
};

export function normalizeContactInfo(raw: unknown): OfficeContactInfo {
  if (!raw || typeof raw !== "object") return DEFAULT_OFFICE_CONTACT_INFO;
  const obj = raw as Partial<OfficeContactInfo>;

  const phones = Array.isArray(obj.phones)
    ? obj.phones.filter((p): p is ContactPhoneItem =>
        Boolean(p && typeof p === "object" && typeof p.number === "string"),
      )
    : DEFAULT_OFFICE_CONTACT_INFO.phones;

  const socials = Array.isArray(obj.socials)
    ? obj.socials.filter((s): s is SocialLinkItem =>
        Boolean(s && typeof s === "object" && typeof s.url === "string"),
      )
    : DEFAULT_OFFICE_CONTACT_INFO.socials;

  return {
    officeTitle:
      typeof obj.officeTitle === "string" && obj.officeTitle.trim()
        ? obj.officeTitle
        : DEFAULT_OFFICE_CONTACT_INFO.officeTitle,
    officeAddress:
      typeof obj.officeAddress === "string" && obj.officeAddress.trim()
        ? obj.officeAddress
        : DEFAULT_OFFICE_CONTACT_INFO.officeAddress,
    workingHours:
      typeof obj.workingHours === "string" && obj.workingHours.trim()
        ? obj.workingHours
        : DEFAULT_OFFICE_CONTACT_INFO.workingHours,
    mapsUrl: typeof obj.mapsUrl === "string" ? obj.mapsUrl : DEFAULT_OFFICE_CONTACT_INFO.mapsUrl,
    email: typeof obj.email === "string" ? obj.email : DEFAULT_OFFICE_CONTACT_INFO.email,
    whatsappPrimary:
      typeof obj.whatsappPrimary === "string" && obj.whatsappPrimary.trim()
        ? obj.whatsappPrimary.replace(/[^\d]/g, "")
        : DEFAULT_OFFICE_CONTACT_INFO.whatsappPrimary,
    phones,
    socials,
  };
}

export function cleanTelHref(phone: string): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/[^\d]/g, "");
  return `tel:${hasPlus ? "+" : ""}${digits}`;
}

export function cleanWhatsappUrl(phone: string, text?: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  const base = `https://wa.me/${digits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function useContactInfo() {
  return useQuery({
    queryKey: ["contact_info"],
    queryFn: async (): Promise<OfficeContactInfo> => {
      try {
        const { data, error } = await supabase
          .from("app_settings")
          .select("value")
          .eq("key", CONTACT_INFO_SETTINGS_KEY)
          .maybeSingle();

        if (error) {
          console.warn("Could not fetch contact info from db, using defaults:", error.message);
          return DEFAULT_OFFICE_CONTACT_INFO;
        }

        if (data?.value) {
          return normalizeContactInfo(data.value);
        }

        return DEFAULT_OFFICE_CONTACT_INFO;
      } catch (e) {
        console.warn("Exception fetching contact info, using defaults:", e);
        return DEFAULT_OFFICE_CONTACT_INFO;
      }
    },
    initialData: DEFAULT_OFFICE_CONTACT_INFO,
    staleTime: 1000 * 60 * 5,
  });
}

export function useSaveContactInfo() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (info: OfficeContactInfo) => {
      const normalized = normalizeContactInfo(info);
      const { error } = await supabase.from("app_settings").upsert(
        {
          key: CONTACT_INFO_SETTINGS_KEY,
          value: normalized as unknown as Json,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" },
      );

      if (error) throw error;
      return normalized;
    },
    onSuccess: (updated) => {
      qc.setQueryData(["contact_info"], updated);
      void qc.invalidateQueries({ queryKey: ["contact_info"] });
      toast.success("تم حفظ بيانات التواصل وعنوان المكتب ومواقع التواصل بنجاح");
    },
    onError: (err) => {
      console.error(err);
      toast.error("تعذّر حفظ بيانات التواصل في قاعدة البيانات");
    },
  });
}
