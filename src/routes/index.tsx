import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { resolveSignedIn } from "@/lib/erp/offline-auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "المحاسب الذكي — نظام إدارة المصنع والحسابات" },
      { name: "description", content: "نظام متكامل للمبيعات والمشتريات والمالية والإنتاج والعمال." },
      { property: "og:title", content: "المحاسب الذكي" },
      { property: "og:description", content: "نظام متكامل للمبيعات والمشتريات والمالية والإنتاج والعمال." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

// Entry splash: sends signed-in users to the dashboard and everyone else to sign-in.
function Index() {
  const navigate = useNavigate();
  useEffect(() => {
    resolveSignedIn().then((signedIn) => {
      navigate({ to: signedIn ? "/dashboard" : "/auth", replace: true });
    });
  }, [navigate]);
  return (
    <div dir="rtl" className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex items-center gap-3">
        <div className="gold-bar grid size-12 place-items-center rounded-2xl font-display text-xl font-extrabold text-gold-foreground">م</div>
        <div className="font-display text-xl font-extrabold">المحاسب الذكي</div>
      </div>
    </div>
  );
}
