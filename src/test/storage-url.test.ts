import { describe, expect, it } from "vitest";
import { parseStorageRef } from "@/lib/storage-url";
import { DEFAULT_BRAND_LOGO_URL } from "@/lib/brand-logo";

describe("storage references work on any host", () => {
  it("default logo is a static file, not a Lovable-only path", () => {
    expect(DEFAULT_BRAND_LOGO_URL).toBe("/platform-logo.png");
  });
  it("parses storage:<bucket>:<path>", () => {
    expect(parseStorageRef("storage:lawyers:avatar/a.webp")).toEqual({
      bucket: "lawyers",
      path: "avatar/a.webp",
    });
  });
  it("parses legacy public URLs of private buckets", () => {
    expect(
      parseStorageRef("https://x.supabase.co/storage/v1/object/public/laws/123-file.pdf"),
    ).toEqual({ bucket: "laws", path: "123-file.pdf" });
  });
  it("uses default bucket for bare storage: refs", () => {
    expect(parseStorageRef("storage:cover/b.webp", "lawyers")).toEqual({
      bucket: "lawyers",
      path: "cover/b.webp",
    });
  });
  it("leaves external links untouched", () => {
    expect(parseStorageRef("https://images.unsplash.com/photo.jpg")).toBeNull();
  });
});
