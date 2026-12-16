import { useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dataFailure, type DataFailure } from "@/lib/erp/load-status";

export function DataLoadNotice() {
  const client = useQueryClient();
  const cache = client.getQueryCache();
  const status = useSyncExternalStore(
    (notify) => cache.subscribe(notify),
    (): DataFailure => {
      let failure: DataFailure = null;
      for (const query of cache.getAll()) {
        if (query.getObserversCount() === 0 || query.queryKey[0] !== "rows") continue;
        const next = dataFailure(query.state.error);
        if (next === "missing") return next;
        if (next) failure = next;
      }
      return failure;
    },
    () => null,
  );
  if (!status) return null;
  return (
    <div role="alert" className="mb-4 flex items-start gap-3 rounded-lg border border-warning/40 bg-warning-soft p-3 text-warning">
      <AlertTriangle className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1 text-sm leading-6">
        <p className="font-bold">تعذّر تحميل بعض البيانات</p>
        <p>{status === "missing"
          ? "وظائف الحسابات والتقارير لم تُستعد بالكامل في هذه النسخة. لا تعتمد الأرصدة أو المخزون الظاهر حتى اكتمال الإصلاح."
          : "البيانات الظاهرة قد تكون غير مكتملة. تحقق من الاتصال ثم أعد المحاولة."}</p>
      </div>
      <Button variant="ghost" size="icon" aria-label="إعادة تحميل البيانات" title="إعادة تحميل البيانات" onClick={() => client.invalidateQueries()}>
        <RefreshCw className="size-4" />
      </Button>
    </div>
  );
}