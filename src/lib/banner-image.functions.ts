import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// يوقّع صورة بانر فقط إذا كانت مرتبطة ببانر ظاهر، فلا يستطيع الزائر تنزيل أي ملف آخر من الحاوية
export const signBannerImage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ path: z.string().min(1).max(300).regex(/^[\w\-./]+$/) }).parse(input),
  )
  .handler(async ({ data }) => {
    if (data.path.includes("..")) return null;
    const { getPortableSupabasePublic } = await import("@/lib/server-env.server");
    const client = await getPortableSupabasePublic();
    const { data: row } = await client
      .from("banners")
      .select("id")
      .eq("visible", true)
      .eq("image_url", `storage:${data.path}`)
      .maybeSingle();
    if (!row) return null;
    const { data: signed } = await client.storage.from("banners").createSignedUrl(data.path, 900);
    return signed?.signedUrl ?? null;
  });
