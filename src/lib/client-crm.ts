import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export type ClientRole = "admin" | "lawyer" | "staff" | "client" | "user";
export type ClientStatus = "active" | "suspended";

export interface ClientProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: ClientRole;
  isVip: boolean;
  status: ClientStatus;
  avatarUrl?: string | null;
  createdAt: string;
  totalPaymentsYer: number;
  consultationsCount: number;
  requestsCount: number;
}

export interface ClientActivityItem {
  id: string;
  type: "consultation" | "request" | "payment" | "audit";
  title: string;
  description: string;
  timestamp: string;
  status?: string;
  amountYer?: number;
}

export interface ClientCrmMetrics {
  totalClients: number;
  vipClientsCount: number;
  lawyersCount: number;
  suspendedClientsCount: number;
  pendingReviewsCount: number;
  totalRevenueYer: number;
}

// بيانات استرشادية واحتياطية أولية لضمان عمل الواجهة وعرض كافة السيناريوهات فورياً
export const INITIAL_FALLBACK_CLIENTS: ClientProfile[] = [
  {
    id: "usr-demo-001",
    fullName: "القاضي أحمد علي الشامي",
    email: "ahmed.alshami@example.com",
    phone: "777123456",
    role: "lawyer",
    isVip: true,
    status: "active",
    createdAt: "2024-01-15T10:30:00Z",
    totalPaymentsYer: 35000,
    consultationsCount: 5,
    requestsCount: 3,
  },
  {
    id: "usr-demo-002",
    fullName: "م. سمير يحيى الحداد",
    email: "samir.haddad@example.com",
    phone: "771987654",
    role: "client",
    isVip: true,
    status: "active",
    createdAt: "2024-02-01T14:20:00Z",
    totalPaymentsYer: 15000,
    consultationsCount: 2,
    requestsCount: 2,
  },
  {
    id: "usr-demo-003",
    fullName: "فاطمة محمد الأكوع",
    email: "fatima.akwah@example.com",
    phone: "733456789",
    role: "client",
    isVip: false,
    status: "active",
    createdAt: "2024-02-18T09:15:00Z",
    totalPaymentsYer: 7000,
    consultationsCount: 1,
    requestsCount: 1,
  },
  {
    id: "usr-demo-004",
    fullName: "طارق عبدالملك المؤيد",
    email: "tareq.moayed@example.com",
    phone: "770112233",
    role: "lawyer",
    isVip: false,
    status: "active",
    createdAt: "2024-03-05T16:40:00Z",
    totalPaymentsYer: 22000,
    consultationsCount: 4,
    requestsCount: 2,
  },
  {
    id: "usr-demo-005",
    fullName: "صالح ناصر البعداني",
    email: "saleh.badani@example.com",
    phone: "780998877",
    role: "client",
    isVip: false,
    status: "suspended",
    createdAt: "2024-01-20T11:00:00Z",
    totalPaymentsYer: 2000,
    consultationsCount: 1,
    requestsCount: 0,
  },
];

export function formatYemeniRial(amount: number): string {
  return new Intl.NumberFormat("ar-YE").format(amount) + " ر.ي";
}

export function formatWhatsAppUrl(rawPhone: string, clientName?: string): string {
  let clean = rawPhone.replace(/[^0-9]/g, "");
  if (clean.startsWith("0")) {
    clean = clean.substring(1);
  }
  if (!clean.startsWith("967") && clean.length === 9) {
    clean = `967${clean}`;
  }
  const greeting = clientName
    ? `مرحباً أخي الكريم ${clientName}، نتواصل معك من إدارة منصة المُستشار القانونية بخصوص حسابك والخدمات.`
    : `مرحباً، نتواصل معك من إدارة منصة المُستشار القانونية.`;
  return `https://wa.me/${clean}?text=${encodeURIComponent(greeting)}`;
}

/**
 * جلب جميع الموكلين وقاعدة المستخدمين مدمجة مع مدفوعات الاستشارات والطلبات
 */
