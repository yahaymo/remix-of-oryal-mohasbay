import { copyFileSync, existsSync, rmSync } from "node:fs";

// The single-page-app build has no server to deploy, so drop the server
// environment's output that Vite still writes next to the browser files.
rmSync("dist/server", { recursive: true, force: true });
rmSync("dist/.lovable", { recursive: true, force: true });

// Static hosts that have no rewrite rule (GitHub Pages, Netlify, Cloudflare
// Pages) answer an unknown path with 404.html. Making it a copy of the app
// shell lets a deep link like /dashboard boot the router in the browser.
if (existsSync("dist/index.html")) {
  copyFileSync("dist/index.html", "dist/404.html");
}

console.log("spa build finished: dist/ now holds index.html, 404.html, assets/ and the service worker");
