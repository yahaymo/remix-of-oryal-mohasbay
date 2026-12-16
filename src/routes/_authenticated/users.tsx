import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, MessageCircle, ShieldCheck, Trash2, UserPlus, Wand2 } from "lucide-react";
import { PasswordInput } from "@/components/ui/password-input";
import { emailToLogin } from "@/lib/erp/login";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge, NativeSelect, PageHeader, Panel, StatCard, StatGrid } from "@/components/erp/kit";
import { db, errorMessage, useRows, type Row } from "@/lib/erp/db";
import { NAV } from "@/components/erp/nav";
import { canSeePage } from "@/lib/erp/permissions";
import { ROLES, ROLE_HINTS, ROLE_LABELS, type AppRole } from "@/lib/erp/permissions";
import { createAppUser, deleteAppUser, resetUserPassword } from "@/lib/erp/users.functions";
import { fmtDateTime } from "@/lib/erp/format";
import { presenceLabel } from "@/lib/erp/presence";
import { roleRemovalBlock } from "@/lib/erp/user-admin";
import { ChangePasswordDialog } from "@/components/erp/ChangePassword";
import { useMe } from "@/hooks/use-me";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/users")({
  head: () => ({
    meta: [
      { title: "المستخدمون والصلاحيات — المحاسب الذكي" },
      { name: "description", content: "المستخدمون والصلاحيات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "المستخدمون والصلاحيات — المحاسب الذكي" },
      { property: "og:description", content: "المستخدمون والصلاحيات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Users,
});

type UserRow = Row & { roles: { id: string; role: AppRole }[]; lastSeen: string | null };

function randomPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const buf = new Uint32Array(8);
  crypto.getRandomValues(buf);
  return Array.from(buf, (x) => chars[x % chars.length]).join("");
}

function Users() {
  const { isAdmin, me } = useMe();
  const qc = useQueryClient();
  const profiles = useRows("profiles", { order: "created_at", ascending: true });
  const roles = useRows("user_roles", { order: "created_at", ascending: true });
  const blocks = useRows("user_page_blocks", { order: "created_at", ascending: true });
  const presence = useQuery({
    queryKey: ["user_presence_live"],
    queryFn: async () => {
      const { data, error } = await db.from("user_presence").select("user_id,last_seen_at");
      if (error) throw error;
      return (data ?? []) as Row[];
    },
    enabled: isAdmin,
    refetchInterval: 60_000,
  });
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [permsFor, setPermsFor] = useState<string | null>(null);
  const [pwFor, setPwFor] = useState<UserRow | null>(null);
  const [delFor, setDelFor] = useState<UserRow | null>(null);
  const [ownPw, setOwnPw] = useState(false);

  const users = useMemo(() => {
    const byUser = new Map<string, { id: string; role: AppRole }[]>();
    for (const r of roles.data ?? []) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), { id: r.id, role: r.role }]);
    const seen = new Map((presence.data ?? []).map((p) => [p.user_id as string, p.last_seen_at as string]));
    return (profiles.data ?? []).map(
      (p): UserRow => ({ ...p, roles: byUser.get(p.id) ?? [], lastSeen: p.id === me?.id ? now.toISOString() : (seen.get(p.id) ?? null) }),
    );
  }, [profiles.data, roles.data, presence.data, me?.id, now]);

  const sorted = useMemo(
    () =>
      [...users].sort((a, b) => {
        const ao = presenceLabel(a.lastSeen, now).online ? 1 : 0;
        const bo = presenceLabel(b.lastSeen, now).online ? 1 : 0;
        if (ao !== bo) return bo - ao;
        return String(b.lastSeen ?? "").localeCompare(String(a.lastSeen ?? ""));
      }),
    [users, now],
  );
  const permsUser = users.find((u) => u.id === permsFor) ?? null;

  async function toggleRole(u: UserRow, role: AppRole, on: boolean) {
    if (!me) return;
    if (!on) {
      const block = roleRemovalBlock(me.id, u.id, role);
      if (block) return toast.error(block);
    }
    setBusy(true);
    const existing = u.roles.find((r) => r.role === role);
    const { error } = on
      ? await db.from("user_roles").insert({ user_id: u.id, role })
      : await db.from("user_roles").delete().eq("id", existing?.id ?? "");
    setBusy(false);
    if (error) return toast.error(error.code === "23505" ? "المستخدم لديه هذا الدور مسبقاً" : errorMessage(error));
    toast.success(on ? `تم منح دور «${ROLE_LABELS[role]}»` : `تم سحب دور «${ROLE_LABELS[role]}»`);
    await qc.invalidateQueries();
  }

  async function togglePage(userId: string, path: string, hide: boolean) {
    setBusy(true);
    const { error } = hide
      ? await db.from("user_page_blocks").insert({ user_id: userId, path })
      : await db.from("user_page_blocks").delete().eq("user_id", userId).eq("path", path);
    setBusy(false);
    if (error) return toast.error(errorMessage(error));
    await qc.invalidateQueries();
  }

  async function showAllPages(userId: string) {
    setBusy(true);
    const { error } = await db.from("user_page_blocks").delete().eq("user_id", userId);
    setBusy(false);
    if (error) return toast.error(errorMessage(error));
    toast.success("أصبحت كل الشاشات المسموحة لدوره ظاهرة");
    await qc.invalidateQueries();
  }

  async function removeUser(u: UserRow) {
    setBusy(true);
    try {
      await deleteAppUser({ data: { userId: u.id } });
      toast.success(`تم حذف المستخدم «${u.full_name || emailToLogin(u.email)}»`);
      setDelFor(null);
      await qc.invalidateQueries();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر حذف المستخدم");
    } finally {
      setBusy(false);
    }
  }

  if (!isAdmin) {
    return (
      <div>
        <PageHeader title="المستخدمون والصلاحيات" />
        <Panel>
          <p className="py-6 text-center text-sm text-muted-foreground">هذه الشاشة متاحة لمدير النظام فقط.</p>
          {me && (
            <div className="text-center">
              <Button variant="outline" onClick={() => setOwnPw(true)}>
                <KeyRound /> تغيير كلمة مروري
              </Button>
            </div>
          )}
        </Panel>
        {me && <ChangePasswordDialog open={ownPw} onClose={() => setOwnPw(false)} email={me.email} />}
      </div>
    );
  }

  const pending = users.filter((u) => u.roles.length === 0);
  const onlineCount = users.filter((u) => presenceLabel(u.lastSeen, now).online).length;
  const blockCount = (id: string) => (blocks.data ?? []).filter((b) => b.user_id === id).length;

  return (
    <div>
      <PageHeader
        title="المستخدمون والصلاحيات"
        subtitle="من متصل الآن، وما يستطيع كل موظف فعله — الصلاحيات مفروضة في قاعدة البيانات وليست مجرد إخفاء للأزرار"
        actions={
          <Button variant="gold" onClick={() => setAdding(true)}>
            <UserPlus /> إضافة مستخدم
          </Button>
        }
      />
      <StatGrid cols={4}>
        <StatCard label="المستخدمون" value={users.length} />
        <StatCard label="متصل الآن" tone="success" value={onlineCount} />
        <StatCard label="بانتظار الموافقة" tone="warning" value={pending.length} />
        <StatCard label="مديرو النظام" tone="gold" value={users.filter((u) => u.roles.some((r) => r.role === "admin")).length} />
      </StatGrid>

      <div className="space-y-2">
        {sorted.map((u) => {
          const self = u.id === me?.id;
          const pres = presenceLabel(u.lastSeen, now);
          const hidden = blockCount(u.id);
          return (
            <div key={u.id} className="rounded-xl border bg-card p-3 shadow-[var(--shadow-card)] sm:p-4">
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  <div className="grid size-11 place-items-center rounded-full bg-primary text-base font-bold text-primary-foreground">
                    {(u.full_name || u.email || "؟").slice(0, 1)}
                  </div>
                  <span
                    aria-hidden
                    className={cn("absolute -bottom-0.5 -left-0.5 size-3.5 rounded-full border-2 border-card", pres.online ? "bg-success" : "bg-muted-foreground/40")}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-bold">{u.full_name || "—"}</span>
                    {self && <span className="text-xs text-muted-foreground">(أنت)</span>}
                    <Badge tone={pres.online ? "success" : "default"}>{pres.label}</Badge>
                  </div>
                  <div className="text-sm text-muted-foreground" dir="ltr" style={{ textAlign: "right" }}>
                    {emailToLogin(u.email)}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {u.roles.length === 0 ? (
                      <Badge tone="warning">بانتظار منح صلاحية</Badge>
                    ) : (
                      u.roles.map((r) => (
                        <Badge key={r.id} tone={r.role === "admin" ? "gold" : "info"}>
                          {ROLE_LABELS[r.role]}
                        </Badge>
                      ))
                    )}
                    {hidden > 0 && <Badge>{hidden} شاشة مخفية</Badge>}
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">أضيف: {fmtDateTime(u.created_at)}</div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant={u.roles.length === 0 ? "gold" : "soft"} onClick={() => setPermsFor(u.id)}>
                  <ShieldCheck /> {u.roles.length === 0 ? "منح صلاحية" : "الصلاحيات"}
                </Button>
                {self ? (
                  <Button variant="outline" onClick={() => setOwnPw(true)}>
                    <KeyRound /> تغيير كلمة مروري
                  </Button>
                ) : (
                  <>
                    <Button variant="outline" onClick={() => setPwFor(u)}>
                      <KeyRound /> كلمة مرور جديدة
                    </Button>
                    <Button variant="dangerSoft" onClick={() => setDelFor(u)}>
                      <Trash2 /> حذف
                    </Button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!permsUser} onOpenChange={(o) => !o && setPermsFor(null)}>
        <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-right">صلاحيات {permsUser?.full_name || ""}</DialogTitle>
          </DialogHeader>
          {permsUser && (
            <div className="space-y-4">
              <section>
                <div className="mb-1 font-bold">1. الدور — ماذا يستطيع أن يفعل</div>
                <p className="mb-2 text-xs text-muted-foreground">يحدد البيانات التي يقرؤها ويعدّلها. يمكن الجمع بين أكثر من دور. الحذف لمدير النظام والمدير العام فقط.</p>
                <div className="space-y-1.5">
                  {ROLES.map((r) => {
                    const on = permsUser.roles.some((x) => x.role === r);
                    const locked = !!on && !!me && !!roleRemovalBlock(me.id, permsUser.id, r);
                    return (
                      <label
                        key={r}
                        className={cn("flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border p-2.5 text-sm", on && "border-primary bg-secondary/60", locked && "opacity-70")}
                      >
                        <input type="checkbox" className="mt-0.5 size-5" checked={on} disabled={busy || locked} onChange={(e) => void toggleRole(permsUser, r, e.target.checked)} />
                        <span>
                          <b>{ROLE_LABELS[r]}</b>
                          <span className="block text-xs text-muted-foreground">{ROLE_HINTS[r]}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>
              <section>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-bold">2. الشاشات — ماذا يرى في القائمة</span>
                  {blockCount(permsUser.id) > 0 && (
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void showAllPages(permsUser.id)}>
                      إظهار الكل
                    </Button>
                  )}
                </div>
                {permsUser.id === me?.id ? (
                  <p className="text-xs text-muted-foreground">لا يمكنك إخفاء شاشات عن نفسك.</p>
                ) : permsUser.roles.length === 0 ? (
                  <p className="text-xs text-muted-foreground">امنحه دوراً أولاً لتظهر شاشاته.</p>
                ) : (
                  <>
                    <p className="mb-1 text-xs text-muted-foreground">أزل العلامة لإخفاء شاشة عنه. تظهر هنا فقط الشاشات التي يسمح بها دوره.</p>
                    {NAV.map((g) => {
                      const items = g.items.filter((it) => canSeePage(permsUser.roles.map((r) => r.role), it.to));
                      if (!items.length) return null;
                      return (
                        <div key={g.id}>
                          <div className="mb-1 mt-2 text-sm font-semibold text-muted-foreground">{g.label}</div>
                          {items.map((it) => {
                            const isHidden = (blocks.data ?? []).some((b) => b.user_id === permsUser.id && b.path === it.to);
                            return (
                              <label key={it.to} className="flex min-h-11 items-center gap-3 border-b text-sm">
                                <input type="checkbox" className="size-5" checked={!isHidden} disabled={busy} onChange={(e) => void togglePage(permsUser.id, it.to, !e.target.checked)} />
                                {it.label}
                              </label>
                            );
                          })}
                        </div>
                      );
                    })}
                  </>
                )}
              </section>
            </div>
          )}
          <DialogFooter className="sm:justify-start">
            <Button onClick={() => setPermsFor(null)}>تم</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!delFor} onOpenChange={(o) => !o && setDelFor(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-right">حذف المستخدم «{delFor?.full_name || ""}»؟</AlertDialogTitle>
            <AlertDialogDescription className="text-right">
              لن يستطيع الدخول إلى البرنامج بعد الآن. الفواتير والحركات التي سجّلها تبقى كما هي. لا يمكن التراجع عن الحذف.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:justify-start">
            <AlertDialogAction
              disabled={busy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                if (delFor) void removeUser(delFor);
              }}
            >
              {busy ? "جارٍ الحذف…" : "نعم، احذف"}
            </AlertDialogAction>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ResetPasswordDialog user={pwFor} onClose={() => setPwFor(null)} />
      {me && <ChangePasswordDialog open={ownPw} onClose={() => setOwnPw(false)} email={me.email} />}

      <Panel title="دليل الأدوار" className="mt-4">
        <div className="grid gap-2 sm:grid-cols-2">
          {ROLES.map((r) => (
            <div key={r} className="rounded-lg bg-secondary/60 p-3 text-sm">
              <b>{ROLE_LABELS[r]}</b>
              <div className="text-muted-foreground">{ROLE_HINTS[r]}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">«متصل الآن» يعني أن البرنامج مفتوح أمامه خلال آخر 3 دقائق.</p>
      </Panel>

      <AddUserDialog open={adding} onClose={() => setAdding(false)} onDone={() => qc.invalidateQueries()} />
    </div>
  );
}

function ResetPasswordDialog({ user, onClose }: { user: UserRow | null; onClose: () => void }) {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  function close() {
    setPw("");
    setDone(null);
    onClose();
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (pw.length < 6) return toast.error("كلمة المرور يجب أن تكون 6 أحرف على الأقل");
    setBusy(true);
    try {
      await resetUserPassword({ data: { userId: user.id, password: pw } });
      toast.success("تم تعيين كلمة المرور الجديدة");
      setDone(pw);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تغيير كلمة المرور");
    } finally {
      setBusy(false);
    }
  }
  const login = user ? emailToLogin(user.email) : "";
  const text = done ? `بيانات دخولك الجديدة:\nاسم الدخول: ${login}\nكلمة المرور: ${done}` : "";
  return (
    <Dialog open={!!user} onOpenChange={(o) => !o && close()}>
      <DialogContent dir="rtl" className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-right">كلمة مرور جديدة — {user?.full_name || ""}</DialogTitle>
        </DialogHeader>
        {done ? (
          <div className="space-y-3">
            <div className="space-y-2 rounded-xl border bg-secondary/60 p-4 text-sm">
              <div>اسم الدخول: <b dir="ltr">{login}</b></div>
              <div>كلمة المرور: <b dir="ltr">{done}</b></div>
            </div>
            <p className="text-xs text-muted-foreground">سلّمها للموظف، ويستطيع تغييرها بنفسه من القائمة بعد الدخول.</p>
            <DialogFooter className="gap-2 sm:justify-start">
              <Button onClick={() => navigator.clipboard.writeText(text).then(() => toast.success("تم النسخ"))}>
                <Copy /> نسخ
              </Button>
              <Button variant="soft" asChild>
                <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
                  <MessageCircle /> واتساب
                </a>
              </Button>
              <Button variant="outline" onClick={close}>إغلاق</Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <p className="text-sm text-muted-foreground">
              لموظف نسي كلمة مروره. اسم الدخول: <b dir="ltr">{login}</b>
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="reset-pw">كلمة المرور الجديدة</Label>
              <div className="flex gap-2">
                <PasswordInput id="reset-pw" required dir="ltr" minLength={6} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className="h-10" />
                <Button type="button" variant="soft" className="h-10 shrink-0" onClick={() => setPw(randomPassword())} title="اقتراح كلمة مرور">
                  <Wand2 /> اقتراح
                </Button>
              </div>
            </div>
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" disabled={busy}>{busy ? "جارٍ الحفظ…" : "حفظ"}</Button>
              <Button type="button" variant="outline" onClick={close}>إلغاء</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function AddUserDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const empty = { fullName: "", email: "", password: "", role: "sales" as AppRole };
  const [v, setV] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<typeof empty | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createAppUser({ data: v });
      toast.success("تم إنشاء المستخدم ويمكنه الدخول مباشرة");
      setDone({ ...v, email: emailToLogin(v.email.trim().toLowerCase()) });
      setV(empty);
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر إنشاء المستخدم");
    } finally {
      setBusy(false);
    }
  }
  function close() {
    setDone(null);
    onClose();
  }
  const text = done
    ? `بيانات دخولك إلى المحاسب الذكي:\nالرابط: ${typeof window !== "undefined" ? window.location.origin : ""}/auth\nاسم الدخول: ${done.email}\nكلمة المرور: ${done.password}\nالصلاحية: ${ROLE_LABELS[done.role]}`
    : "";
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent dir="rtl" className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-right">{done ? "تم إنشاء الحساب — سلّم البيانات للموظف" : "إضافة مستخدم جديد"}</DialogTitle>
        </DialogHeader>
        {done ? (
          <div className="space-y-3">
            <div className="space-y-2 rounded-xl border bg-secondary/60 p-4 text-sm">
              <div>الاسم: <b>{done.fullName}</b></div>
              <div>اسم الدخول: <b dir="ltr">{done.email}</b></div>
              <div>كلمة المرور: <b dir="ltr">{done.password}</b></div>
              <div>الصلاحية: <b>{ROLE_LABELS[done.role]}</b></div>
            </div>
            <p className="text-xs text-muted-foreground">يدخل الموظف مباشرة بهذه البيانات بدون تأكيد بريد.</p>
            <DialogFooter className="gap-2 sm:justify-start">
              <Button onClick={() => navigator.clipboard.writeText(text).then(() => toast.success("تم نسخ بيانات الدخول"))}>
                <Copy /> نسخ البيانات
              </Button>
              <Button variant="soft" asChild>
                <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
                  <MessageCircle /> واتساب
                </a>
              </Button>
              <Button variant="outline" onClick={() => setDone(null)}>مستخدم آخر</Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5">
              <Label>الاسم</Label>
              <Input required value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} className="h-10" />
            </div>
            <div className="space-y-1.5">
              <Label>اسم الدخول</Label>
              <Input required dir="ltr" autoCapitalize="none" placeholder="ahmed أو 777123456 أو بريد إلكتروني" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} className="h-10" />
              <p className="text-[11px] text-muted-foreground">اسم مستخدم بالأحرف الإنجليزية أو رقم الهاتف، أو بريد إلكتروني.</p>
            </div>
            <div className="space-y-1.5">
              <Label>كلمة المرور الأولية</Label>
              <PasswordInput required dir="ltr" minLength={6} value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} className="h-10" />
            </div>
            <div className="space-y-1.5">
              <Label>الدور</Label>
              <NativeSelect value={v.role} onChange={(x) => setV({ ...v, role: x as AppRole })} options={ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))} />
            </div>
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" disabled={busy}>{busy ? "جارٍ الإنشاء…" : "إنشاء المستخدم"}</Button>
              <Button type="button" variant="outline" onClick={close}>إلغاء</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
