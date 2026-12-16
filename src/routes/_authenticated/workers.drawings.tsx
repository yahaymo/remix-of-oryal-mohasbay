import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup } from "@/lib/erp/db";
import { accountField, amountField, dateField, notesField, workerField } from "@/lib/erp/fields";
import { money, sum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/workers/drawings")({
  head: () => ({
    meta: [
      { title: "سحبيات العمال — المحاسب الذكي" },
      { name: "description", content: "سحبيات العمال ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "سحبيات العمال — المحاسب الذكي" },
      { property: "og:description", content: "سحبيات العمال ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Drawings,
});


function Drawings() {
  const workers = useLookup("workers");
  const accounts = useLookup("accounts");
  return (
    <CrudPage
      title="السحبيات"
      subtitle="سُلف ومبالغ مسحوبة خارج التسجيل الأسبوعي — تُخصم من رصيد العامل"
      table="worker_drawings"
      module="workers"
      newLabel="سحب جديد"
      order="date"
      dateKey="date"
      searchKeys={["code", "notes"]}
      stats={(rows) => (
        <StatGrid cols={2}>
          <StatCard label="عدد السحبيات" value={rows.length} />
          <StatCard label="إجمالي السحبيات" tone="danger" value={money(sum(rows, (r) => r.amount))} />
        </StatGrid>
      )}
      fields={[dateField(), workerField, amountField(), accountField("account_id", "صُرف من"), notesField()]}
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
