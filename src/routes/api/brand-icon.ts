import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import {
  BRAND_LOGO_SETTINGS_KEY,
  DEFAULT_BRAND_LOGO_URL,
  normalizeBrandLogoConfig,
  parseBrandStoragePath,
  type BrandIconVariant,
} from "@/lib/brand-logo";

const DEFAULT_STATIC_TARGETS: Record<BrandIconVariant, string> = {
  webp: DEFAULT_BRAND_LOGO_URL,
  favicon: "/__l5e/assets-v1/0de1ffde-6a17-46f8-8c86-552ee2262aa6/favicon.png",
  apple: "/__l5e/assets-v1/aecbf1e8-7f24-4322-91c5-63eb3b2c2a47/icons-apple-touch-icon.png",
  pwa192: "/__l5e/assets-v1/e3dbb213-5c3c-4355-ab82-55c60e8f8f52/icons-icon-192.png",
  pwa512: "/__l5e/assets-v1/44cfedb5-dbba-412d-aa6c-1b3dd0a7f11a/icons-icon-512.png",
  maskable512: "/__l5e/assets-v1/0c0d23b5-f998-478e-bdf1-4aa9a839b5bb/icons-icon-maskable-512.png",
};

function getServerSupabaseClient() { return supabase; }

function resolveVariantTarget(
  config: ReturnType<typeof normalizeBrandLogoConfig>,
  variant: BrandIconVariant,
): string | null {
  switch (variant) {
    case "webp":
      return config.logoWebpUrl;
    case "favicon":
      return config.faviconPngUrl ?? config.pwa192Url ?? config.logoWebpUrl;
    case "apple":
      return config.appleTouchUrl ?? config.pwa192Url;
    case "pwa192":
      return config.pwa192Url ?? config.pwa512Url;
    case "pwa512":
      return config.pwa512Url ?? config.pwa192Url;
    case "maskable512":
      return config.pwaMaskable512Url ?? config.pwa512Url;
    default:
      return config.logoWebpUrl;
  }
}

async function resolveCandidateUrls(
  client: ReturnType<typeof getServerSupabaseClient>,
  storedRef: string,
  config: ReturnType<typeof normalizeBrandLogoConfig>,
  variant: BrandIconVariant,
): Promise<string[]> {
  const urls: string[] = [];
  const pushUnique = (candidate?: string | null) => {
    if (candidate && /^https?:\/\//i.test(candidate) && !urls.includes(candidate)) {
      urls.push(candidate);
    }
  };

  const storagePath = parseBrandStoragePath(storedRef);
  if (storagePath) {
    try {
      const { data: signed } = await client.storage
        .from("banners")
        .createSignedUrl(storagePath, 3600);
      pushUnique(signed?.signedUrl);
    } catch {
      // متابعة إلى الرابط العام
    }

    try {
      const { data: pub } = client.storage.from("banners").getPublicUrl(storagePath);
      pushUnique(pub?.publicUrl);
    } catch {
      // تجاهل
    }
  } else {
    pushUnique(storedRef);
  }

  if (variant === "webp" && config.logoPublicUrl) {
    pushUnique(config.logoPublicUrl);
  }

  return urls;
}

export const Route = createFileRoute("/api/brand-icon")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const rawVariant = url.searchParams.get("variant") || "webp";
        const variant: BrandIconVariant =
          rawVariant === "favicon" ||
          rawVariant === "apple" ||
          rawVariant === "pwa192" ||
          rawVariant === "pwa512" ||
          rawVariant === "maskable512"
            ? rawVariant
            : "webp";
        const versionParam = url.searchParams.get("v") || "default";

        try {
          const client = getServerSupabaseClient();
          const { data } = await client
            .from("app_settings")
            .select("value")
            .eq("key", BRAND_LOGO_SETTINGS_KEY)
            .maybeSingle();

          const config = normalizeBrandLogoConfig(data?.value);
          const storedRef = config.isCustom ? resolveVariantTarget(config, variant) : null;

          if (storedRef) {
            const candidateUrls = await resolveCandidateUrls(client, storedRef, config, variant);

            for (const fetchUrl of candidateUrls) {
              try {
                const upstream = await fetch(fetchUrl);
                if (upstream.ok) {
                  const body = await upstream.arrayBuffer();
                  const contentType =
                    variant === "webp"
                      ? "image/webp"
                      : upstream.headers.get("content-type") || "image/png";
                  const cacheHeader =
                    versionParam !== "default" && versionParam !== "latest"
                      ? "public, max-age=31536000, immutable"
                      : "public, max-age=300";

                  return new Response(body, {
                    status: 200,
                    headers: {
                      "Content-Type": contentType,
                      "Cache-Control": cacheHeader,
                    },
                  });
                }
              } catch {
                // تجربة الرابط البديل التالي
              }
            }
          }
        } catch (err) {
          console.warn("[api/brand-icon] Falling back to static icon:", err);
        }

        const fallbackPath = DEFAULT_STATIC_TARGETS[variant];
        return new Response(null, {
          status: 302,
          headers: {
            Location: new URL(fallbackPath, url.origin).toString(),
            "Cache-Control": "no-store, no-cache, must-revalidate",
          },
        });
      },
    },
  },
});
