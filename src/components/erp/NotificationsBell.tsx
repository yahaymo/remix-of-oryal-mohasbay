import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Bell, BellRing, AlertTriangle, Clock, Wallet, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { db, errorMessage } from "@/lib/erp/db";
import { today } from "@/lib/erp/format";
import { ALERT_KIND_LABEL, buildAlerts, unseenCount, type AlertKind, type ErpAlert } from "@/lib/erp/alerts";
import { useMe } from "@/hooks/use-me";

const KIND_ORDER: AlertKind[] = ["activity", "late", "stock", "debt"];
const KIND_ICON = { activity: Sparkles, late: Clock, stock: AlertTriangle, debt: Wallet } as const;
const KIND_TONE: Record<AlertKind, string> = {
  activity: "text-info",
  late: "text-destructive",
  stock: "text-warning",
  debt: "text-accent-foreground",
};
const POLL = 60_000;

function useSeen(userId: string | undefined) {
  const storageKey = userId ? `erp-alerts-seen:${userId}` : "";
  const [seen, setSeen] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!storageKey) return;
    try {
      setSeen(new Set(JSON.parse(localStorage.getItem(storageKey) ?? "[]")));
    } catch {
      setSeen(new Set());
    }
  }, [storageKey]);
  const markAll = (keys: string[]) => {
    const next = new Set(keys); // keep only current alerts so storage never grows
    setSeen(next);
    if (storageKey) localStorage.setItem(storageKey, JSON.stringify([...next]));
  };
  return { seen, markAll };
}

export function NotificationsBell() {
  const { me, canRead, canDelete: management } = useMe();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { seen, markAll } = useSeen(me?.id);

  const stockOk = canRead("purchases") || canRead("production");
  const live = { refetchInterval: POLL } as const;
  const materials = useQuery({
    queryKey: ["alerts", "materials"],
    enabled: stockOk,
    ...live,
    queryFn: async () => (await db.from("v_material_stock").select("id,name,stock,min_qty,active").gt("min_qty", 0)).data ?? [],
  });
  const customers = useQuery({
    queryKey: ["alerts", "customers"],
    enabled: canRead("sales"),
    ...live,
    queryFn: async () => (await db.from("v_customer_balances").select("id,name,balance").gt("balance", 0)).data ?? [],
  });
  const salesOrders = useQuery({
    queryKey: ["alerts", "sales-orders"],
    enabled: canRead("sales"),
    ...live,
    queryFn: async () =>
      (await db.from("v_sales_invoices").select("id,code,customer_name,sale_type,status,delivery_date").neq("sale_type", "ready").in("status", ["pending", "ready"]).lt("delivery_date", today())).data ?? [],
  });
  const production = useQuery({
    queryKey: ["alerts", "production"],
    enabled: canRead("production"),
    ...live,
    queryFn: async () =>
      (await db.from("production_orders").select("id,code,status,due_date").in("status", ["planned", "in_progress"]).lt("due_date", today())).data ?? [],
  });
  const activity = useQuery({
    queryKey: ["alerts", "activity", me?.id, management],
    enabled: !!me,
    ...live,
    queryFn: async () => {
      const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
      const { data, error } = await db.rpc(management ? "manager_activity" : "recent_activity", { _since: since });
      if (error) throw error;
      return (data as Record<string, any>[]) ?? [];
    },
  });

  const alerts = useMemo(
    () =>
      buildAlerts({
        today: today(),
        materials: materials.data,
        customers: customers.data,
        salesOrders: salesOrders.data,
        productionOrders: production.data,
        activity: activity.data,
      }),
    [materials.data, customers.data, salesOrders.data, production.data, activity.data],
  );
  const count = unseenCount(alerts, seen);

  // Pop a short message when another user records something while the app is open.
  const lastActivity = useRef<number | null>(null);
  useEffect(() => { lastActivity.current = null; }, [me?.id]);
  useEffect(() => {
    if (!activity.data) return;
    const maxId = Math.max(0, ...activity.data.map((a) => Number(a.id)));
    if (lastActivity.current !== null && maxId > lastActivity.current) {
      const fresh = alerts.filter((a) => a.kind === "activity" && Number(a.key.slice(4)) > (lastActivity.current ?? 0));
      if (fresh[0]) toast.info(fresh.length > 1 ? `${fresh.length} عمليات جديدة` : fresh[0].title, { description: fresh.length > 1 ? undefined : fresh[0].detail });
    }
    lastActivity.current = maxId;
  }, [activity.data]); // eslint-disable-line react-hooks/exhaustive-deps

  function onOpenChange(v: boolean) {
    setOpen(v);
    if (!v) markAll(alerts.map((a) => a.key));
  }
  function go(a: ErpAlert) {
    onOpenChange(false);
    navigate({ to: a.to });
  }

  const Icon = count > 0 ? BellRing : Bell;
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={count ? `التنبيهات (${count} جديد)` : "التنبيهات"} title="التنبيهات">
          <Icon className={cn("size-5", count > 0 && "text-accent-foreground")} />
          {count > 0 && (
            <span className="num absolute -top-0.5 -left-0.5 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-5 text-destructive-foreground">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent dir="rtl" align="end" sideOffset={8} className="w-[min(92vw,380px)] p-0">
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <div className="font-bold">التنبيهات</div>
          {count > 0 && (
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => markAll(alerts.map((a) => a.key))}>
              تحديد الكل كمقروء
            </Button>
          )}
        </div>
        {activity.error && <p role="alert" className="px-3 py-2 text-sm text-destructive">{errorMessage(activity.error)}</p>}
        {management && <div className="border-b px-3 py-2 text-xs text-muted-foreground">آخر 500 عملية خلال 7 أيام · <Button variant="link" size="sm" onClick={() => { onOpenChange(false); navigate({ to: "/audit-log" }); }}>سجل العمليات الكامل</Button></div>}
        <div className="max-h-[65vh] overflow-y-auto">
          {alerts.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">لا توجد تنبيهات حالياً</div>
          ) : (
            KIND_ORDER.map((kind) => {
              const items = alerts.filter((a) => a.kind === kind);
              if (!items.length) return null;
              const KindIcon = KIND_ICON[kind];
              return (
                <section key={kind}>
                  <div className="sticky top-0 z-10 flex items-center gap-1.5 bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                    <KindIcon className={cn("size-3.5", KIND_TONE[kind])} />
                    {ALERT_KIND_LABEL[kind]}
                    <span className="num mr-auto">{items.length}</span>
                  </div>
                  {(management ? items : items.slice(0, 30)).map((a) => {
                    const isNew = !seen.has(a.key);
                    return (
                      <Button
                        key={a.key}
                        type="button"
                        onClick={() => go(a)}
                        variant="ghost"
                        className={cn("flex h-auto w-full items-start gap-2 whitespace-normal rounded-none border-b px-3 py-2 text-right transition-colors hover:bg-muted/60", isNew && "bg-accent/30")}
                      >
                        <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", isNew ? "bg-destructive" : "bg-transparent")} />
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-sm font-semibold">{a.title}</span>
                          <span className="block break-words text-xs text-muted-foreground">{a.detail}</span>
                        </span>
                      </Button>
                    );
                  })}
                  {!management && items.length > 30 && <div className="px-3 py-1.5 text-xs text-muted-foreground">و {items.length - 30} أخرى…</div>}
                </section>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
