import { supabase } from "@/integrations/supabase/client";

// يحوّل مراجع التخزين إلى روابط عرض تعمل على أي استضافة (Vercel أو Lovable):
// "storage:<bucket>:<path>" أو روابط "/storage/v1/object/public/<bucket>/<path>" لسلال خاصة.
const KNOWN_BUCKETS = ["banners", "lawyers", "laws", "content-files", "consultations"] as const;

export function parseStorageRef(
  raw: string | null | undefined,
  defaultBucket?: string,
): { bucket: string; path: string } | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith("storage:")) {
    const rest = value.slice("storage:".length);
    const sep = rest.indexOf(":");
    if (sep > 0) {
      const bucket = rest.slice(0, sep);
      if ((KNOWN_BUCKETS as readonly string[]).includes(bucket)) {
        const path = rest.slice(sep + 1).replace(/^\/+/, "");
        return path ? { bucket, path } : null;
      }
    }
    const path = rest.replace(/^\/+/, "");
    return path && defaultBucket ? { bucket: defaultBucket, path } : null;
  }
  const match = value.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/([^?#]+)/);
  if (match && match[1] && match[2] && (KNOWN_BUCKETS as readonly string[]).includes(match[1])) {
    return { bucket: match[1], path: decodeURIComponent(match[2]) };
  }
  return null;
}

export async function resolveStorageUrl(
  raw: string | null | undefined,
  defaultBucket?: string,
  expiresIn = 3600,
): Promise<string | null> {
  if (!raw || !raw.trim()) return null;
  const ref = parseStorageRef(raw, defaultBucket);
  if (!ref) return raw.trim();
  try {
    const { data } = await supabase.storage.from(ref.bucket).createSignedUrl(ref.path, expiresIn);
    if (data?.signedUrl) return data.signedUrl;
  } catch {
    // يعيد الرابط الأصلي إن تعذّر التوقيع
  }
  return raw.startsWith("http") ? raw.trim() : null;
}

export async function openStorageFile(raw: string | null | undefined): Promise<void> {
  const win = window.open("", "_blank");
  if (win) win.opener = null;
  const url = await resolveStorageUrl(raw);
  if (!url) {
    win?.close();
    return;
  }
  if (win) win.location.href = url;
  else window.open(url, "_blank", "noopener,noreferrer");
}
