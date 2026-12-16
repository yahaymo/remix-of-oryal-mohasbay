import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect, PageHeader, Panel } from "@/components/erp/kit";
import { db, errorMessage, useRpc, type Row } from "@/lib/erp/db";
import { useMe, useSettings } from "@/hooks/use-me";
import { Trash2, TriangleAlert } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { LogoPicker } from "@/components/erp/LogoPicker";
import { BackupDownload } from "@/components/erp/BackupDownload";
import { InstallProgram } from "@/components/erp/InstallProgram";
import { useOutbox } from "@/components/erp/ConnectionStatus";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "إعدادات النظام — المحاسب الذكي" },
      { name: "description", content: "إعدادات النظام ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "إعدادات النظام — المحاسب الذكي" },
      { property: "og:description", content: "إعدادات النظام ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Settings,
});

const CURRENCIES = ["ريال يمني", "ريال سعودي", "دولار أمريكي"].map((c) => ({ value: c, label: c }));

function Settings() {
  const settings = useSettings();
  const { can, isAdmin, me } = useMe();
  const pending = useOutbox(me?.id).length;
  const writable = can("admin");
  const [v, setV] = useState(settings);
  const saveSettings = useRpc<{ p: Row }>("save_program_settings");
  useEffect(() => setV(settings), [settings.company_name, settings.currency, settings.phone, settings.address, settings.invoice_note, settings.logo_data]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!v.company_name.trim()) return toast.error("اكتب اسم المنشأة");
    saveSettings.mutate({ p: { ...v, company_name: v.company_name.trim() } }, { onSuccess: () => toast.success("تم حفظ الإعدادات"), onError: (e) => toast.error(errorMessage(e)) });
  }

  return (
    <div>
      <PageHeader title="إعدادات النظام" actions={<InstallProgram />} />
      <Panel>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>اسم البرنامج / المنشأة</Label>
            <Input disabled={!writable} className="h-10" value={v.company_name} onChange={(e) => setV({ ...v, company_name: e.target.value })} />
          </div>
          <div className="space-y-1.5 sm:col-span-2"><Label>شعار البرنامج</Label><LogoPicker value={v.logo_data} onChange={(logo_data) => setV({ ...v, logo_data })} disabled={!writable} /></div>
          <div className="space-y-1.5">
            <Label>العملة الأساسية</Label>
            <NativeSelect disabled={!writable} value={v.currency} onChange={(x) => setV({ ...v, currency: x })} options={CURRENCIES} />
          </div>
          <div className="space-y-1.5">
            <Label>الهاتف</Label>
            <Input disabled={!writable} className="h-10" value={v.phone ?? ""} onChange={(e) => setV({ ...v, phone: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>العنوان</Label>
            <Input disabled={!writable} className="h-10" value={v.address ?? ""} onChange={(e) => setV({ ...v, address: e.target.value })} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>ملاحظة أسفل الفاتورة</Label>
            <Textarea disabled={!writable} rows={2} value={v.invoice_note ?? ""} onChange={(e) => setV({ ...v, invoice_note: e.target.value })} placeholder="مثال: البضاعة المباعة لا ترد بعد 7 أيام" />
          </div>
          {writable && (
            <div className="sm:col-span-2">
              <Button type="submit" disabled={saveSettings.isPending}>
                {saveSettings.isPending ? "جارٍ الحفظ…" : "حفظ الإعدادات"}
              </Button>
            </div>
          )}
        </form>
      </Panel>
      {writable && <BackupDownload name={settings.company_name} pending={pending} />}
      {isAdmin && <ResetData />}
    </div>
  );
}

function ResetData() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);

  async function reset() {
    setBusy(true);
    const { error } = await db.rpc("reset_all_data", { _confirm: word.trim() });
    setBusy(false);
    if (error) return toast.error(errorMessage(error));
    setOpen(false);
    setWord("");
    toast.success("تم تصفير البيانات — النظام جاهز لبداية جديدة");
    qc.invalidateQueries();
  }

  return (
    <Panel title="تصفير البيانات" className="mt-8">
      <div className="rounded-lg border border-destructive/40 bg-destructive-soft p-4">
        <div className="flex items-start gap-3">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div className="min-w-0 text-sm leading-7">
            <p className="font-bold text-destructive">يحذف كل البيانات المدخلة نهائياً ولا يمكن التراجع</p>
            <p className="text-muted-foreground">
              العملاء والموردون والمنتجات والمواد والعمال والصناديق وكل الفواتير والسندات والمصروفات والإنتاج والأرصدة الافتتاحية.
              يبقى: إعدادات النظام والفروع والمستخدمون وسجل العمليات. تبدأ أرقام المستندات من جديد.
            </p>
          </div>
        </div>
        <Button variant="destructive" className="mt-3" onClick={() => setOpen(true)}>
          <Trash2 /> تصفير البيانات
        </Button>
      </div>
      <AlertDialog open={open} onOpenChange={(v) => { if (!busy) { setOpen(v); setWord(""); } }}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader className="text-right sm:text-right">
            <AlertDialogTitle>تأكيد تصفير كل البيانات</AlertDialogTitle>
            <AlertDialogDescription>
              سيتم حذف كل البيانات المدخلة نهائياً. للتأكيد اكتب كلمة <b className="text-foreground">تصفير</b> في الخانة.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input aria-label="كلمة التأكيد" className="h-10" value={word} onChange={(e) => setWord(e.target.value)} placeholder="تصفير" />
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel disabled={busy}>إلغاء</AlertDialogCancel>
            <Button variant="destructive" disabled={busy || word.trim() !== "تصفير"} onClick={reset}>
              {busy ? "جارٍ التصفير…" : "تصفير نهائي"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}
