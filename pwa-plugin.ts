import { VitePWA } from "vite-plugin-pwa";

/**
 * Offline support. Registration happens only in src/lib/pwa/register-sw.ts
 * (never in dev/preview).
 *
 * `outDir` is where TanStack Start writes the browser files, so the worker has
 * to be emitted next to them at the site root:
 *   - the default build writes to `dist/client`
 *   - the single-page-app build writes to `dist`
 */
export function createPwaPlugin(outDir: string) {
  return VitePWA({
    strategies: "generateSW",
    filename: "sw.js",
    outDir,

    registerType: "autoUpdate",
    injectRegister: null,
    manifest: false, // public/manifest.webmanifest is the single manifest
    devOptions: { enabled: false },
    workbox: {
      // App files are precached on first visit (served cache-first afterwards).
      globPatterns: ["**/*.{js,css,woff2,png,svg,ico,webmanifest}", "offline.html"],
      navigateFallback: null,
      cleanupOutdatedCaches: true,
      clientsClaim: true,
      skipWaiting: true,
      maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      runtimeCaching: [
        {
          // Sign-in / password pages and OAuth callbacks are never stored.
          urlPattern: ({ request, url }) =>
            request.mode === "navigate" && /^\/(auth|reset-password|~oauth|api|_serverFn)(\/|$)/.test(url.pathname),
          handler: "NetworkOnly",
          options: { precacheFallback: { fallbackURL: "/offline.html" } },
        },
        {
          // Other pages: always try the network first, fall back to the last copy, then the offline screen.
          urlPattern: ({ request, url }) => request.mode === "navigate" && url.origin === self.location.origin,
          handler: "NetworkFirst",
          options: {
            cacheName: "app-pages",
            networkTimeoutSeconds: 5,
            expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 },
            cacheableResponse: { statuses: [200] },
            precacheFallback: { fallbackURL: "/offline.html" },
          },
        },
        {
          // Hashed build files that were not precached (e.g. added by a later deploy).
          urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.startsWith("/assets/"),
          handler: "CacheFirst",
          options: {
            cacheName: "app-assets",
            expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 60 },
            cacheableResponse: { statuses: [200] },
          },
        },
      ],
    },
  });
}