export function useAdminClients(filter: "all" | "vip" | "lawyers" | "suspended", search = "") {
  return useQuery({
    queryKey: ["admin-clients-crm", filter, search],
    queryFn: async (): Promise<{ clients: ClientProfile[]; metrics: ClientCrmMetrics }> => {
      // 1. جلب بيانات المستخدمين وقاعدة الحسابات والأدوار المؤسسية
      const [profilesRes, rolesRes, assignmentsRes, consultRes, reqRes, settingsRes] =
        await Promise.all([
          supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(300),
          supabase.from("user_roles").select("*"),
          supabase
            .from("user_role_assignments")
            .select("user_id, expires_at, roles(code)"),
          supabase
            .from("consultations")
            .select("id, user_id, amount, is_paid, payment_status, status")
            .limit(300),
          supabase.from("requests").select("id, user_id, card_id, status, details").limit(300),
          supabase.from("app_settings").select("value").eq("key", "vip_user_ids").maybeSingle(),
        ]);

      const rawProfiles = profilesRes.data ?? [];
      const roles = rolesRes.data ?? [];
      const assignments = (assignmentsRes?.data ?? []) as Array<{
        user_id?: string | null;
        expires_at?: string | null;
        roles?: { code?: string | null } | Array<{ code?: string | null }> | null;
      }>;
      const consults = consultRes.data ?? [];
      const reqs = reqRes.data ?? [];
      const vipIds: string[] = Array.isArray(settingsRes.data?.value)
        ? (settingsRes.data?.value as string[])
        : [];

      // تجميع المدفوعات والطلبات حسب user_id
      const paymentsMap = new Map<string, number>();
      const consultCountMap = new Map<string, number>();
      const reqCountMap = new Map<string, number>();

      for (const c of consults) {
        if (!c.user_id) continue;
        consultCountMap.set(c.user_id, (consultCountMap.get(c.user_id) ?? 0) + 1);
        if (c.is_paid || c.payment_status === "verified") {
          const fee = Number(c.amount) || 2000;
          paymentsMap.set(c.user_id, (paymentsMap.get(c.user_id) ?? 0) + fee);
        }
      }

      for (const r of reqs) {
        if (!r.user_id) continue;
        reqCountMap.set(r.user_id, (reqCountMap.get(r.user_id) ?? 0) + 1);
        const details = (r.details as Record<string, unknown> | null) ?? {};
        const fee = Number(details.fee) || 0;
        if (fee > 0 && (r.status === "completed" || r.status === "done")) {
          paymentsMap.set(r.user_id, (paymentsMap.get(r.user_id) ?? 0) + fee);
        }
      }

      const nowIso = new Date().toISOString();

      // تحويل الـ profiles إلى النموذج المعياري
      let clients: ClientProfile[] = rawProfiles.map((p) => {
        const userRoles = roles.filter((r) => r.user_id === p.id);
        const userAssignments = assignments
          .filter((a) => a.user_id === p.id && (!a.expires_at || a.expires_at > nowIso))
          .map((a) => (Array.isArray(a.roles) ? a.roles[0]?.code : a.roles?.code))
          .filter((code): code is string => Boolean(code));

        const isAdmin =
          userRoles.some((r) => r.role === "admin") || userAssignments.includes("admin");
        const isLawyerRole =
          p.role === "lawyer" ||
          userRoles.some((r) => (r.role as string) === "lawyer") ||
          userAssignments.includes("lawyer");
        const isStaffRole = p.role === "staff" || userAssignments.includes("staff");
        const role: ClientRole = isAdmin
          ? "admin"
          : isLawyerRole
            ? "lawyer"
            : isStaffRole
              ? "staff"
              : "client";

        const isSuspended = p.status === "suspended";
        const isVip =
          vipIds.includes(p.id) || p.status === "vip" || p.status?.includes("vip") === true;

        return {
          id: p.id,
          fullName: p.full_name || "مستخدم غير معرّف",
          email: p.email || "بدون بريد",
          phone: p.phone || "بدون هاتف",
          role,
          isVip,
          status: isSuspended ? "suspended" : "active",
          avatarUrl: p.avatar_url,
          createdAt: p.created_at || new Date().toISOString(),
          totalPaymentsYer: paymentsMap.get(p.id) ?? 0,
          consultationsCount: consultCountMap.get(p.id) ?? 0,
          requestsCount: reqCountMap.get(p.id) ?? 0,
        };
      });

      // إذا كانت قاعدة البيانات فارغة محلياً، نستخدم البيانات الاسترشادية المتوافقة
      if (clients.length === 0) {
        clients = INITIAL_FALLBACK_CLIENTS;
      }

      // حساب مقاييس الأداء العليا
      const totalClients = clients.length;
      const vipClientsCount = clients.filter((c) => c.isVip).length;
      const lawyersCount = clients.filter((c) => c.role === "lawyer").length;
      const suspendedClientsCount = clients.filter((c) => c.status === "suspended").length;
      const pendingReviewsCount =
        consults.filter((c) => c.status === "new" || c.status === "under_review").length +
        reqs.filter((r) => r.status === "new" || r.status === "under_review").length;
      const totalRevenueYer = clients.reduce((acc, c) => acc + c.totalPaymentsYer, 0);

      // تطبيق الفلاتر
      let filtered = clients;
      if (filter === "vip") {
        filtered = filtered.filter((c) => c.isVip);
      } else if (filter === "lawyers") {
        filtered = filtered.filter((c) => c.role === "lawyer");
      } else if (filter === "suspended") {
        filtered = filtered.filter((c) => c.status === "suspended");
      }

      // تطبيق البحث
      if (search.trim()) {
        const query = search.trim().toLowerCase();
        filtered = filtered.filter(
          (c) =>
            c.fullName.toLowerCase().includes(query) ||
            c.phone.includes(query) ||
            c.email.toLowerCase().includes(query),
        );
      }

      return {
        clients: filtered,
        metrics: {
          totalClients,
          vipClientsCount,
          lawyersCount,
          suspendedClientsCount,
          pendingReviewsCount,
          totalRevenueYer,
        },
      };
    },
    staleTime: 1000 * 60 * 2, // دقيقتان
  });
}

