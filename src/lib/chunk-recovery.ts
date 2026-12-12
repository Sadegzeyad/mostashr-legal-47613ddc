const RELOAD_KEY = "almostashar:chunk-recovery";
const RELOAD_COOLDOWN_MS = 60_000;

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  return /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|loading chunk .+ failed|unable to preload css/i.test(
    message,
  );
}

// A full reload fetches the current asset manifest; retrying the router alone
// keeps asking for the missing file from the previous deployment.
export function recoverChunkLoadError(error: unknown): boolean {
  if (!isChunkLoadError(error) || typeof window === "undefined" || !window.navigator.onLine)
    return false;
  try {
    const now = Date.now();
    const previous = Number(window.sessionStorage.getItem(RELOAD_KEY));
    if (previous > 0 && now - previous < RELOAD_COOLDOWN_MS) return false;
    window.sessionStorage.setItem(RELOAD_KEY, String(now));
  } catch {
    // Without persistent loop protection, leave recovery to the retry button.
    return false;
  }
  window.location.reload();
  return true;
}

export function installChunkRecovery(): () => void {
  const onPreloadError = (event: Event) => {
    const payload = (event as Event & { payload?: unknown }).payload;
    if (recoverChunkLoadError(payload)) event.preventDefault();
  };
  const onWindowError = (event: Event) => {
    const errorEvent = event as ErrorEvent;
    if (recoverChunkLoadError(errorEvent.error ?? errorEvent.message)) {
      event.preventDefault();
    }
  };
  const onUnhandledRejection = (event: Event) => {
    const rejectionEvent = event as PromiseRejectionEvent;
    if (recoverChunkLoadError(rejectionEvent.reason)) {
      event.preventDefault();
    }
  };
  window.addEventListener("vite:preloadError", onPreloadError);
  window.addEventListener("error", onWindowError);
  window.addEventListener("unhandledrejection", onUnhandledRejection);
  return () => {
    window.removeEventListener("vite:preloadError", onPreloadError);
    window.removeEventListener("error", onWindowError);
    window.removeEventListener("unhandledrejection", onUnhandledRejection);
  };
}
