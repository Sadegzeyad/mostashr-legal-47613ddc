import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/all-services")({
  head: () => ({
    meta: [
      { title: "جميع الخدمات القانونية — المُستشار" },
      {
        name: "description",
        content:
          "الدليل الكامل للخدمات القانونية والرقمية والحاسبات القضائية في منصة المستشار القانونية.",
      },
      { property: "og:title", content: "جميع الخدمات القانونية — المُستشار" },
      {
        property: "og:description",
        content:
          "الدليل الكامل للخدمات القانونية والرقمية والحاسبات القضائية في منصة المستشار القانونية.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
});
