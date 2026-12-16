import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup } from "@/lib/erp/db";
import { accountField, dateField, notesField, amountField } from "@/lib/erp/fields";
import { money, sum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/transfers")({
  head: () => ({
    meta: [
      { title: "التحويلات المالية — المحاسب الذكي" },
      { name: "description", content: "التحويلات المالية ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "التحويلات المالية — المحاسب الذكي" },
      { property: "og:description", content: "التحويلات المالية ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Transfers,
});

function Transfers() {
  const accounts = useLookup("accounts");
  return (
    <CrudPage
      title="التحويلات المالية"
      subtitle="نقل مبلغ من صندوق أو حافظة إلى حساب آخر"
      table="transfers"
      module="finance"
      newLabel="تحويل جديد"
      order="date"
      dateKey="date"
      searchKeys={["code", "notes"]}
      stats={(rows) => (
        <StatGrid cols={2}>
          <StatCard label="عدد التحويلات" value={rows.length} />
          <StatCard label="إجمالي المبالغ المحوّلة" tone="info" value={money(sum(rows, (r) => r.amount))} />
        </StatGrid>
      )}
      prepare={(p) => (p.from_account_id === p.to_account_id ? "لا يمكن التحويل إلى نفس الحساب" : p)}
      fields={[
        dateField(),
        amountField(),
        accountField("from_account_id", "من حساب"),
        { ...accountField("to_account_id", "إلى حساب"), refFilter: (r, v) => r.active !== false && r.id !== v.from_account_id },
        notesField(),
      ]}
      columns={[
        { key: "code", label: "الكود", primary: true },
        { key: "date", label: "التاريخ", type: "date" },
        { key: "from_account_id", label: "من", ref: accounts },
        { key: "to_account_id", label: "إلى", ref: accounts },
        { key: "amount", label: "المبلغ", type: "money" },
        { key: "notes", label: "البيان", hideOnMobile: true },
      ]}
    />
  );
}
