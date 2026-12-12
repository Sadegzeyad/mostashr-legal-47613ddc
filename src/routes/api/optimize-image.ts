import { createFileRoute } from "@tanstack/react-router";

// متوقف: كل ضغط للصور يتم الآن في المتصفح عبر src/lib/image-upload.ts
export const Route = createFileRoute("/api/optimize-image")({
  server: {
    handlers: {
      POST: async () =>
        new Response(
          JSON.stringify({ ok: false, error: "معالجة الصور على الخادم متوقفة؛ تتم في المتصفح." }),
          { status: 410, headers: { "Content-Type": "application/json; charset=utf-8" } },
        ),
    },
  },
});
