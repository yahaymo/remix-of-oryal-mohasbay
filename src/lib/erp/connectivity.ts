import { useSyncExternalStore } from "react";
import { onlineManager } from "@tanstack/react-query";

// Connection state = browser says online AND the backend answered recently.
// Phones on weak Wi-Fi often report "online" while nothing gets through, so a
// failed request marks the backend unreachable and a light probe clears it.
// React Query follows the same state, so data requests pause (keeping the last
// saved data on screen) instead of failing while offline.

let reachable = true;
let probeTimer: ReturnType<typeof setTimeout> | null = null;
let started = false;
let lastEmitted: boolean | null = null;
const listeners = new Set<() => void>();
const transitionListeners = new Set<(online: boolean) => void>();

export function isOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine && reachable;
}

function emit() {
  const now = isOnline();
  for (const l of listeners) l();
  if (lastEmitted !== null && lastEmitted !== now) for (const t of transitionListeners) t(now);
  lastEmitted = now;
}

async function probe() {
  probeTimer = null;
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  if (!base || !navigator.onLine) return schedule();
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    await fetch(`${base}/auth/v1/health`, {
      cache: "no-store",
      signal: ctrl.signal,
      headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string },
    });
    clearTimeout(t);
    setReachable(true);
  } catch {
    schedule();
  }
}

function schedule() {
  if (!probeTimer) probeTimer = setTimeout(probe, 10_000);
}

function setReachable(v: boolean) {
  if (reachable === v) return;
  reachable = v;
  if (!v) schedule();
  emit();
}

/** Called when a request failed for network reasons. */
export function reportNetworkFailure() {
  setReachable(false);
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  lastEmitted = isOnline();
  window.addEventListener("online", () => {
    // Trust the browser's "online" right away; a failing request will flip it back.
    reachable = true;
    emit();
  });
  window.addEventListener("offline", emit);
}

function subscribe(cb: () => void) {
  start();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Fires only on real changes (lost / restored), never on page load. */
export function onConnectivityChange(cb: (online: boolean) => void): () => void {
  start();
  transitionListeners.add(cb);
  return () => transitionListeners.delete(cb);
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, isOnline, () => true);
}

if (typeof window !== "undefined") {
  onlineManager.setEventListener((setOnline) => {
    const l = () => setOnline(isOnline());
    const unsub = subscribe(l);
    setOnline(isOnline());
    return unsub;
  });
}
