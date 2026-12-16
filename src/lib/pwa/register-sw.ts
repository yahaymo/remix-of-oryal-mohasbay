// The only place that registers the app's service worker (offline support).
// It never registers in development, inside the editor preview (iframe or
// preview hosts), or when the URL has ?sw=off — and removes any stale one there.

const SW_URL = "/sw.js";

function isPreviewHost(host: string): boolean {
  const lovableHosted = /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host);
  const firstLabel = host.split(".")[0] ?? "";
  if (lovableHosted && /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(firstLabel)) return true;
  if (lovableHosted && /^project--[a-z0-9-]+-dev$/.test(firstLabel)) return true;
  if (host === "lovableproject.com" || host.endsWith(".lovableproject.com")) return true;
  if (host === "lovableproject-dev.com" || host.endsWith(".lovableproject-dev.com")) return true;
  if (host === "beta.lovable.dev" || host.endsWith(".beta.lovable.dev")) return true;
  return false;
}

function inIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

async function unregisterAppWorkers() {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    regs
      .filter((r) => [r.active, r.waiting, r.installing].some((w) => w && new URL(w.scriptURL).pathname === SW_URL))
      .map((r) => r.unregister()),
  );
}

export function registerAppServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  const host = window.location.hostname.toLowerCase();
  const refused =
    !import.meta.env.PROD || inIframe() || isPreviewHost(host) || new URLSearchParams(window.location.search).get("sw") === "off";
  if (refused) {
    void unregisterAppWorkers().catch(() => {});
    return;
  }
  const register = () => {
    navigator.serviceWorker.register(SW_URL, { scope: "/" }).catch((e) => console.warn("Service worker registration failed", e));
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}
