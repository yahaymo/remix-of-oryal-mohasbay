import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { DataList, PageHeader, Panel, PeriodFilter, RefFilter, StatCard, StatGrid, Toolbar, usePeriod } from "@/components/erp/kit";
import { useLookup, useRows } from "@/lib/erp/db";
import { inRange, money, sum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/reports/expenses")({
  head: () => ({
    meta: [
      { title: "تقارير المصروفات — المحاسب الذكي" },
      { name: "description", content: "تقارير المصروفات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "تقارير المصروفات — المحاسب الذكي" },
      { property: "og:description", content: "تقارير المصروفات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ExpenseReports,
});

function ExpenseReports() {
  const expenses = useRows("expenses", { order: "date" });
  const types = useRows("expense_types", { order: "name", ascending: true }).data ?? [];
  const accounts = useLookup("accounts");
  const branches = useLookup("branches");
  const period = usePeriod("month");
  const [branch, setBranch] = useState("");
  const [acc, setAcc] = useState("");
  const [type, setType] = useState("");

  const rows = useMemo(
    () =>
      (expenses.data ?? []).filter(
        (r) => inRange(r.date, period.range) && (!branch || r.branch_id === branch) && (!acc || r.account_id === acc) && (!type || r.expense_type_id === type),
      ),
    [expenses.data, period.range, branch, acc, type],
  );
  const typeMap = new Map(types.map((t) => [t.id, t]));
  const total = sum(rows, (r) => r.amount);
  const byType = [...new Set(rows.map((r) => r.expense_type_id))]
    .map((id) => {
      const rs = rows.filter((r) => r.expense_type_id === id);
      const amount = sum(rs, (r) => r.amount);
      return { id, label: typeMap.get(id)?.name ?? "—", category: typeMap.get(id)?.category ?? "—", count: rs.length, amount, pct: total ? (amount / total) * 100 : 0 };
    })
    .sort((a, b) => b.amount - a.amount);

  return (
    <div>
      <PageHeader title="تقارير المصروفات" subtitle="تحليل المصروفات حسب النوع والفرع وطريقة الدفع" />
      <Toolbar>
        <PeriodFilter state={period.state} onChange={period.setState} />
        <RefFilter table="branches" value={branch} onChange={setBranch} allLabel="كل الفروع" />
        <RefFilter table="accounts" value={acc} onChange={setAcc} allLabel="كل طرق الدفع" />
        <RefFilter table="expense_types" value={type} onChange={setType} allLabel="كل المصروفات" />
      </Toolbar>
      <StatGrid cols={3}>
        <StatCard label="إجمالي المصروفات" tone="danger" value={money(total)} />
        <StatCard label="عدد العمليات" value={rows.length} />
        <StatCard label="أعلى بند" tone="gold" value={byType[0]?.label ?? "—"} hint={byType[0] ? money(byType[0].amount) : undefined} />
      </StatGrid>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="حسب نوع المصروف">
          <div className="space-y-3">
            {byType.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">لا توجد مصروفات في هذه الفترة</p>}
            {byType.map((t) => (
              <div key={t.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-semibold">
                    {t.label} <span className="text-xs text-muted-foreground">({t.category})</span>
                  </span>
                  <span className="num font-bold">{money(t.amount)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary">
                  <div className="gold-bar h-full rounded-full" style={{ width: `${Math.max(2, t.pct)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="التفاصيل">
          <DataList
            loading={expenses.isLoading}
            rows={rows}
            exportName="تفاصيل المصروفات"
            columns={[
              { key: "code", label: "الكود", primary: true },
              { key: "date", label: "التاريخ", type: "date" },
              { key: "expense_type_id", label: "المصروف", render: (r) => typeMap.get(r.expense_type_id)?.name ?? "—" },
              { key: "amount", label: "المبلغ", type: "money" },
              { key: "account_id", label: "الدفع من", ref: accounts, hideOnMobile: true },
              { key: "branch_id", label: "الفرع", ref: branches, hideOnMobile: true },
            ]}
          />
        </Panel>
      </div>
    </div>
  );
}
