import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { DataList, NativeSelect, PageHeader, Panel, PeriodFilter, RefFilter, StatCard, StatGrid, Toolbar, usePeriod } from "@/components/erp/kit";
import { useLookup, useRows, type Row } from "@/lib/erp/db";
import { inRange, money, qty, sum, toNum } from "@/lib/erp/format";
import { SALE_TYPES, SALE_TYPE_LABEL } from "@/lib/erp/labels";
import { RANK_DIMS, rankSales, type RankDim } from "@/lib/erp/catalog";

export const Route = createFileRoute("/_authenticated/reports/sales")({
  head: () => ({
    meta: [
      { title: "تقارير المبيعات — المحاسب الذكي" },
      { name: "description", content: "تقارير المبيعات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "تقارير المبيعات — المحاسب الذكي" },
      { property: "og:description", content: "تقارير المبيعات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SalesReports,
});

function group<T extends Row>(rows: T[], key: (r: T) => string, label: (k: string) => string) {
  const m = new Map<string, T[]>();
  for (const r of rows) m.set(key(r), [...(m.get(key(r)) ?? []), r]);
  return [...m.entries()].map(([k, rs]) => ({ id: k, label: label(k), rows: rs }));
}

function SalesReports() {
  const invoices = useRows("v_sales_invoices", { order: "date" });
  const lines = useRows("v_sales_invoice_lines", { order: "date" });
  const returns = useRows("sales_returns", { order: "date" });
  const branches = useLookup("branches");
  const period = usePeriod("month");
  const [branch, setBranch] = useState("");
  const [type, setType] = useState("");
  const [dim, setDim] = useState<RankDim>("product");
  const products = useRows("products", { select: "id,name,base_product_id,model,color", order: "code" });

  const inv = useMemo(
    () =>
      (invoices.data ?? []).filter(
        (r) => r.status !== "cancelled" && inRange(r.date, period.range) && (!branch || r.branch_id === branch) && (!type || r.sale_type === type),
      ),
    [invoices.data, period.range, branch, type],
  );
  const ids = new Set(inv.map((i) => i.id));
  const ln = (lines.data ?? []).filter((l) => ids.has(l.invoice_id));
  const rets = (returns.data ?? []).filter((r) => inRange(r.date, period.range));

  const byBranch = group(inv, (r) => r.branch_id ?? "", (k) => branches.get(k) ?? "بدون فرع").map((g) => ({
    id: g.id,
    label: g.label,
    count: g.rows.length,
    total: sum(g.rows, (r) => r.total),
    collected: sum(g.rows, (r) => toNum(r.paid) + toNum(r.receipts_amount)),
    remaining: sum(g.rows, (r) => r.remaining),
  }));
  const productMap = useMemo(() => new Map((products.data ?? []).map((p) => [p.id as string, p as Row & { id: string }])), [products.data]);
  const ranked = rankSales(ln as never[], productMap, dim);
  const soldQty = sum(ranked, (r) => r.qty);
  const dimLabel = RANK_DIMS.find((d) => d.value === dim)?.label ?? "";

  const total = sum(inv, (r) => r.total);
  const returnsAmount = sum(rets, (r) => r.amount);

  return (
    <div>
      <PageHeader title="تقارير المبيعات" subtitle="تحليل المبيعات حسب الفترة والفرع ونوع البيع والمنتج" />
      <Toolbar>
        <PeriodFilter state={period.state} onChange={period.setState} />
        <RefFilter table="branches" value={branch} onChange={setBranch} allLabel="كل الفروع" />
        <NativeSelect className="w-auto" value={type} onChange={setType} placeholder="كل أنواع البيع" options={SALE_TYPES} aria-label="نوع البيع" />
      </Toolbar>
      <StatGrid cols={4}>
        <StatCard label="إجمالي المبيعات" tone="success" value={money(total)} hint={`${inv.length} فاتورة`} />
        <StatCard label="المحصّل" tone="info" value={money(sum(inv, (r) => toNum(r.paid) + toNum(r.receipts_amount)))} />
        <StatCard label="المتبقي" tone="danger" value={money(sum(inv, (r) => r.remaining))} />
        <StatCard label="صافي بعد المرتجعات" tone="gold" value={money(total - returnsAmount)} hint={`مرتجعات ${money(returnsAmount)}`} />
      </StatGrid>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="حسب الفرع">
          <DataList
            rows={byBranch}
            exportName="المبيعات حسب الفرع"
            columns={[
              { key: "label", label: "الفرع", primary: true },
              { key: "count", label: "الفواتير" },
              { key: "total", label: "المبيعات", type: "money" },
              { key: "collected", label: "المحصّل", type: "money" },
              { key: "remaining", label: "الباقي", type: "money" },
            ]}
          />
        </Panel>
        <Panel title="الأكثر مبيعاً">
          <div className="mb-2 flex flex-wrap gap-1.5" role="tablist" aria-label="ترتيب الأكثر مبيعاً حسب">
            {RANK_DIMS.map((d) => (
              <button
                key={d.value}
                type="button"
                role="tab"
                aria-selected={dim === d.value}
                onClick={() => setDim(d.value)}
                className={
                  "min-h-9 rounded-full border px-3 text-sm font-semibold transition-colors " +
                  (dim === d.value ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary")
                }
              >
                {d.label}
              </button>
            ))}
          </div>
          <DataList
            rows={ranked.map((r, i) => ({ ...r, rank: i + 1, share: soldQty ? (r.qty / soldQty) * 100 : 0 }))}
            exportName={`الأكثر مبيعاً حسب ${dimLabel}`}
            columns={[
              { key: "label", label: dimLabel, primary: true },
              { key: "qty", label: "الكمية المباعة", type: "qty", render: (r) => <span className="num">{qty(r.qty)}</span> },
              { key: "share", label: "النسبة", render: (r) => <span className="num">{r.share.toFixed(1)}%</span>, csv: (r) => Number(r.share.toFixed(1)) },
              { key: "invoices", label: "الفواتير" },
              { key: "total", label: "القيمة", type: "money" },
            ]}
          />
        </Panel>
      </div>
      <Panel title="تفاصيل الفواتير" className="mt-4">
        <DataList
          loading={invoices.isLoading}
          rows={inv}
          exportName="تفاصيل فواتير البيع"
          columns={[
            { key: "code", label: "الفاتورة", primary: true },
            { key: "date", label: "التاريخ", type: "date" },
            { key: "customer_name", label: "العميل" },
            { key: "branch_name", label: "الفرع", hideOnMobile: true },
            { key: "sale_type", label: "النوع", render: (r) => SALE_TYPE_LABEL[r.sale_type], hideOnMobile: true },
            { key: "total", label: "الإجمالي", type: "money" },
            { key: "paid", label: "الواصل", type: "money", render: (r) => <span className="num">{money(toNum(r.paid) + toNum(r.receipts_amount))}</span> },
            { key: "remaining", label: "الباقي", type: "money" },
          ]}
        />
      </Panel>
    </div>
  );
}
