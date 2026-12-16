import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { NativeSelect, PageHeader, Panel, SearchBox, StatCard, StatGrid } from "@/components/erp/kit";
import { ProductCostingEditor } from "@/components/erp/ProductCosting";
import { useRows } from "@/lib/erp/db";
import { money, toNum } from "@/lib/erp/format";
import { useMe } from "@/hooks/use-me";

export const Route = createFileRoute("/_authenticated/production/costing")({
  head: () => ({
    meta: [
      { title: "مكونات المنتج وحساب التكلفة — المحاسب الذكي" },
      { name: "description", content: "سجّل المواد المكونة لكل منتج لحساب تكلفة الوحدة والربح تلقائياً." },
      { property: "og:title", content: "مكونات المنتج وحساب التكلفة — المحاسب الذكي" },
      { property: "og:description", content: "سجّل المواد المكونة لكل منتج لحساب تكلفة الوحدة والربح تلقائياً." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Costing,
});

function Costing() {
  const products = useRows("products", { order: "name", ascending: true }).data ?? [];
  const costs = useRows("v_product_costs", { order: "code" }).data ?? [];
  const bom = useRows("bom_lines", { select: "id,product_id" }).data ?? [];
  const assembly = useRows("assembly_lines", { select: "id,product_id" }).data ?? [];
  const assemblyCosts = useRows("v_product_assembly_costs", { order: "code" }).data ?? [];
  const assemblyCostMap = new Map(assemblyCosts.map((c) => [c.id, c]));
  const assemblyCount = new Map<string, number>();
  for (const a of assembly) assemblyCount.set(a.product_id, (assemblyCount.get(a.product_id) ?? 0) + 1);
  const { can } = useMe();
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");

  const costMap = new Map(costs.map((c) => [c.id, c]));
  const bomCount = new Map<string, number>();
  for (const b of bom) bomCount.set(b.product_id, (bomCount.get(b.product_id) ?? 0) + 1);
  const product = products.find((p) => p.id === selected);
  const withoutBom = products.filter((p) => p.active !== false && !bomCount.get(p.id) && !assemblyCount.get(p.id)).length;

  const list = useMemo(
    () => products.filter((p) => p.active !== false && (!search || String(p.name).includes(search) || String(p.code ?? "").includes(search))),
    [products, search],
  );

  return (
    <div>
      <PageHeader title="مكونات المنتج وحساب التكلفة" />

      <StatGrid cols={3}>
        <StatCard label="المنتجات" value={products.length} />
        <StatCard label="بدون مكونات" value={withoutBom} tone={withoutBom ? "warning" : "success"} />
        <StatCard label="متوسط تكلفة الوحدة" tone="gold" value={money(costs.length ? costs.reduce((a, c) => a + toNum(c.unit_cost), 0) / costs.length : 0)} />
      </StatGrid>

      <Panel title="المنتج" className="mt-4">
        <NativeSelect
          aria-label="اختر المنتج"
          value={selected}
          placeholder="اختر المنتج لتسجيل مكوناته…"
          options={products.filter((p) => p.active !== false || p.id === selected).map((p) => ({ value: p.id, label: `${p.name}${p.size ? ` — ${p.size}` : ""}` }))}
          onChange={setSelected}
        />
        {product && (
          <div className="mt-4">
            <ProductCostingEditor key={product.id + String(product.updated_at)} withDetails product={product} canEdit={can("production")} />
          </div>
        )}
      </Panel>

      <Panel title="تكلفة كل المنتجات" className="mt-4">
        <div className="mb-3">
          <SearchBox value={search} onChange={setSearch} placeholder="ابحث باسم المنتج أو الكود" />
        </div>
        <ul className="divide-y">
          {list.map((p) => {
            const c = costMap.get(p.id);
            const n = bomCount.get(p.id) ?? 0;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(p.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`flex w-full items-center justify-between gap-3 px-1 py-3 text-right transition-colors hover:bg-muted/50 ${selected === p.id ? "bg-secondary/70" : ""}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{p.name}</span>
                    <span className={`block text-xs ${n || assemblyCount.get(p.id) ? "text-muted-foreground" : "text-warning"}`}>{n ? `${n} مادة أولية` : "بدون مواد أولية"}{assemblyCount.get(p.id) ? ` · ${assemblyCount.get(p.id)} قطعة تجميع` : ""}</span>
                  </span>
                  <span className="shrink-0 text-left text-xs">
                    {n > 0 && <span className="num block text-sm font-bold">تصنيع مباشر: {money(c?.unit_cost)}</span>}
                    {!!assemblyCount.get(p.id) && <span className="num block text-sm font-bold">تجميع: {money(assemblyCostMap.get(p.id)?.unit_cost)}</span>}
                    {n > 0 && <span className={`num ${toNum(c?.unit_margin) < 0 ? "text-destructive" : "text-success"}`}>ربح التصنيع المباشر {money(c?.unit_margin)}</span>}
                  </span>
                </button>
              </li>
            );
          })}
          {list.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">لا توجد منتجات</li>}
        </ul>
      </Panel>
    </div>
  );
}