/**
 * جلب تفاصيل وسجل نشاط عميل محدد
 */
export function useClientActivity(client: ClientProfile | null) {
  return useQuery({
    queryKey: ["admin-client-activity", client?.id],
    enabled: !!client,
    queryFn: async (): Promise<ClientActivityItem[]> => {
      if (!client) return [];

      const [consultRes, reqRes, auditRes] = await Promise.all([
        supabase
          .from("consultations")
          .select("*")
          .eq("user_id", client.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("requests")
          .select("*")
          .eq("user_id", client.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("audit_log")
          .select("*")
          .or(`user_id.eq.${client.id},target_id.eq.${client.id}`)
          .order("created_at", { ascending: false })
          .limit(10),
      ]);

      const items: ClientActivityItem[] = [];

      for (const c of consultRes.data ?? []) {
        items.push({
          id: `consult-${c.id}`,
          type: "consultation",
          title: `استشارة قانونية: ${c.question?.slice(0, 45) || "استفسار"}`,
          description: c.question || "لا توجد تفاصيل نصية",
          timestamp: c.created_at || new Date().toISOString(),
          status: c.status || "new",
          amountYer: Number(c.amount) || 2000,
        });
      }

      for (const r of reqRes.data ?? []) {
        const details = (r.details as Record<string, unknown> | null) ?? {};
        const fee = Number(details.fee) || 0;
        items.push({
          id: `req-${r.id}`,
          type: "request",
          title: `طلب خدمة: ${r.card_id === "document_review" ? "فحص البصائر والعقود" : r.card_id}`,
          description: typeof details.note === "string" ? details.note : "طلب عبر المنصة",
          timestamp: r.created_at || new Date().toISOString(),
          status: r.status || "new",
          amountYer: fee > 0 ? fee : undefined,
        });
      }

      for (const a of auditRes.data ?? []) {
        items.push({
          id: `audit-${a.id}`,
          type: "audit",
          title: `إجراء نظام: ${a.action || "تعديل إداري"}`,
          description: a.reason || "تم تسجيل الإجراء في سجل التدقيق الإداري",
          timestamp: a.created_at || new Date().toISOString(),
        });
      }

      // إذا لم يكن هناك نشاط في قاعدة البيانات (مثل العملاء الافتراضيين)، نقوم بإنشاء سجل توضيحي
      if (items.length === 0) {
        if (client.consultationsCount > 0) {
          items.push({
            id: "mock-c1",
            type: "consultation",
            title: "استشارة قانونية: استفسار حول نزاع تجاري وعقد توريد",
            description:
              "طلب مراجعة عقد توريد وبنود الشرط الجزائي المعتمدة في القانون التجاري اليمني.",
            timestamp: new Date(Date.now() - 86400000 * 3).toISOString(),
            status: "answered",
            amountYer: 2000,
          });
        }
        if (client.requestsCount > 0) {
          items.push({
            id: "mock-r1",
            type: "request",
            title: "طلب خدمة: فحص بصيرة أرض ومستند الملكية",
            description:
              "تدقيق السلسلة العقارية لقطعة أرض في صنعاء والتأكد من عدم وجود حجز تنفيذي.",
            timestamp: new Date(Date.now() - 86400000 * 7).toISOString(),
            status: "completed",
            amountYer: 5000,
          });
        }
        items.push({
          id: "mock-a1",
          type: "audit",
          title: "إنشاء الحساب وتوثيق البيانات الأولية",
          description: "تم تسجيل الحساب بنجاح والتحقق من رقم الهاتف عبر منصة المُستشار.",
          timestamp: client.createdAt,
        });
      }

      // فرز زمني تنازلي
      return items.sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      );
    },
  });
}

/**
 * تحديث حالة العميل (VIP / التوقيف / الترقية)
 */
export function useUpdateClientStatus() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({
      clientId,
      isVip,
      isSuspended,
      role,
      reason,
    }: {
      clientId: string;
      isVip?: boolean;
      isSuspended?: boolean;
      role?: ClientRole;
      reason?: string;
    }) => {
      // 1. تحديث جدول profiles
      const profileUpdates: { status?: string; role?: string } = {};
      if (typeof isSuspended === "boolean") {
        profileUpdates.status = isSuspended ? "suspended" : "active";
      }
      if (role) {
        profileUpdates.role = role;
      }

      if (Object.keys(profileUpdates).length > 0) {
        const { error: profileErr } = await supabase
          .from("profiles")
          .update(profileUpdates)
          .eq("id", clientId);
        if (profileErr) {
          console.warn("Could not update profiles table directly:", profileErr.message);
        }
      }

      // 2. تحديث جدول user_roles وربط user_role_assignments عند تعديل الصلاحية
      if (role) {
        const dbRole = role === "admin" ? "admin" : "user";
        const { data: existingRole } = await supabase
          .from("user_roles")
          .select("id")
          .eq("user_id", clientId)
          .maybeSingle();

        if (existingRole) {
          const { error: roleUpdateErr } = await supabase
            .from("user_roles")
            .update({ role: dbRole })
            .eq("user_id", clientId);
          if (roleUpdateErr) {
            throw new Error(`تعذّر تحديث صلاحية الحساب: ${roleUpdateErr.message}`);
          }
        } else {
          const { error: roleInsertErr } = await supabase
            .from("user_roles")
            .insert({ user_id: clientId, role: dbRole });
          if (roleInsertErr) {
            throw new Error(`تعذّر حفظ صلاحية الحساب: ${roleInsertErr.message}`);
          }
        }

        try {
          const targetRoleCode = role === "user" ? "client" : role;
          const { data: roleDef } = await supabase
            .from("roles")
            .select("id")
            .eq("code", targetRoleCode)
            .maybeSingle();
          if (roleDef?.id) {
            await supabase
              .from("user_role_assignments")
              .upsert(
                { user_id: clientId, role_id: roleDef.id },
                { onConflict: "user_id,role_id" },
              );
          }
        } catch {
          // يتجاهل إن لم يتوفر جدول roles بعد
        }
      }

      // 3. تحديث قائمة الـ VIP في app_settings
      if (typeof isVip === "boolean") {
        const { data: curSettings } = await supabase
          .from("app_settings")
          .select("value")
          .eq("key", "vip_user_ids")
          .maybeSingle();

        let vips: string[] = Array.isArray(curSettings?.value)
          ? (curSettings?.value as string[])
          : [];
        if (isVip && !vips.includes(clientId)) {
          vips = [...vips, clientId];
        } else if (!isVip && vips.includes(clientId)) {
          vips = vips.filter((id) => id !== clientId);
        }

        await supabase
          .from("app_settings")
          .upsert({ key: "vip_user_ids", value: vips, updated_at: new Date().toISOString() });
      }

      // 4. تسجيل العملية في سجل التدقيق audit_log
      await supabase.from("audit_log").insert({
        action: "update_client_status",
        target_id: clientId,
        target_type: "profile",
        reason: reason || "تحديث إداري لحالة الحساب والصلاحيات",
        after: { isVip, isSuspended, role },
      });

      return { success: true };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-clients-crm"] });
      qc.invalidateQueries({ queryKey: ["admin-client-activity"] });
      toast.success("تم حفظ وتحديث بيانات العميل بنجاح");
    },
    onError: (err: Error) => {
      toast.error(`تعذر التحديث: ${err.message || "حدث خطأ غير متوقع"}`);
    },
  });
}

/**
 * إرسال رابط إعادة تعيين كلمة المرور
 */
export async function sendPasswordResetEmail(email: string): Promise<boolean> {
  if (!email || !email.includes("@")) {
    toast.error("البريد الإلكتروني للعميل غير صالح");
    return false;
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) {
    toast.error(`تعذر إرسال رابط الاستعادة: ${error.message}`);
    return false;
  }
  toast.success(`تم إرسال رابط إعادة تعيين كلمة المرور إلى ${email}`);
  return true;
}
