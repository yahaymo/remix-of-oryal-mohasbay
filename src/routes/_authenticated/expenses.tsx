import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup } from "@/lib/erp/db";
import { accountField, amountField, branchField, dateField, notesField } from "@/lib/erp/fields";
import { money, sum, today, inRange, periodRange } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/expenses")({
  head: () => ({
    meta: [
      { title: "المصروفات — المحاسب الذكي" },
      { name: "description", content: "المصروفات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "المصروفات — المحاسب الذكي" },
      { property: "og:description", content: "المصروفات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Expenses,
});

function Expenses() {
  const accounts = useLookup("accounts");
  const types = useLookup("expense_types");
  const branches = useLookup("branches");
  return (
    <CrudPage
      title="المصروفات"
      subtitle="كل مصروف يُخصم تلقائياً من الصندوق المختار"
      table="expenses"
      module="finance"
      newLabel="تسجيل مصروف"
      order="date"
      dateKey="date"
      branchFilter
      searchKeys={["code", "notes"]}
      stats={(rows) => (
        <StatGrid cols={3}>
          <StatCard label="إجمالي المصروفات" tone="danger" value={money(sum(rows, (r) => r.amount))} />
          <StatCard label="مصروفات اليوم" value={money(sum(rows.filter((r) => r.date === today()), (r) => r.amount))} />
          <StatCard label="هذا الشهر" value={money(sum(rows.filter((r) => inRange(r.date, periodRange("month"))), (r) => r.amount))} />
        </StatGrid>
      )}
      fields={[
        dateField(),
        amountField(),
        { name: "expense_type_id", label: "نوع المصروف", type: "ref", ref: "expense_types", required: true, quickAdd: "expense_types" },
        accountField("account_id", "طريقة الدفع (الصندوق / الحافظة)"),
        { ...branchField(true), label: "اسم الفرع" },
        notesField("البيان / الوصف"),
      ]}
      columns={[
        { key: "code", label: "الكود", primary: true },
        { key: "date", label: "التاريخ", type: "date" },
        { key: "expense_type_id", label: "المصروف", ref: types },
        { key: "amount", label: "المبلغ", type: "money" },
        { key: "account_id", label: "الدفع من", ref: accounts, hideOnMobile: true },
        { key: "branch_id", label: "الفرع", ref: branches },
        { key: "notes", label: "البيان", hideOnMobile: true },
      ]}
    />
  );
}
