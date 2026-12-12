import { describe, expect, it, vi } from "vitest";
import { compressBannerImageClient, compressLawyerImageClient } from "@/lib/image-upload";

describe("ضغط الصور في المتصفح", () => {
  it("يرجع الملف الأصلي عند تعذّر الضغط", async () => {
    vi.stubGlobal("createImageBitmap", () => Promise.reject(new Error("x")));
    const f = new File(["abc"], "a.png", { type: "image/png" });
    expect(await compressLawyerImageClient(f)).toBe(f);
    expect(await compressBannerImageClient(f)).toBe(f);
    vi.unstubAllGlobals();
  });
});
