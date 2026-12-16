import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Panel } from "./kit";
import { db, errorMessage } from "@/lib/erp/db";
import { useOnline } from "@/lib/erp/connectivity";
import { backupFilename, isBusinessBackup } from "@/lib/erp/backup";

export function BackupDownload({ name, pending }: { name: string; pending: number }) {
  const [busy, setBusy] = useState(false);
  const online = useOnline();
  async function download() {
    setBusy(true);
    try {
      const { data, error } = await db.rpc("download_business_backup");
      if (error) throw error;
      if (!isBusinessBackup(data)) throw new Error("تعذّر تجهيز النسخة الاحتياطية");
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a"); link.href = url; link.download = backupFilename(name, new Date()); link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("تم تنزيل النسخة الاحتياطية");
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  }
  return <Panel title="النسخ الاحتياطية" className="mt-6">
    <Button disabled={busy || !online || pending > 0} onClick={() => void download()}><Download />{busy ? "جارٍ تجهيز النسخة…" : "تنزيل نسخة احتياطية"}</Button>
    <p className="mt-3 text-sm text-muted-foreground">نسخة من البيانات والإعدادات وسجل العمليات؛ لا تشمل كلمات المرور أو ملفات صور الأصناف، ولا تتضمن استعادة تلقائية.</p>
    {pending > 0 && <p role="status" className="mt-2 text-sm text-warning">أرسل العمليات المحفوظة على الجهاز أولاً حتى تدخل ضمن النسخة.</p>}
    {!online && <p className="mt-2 text-sm text-warning">تنزيل نسخة حديثة يتطلب اتصالاً بالإنترنت.</p>}
  </Panel>;
}