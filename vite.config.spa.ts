// Standalone single-page-app build.
//
// `vite build` (the default) keeps producing the Lovable Cloud bundle with a Nitro
// server. This config is the client-only alternative: no Nitro server at runtime,
// and the browser files land directly in `dist`.
//
// Run it with: bun run build:spa
//
// The HTML shell is written once, at build time, by the prerender pass. Nothing is
// rendered on the host: the file it produces is a plain static page that boots the
// browser app.
//
// Two things the full build has that this one does not:
//   - the admin-only user management screen (its actions need a server), swapped
//     for a placeholder by replaceUsersRoute below
//   - the offline service worker: vite-plugin-pwa only writes it when Vite calls
//     its closeBundle hook for the browser environment, which the environment-based
//     build here does not do. The app still works online; it just has no offline copy.

import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { Plugin } from "vite";

const USERS_ROUTE_STUB = "\0spa-users-route-stub";

/**
 * The generated route tree imports the user-management screen by path, so the
 * only way to drop it from this build without regenerating the route tree (which
 * would break the full build) is to answer that import with a placeholder.
 * The real screen and its server functions never enter the bundle.
 */
function replaceUsersRoute(): Plugin {
  return {
    name: "spa-replace-users-route",
    enforce: "pre",
    resolveId(source, importer) {
      if (!importer || !/routeTree\.gen\.ts$/.test(importer)) return null;
      if (!source.endsWith("/users")) return null;
      return USERS_ROUTE_STUB;
    },
    load(id) {
      if (id !== USERS_ROUTE_STUB) return null;
      // Built with createElement instead of JSX: a virtual module has no file
      // extension, so the React plugin would not know to parse JSX out of it.
      return [
        'import { createFileRoute } from "@tanstack/react-router";',
        'import { createElement as h } from "react";',
        "export const Route = createFileRoute(\"/_authenticated/users\")({",
        "  head: () => ({ meta: [{ title: \"المستخدمون والصلاحيات — المحاسب الذكي\" }] }),",
        "  component: () =>",
        "    h(",
        "      \"div\",",
        "      { className: \"flex min-h-[60vh] items-center justify-center p-8\" },",
        "      h(",
        "        \"div\",",
        "        { className: \"max-w-md rounded-2xl border p-8 text-center\" },",
        "        h(",
        "          \"h1\",",
        "          { className: \"font-display text-xl font-extrabold\" },",
        "          \"إدارة المستخدمين غير متاحة في هذه النسخة\",",
        "        ),",
        "        h(",
        "          \"p\",",
        "          { className: \"mt-3 text-sm opacity-80\" },",
        "          \"إنشاء الحسابات وتعيين الصلاحيات وتغيير كلمات المرور يحتاج خادمًا، وهذه نسخة ثابتة تُشغَّل من المتصفح فقط. استخدم النسخة الكاملة لإدارة المستخدمين.\",",
        "        ),",
        "      ),",
        "    ),",
        "});",
      ].join("\n");
    },
  };
}

export default defineConfig({
  // Skip the deploy plugin entirely: no Nitro, no server bundle to run.
  nitro: false,
  tanstackStart: {
    // One static shell for the whole app; the router takes over in the browser.
    pages: [{ path: "/" }],
    prerender: { enabled: true, autoStaticPathsDiscovery: false },
  },
  vite: {
    plugins: [replaceUsersRoute()],
    build: {
      outDir: "dist",
      emptyOutDir: true,
    },
    environments: {
      client: {
        build: {
          outDir: "dist",
        },
      },
    },
  },
});
