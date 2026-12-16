import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Badge, DataList, NativeSelect, PageHeader, Panel, PeriodFilter, StatCard, StatGrid, Toolbar, usePeriod } from "@/components/erp/kit";
import { useLookup, useRows, type Row } from "@/lib/erp/db";
import { inRange, money, qty, sum, toNum } from "@/lib/erp/format";
import { ExcelSheet } from "@/components/erp/ExcelSheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PRODUCTION_STATUS_LABEL, PRODUCTION_STATUS_TONE } from "@/lib/erp/labels";
import { splitStageCosts } from "@/lib/erp/stage-costs";

export const Route = createFileRoute("/_authenticated/reports/production")({
  head: () => ({
    meta: [
      { title: "تقارير الإنتاج والتكاليف — المحاسب الذكي" },
      { name: "description", content: "تقارير الإنتاج والتكاليف ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "تقارير الإنتاج والتكاليف — المحاسب الذكي" },
      { property: "og:description", content: "تقارير الإنتاج والتكاليف ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProductionReports,
});

function ProductionReports() {
  const period = usePeriod("month");
  const orders = useRows("production_orders", { order: "date" });
  const consumption = useRows("v_consumption", { order: "date" }).data ?? [];
  const costs = useRows("v_product_costs", { order: "code" }).data ?? [];
  const products = useLookup("products");
  const productDetails = useRows("products", { order: "name", ascending: true }).data ?? [];
  const productMap = new Map(productDetails.map((p) => [p.id, p]));
  const [model, setModel] = useState("");
  const [color, setColor] = useState("");
  const [department, setDepartment] = useState("");
  const materialStock = useRows("v_material_stock", { order: "name", ascending: true });
  const productStock = useRows("v_product_stock", { order: "name", ascending: true });
  const productRows = (productStock.data ?? []).map((r) => ({ ...r, value: toNum(r.stock) * toNum(r.sale_price) }));
  const costMap = new Map(costs.map((c) => [c.id, c]));

  const rows = useMemo(() => {
    return (orders.data ?? [])
      .filter((o) => inRange(o.date, period.range))
      .filter((o) => (!model || productMap.get(o.product_id)?.model === model) && (!color || o.color === color) && (!department || o.department === department))
      .map((o): Row => {
        const c = costMap.get(o.product_id);
        const planned = toNum(o.qty) * toNum(c?.material_cost);
        const orderLines = consumption.filter((x) => x.order_id === o.id);
        const actual = sum(orderLines, (x) => x.cost);
        const stages = splitStageCosts(orderLines);
        const other = toNum(o.qty) * (toNum(c?.labor_cost) + toNum(c?.overhead_cost) + toNum(c?.other_cost));
        return { ...o, ...stages, model: productMap.get(o.product_id)?.model ?? "", planned, actual, variance: actual - planned, total_cost: actual + other, unit_actual: toNum(o.qty) ? (actual + other) / toNum(o.qty) : 0 };
      });
  }, [orders.data, consumption, costMap, period.range, model, color, department, productDetails]);

  const selectedOrders = new Set(rows.map((r) => r.id));
  const selectedConsumption = consumption.filter((c) => selectedOrders.has(c.order_id) && inRange(c.date, period.range));
  const byMaterial = [...new Set(selectedConsumption.map((c) => c.material_id))]
    .map((id) => {
      const rs = selectedConsumption.filter((c) => c.material_id === id);
      return { id, label: rs[0]?.material_name, qty: sum(rs, (r) => r.qty), cost: sum(rs, (r) => r.cost) };
    })
    .sort((a, b) => b.cost - a.cost);

  return (
    <div>
      <PageHeader title="تقارير الإنتاج والتكاليف" subtitle="مقارنة تكلفة المواد المخططة بالفعلية لكل أمر إنتاج" />
      <Tabs defaultValue="report" dir="rtl">
        <TabsList className="mb-3">
          <TabsTrigger value="report">الإنتاج والتكاليف</TabsTrigger>
          <TabsTrigger value="materials">كشف المواد</TabsTrigger>
          <TabsTrigger value="products">كشف المنتجات</TabsTrigger>
        </TabsList>
        <TabsContent value="materials">
          <ExcelSheet
            title="كشف إجمالي المواد"
            loading={materialStock.isLoading}
            rows={materialStock.data ?? []}
            columns={[
              { key: "name", label: "المادة" },
              { key: "opening_qty", label: "افتتاحي", type: "qty" },
              { key: "purchased_qty", label: "المشتريات", type: "qty" },
              { key: "returned_qty", label: "المرتجع", type: "qty" },
              { key: "consumed_usage_qty", label: "المستهلك", type: "qty" },
              { key: "stock", label: "الرصيد الحالي", type: "qty", tone: (r) => (toNum(r.stock) <= toNum(r.min_qty) ? "danger" : undefined) },
              { key: "unit_cost", label: "تكلفة الوحدة", type: "money" },
              { key: "stock_value", label: "قيمة المخزون", type: "money", total: true },
            ]}
          />
        </TabsContent>
        <TabsContent value="products">
          <ExcelSheet
            title="كشف إجمالي المنتجات"
            loading={productStock.isLoading}
            rows={productRows}
            columns={[
              { key: "name", label: "المنتج" },
              { key: "opening_qty", label: "افتتاحي", type: "qty", total: true },
              { key: "produced_qty", label: "المنتَج", type: "qty", total: true },
              { key: "sold_qty", label: "المباع", type: "qty", total: true },
              { key: "returned_qty", label: "المرتجع", type: "qty", total: true },
              { key: "stock", label: "الرصيد الحالي", type: "qty", total: true, tone: (r) => (toNum(r.stock) <= 0 ? "danger" : undefined) },
              { key: "sale_price", label: "سعر البيع", type: "money" },
              { key: "value", label: "القيمة بسعر البيع", type: "money", total: true },
            ]}
          />
        </TabsContent>
        <TabsContent value="report">
      <Toolbar>
        <PeriodFilter state={period.state} onChange={period.setState} />
        <NativeSelect aria-label="القسم" className="w-auto" value={department} onChange={setDepartment} placeholder="كل الأقسام" options={[{ value: "carpentry", label: "النجارة والصنفرة" }, { value: "painting", label: "الدهان والتشطيب" }]} />
        <NativeSelect aria-label="الموديل" className="w-auto" value={model} onChange={setModel} placeholder="كل الموديلات" options={[...new Set(productDetails.map((p) => String(p.model ?? "")).filter(Boolean))].map((v) => ({ value: v, label: v }))} />
        <NativeSelect aria-label="اللون" className="w-auto" value={color} onChange={setColor} placeholder="كل الألوان" options={[...new Set((orders.data ?? []).map((o) => String(o.color ?? "")).filter(Boolean))].map((v) => ({ value: v, label: v }))} />
      </Toolbar>
      <StatGrid cols={4}>
        <StatCard label="أوامر الإنتاج" value={rows.length} />
        <StatCard label="الكمية المكتملة" tone="success" value={qty(sum(rows.filter((r) => r.status === "completed"), (r) => r.qty))} />
        <StatCard label="تكلفة المواد الفعلية" tone="gold" value={money(sum(rows, (r) => r.actual))} />
        <StatCard label="فرق التكلفة عن المخطط" tone={sum(rows, (r) => r.variance) > 0 ? "danger" : "success"} value={money(sum(rows, (r) => r.variance))} />
      </StatGrid>
      <Panel title="أوامر الإنتاج — المخطط مقابل الفعلي">
        <DataList
          loading={orders.isLoading}
          rows={rows}
          exportName="تقرير أوامر الإنتاج"
          columns={[
            { key: "code", label: "الأمر", primary: true },
            { key: "product_id", label: "المنتج", ref: products },
            { key: "model", label: "الموديل" },
            { key: "color", label: "اللون" },
            { key: "qty", label: "الكمية", type: "qty" },
            { key: "status", label: "الحالة", render: (r) => <Badge tone={PRODUCTION_STATUS_TONE[r.status]}>{PRODUCTION_STATUS_LABEL[r.status]}</Badge>, csv: (r) => PRODUCTION_STATUS_LABEL[r.status] },
            { key: "planned", label: "مواد مخططة", type: "money" },
            { key: "actual", label: "مواد فعلية", type: "money" },
            { key: "carpentry", label: "نجارة وتقطيع", type: "money" },
            { key: "assembly", label: "تجميع", type: "money" },
            { key: "sanding", label: "صنفرة", type: "money" },
            { key: "painting", label: "دهان وتشطيب", type: "money" },
            { key: "unassigned", label: "مواد غير موزعة", type: "money" },
            { key: "total_cost", label: "مواد وأجور ومصاريف", type: "money" },
            { key: "variance", label: "الفرق", type: "money", tone: (r) => (r.variance > 0 ? "danger" : "success") },
            { key: "unit_actual", label: "تكلفة الوحدة الفعلية", type: "money", hideOnMobile: true },
          ]}
        />
      </Panel>
      <Panel title="استهلاك المواد حسب المادة" className="mt-4">
        <DataList
          rows={byMaterial}
          exportName="استهلاك المواد"
          columns={[
            { key: "label", label: "المادة", primary: true },
            { key: "qty", label: "الكمية (وحدة الاستخدام)", render: (r) => <span className="num">{qty(r.qty)}</span> },
            { key: "cost", label: "التكلفة", type: "money" },
          ]}
        />
      </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
