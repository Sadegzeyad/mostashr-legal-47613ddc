import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  installChunkRecovery,
  isChunkLoadError,
  recoverChunkLoadError,
} from "@/lib/chunk-recovery";

describe("missing deployment asset recovery", () => {
  const reload = vi.fn();
  const storage = new Map<string, string>();
  beforeEach(() => {
    storage.clear();
    reload.mockClear();
    vi.stubGlobal("window", {
      navigator: { onLine: true },
      location: { reload },
      sessionStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("recognizes browser chunk failures without mistaking API errors", () => {
    expect(
      isChunkLoadError(
        new TypeError("Failed to fetch dynamically imported module: /assets/my-services-old.js"),
      ),
    ).toBe(true);
    expect(isChunkLoadError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isChunkLoadError(new TypeError("Failed to fetch"))).toBe(false);
  });
  it("reloads once and prevents a reload loop across route errors", () => {
    const error = new Error("Failed to fetch dynamically imported module");
    expect(recoverChunkLoadError(error)).toBe(true);
    expect(recoverChunkLoadError(error)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });
  it("does not reload for unrelated errors or while offline", () => {
    expect(recoverChunkLoadError(new Error("permission denied"))).toBe(false);
    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true });
    expect(recoverChunkLoadError(new Error("Failed to fetch dynamically imported module"))).toBe(
      false,
    );
    expect(reload).not.toHaveBeenCalled();
  });
  it("does not auto-reload when session storage is unavailable", () => {
    vi.spyOn(window.sessionStorage, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(recoverChunkLoadError(new Error("Failed to fetch dynamically imported module"))).toBe(
      false,
    );
    expect(reload).not.toHaveBeenCalled();
  });
  it("handles Vite preload errors and removes its listener on cleanup", () => {
    const events = new EventTarget();
    Object.assign(window, {
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
    });
    const cleanup = installChunkRecovery();
    const event = new Event("vite:preloadError", { cancelable: true });
    Object.assign(event, { payload: new Error("Failed to fetch dynamically imported module") });
    events.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    cleanup();
    storage.clear();
    events.dispatchEvent(event);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("handles dynamic module import rejections and cleans up listeners", () => {
    const events = new EventTarget();
    Object.assign(window, {
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
    });
    const cleanup = installChunkRecovery();
    const rej = new Event("unhandledrejection", { cancelable: true });
    Object.assign(rej, {
      reason: new TypeError(
        "Failed to fetch dynamically imported module: https://example.com/node_modules/@tanstack/react-start/dist/plugin/default-entry/client.tsx",
      ),
    });
    events.dispatchEvent(rej);
    expect(rej.defaultPrevented).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    cleanup();
  });
});
