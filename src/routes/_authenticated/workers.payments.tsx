import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup } from "@/lib/erp/db";
import { accountField, amountField, dateField, notesField, workerField } from "@/lib/erp/fields";
import { money, sum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/workers/payments")({
  head: () => ({
    meta: [
      { title: "سداد أجور العمال — المحاسب الذكي" },
      { name: "description", content: "سداد أجور العمال ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "سداد أجور العمال — المحاسب الذكي" },
      { property: "og:description", content: "سداد أجور العمال ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Payments,
});

function Payments() {
  const workers = useLookup("workers");
  const accounts = useLookup("accounts");
  return (
    <CrudPage
      title="سداد الأجور"
      subtitle="تسديد المستحق للعامل — يُخصم من رصيده ومن الصندوق"
      table="worker_payments"
      module="workers"
      newLabel="سداد جديد"
      order="date"
      dateKey="date"
      searchKeys={["code", "notes"]}
      stats={(rows) => (
        <StatGrid cols={2}>
          <StatCard label="عدد عمليات السداد" value={rows.length} />
          <StatCard label="إجمالي المسدد" tone="success" value={money(sum(rows, (r) => r.amount))} />
        </StatGrid>
      )}
      fields={[dateField(), workerField, amountField("مبلغ السداد"), accountField("account_id", "صُرف من"), notesField()]}
      columns={[
        { key: "code", label: "الكود", primary: true },
        { key: "date", label: "التاريخ", type: "date" },
        { key: "worker_id", label: "العامل", ref: workers },
        { key: "amount", label: "المبلغ", type: "money" },
        { key: "account_id", label: "الحساب", ref: accounts, hideOnMobile: true },
        { key: "notes", label: "البيان", hideOnMobile: true },
      ]}
    />
  );
}
