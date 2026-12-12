import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AuthScreen } from "@/components/AuthScreen";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "الدخول وإنشاء حساب — المُستشار" },
      { name: "description", content: "الدخول أو إنشاء حساب في منصة المستشار القانونية لحفظ طلباتك ومتابعتها." },
      { property: "og:title", content: "الدخول وإنشاء حساب — المُستشار" },
      { property: "og:description", content: "حسابك في منصة المستشار القانونية لحفظ الطلبات ومتابعة الخدمات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  return <AuthScreen onSuccess={() => void navigate({ to: "/" })} />;
}