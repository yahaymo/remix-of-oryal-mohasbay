import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup } from "@/lib/erp/db";
import { accountField, amountField, dateField, notesField } from "@/lib/erp/fields";
import { money, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/supplier-payments")({
  head: () => ({
    meta: [
      { title: "سندات صرف الموردين — المحاسب الذكي" },
      { name: "description", content: "سندات صرف الموردين ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "سندات صرف الموردين — المحاسب الذكي" },
      { property: "og:description", content: "سندات صرف الموردين ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Payments,
});

function Payments() {
  const suppliers = useLookup("suppliers");
  const accounts = useLookup("accounts");
  const invoices = useLookup("purchase_invoices", "code");
  return (
    <CrudPage
      title="سندات صرف الموردين"
      subtitle="سداد مبالغ للموردين — يُخصم من المستحق للمورد ومن الصندوق"
      table="supplier_payments"
      module="purchases"
      newLabel="سند صرف جديد"
      order="date"
      dateKey="date"
      searchKeys={["code", "notes"]}
      stats={(rows) => (
        <StatGrid cols={2}>
          <StatCard label="عدد السندات" value={rows.length} />
          <StatCard label="إجمالي المدفوع" tone="danger" value={money(sum(rows, (r) => r.amount))} />
        </StatGrid>
      )}
      onFieldChange={(name, _v, values) => (name === "supplier_id" ? { ...values, invoice_id: "" } : values)}
      fields={[
        dateField(),
        {
          name: "supplier_id",
          quickAdd: "suppliers",
          label: "المورد",
          type: "ref",
          ref: "v_supplier_balances",
          refSelect: "id,name,balance,active",
          refFormat: (r) => `${r.name} — له ${money(r.balance)}`,
          refFilter: (r) => r.active !== false,
          required: true,
        },
        {
          name: "invoice_id",
          label: "على فاتورة (اختياري)",
          type: "ref",
          ref: "v_purchase_invoices",
          refSelect: "id,code,supplier_id,remaining",
          refOrder: "code",
          refFormat: (r) => `${r.code} — المتبقي ${money(r.remaining)}`,
          refFilter: (r, v) => r.supplier_id === v.supplier_id && toNum(r.remaining) > 0,
        },
        amountField(),
        accountField("account_id", "الدفع من (الصندوق / الحافظة)"),
        notesField(),
      ]}
      columns={[
        { key: "code", label: "رقم السند", primary: true },
        { key: "date", label: "التاريخ", type: "date" },
        { key: "supplier_id", label: "المورد", ref: suppliers },
        { key: "amount", label: "المبلغ", type: "money" },
        { key: "invoice_id", label: "الفاتورة", ref: invoices, hideOnMobile: true },
        { key: "account_id", label: "الحساب", ref: accounts, hideOnMobile: true },
        { key: "notes", label: "البيان", hideOnMobile: true },
      ]}
    />
  );
}
