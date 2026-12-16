import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Play, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge, NativeSelect, PageHeader, Panel, SearchBox, Toolbar } from "@/components/erp/kit";
import { CompleteOrderDialog, ProductionOrderDialog, StageBalanceCards } from "@/components/erp/ProductionOrderForm";
import { errorMessage, useLookup, useRows, useSaveRow, type Row } from "@/lib/erp/db";
import { departmentStages, nextOrderStage, normalizeStage, prevOrderStage, type Department } from "@/lib/erp/stages";
import { fmtDate, qty } from "@/lib/erp/format";
import { baseLabel } from "@/lib/erp/production";
import { useMe } from "@/hooks/use-me";

export const Route = createFileRoute("/_authenticated/production/board")({
  head: () => ({
    meta: [
      { title: "لوحة مراحل التصنيع — المحاسب الذكي" },
      { name: "description", content: "متابعة أوامر النجارة والصنفرة وأوامر الدهان والتشطيب حسب المرحلة، مع أرصدة قيد النجارة والجاهز للدهان والتام باللون." },
      { property: "og:title", content: "لوحة مراحل التصنيع — المحاسب الذكي" },
      { property: "og:description", content: "متابعة أوامر النجارة والصنفرة وأوامر الدهان والتشطيب حسب المرحلة، مع أرصدة قيد النجارة والجاهز للدهان والتام باللون." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Board,
});

const WAITING = "__waiting";

function Board() {
  const orders = useRows("production_orders", { order: "date" });
  const products = useRows("products", { select: "id,name,model,kind", order: "name", ascending: true }).data ?? [];
  const productMap = new Map(products.map((p) => [p.id, p]));
  const options = useRows("product_options", { order: "name", ascending: true }).data ?? [];
  const branches = useLookup("branches");
  const save = useSaveRow("production_orders");
  const { can } = useMe();
  const canWrite = can("production");
  const [department, setDepartment] = useState<Department>("carpentry");
  const [branch, setBranch] = useState("");
  const [search, setSearch] = useState("");
  const [model, setModel] = useState("");
  const [color, setColor] = useState("");
  const [creating, setCreating] = useState(false);
  const [completing, setCompleting] = useState<Row | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const painting = department === "painting";

  const open = (orders.data ?? []).filter((o) => {
    const p = productMap.get(o.product_id);
    return (
      o.department === department &&
      (o.status === "planned" || o.status === "in_progress") &&
      (!branch || o.branch_id === branch) &&
      (!model || p?.model === model) &&
      (!color || o.color === color) &&
      (!search.trim() || String(p?.name ?? "").includes(search.trim()) || String(o.code ?? "").includes(search.trim()))
    );
  });
  const stageList = departmentStages(department);
  const columns = [{ key: WAITING, label: "الانتظار" }, ...stageList.map((s) => ({ key: s, label: s }))];
  const colOf = (o: Row) => {
    const s = normalizeStage(o.stage);
    return o.status === "planned" || !s || !stageList.includes(s) ? WAITING : s;
  };

  function move(o: Row, values: Row, msg: string) {
    save.mutate({ id: o.id, ...values }, { onSuccess: () => toast.success(msg), onError: (e) => toast.error(errorMessage(e)) });
  }

  return (
    <div className="min-w-0">
      <PageHeader
        title="لوحة مراحل التصنيع"
        subtitle="قسم النجارة والصنفرة ← رصيد جاهز للدهان ← قسم الدهان والتشطيب ← منتج تام باللون"
        actions={
          canWrite ? (
            <Button variant="gold" onClick={() => setCreating(true)}>
              <Plus /> {painting ? "أمر دهان جديد" : "أمر نجارة جديد"}
            </Button>
          ) : undefined
        }
      />
      <StageBalanceCards branch={branch} />
      <Tabs value={department} onValueChange={(v) => setDepartment(v as Department)} dir="rtl" className="mb-3">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="carpentry">قسم النجارة والصنفرة</TabsTrigger>
          <TabsTrigger value="painting">قسم الدهان والتشطيب</TabsTrigger>
        </TabsList>
      </Tabs>
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} placeholder="ابحث باسم الصنف أو رقم الأمر" />
        <NativeSelect className="w-auto" value={branch} onChange={setBranch} placeholder="كل الفروع" options={[...branches].map(([value, label]) => ({ value, label }))} aria-label="الفرع" />
        <NativeSelect className="w-auto" value={model} onChange={setModel} placeholder="كل الموديلات" options={options.filter((o) => o.kind === "model").map((o) => ({ value: o.name, label: o.name }))} aria-label="الموديل" />
        {painting && <NativeSelect className="w-auto" value={color} onChange={setColor} placeholder="كل الألوان" options={options.filter((o) => o.kind === "color").map((o) => ({ value: o.name, label: o.name }))} aria-label="اللون" />}
      </Toolbar>
      {orders.isLoading ? (
        <Panel><p className="py-6 text-center text-sm text-muted-foreground">جارٍ التحميل…</p></Panel>
      ) : (
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4">
          {columns.map((c) => {
            const items = open.filter((o) => colOf(o) === c.key);
            return (
              <section key={c.key} className="w-[78vw] max-w-[300px] shrink-0 snap-start rounded-xl border bg-secondary/40 p-2 sm:w-72">
                <header className="mb-2 flex items-center justify-between px-1">
                  <h2 className="font-bold">{c.label}</h2>
                  <span className="rounded-full bg-card px-2 py-0.5 text-xs font-semibold">{items.length}</span>
                </header>
                <div className="space-y-2">
                  {items.length === 0 && <p className="py-4 text-center text-xs text-muted-foreground">لا توجد أوامر</p>}
                  {items.map((o) => {
                    const p = productMap.get(o.product_id);
                    const next = nextOrderStage(c.key === WAITING ? null : o.stage, o.department, o.production_path, p?.kind);
                    const prev = c.key === WAITING ? null : prevOrderStage(o.stage, o.department, o.production_path, p?.kind);
                    const late = o.due_date && o.due_date < today;
                    const finishLabel = painting ? "اعتماد اكتمال التشطيب" : p?.kind === "semi" ? "اعتماد الاكتمال" : "اعتماد إتمام الصنفرة";
                    return (
                      <article key={o.id} className="rounded-lg border bg-card p-3 shadow-[var(--shadow-card)]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-muted-foreground" dir="ltr">{o.code}</span>
                          {o.due_date && <span className={late ? "text-xs font-bold text-destructive" : "text-xs text-muted-foreground"}>{late ? "متأخر " : ""}{fmtDate(o.due_date)}</span>}
                        </div>
                        <div className="mt-1 font-bold">{baseLabel(p)}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          {painting ? <Badge tone="gold">{o.color}</Badge> : <span>{p?.kind === "semi" ? "قطعة نصف مصنعة" : o.production_path === "assembly" ? "تجميع من قطع" : "نجارة من المواد"}</span>}
                        </div>
                        <div className="text-sm text-muted-foreground">الكمية: <b className="num text-foreground">{qty(o.qty)}</b>{o.branch_id ? ` · ${branches.get(o.branch_id) ?? ""}` : ""}</div>
                        {canWrite && (
                          <div className="mt-3 flex gap-1.5">
                            {prev && (
                              <Button size="icon" variant="outline" className="size-10 shrink-0" aria-label="إرجاع للمرحلة السابقة" disabled={save.isPending} onClick={() => move(o, { stage: prev }, `أُعيد الأمر إلى ${prev}`)}>
                                <ArrowRight />
                              </Button>
                            )}
                            {next ? (
                              <Button className="h-10 flex-1" disabled={save.isPending} onClick={() => move(o, { stage: next, status: "in_progress" }, `انتقل الأمر إلى ${next}`)}>
                                {c.key === WAITING ? <><Play /> بدء: {next}</> : <>{next} <ArrowLeft /></>}
                              </Button>
                            ) : (
                              <Button variant="gold" className="h-10 flex-1" onClick={() => setCompleting(o)}>
                                <CheckCircle2 /> {finishLabel}
                              </Button>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        الأوامر المكتملة والملغاة تظهر في <Link to="/production/orders" className="text-info hover:underline">أوامر الإنتاج</Link>، والتكاليف في <Link to="/reports/production" className="text-info hover:underline">تقارير الإنتاج</Link>.
      </p>
      {creating && <ProductionOrderDialog department={department} onClose={() => setCreating(false)} />}
      {completing && <CompleteOrderDialog order={completing} onClose={() => setCompleting(null)} />}
    </div>
  );
}
