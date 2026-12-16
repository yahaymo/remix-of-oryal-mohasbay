import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { isRecoveryRedirect } from "@/lib/erp/recovery";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "تعيين كلمة مرور جديدة — المحاسب الذكي" },
      { name: "description", content: "عيّن كلمة مرور جديدة لحسابك في المحاسب الذكي." },
      { property: "og:title", content: "تعيين كلمة مرور جديدة — المحاسب الذكي" },
      { property: "og:description", content: "عيّن كلمة مرور جديدة لحسابك في المحاسب الذكي." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    const recoveryRedirect = isRecoveryRedirect(window.location.hash);
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session && active) {
        setReady(true);
        setChecking(false);
      }
    });
    void supabase.auth.getUser().then(({ data: result }) => {
      if (!active) return;
      if (recoveryRedirect && result.user) setReady(true);
      setChecking(false);
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("تم تغيير كلمة المرور");
    navigate({ to: "/dashboard", replace: true });
  }

  return (
    <div dir="rtl" className="flex min-h-screen items-center justify-center bg-background p-5">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border bg-card p-6 shadow-[var(--shadow-card)]">
        <h1 className="text-xl font-bold">تعيين كلمة مرور جديدة</h1>
        {!checking && !ready && <p role="alert" className="text-sm text-destructive">رابط الاستعادة غير صالح أو انتهت صلاحيته. اطلب رابطاً جديداً من صفحة الدخول.</p>}
        <div className="space-y-1.5">
          <Label htmlFor="pw">كلمة المرور الجديدة</Label>
          <PasswordInput id="pw" dir="ltr" minLength={6} required disabled={!ready} value={password} onChange={(e) => setPassword(e.target.value)} className="h-11" />
        </div>
        <Button type="submit" className="h-11 w-full" disabled={busy || !ready}>
          {checking || busy ? "انتظر…" : "حفظ كلمة المرور"}
        </Button>
        {!ready && !checking && <Button type="button" variant="outline" className="w-full" onClick={() => navigate({ to: "/auth" })}>العودة لتسجيل الدخول</Button>}
      </form>
    </div>
  );
}
