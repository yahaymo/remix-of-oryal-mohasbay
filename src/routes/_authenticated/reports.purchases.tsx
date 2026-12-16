import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { DataList, PageHeader, Panel, PeriodFilter, RefFilter, StatCard, StatGrid, Toolbar, usePeriod } from "@/components/erp/kit";
import { useRows } from "@/lib/erp/db";
import { inRange, money, qty, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/reports/purchases")({
  head: () => ({
    meta: [
      { title: "تقارير المشتريات — المحاسب الذكي" },
      { name: "description", content: "تقارير المشتريات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "تقارير المشتريات — المحاسب الذكي" },
      { property: "og:description", content: "تقارير المشتريات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PurchaseReports,
});

function PurchaseReports() {
  const invoices = useRows("v_purchase_invoices", { order: "date" });
  const lines = useRows("v_purchase_invoice_lines", { order: "date" });
  const returns = useRows("purchase_returns", { order: "date" });
  const period = usePeriod("month");
  const [branch, setBranch] = useState("");
  const [supplier, setSupplier] = useState("");

  const inv = useMemo(
    () => (invoices.data ?? []).filter((r) => inRange(r.date, period.range) && (!branch || r.branch_id === branch) && (!supplier || r.supplier_id === supplier)),
    [invoices.data, period.range, branch, supplier],
  );
  const ids = new Set(inv.map((i) => i.id));
  const ln = (lines.data ?? []).filter((l) => ids.has(l.invoice_id));
  const byMaterial = [...new Set(ln.map((l) => l.material_id))]
    .map((id) => {
      const rs = ln.filter((l) => l.material_id === id);
      return { id, label: rs[0].material_name, qty: sum(rs, (r) => r.qty), total: sum(rs, (r) => r.line_total) };
    })
    .sort((a, b) => b.total - a.total);
  const rets = (returns.data ?? []).filter((r) => inRange(r.date, period.range) && (!supplier || r.supplier_id === supplier));
  const total = sum(inv, (r) => r.total);
  const retAmount = sum(rets, (r) => r.amount);

  return (
    <div>
      <PageHeader title="تقارير المشتريات" subtitle="تحليل المشتريات حسب الفترة والمورد والمادة" />
      <Toolbar>
        <PeriodFilter state={period.state} onChange={period.setState} />
        <RefFilter table="branches" value={branch} onChange={setBranch} allLabel="كل الفروع" />
        <RefFilter table="suppliers" value={supplier} onChange={setSupplier} allLabel="كل الموردين" />
      </Toolbar>
      <StatGrid cols={4}>
        <StatCard label="إجمالي المشتريات" value={money(total)} hint={`${inv.length} فاتورة`} />
        <StatCard label="المدفوع" tone="success" value={money(sum(inv, (r) => toNum(r.paid) + toNum(r.payments_amount)))} />
        <StatCard label="المتبقي" tone="danger" value={money(sum(inv, (r) => r.remaining))} />
        <StatCard label="صافي المشتريات" tone="gold" value={money(total - retAmount)} hint={`مرتجعات ${money(retAmount)}`} />
      </StatGrid>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="حسب المادة">
          <DataList
            rows={byMaterial}
            exportName="المشتريات حسب المادة"
            columns={[
              { key: "label", label: "المادة", primary: true },
              { key: "qty", label: "الكمية", render: (r) => <span className="num">{qty(r.qty)}</span> },
              { key: "total", label: "القيمة", type: "money" },
            ]}
          />
        </Panel>
        <Panel title="تفاصيل الفواتير">
          <DataList
            loading={invoices.isLoading}
            rows={inv}
            exportName="تفاصيل فواتير الشراء"
            columns={[
              { key: "code", label: "الفاتورة", primary: true },
              { key: "date", label: "التاريخ", type: "date" },
              { key: "supplier_name", label: "المورد" },
              { key: "total", label: "الإجمالي", type: "money" },
              { key: "remaining", label: "الباقي", type: "money" },
            ]}
          />
        </Panel>
      </div>
    </div>
  );
}
