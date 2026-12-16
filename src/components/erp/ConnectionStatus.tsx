import { useEffect, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CloudUpload, RefreshCw, Trash2, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { onConnectivityChange, useOnline } from "@/lib/erp/connectivity";
import { errorMessage, runOp } from "@/lib/erp/db";
import { describeOp, discardItem, flushOutbox, loadOutbox, OUTBOX_KEY, retryItem, subscribeOutbox, type OutboxItem } from "@/lib/erp/outbox";

let snapshotRaw = "";
let snapshot: OutboxItem[] = [];
function readOutbox(): OutboxItem[] {
  const raw = typeof window !== "undefined" ? (window.localStorage.getItem(OUTBOX_KEY) ?? "[]") : "[]";
  if (raw !== snapshotRaw) {
    snapshotRaw = raw;
    snapshot = loadOutbox();
  }
  return snapshot;
}
const EMPTY: OutboxItem[] = [];

export function useOutbox(userId: string | null | undefined): OutboxItem[] {
  const all = useSyncExternalStore(subscribeOutbox, readOutbox, () => EMPTY);
  return userId ? all.filter((x) => x.userId === userId) : EMPTY;
}

/**
 * Connection strip + offline outbox sync. Shows nothing while online with no
 * waiting operations. `userId` enables replay (only inside the signed-in app).
 */
export function ConnectionStatus({ userId }: { userId?: string | null }) {
  const online = useOnline();
  const items = useOutbox(userId);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const pending = items.filter((x) => x.status === "pending").length;
  const failed = items.filter((x) => x.status === "failed").length;

  // No connectivity toasts: work continues normally offline and syncs silently.
  useEffect(() => onConnectivityChange(() => undefined), []);

  async function sync() {
    if (!userId || !online) return;
    setSyncing(true);
    try {
      const r = await flushOutbox(userId, async (op) => void (await runOp(op)), errorMessage);
      if (r.sent || r.failed) {
        // Drop reads that started before the replay finished, then reload everything shown.
        await qc.cancelQueries();
        await qc.invalidateQueries();
      }
      if (r.failed) toast.error(`${r.failed} عملية لم يقبلها النظام — راجعها من شريط الحالة`);
    } finally {
      setSyncing(false);
    }
  }

  // Replay waiting operations whenever we are online (on open, on reconnect, and every 30s as a fallback).
  useEffect(() => {
    if (!userId || !online || pending === 0) return;
    void sync();
    const t = setInterval(() => void sync(), 30_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, online, pending]);

  if (pending === 0 && failed === 0) return null;

  let tone = "bg-muted text-muted-foreground";
  let icon = <CloudUpload className="size-4 shrink-0" />;
  let text = syncing ? `جارٍ المزامنة…` : `${pending} عملية بانتظار المزامنة`;
  if (!online) {
    icon = <WifiOff className="size-4 shrink-0" />;
    text = `محفوظ على الجهاز — ستتم المزامنة تلقائياً`;
  } else if (failed > 0 && pending === 0) {
    tone = "bg-destructive-soft text-destructive";
    icon = <AlertTriangle className="size-4 shrink-0" />;
    text = `${failed} عملية لم يقبلها النظام — اضغط للمراجعة`;
  }

  return (
    <>
      <div role="status" aria-live="polite" className={`no-print flex items-center gap-2 px-3 py-1 text-[11px] font-medium sm:px-5 ${tone}`}>
        {icon}
        <span className="min-w-0 flex-1 leading-5">{text}</span>
        {userId && items.length > 0 && (
          <button type="button" onClick={() => setOpen(true)} className="shrink-0 rounded-md border border-current/30 px-2 py-0.5 underline-offset-2 hover:underline">
            {pending > 0 && <span className="num">{pending} بانتظار الإرسال</span>}
            {pending > 0 && failed > 0 && " · "}
            {failed > 0 && <span className="num">{failed} مرفوضة</span>}
          </button>
        )}
      </div>
      {userId && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent dir="rtl" className="max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>العمليات المحفوظة على هذا الجهاز</DialogTitle>
              <DialogDescription>
                تُرسل العمليات تلقائياً بالترتيب عند توفر الإنترنت. العملية المرفوضة تبقى هنا حتى تعيد المحاولة أو تحذفها.
              </DialogDescription>
            </DialogHeader>
            <ul className="divide-y rounded-lg border">
              {items.map((it) => (
                <li key={it.id} className="flex items-start gap-2 p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{describeOp(it.op)}</div>
                    <div className="num text-xs text-muted-foreground">{new Date(it.createdAt).toLocaleString("ar-EG")}</div>
                    {it.status === "failed" ? (
                      <div className="mt-1 text-xs text-destructive">{it.error}</div>
                    ) : (
                      <div className="mt-1 text-xs text-info">بانتظار الإرسال</div>
                    )}
                  </div>
                  {it.status === "failed" && (
                    <div className="flex shrink-0 gap-1">
                      <Button size="sm" variant="outline" onClick={() => retryItem(it.id)} aria-label="إعادة المحاولة">
                        <RefreshCw /> إعادة
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        aria-label="حذف العملية"
                        onClick={() => {
                          if (window.confirm("حذف هذه العملية نهائياً من الجهاز؟ لن تُرسل للنظام.")) discardItem(it.id);
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {online && pending > 0 && (
              <Button onClick={() => void sync()} disabled={syncing}>
                <RefreshCw className={syncing ? "animate-spin" : ""} /> إرسال الآن
              </Button>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
