export function scrollToElement(
  el: HTMLElement | null | undefined,
  block: ScrollLogicalPosition = "center",
) {
  if (!el || typeof el.scrollIntoView !== "function") return;
  try {
    el.scrollIntoView({ behavior: "smooth", block });
  } catch {
    // fallback for older environments / jsdom
    el.scrollIntoView();
  }
}

export function scrollToFirstError(
  errorKeys: string[],
  refs: Record<string, HTMLElement | null | undefined>,
) {
  for (const key of errorKeys) {
    const el = refs[key];
    if (!el) continue;
    scrollToElement(el, "center");
    const focusTarget =
      el instanceof HTMLInputElement ||
      el instanceof HTMLSelectElement ||
      el instanceof HTMLTextAreaElement ||
      el instanceof HTMLButtonElement
        ? el
        : el.querySelector<HTMLElement>("input, select, textarea, button");
    if (focusTarget && typeof focusTarget.focus === "function") {
      try {
        focusTarget.focus({ preventScroll: true });
      } catch {
        focusTarget.focus();
      }
    }
    return true;
  }
  return false;
}

export async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export async function shareOrCopy(
  title: string,
  text: string,
): Promise<"shared" | "copied" | "failed"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text });
      return "shared";
    } catch (err) {
      // If user cancelled native share, don't overwrite clipboard unexpectedly
      if (err instanceof Error && err.name === "AbortError") {
        return "failed";
      }
    }
  }
  const copied = await copyTextSafely(text);
  return copied ? "copied" : "failed";
}
