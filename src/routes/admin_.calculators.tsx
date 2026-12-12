import { createFileRoute } from "@tanstack/react-router";
import { AdminDashboardView } from "@/routes/admin";

export const Route = createFileRoute("/admin_/calculators")({
  head: () => ({
    meta: [
      { title: "إدارة الحاسبات — المُستشار" },
      { name: "description", content: "إدارة إعدادات الحاسبات القانونية ونشرها." },
      { property: "og:title", content: "إدارة الحاسبات — المُستشار" },
      { property: "og:description", content: "لوحة إدارة الحاسبات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => <AdminDashboardView defaultTab="calc" />,
});
