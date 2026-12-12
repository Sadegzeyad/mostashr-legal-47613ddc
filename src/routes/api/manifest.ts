import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  BRAND_LOGO_SETTINGS_KEY,
  DEFAULT_PLATFORM_IDENTITY,
  PLATFORM_IDENTITY_SETTINGS_KEY,
  getBrandIconUrl,
  normalizeBrandLogoConfig,
  normalizePlatformIdentity,
} from "@/lib/brand-logo";

export const Route = createFileRoute("/api/manifest")({
  server: {
    handlers: {
      GET: async () => {
        let isCustom = false;
        let updatedAt: string | null = null;
        let platformName = DEFAULT_PLATFORM_IDENTITY.name;

        try {
          const { data } = await supabase
            .from("app_settings")
            .select("key, value")
            .in("key", [BRAND_LOGO_SETTINGS_KEY, PLATFORM_IDENTITY_SETTINGS_KEY]);

          const rows = Array.isArray(data) ? data : [];
          const logoRow = rows.find((row) => row.key === BRAND_LOGO_SETTINGS_KEY);
          const identityRow = rows.find((row) => row.key === PLATFORM_IDENTITY_SETTINGS_KEY);

          if (logoRow?.value) {
            const config = normalizeBrandLogoConfig(logoRow.value);
            isCustom = config.isCustom && Boolean(config.pwa192Url || config.pwa512Url);
            updatedAt = config.updatedAt;
          }

          if (identityRow?.value) {
            const identity = normalizePlatformIdentity(identityRow.value);
            platformName = identity.name;
          }
        } catch {
          // استخدام القيم الافتراضية الثابتة عند تعذر الاتصال بقاعدة البيانات
        }

        const icons = isCustom
          ? [
              {
                src: getBrandIconUrl("pwa192", updatedAt),
                sizes: "192x192",
                type: "image/png",
                purpose: "any",
              },
              {
                src: getBrandIconUrl("pwa512", updatedAt),
                sizes: "512x512",
                type: "image/png",
                purpose: "any",
              },
              {
                src: getBrandIconUrl("maskable512", updatedAt),
                sizes: "512x512",
                type: "image/png",
                purpose: "maskable",
              },
            ]
          : [
              {
                src: "/__l5e/assets-v1/e3dbb213-5c3c-4355-ab82-55c60e8f8f52/icons-icon-192.png",
                sizes: "192x192",
                type: "image/png",
                purpose: "any",
              },
              {
                src: "/__l5e/assets-v1/44cfedb5-dbba-412d-aa6c-1b3dd0a7f11a/icons-icon-512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "any",
              },
              {
                src: "/__l5e/assets-v1/0c0d23b5-f998-478e-bdf1-4aa9a839b5bb/icons-icon-maskable-512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "maskable",
              },
            ];

        const shortPlatformName =
          platformName.length <= 12
            ? platformName
            : platformName.includes("المستشار")
              ? "المستشار"
              : platformName.slice(0, 12).trim();

        const manifest = {
          id: "/",
          name: platformName,
          short_name: shortPlatformName,
          description:
            "منصة خدمات واستشارات قانونية يمنية في صنعاء: استشارات فورية، حجز المواعيد والتوكيلات، فحص البصائر، نماذج العقود، الحاسبات والمحكمة الافتراضية.",
          start_url: "/",
          scope: "/",
          dir: "rtl",
          lang: "ar",
          display: "standalone",
          orientation: "portrait",
          theme_color: "#050A15",
          background_color: "#050A15",
          icons,
        };

        return new Response(JSON.stringify(manifest, null, 2), {
          status: 200,
          headers: {
            "Content-Type": "application/manifest+json; charset=utf-8",
            "Cache-Control": "public, max-age=60",
          },
        });
      },
    },
  },
});
