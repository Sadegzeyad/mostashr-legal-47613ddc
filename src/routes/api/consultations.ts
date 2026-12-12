import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { checkSlidingRateLimit, getClientRateLimitKey } from "@/lib/lovable-ai-gateway";

const MAX_ATTACHMENTS = 5;
const MIN_WORDS = 10;
const MAX_WORDS = 700;
const PAID_CONSULTATION_AMOUNT_YER = 2000;

export interface ConsultationSubmitBody {
  fullName?: string;
  phone?: string;
  question?: string;
  attachments?: unknown;
  paymentReceipt?: string | null;
}

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function resolveSupabaseEnv() {
  const supabaseUrl =
    process.env["SUPABASE_URL"] ||
    (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ||
    "";
  const supabaseKey =
    process.env["SUPABASE_PUBLISHABLE_KEY"] ||
    (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) ||
    "";
  const serviceRoleKey = process.env["SUPABASE_SERVICE_ROLE_KEY"] || "";
  return { supabaseUrl, supabaseKey, serviceRoleKey };
}

function isOwnedStoragePath(pathValue: string, userId: string): boolean {
  const normalized = pathValue.trim();
  if (!normalized || normalized.includes("..") || normalized.includes("\\")) return false;
  return (
    normalized.startsWith(`${userId}/`) &&
    normalized.length > userId.length + 1 &&
    normalized.length <= 320
  );
}

export async function handleConsultationSubmit(params: {
  userId: string;
  userEmail?: string | null;
  dbClient: SupabaseClient<Database>;
  body: ConsultationSubmitBody;
}): Promise<{ status: number; payload: Record<string, unknown> }> {
  const question = typeof params.body.question === "string" ? params.body.question.trim() : "";
  const words = question ? question.split(/\s+/).filter(Boolean).length : 0;

  if (words < MIN_WORDS) {
    return {
      status: 400,
      payload: { ok: false, error: "اكتب تفاصيل سؤالك في ١٠ كلمات على الأقل." },
    };
  }
  if (words > MAX_WORDS) {
    return {
      status: 400,
      payload: { ok: false, error: "الحد الأعلى للسؤال ٧٠٠ كلمة." },
    };
  }

  const rawAttachments = Array.isArray(params.body.attachments) ? params.body.attachments : [];
  if (rawAttachments.length > MAX_ATTACHMENTS) {
    return {
      status: 400,
      payload: { ok: false, error: "يمكن إرفاق ٥ ملفات كحد أقصى." },
    };
  }

  const attachments: string[] = [];
  for (const item of rawAttachments) {
    if (typeof item !== "string" || !isOwnedStoragePath(item, params.userId)) {
      return {
        status: 400,
        payload: { ok: false, error: "مسار أحد المرفقات غير صالح أو لا يخص حسابك." },
      };
    }
    attachments.push(item.trim());
  }

  const rawReceipt =
    typeof params.body.paymentReceipt === "string" && params.body.paymentReceipt.trim()
      ? params.body.paymentReceipt.trim()
      : null;

  if (rawReceipt && !isOwnedStoragePath(rawReceipt, params.userId)) {
    return {
      status: 400,
      payload: { ok: false, error: "مسار إيصال الدفع غير صالح أو لا يخص حسابك." },
    };
  }

  // Server-authoritative check: only the very first consultation per account is free.
  const { count: priorCount, error: countError } = await params.dbClient
    .from("consultations")
    .select("id", { count: "exact", head: true })
    .eq("user_id", params.userId);

  if (countError) {
    return {
      status: 500,
      payload: { ok: false, error: "تعذّر التحقق من سجل الاستشارات السابق." },
    };
  }

  const serverIsPaid = (priorCount ?? 0) > 0;
  if (serverIsPaid && !rawReceipt) {
    return {
      status: 422,
      payload: { ok: false, error: "يرجى إرفاق إيصال سند الدفع لإرسال الاستشارة." },
    };
  }

  const serverAmount = serverIsPaid ? PAID_CONSULTATION_AMOUNT_YER : 0;
  const serverPaymentStatus = serverIsPaid ? "pending_review" : "free";
  const fullName =
    (typeof params.body.fullName === "string" ? params.body.fullName.trim() : "").slice(0, 140) ||
    params.userEmail ||
    "مستخدم مسجل";
  const phone =
    (typeof params.body.phone === "string" ? params.body.phone.trim() : "").slice(0, 32) ||
    "700000000";

  const { data, error: insertError } = await params.dbClient
    .from("consultations")
    .insert({
      user_id: params.userId,
      full_name: fullName,
      phone,
      question,
      attachments,
      is_paid: serverIsPaid,
      payment_receipt: serverIsPaid ? rawReceipt : null,
      amount: serverAmount,
      payment_status: serverPaymentStatus,
      status: "new",
    })
    .select("tracking_number, is_paid, amount, payment_status")
    .single();

  if (insertError || !data?.tracking_number) {
    return {
      status: 500,
      payload: {
        ok: false,
        error: insertError?.message || "تعذّر حفظ الاستشارة في قاعدة البيانات.",
      },
    };
  }

  return {
    status: 201,
    payload: {
      ok: true,
      tracking_number: data.tracking_number,
      is_paid: data.is_paid,
      amount: data.amount,
      payment_status: data.payment_status,
    },
  };
}

export const Route = createFileRoute("/api/consultations")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authHeader = request.headers.get("authorization") || "";
        const token = authHeader.toLowerCase().startsWith("bearer ")
          ? authHeader.slice(7).trim()
          : "";
        if (!token) {
          return jsonResponse(
            { ok: false, error: "يرجى تسجيل الدخول لإرسال الاستشارة.", code: "auth_required" },
            401,
          );
        }

        const { supabaseUrl, supabaseKey, serviceRoleKey } = resolveSupabaseEnv();
        if (!supabaseUrl || !supabaseKey) {
          return jsonResponse({ ok: false, error: "إعدادات الخادم غير مكتملة." }, 500);
        }

        const scopedClient = createClient<Database>(supabaseUrl, supabaseKey, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });

        const { data: userRes, error: userErr } = await scopedClient.auth.getUser(token);
        if (userErr || !userRes?.user?.id) {
          return jsonResponse(
            {
              ok: false,
              error: "انتهت صلاحية الجلسة؛ يرجى إعادة تسجيل الدخول.",
              code: "auth_required",
            },
            401,
          );
        }

        const userId = userRes.user.id;
        const ipKey = getClientRateLimitKey(request);
        const userRate = checkSlidingRateLimit(`consult:user:${userId}`, 10, 60_000);
        const ipRate = checkSlidingRateLimit(`consult:ip:${ipKey}`, 15, 60_000);
        if (!userRate.allowed || !ipRate.allowed) {
          const retryAfterSec = Math.max(userRate.retryAfterSec, ipRate.retryAfterSec);
          return new Response(
            JSON.stringify({
              ok: false,
              error: `تم تجاوز الحد المؤقت لإرسال الاستشارات. يرجى الانتظار ${retryAfterSec} ثانية.`,
              code: "rate_limited",
            }),
            {
              status: 429,
              headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Retry-After": String(retryAfterSec),
                "Cache-Control": "no-store",
              },
            },
          );
        }

        let body: ConsultationSubmitBody;
        try {
          body = (await request.json()) as ConsultationSubmitBody;
        } catch {
          return jsonResponse({ ok: false, error: "صيغة الطلب يجب أن تكون JSON صالحة." }, 400);
        }

        const dbClient = serviceRoleKey
          ? createClient<Database>(supabaseUrl, serviceRoleKey, {
              auth: { persistSession: false, autoRefreshToken: false },
            })
          : scopedClient;

        const result = await handleConsultationSubmit({
          userId,
          userEmail: userRes.user.email,
          dbClient,
          body,
        });
        return jsonResponse(result.payload, result.status);
      },
    },
  },
});
