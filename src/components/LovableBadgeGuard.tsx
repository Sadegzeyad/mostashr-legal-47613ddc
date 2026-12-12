import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const LOVABLE_BADGE_SELECTORS = [
  "#lovable-badge",
  "[data-lovable-badge]",
  "lovable-badge",
  'a[href*="lovable.dev"]',
  'a[href*="lovable.app"]',
  '[class*="lovable-badge"]:not(html):not(body)',
  'iframe[src*="lovable"]',
] as const;

export const LOVABLE_BADGE_SELECTOR_QUERY = LOVABLE_BADGE_SELECTORS.join(", ");

export const LOVABLE_BADGE_EVENT = "lovable-badge-setting-changed";
export const LOVABLE_BADGE_STORAGE_KEY = "hide_lovable_badge";

/**
 * Checks whether an element is a targetable Lovable badge (never targets root html/body/head).
 */
export function isBadgeElement(el: Element): boolean {
  if (
    !el ||
    el === document.documentElement ||
    el === document.body ||
    el.tagName === "HTML" ||
    el.tagName === "BODY" ||
    el.tagName === "HEAD"
  ) {
    return false;
  }
  return el.matches?.(LOVABLE_BADGE_SELECTOR_QUERY) ?? false;
}

/**
 * Removes any existing DOM nodes matching Lovable badge selectors.
 * Returns the count of removed elements.
 */
export function purgeBadgeElements(root: ParentNode = document): number {
  if (typeof document === "undefined") return 0;
  try {
    const matched = root.querySelectorAll(LOVABLE_BADGE_SELECTOR_QUERY);
    let count = 0;
    matched.forEach((el) => {
      if (isBadgeElement(el)) {
        try {
          el.remove();
          count++;
        } catch {
          // ignore removal errors if already detached
        }
      }
    });
    return count;
  } catch {
    return 0;
  }
}

/**
 * Reads the immediate cached badge visibility state (defaults to true / hidden).
 */
export function getInitialBadgeHidden(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const cached = localStorage.getItem(LOVABLE_BADGE_STORAGE_KEY);
    if (cached !== null) {
      return cached !== "false";
    }
  } catch {
    // fallback to true
  }
  return true;
}

/**
 * Client-side guardian component that enforces programmatic hiding of Lovable brand badges.
 * Applies anti-flicker classes to the root element and runs a continuous MutationObserver
 * to intercept and purge dynamically injected badge elements.
 */
export function LovableBadgeGuard() {
  const [hidden, setHidden] = useState<boolean>(getInitialBadgeHidden);

  // Sync setting from Supabase app_settings
  useEffect(() => {
    let active = true;

    async function loadSetting() {
      try {
        // 1. Check primary key: hide_lovable_badge
        const { data: primaryData } = await supabase
          .from("app_settings")
          .select("value")
          .eq("key", "hide_lovable_badge")
          .maybeSingle();

        if (!active) return;

        if (primaryData?.value !== undefined && primaryData?.value !== null) {
          let isHidden = true;
          if (typeof primaryData.value === "boolean") {
            isHidden = primaryData.value;
          } else if (typeof primaryData.value === "object") {
            const v = primaryData.value as { hidden?: boolean; enabled?: boolean; hide?: boolean };
            isHidden = v.hidden ?? v.enabled ?? v.hide ?? true;
          }
          setHidden(isHidden);
          try {
            localStorage.setItem(LOVABLE_BADGE_STORAGE_KEY, String(isHidden));
          } catch (storageErr) {
            void storageErr;
          }
          return;
        }

        // 2. Fallback to legacy key: badge
        const { data: legacyData } = await supabase
          .from("app_settings")
          .select("value")
          .eq("key", "badge")
          .maybeSingle();

        if (!active) return;

        if (
          legacyData?.value &&
          typeof legacyData.value === "object" &&
          "hidden" in legacyData.value
        ) {
          const isHidden = Boolean((legacyData.value as { hidden: boolean }).hidden);
          setHidden(isHidden);
          try {
            localStorage.setItem(LOVABLE_BADGE_STORAGE_KEY, String(isHidden));
          } catch (storageErr) {
            void storageErr;
          }
        }
      } catch (err) {
        // Keep default/cached hidden on connection errors
        console.warn("LovableBadgeGuard: using cached/default state", err);
      }
    }

    void loadSetting();

    // Listen for real-time local updates dispatched by admin internal settings
    const handleSettingChange = (event: Event) => {
      const customEvent = event as CustomEvent<{ hidden: boolean }>;
      if (customEvent.detail && typeof customEvent.detail.hidden === "boolean") {
        setHidden(customEvent.detail.hidden);
      }
    };

    // Cross-tab synchronization
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === LOVABLE_BADGE_STORAGE_KEY && e.newValue !== null) {
        setHidden(e.newValue !== "false");
      }
    };

    window.addEventListener(LOVABLE_BADGE_EVENT, handleSettingChange);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      active = false;
      window.removeEventListener(LOVABLE_BADGE_EVENT, handleSettingChange);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  // Enforce DOM root class and real-time MutationObserver
  useEffect(() => {
    if (typeof document === "undefined") return;

    const rootEl = document.documentElement;

    if (!hidden) {
      rootEl.classList.remove("hide-lovable-badge");
      return;
    }

    // A. Apply anti-flicker CSS class immediately
    rootEl.classList.add("hide-lovable-badge");

    // B. Purge existing elements immediately
    purgeBadgeElements(document);

    // C. Observer to intercept and purge any dynamically injected nodes
    let observer: MutationObserver | null = null;
    try {
      observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          if (mutation.type === "childList") {
            mutation.addedNodes.forEach((node) => {
              if (node.nodeType === Node.ELEMENT_NODE) {
                const el = node as Element;
                if (isBadgeElement(el)) {
                  el.remove();
                } else if (el.querySelectorAll) {
                  const children = el.querySelectorAll(LOVABLE_BADGE_SELECTOR_QUERY);
                  children.forEach((c) => {
                    if (isBadgeElement(c)) {
                      c.remove();
                    }
                  });
                }
              }
            });
          } else if (mutation.type === "attributes") {
            const el = mutation.target as Element;
            if (el?.nodeType === Node.ELEMENT_NODE && isBadgeElement(el)) {
              el.remove();
            }
          }
        }
      });

      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["id", "class", "href", "src", "data-lovable-badge"],
      });
    } catch (err) {
      console.warn("LovableBadgeGuard: MutationObserver failed to initialize", err);
    }

    return () => {
      if (observer) {
        observer.disconnect();
      }
    };
  }, [hidden]);

  return null;
}
