import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isOnline } from "@/lib/erp/connectivity";
import { emailToLogin } from "@/lib/erp/login";

/** Any signed-in user changes their own password after confirming the current one. */
export function ChangePasswordDialog({ open, onClose, email }: { open: boolean; onClose: () => void; email: string }) {
  const empty = { current: "", next: "", confirm: "" };
  const [v, setV] = useState(empty);
  const [busy, setBusy] = useState(false);
  function close() {
    setV(empty);
    onClose();
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isOnline()) return toast.error("تغيير كلمة المرور يحتاج اتصالاً بالإنترنت");
    if (v.next.length < 6) return toast.error("كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل");
    if (v.next !== v.confirm) return toast.error("تأكيد كلمة المرور غير مطابق");
    if (v.next === v.current) return toast.error("اختر كلمة مرور مختلفة عن الحالية");
    setBusy(true);
    try {
      const check = await supabase.auth.signInWithPassword({ email, password: v.current });
      if (check.error) throw new Error("كلمة المرور الحالية غير صحيحة");
      const { error } = await supabase.auth.updateUser({ password: v.next });
      if (error) throw new Error(/weak|pwned|short/i.test(error.message) ? "كلمة المرور ضعيفة أو مكشوفة سابقاً — اختر كلمة أقوى" : error.message);
      toast.success("تم تغيير كلمة المرور. استخدمها في الدخول القادم.");
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تغيير كلمة المرور");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent dir="rtl" className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-right">تغيير كلمة المرور</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          اسم الدخول: <b dir="ltr">{emailToLogin(email)}</b>
        </p>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="pw-current">كلمة المرور الحالية</Label>
            <PasswordInput id="pw-current" required dir="ltr" autoComplete="current-password" value={v.current} onChange={(e) => setV({ ...v, current: e.target.value })} className="h-10" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw-next">كلمة المرور الجديدة</Label>
            <PasswordInput id="pw-next" required dir="ltr" minLength={6} autoComplete="new-password" value={v.next} onChange={(e) => setV({ ...v, next: e.target.value })} className="h-10" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw-confirm">تأكيد كلمة المرور الجديدة</Label>
            <PasswordInput id="pw-confirm" required dir="ltr" minLength={6} autoComplete="new-password" value={v.confirm} onChange={(e) => setV({ ...v, confirm: e.target.value })} className="h-10" />
          </div>
          <DialogFooter className="gap-2 sm:justify-start">
            <Button type="submit" disabled={busy}>{busy ? "جارٍ الحفظ…" : "حفظ كلمة المرور"}</Button>
            <Button type="button" variant="outline" onClick={close}>إلغاء</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
