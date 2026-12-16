import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup } from "@/lib/erp/db";
import { accountField, amountField, dateField, notesField } from "@/lib/erp/fields";
import { money, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/customer-receipts")({
  head: () => ({
    meta: [
      { title: "سندات قبض العملاء — المحاسب الذكي" },
      { name: "description", content: "سندات قبض العملاء ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "سندات قبض العملاء — المحاسب الذكي" },
      { property: "og:description", content: "سندات قبض العملاء ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Receipts,
});

function Receipts() {
  const customers = useLookup("customers");
  const accounts = useLookup("accounts");
  const invoices = useLookup("sales_invoices", "code");
  return (
    <CrudPage
      title="سندات قبض العملاء"
      subtitle="تحصيل مبالغ من العملاء — يُخصم من رصيد العميل ويُضاف إلى الصندوق"
      table="customer_receipts"
      module="sales"
      newLabel="سند قبض جديد"
      order="date"
      dateKey="date"
      searchKeys={["code", "notes"]}
      stats={(rows) => (
        <StatGrid cols={2}>
          <StatCard label="عدد السندات" value={rows.length} />
          <StatCard label="إجمالي المقبوض" tone="success" value={money(sum(rows, (r) => r.amount))} />
        </StatGrid>
      )}
      onFieldChange={(name, _v, values) => (name === "customer_id" ? { ...values, invoice_id: "" } : values)}
      fields={[
        dateField(),
        {
          name: "customer_id",
          quickAdd: "customers",
          label: "العميل",
          type: "ref",
          ref: "v_customer_balances",
          refSelect: "id,name,balance,active",
          refFormat: (r) => `${r.name} — عليه ${money(r.balance)}`,
          refFilter: (r) => r.active !== false,
          required: true,
        },
        {
          name: "invoice_id",
          label: "على فاتورة (اختياري)",
          type: "ref",
          ref: "v_sales_invoices",
          refSelect: "id,code,customer_id,remaining,status",
          refOrder: "code",
          refFormat: (r) => `${r.code} — المتبقي ${money(r.remaining)}`,
          refFilter: (r, v) => r.customer_id === v.customer_id && r.status !== "cancelled" && toNum(r.remaining) > 0,
        },
        amountField(),
        accountField("account_id", "استلام في (الصندوق / الحافظة)"),
        notesField(),
      ]}
      columns={[
        { key: "code", label: "رقم السند", primary: true },
        { key: "date", label: "التاريخ", type: "date" },
        { key: "customer_id", label: "العميل", ref: customers },
        { key: "amount", label: "المبلغ", type: "money", tone: () => "success" },
        { key: "invoice_id", label: "الفاتورة", ref: invoices, hideOnMobile: true },
        { key: "account_id", label: "الحساب", ref: accounts, hideOnMobile: true },
        { key: "notes", label: "البيان", hideOnMobile: true },
      ]}
    />
  );
}
