import { createFileRoute } from "@tanstack/react-router";
import { DataList, PageHeader, Panel, PeriodFilter, StatCard, StatGrid, Toolbar, usePeriod } from "@/components/erp/kit";
import { useRows } from "@/lib/erp/db";
import { inRange, money, sum, toNum } from "@/lib/erp/format";
import { periodProfit } from "@/lib/erp/summary";

export const Route = createFileRoute("/_authenticated/reports/financial")({
  head: () => ({
    meta: [
      { title: "التقرير المالي الشامل — المحاسب الذكي" },
      { name: "description", content: "التقرير المالي الشامل ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "التقرير المالي الشامل — المحاسب الذكي" },
      { property: "og:description", content: "التقرير المالي الشامل ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FinancialReport,
});

function FinancialReport() {
  const period = usePeriod("month");
  const sales = useRows("v_sales_invoices", { order: "date" }).data ?? [];
  const salesLines = useRows("v_sales_invoice_lines", { order: "date" }).data ?? [];
  const costs = useRows("v_product_costs", { order: "code" }).data ?? [];
  const sReturns = useRows("sales_returns", { order: "date" }).data ?? [];
  const purchases = useRows("purchase_invoices", { order: "date" }).data ?? [];
  const expenses = useRows("expenses", { order: "date" }).data ?? [];
  const weeks = useRows("worker_weeks", { order: "week_end" }).data ?? [];
  const weekLines = useRows("worker_week_lines", { order: "created_at" }).data ?? [];
  const moves = useRows("v_account_movements", { order: "date" }).data ?? [];
  const accounts = useRows("v_account_balances", { order: "name", ascending: true }).data ?? [];
  const customers = useRows("v_customer_balances", { order: "name" }).data ?? [];
  const suppliers = useRows("v_supplier_balances", { order: "name" }).data ?? [];
  const materials = useRows("v_material_stock", { order: "name" }).data ?? [];
  const productStock = useRows("v_product_stock", { order: "name" }).data ?? [];

  const r = period.range;
  const costMap = new Map(costs.map((c) => [c.id, toNum(c.unit_cost)]));
  const { revenue, cogs, expenses: exp, wages, gross } = periodProfit({ sales, salesLines, costs, returns: sReturns, expenses, weeks, weekLines }, (d) => inRange(d, r));
  const purch = sum(purchases.filter((p) => inRange(p.date, r)), (p) => p.total);
  const inflow = sum(moves.filter((m) => inRange(m.date, r) && !String(m.source).startsWith("transfer")), (m) => m.amount_in);
  const outflow = sum(moves.filter((m) => inRange(m.date, r) && !String(m.source).startsWith("transfer")), (m) => m.amount_out);

  const statement = [
    { id: "rev", label: "صافي المبيعات (بعد المرتجعات)", value: revenue },
    { id: "cogs", label: "تكلفة البضاعة المباعة (حسب تكلفة المنتج)", value: -cogs },
    { id: "gross", label: "مجمل الربح", value: gross, strong: true },
    { id: "exp", label: "المصروفات", value: -exp },
    { id: "wages", label: "أجور العمال (التسجيل الأسبوعي)", value: -wages },
    { id: "net", label: "صافي الربح التقديري", value: gross - exp - wages, strong: true },
  ];

  const position = [
    { id: "cash", label: "النقدية في الصناديق والحافظات", value: sum(accounts, (a) => a.balance) },
    { id: "ar", label: "ديون على العملاء", value: sum(customers.filter((c) => toNum(c.balance) > 0), (c) => c.balance) },
    { id: "mat", label: "قيمة مخزون المواد الأولية", value: sum(materials, (m) => m.stock_value) },
    { id: "prod", label: "قيمة المنتجات الجاهزة (بالتكلفة)", value: sum(productStock, (p) => toNum(p.stock) * (costMap.get(p.id) ?? 0)) },
    { id: "ap", label: "مستحقات للموردين", value: -sum(suppliers.filter((s) => toNum(s.balance) > 0), (s) => s.balance) },
  ];

  return (
    <div>
      <PageHeader title="التقرير المالي الشامل" subtitle="ملخص الأرباح والتدفق النقدي والمركز المالي" />
      <Toolbar>
        <PeriodFilter state={period.state} onChange={period.setState} />
      </Toolbar>
      <StatGrid cols={4}>
        <StatCard label="الدخل النقدي" tone="success" value={money(inflow)} />
        <StatCard label="الخرج النقدي" tone="danger" value={money(outflow)} />
        <StatCard label="صافي الحركة" tone={inflow - outflow >= 0 ? "success" : "danger"} value={money(inflow - outflow)} />
        <StatCard label="المشتريات" value={money(purch)} />
      </StatGrid>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="قائمة الدخل التقديرية">
          <Lines rows={statement} />
        </Panel>
        <Panel title="المركز المالي الحالي">
          <Lines rows={[...position, { id: "eq", label: "صافي حقوق المنشأة", value: sum(position, (p) => p.value), strong: true }]} />
        </Panel>
      </div>
      <Panel title="أرصدة الصناديق والحافظات" className="mt-4">
        <DataList
          rows={accounts}
          exportName="أرصدة الحسابات"
          columns={[
            { key: "name", label: "الحساب", primary: true },
            { key: "total_in", label: "المقبوضات", type: "money" },
            { key: "total_out", label: "المدفوعات", type: "money" },
            { key: "balance", label: "الرصيد", type: "money" },
          ]}
        />
      </Panel>
    </div>
  );
}

function Lines({ rows }: { rows: { id: string; label: string; value: number; strong?: boolean }[] }) {
  return (
    <div className="text-sm">
      {rows.map((r) => (
        <div key={r.id} className={`flex items-center justify-between border-b py-2.5 last:border-0 ${r.strong ? "font-extrabold" : ""}`}>
          <span className={r.strong ? "" : "text-muted-foreground"}>{r.label}</span>
          <span className={`num ${r.value < 0 ? "text-destructive" : r.strong ? "text-success" : ""}`}>{money(r.value)}</span>
        </div>
      ))}
    </div>
  );
}
