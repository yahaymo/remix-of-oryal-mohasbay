import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { DataList, NativeSelect, PageHeader, PeriodFilter, StatCard, StatGrid, Toolbar, usePeriod } from "@/components/erp/kit";
import { useLookup, useRows, type Row } from "@/lib/erp/db";
import { inRange, money, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/reports/cash")({
  head: () => ({
    meta: [
      { title: "حركة النقد وكشف الحساب — المحاسب الذكي" },
      { name: "description", content: "حركة النقد وكشف الحساب ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "حركة النقد وكشف الحساب — المحاسب الذكي" },
      { property: "og:description", content: "حركة النقد وكشف الحساب ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CashReport,
});

const SOURCE_LABEL: Record<string, string> = {
  sales_invoice: "مبيعات",
  customer_receipt: "سند قبض",
  sales_return: "مرتجع مبيعات",
  purchase_invoice: "مشتريات",
  purchase_return: "مرتجع مشتريات",
  supplier_payment: "سند صرف مورد",
  transfer_out: "تحويل صادر",
  transfer_in: "تحويل وارد",
  expense: "مصروف",
  worker_drawing: "سحب عامل",
  worker_payment: "سداد أجور",
  worker_week: "سحبيات أسبوعية",
};

function CashReport() {
  const accounts = useRows("v_account_balances", { order: "name", ascending: true }).data ?? [];
  const names = useLookup("accounts");
  const moves = useRows("v_account_movements", { order: "date", ascending: true });
  const [acc, setAcc] = useState("");
  const [source, setSource] = useState("");
  const period = usePeriod("month");

  const { rows, opening, closing } = useMemo(() => {
    const all = (moves.data ?? [])
      .filter((m) => (!acc || m.account_id === acc) && (!source || m.source === source))
      .sort((a, b) => (a.date === b.date ? String(a.created_at).localeCompare(String(b.created_at)) : String(a.date).localeCompare(String(b.date))));
    const openingBase = acc ? toNum(accounts.find((a) => a.id === acc)?.opening_balance) : sum(accounts, (a) => a.opening_balance);
    let bal = source ? 0 : openingBase;
    const [from] = period.range;
    for (const m of all) if (from && String(m.date) < from) bal += toNum(m.amount_in) - toNum(m.amount_out);
    const opening = bal;
    const out: Row[] = [];
    for (const m of all) {
      if (!inRange(m.date, period.range)) continue;
      bal += toNum(m.amount_in) - toNum(m.amount_out);
      out.push({ ...m, id: `${m.source}-${m.source_id}-${m.account_id}`, running: bal });
    }
    return { rows: out, opening, closing: bal };
  }, [moves.data, acc, source, accounts, period.range]);

  return (
    <div>
      <PageHeader title="حركة النقد وكشف الحساب" subtitle="كل الدخل والخرج والتحويلات لكل صندوق وحافظة مع الرصيد التراكمي" />
      <Toolbar>
        <NativeSelect className="w-auto min-w-[200px]" aria-label="الحساب" value={acc} onChange={setAcc} placeholder="كل الصناديق والحافظات" options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
        <NativeSelect
          className="w-auto"
          aria-label="نوع الحركة"
          value={source}
          onChange={setSource}
          placeholder="كل أنواع الحركة"
          options={Object.entries(SOURCE_LABEL).map(([value, label]) => ({ value, label }))}
        />
        <PeriodFilter state={period.state} onChange={period.setState} />
      </Toolbar>
      <StatGrid cols={4}>
        <StatCard label="رصيد أول المدة" value={money(opening)} />
        <StatCard label="الدخل" tone="success" value={money(sum(rows, (r) => r.amount_in))} />
        <StatCard label="الخرج" tone="danger" value={money(sum(rows, (r) => r.amount_out))} />
        <StatCard label="رصيد آخر المدة" tone="gold" value={money(closing)} />
      </StatGrid>
      <DataList
        loading={moves.isLoading}
        rows={rows}
        exportName="حركة النقد"
        empty="لا توجد حركات في هذه الفترة"
        columns={[
          { key: "description", label: "البيان", primary: true },
          { key: "date", label: "التاريخ", type: "date" },
          { key: "account_id", label: "الحساب", ref: names },
          { key: "source", label: "النوع", render: (r) => SOURCE_LABEL[r.source] ?? r.source, hideOnMobile: true },
          { key: "amount_in", label: "دخل", type: "money", tone: () => "success" },
          { key: "amount_out", label: "خرج", type: "money", tone: () => "danger" },
          { key: "running", label: "الرصيد", type: "money" },
        ]}
      />
    </div>
  );
}
