import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { loginToEmail, emailToLogin } from "@/lib/erp/login";
import { loadSavedLogins, rememberLogin, forgetLogin, type SavedLogin } from "@/lib/erp/saved-logins";
import workshop from "@/assets/workshop.jpg";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — المحاسب الذكي" },
      { name: "description", content: "سجّل الدخول إلى نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "تسجيل الدخول — المحاسب الذكي" },
      { property: "og:description", content: "سجّل الدخول إلى نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function authError(msg: string): string {
  if (/Invalid login credentials/i.test(msg)) return "البريد الإلكتروني أو كلمة المرور غير صحيحة";
  if (/Email not confirmed/i.test(msg)) return "لم يتم تأكيد البريد الإلكتروني بعد. افتح رسالة التأكيد في بريدك.";
  if (/already registered|already been registered/i.test(msg)) return "هذا البريد مسجل مسبقاً. سجّل الدخول بدلاً من ذلك.";
  if (/Password should be at least/i.test(msg)) return "كلمة المرور قصيرة جداً (6 أحرف على الأقل)";
  if (/weak|pwned|leaked/i.test(msg)) return "كلمة المرور ضعيفة أو مسرّبة. اختر كلمة مرور أقوى.";
  if (/rate limit/i.test(msg)) return "محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.";
  return msg;
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedLogin[]>([]);
  const [picked, setPicked] = useState<SavedLogin | null>(null);
  useEffect(() => setSaved(loadSavedLogins()), []);

  useEffect(() => {
    let active = true;
    async function verifyUser() {
      const { data } = await supabase.auth.getUser();
      const u = data.user;
      if (active && u) {
        rememberLogin({ login: emailToLogin(u.email), name: String(u.user_metadata?.full_name || emailToLogin(u.email)) });
        navigate({ to: "/dashboard", replace: true });
      }
    }
    void verifyUser();
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      // Auth callbacks run under a lock; validate outside the callback.
      if (session) window.setTimeout(() => { if (active) void verifyUser(); }, 0);
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: loginToEmail(email), password });
        if (error) throw error;
      } else if (mode === "signup") {
        if (!fullName.trim()) throw new Error("اكتب اسمك الكامل");
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: fullName.trim() } },
        });
        if (error) throw error;
        if (!data.session) setNotice("تم إنشاء الحساب. افتح رسالة التأكيد المرسلة إلى بريدك ثم سجّل الدخول.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setNotice("أرسلنا رابط إعادة تعيين كلمة المرور إلى بريدك.");
      }
    } catch (err) {
      toast.error(authError(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (result.error) toast.error("تعذّر تسجيل الدخول عبر Google");
  }

  return (
    <div dir="rtl" className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <img src={workshop} alt="ورشة تصنيع الأثاث" className="absolute inset-0 size-full object-cover" />
        <div className="ledger-hero absolute inset-0 opacity-80" />
        <div className="relative flex h-full flex-col justify-end p-12">
          <div className="gold-bar mb-6 h-1 w-16 rounded-full" />
          <h2 className="font-display text-4xl font-extrabold leading-tight">
            المصنع كله
            <br />
            في دفتر واحد.
          </h2>
          <p className="mt-4 max-w-md text-base leading-8 opacity-85">
            المبيعات والمشتريات والصناديق والإنتاج وأجور العمال — أرصدة دقيقة تُحسب تلقائياً من كل عملية.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3">
            <div className="gold-bar grid size-12 place-items-center rounded-2xl font-display text-xl font-extrabold text-gold-foreground">
              م
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold">المحاسب الذكي</h1>
              <p className="text-sm text-muted-foreground">نظام إدارة المصنع والحسابات</p>
            </div>
          </div>

          <h2 className="mb-1 text-xl font-bold">
            {mode === "signin" ? "تسجيل الدخول" : mode === "signup" ? "إنشاء حساب جديد" : "استعادة كلمة المرور"}
          </h2>
          <p className="mb-6 text-sm text-muted-foreground">
            {mode === "signup"
              ? "أول حساب يُنشأ يصبح مدير النظام، وبقية الحسابات تنتظر موافقة المدير."
              : mode === "forgot"
                ? "سنرسل لك رابطاً لتعيين كلمة مرور جديدة."
                : "أدخل بيانات حسابك للمتابعة."}
          </p>

          {notice && <div role="status" className="mb-4 rounded-lg bg-success-soft p-3 text-sm text-success">{notice}</div>}

          {mode === "signin" && saved.length > 0 && (
            <div className="mb-5">
              <p className="mb-2 text-sm font-semibold">اختر اسمك ثم اكتب رمزك السري</p>
              <div className="grid grid-cols-2 gap-2">
                {saved.map((s) => (
                  <button
                    key={s.login}
                    type="button"
                    onClick={() => { setPicked(s); setEmail(s.login); setPassword(""); setTimeout(() => document.getElementById("password")?.focus(), 0); }}
                    onContextMenu={(e) => { e.preventDefault(); if (confirm(`إزالة ${s.name} من هذا الجهاز؟`)) { forgetLogin(s.login); setSaved(loadSavedLogins()); } }}
                    className={`flex items-center gap-2 rounded-xl border p-3 text-right ${picked?.login === s.login ? "border-primary bg-primary/10" : "border-border"}`}
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary font-bold text-primary-foreground">{s.name.slice(0, 1)}</span>
                    <span className="truncate text-sm font-medium">{s.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="name">الاسم الكامل</Label>
                <Input id="name" className="h-11" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">{mode === "signin" ? "البريد الإلكتروني أو اسم المستخدم" : "البريد الإلكتروني"}</Label>
              <Input id="email" type={mode === "signin" ? "text" : "email"} dir="ltr" autoCapitalize="none" className="h-11" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </div>
            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">كلمة المرور</Label>
                  {mode === "signin" && (
                    <button type="button" className="text-xs text-info hover:underline" onClick={() => setMode("forgot")}>
                      نسيت كلمة المرور؟
                    </button>
                  )}
                </div>
                <PasswordInput
                  id="password"
                  dir="ltr"
                  className="h-11"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  inputMode={picked ? "numeric" : undefined}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                />
              </div>
            )}
            <Button type="submit" className="h-11 w-full text-base" disabled={busy}>
              {busy ? "انتظر…" : mode === "signin" ? "دخول" : mode === "signup" ? "إنشاء الحساب" : "إرسال الرابط"}
            </Button>
          </form>

          {mode !== "forgot" && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                <div className="h-px flex-1 bg-border" /> أو <div className="h-px flex-1 bg-border" />
              </div>
              <Button type="button" variant="outline" className="h-11 w-full" onClick={google}>
                المتابعة باستخدام Google
              </Button>
            </>
          )}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signin" ? (
              <>
                ليس لديك حساب؟{" "}
                <button className="font-semibold text-primary hover:underline" onClick={() => setMode("signup")}>
                  إنشاء حساب
                </button>
              </>
            ) : (
              <button className="font-semibold text-primary hover:underline" onClick={() => setMode("signin")}>
                العودة لتسجيل الدخول
              </button>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
