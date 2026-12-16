import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup, useRows } from "@/lib/erp/db";
import { accountField, dateField, notesField } from "@/lib/erp/fields";
import { money, qty, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/purchases/returns")({
  head: () => ({
    meta: [
      { title: "مرتجع المشتريات — المحاسب الذكي" },
      { name: "description", content: "مرتجع المشتريات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "مرتجع المشتريات — المحاسب الذكي" },
      { property: "og:description", content: "مرتجع المشتريات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PurchaseReturns,
});

function PurchaseReturns() {
  const suppliers = useLookup("suppliers");
  const materials = useLookup("materials");
  const invoices = useLookup("purchase_invoices", "code");
  const lines = useRows("v_purchase_invoice_lines", { order: "created_at" }).data ?? [];
  return (
    <CrudPage
      title="مرتجع المشتريات"
      subtitle="إرجاع مواد إلى المورد — تُخصم من المخزون ومن المستحق للمورد"
      table="purchase_returns"
      module="purchases"
      newLabel="مرتجع جديد"
      order="date"
      dateKey="date"
      searchKeys={["code", "notes"]}
      stats={(rows) => (
        <StatGrid cols={3}>
          <StatCard label="عدد المرتجعات" value={rows.length} />
          <StatCard label="قيمة المرتجعات" tone="warning" value={money(sum(rows, (r) => r.amount))} />
          <StatCard label="المسترد نقداً" tone="success" value={money(sum(rows, (r) => r.refund_amount))} />
        </StatGrid>
      )}
      onFieldChange={(name, v, values) => {
        if (name === "invoice_id") return { ...values, material_id: "", price: "" };
        if (name === "material_id") {
          const line = lines.find((l) => l.invoice_id === values.invoice_id && l.material_id === v);
          return { ...values, price: line ? line.price : values.price };
        }
        return values;
      }}
      prepare={(p) => {
        if (toNum(p.refund_amount) > toNum(p.qty) * toNum(p.price)) return "مبلغ الاسترداد أكبر من قيمة المرتجع";
        if (toNum(p.refund_amount) > 0 && !p.refund_account_id) return "اختر الحساب الذي سيُستلم فيه الاسترداد";
        if (toNum(p.refund_amount) === 0) p.refund_account_id = null;
        return p;
      }}
      formExtra={(v) => (
        <p className="mt-3 rounded-lg bg-secondary p-3 text-sm">
          قيمة المرتجع: <b className="num">{money(toNum(v.qty) * toNum(v.price))}</b> — تُخصم من المستحق للمورد.
        </p>
      )}
      fields={[
        dateField(),
        {
          name: "invoice_id",
          label: "فاتورة الشراء",
          type: "ref",
          ref: "v_purchase_invoices",
          refSelect: "id,code,supplier_name",
          refOrder: "code",
          refFormat: (r) => `${r.code} — ${r.supplier_name}`,
          required: true,
        },
        {
          name: "material_id",
          label: "المادة",
          type: "ref",
          ref: "v_purchase_invoice_lines",
          refSelect: "id,invoice_id,material_id,material_name,qty,price",
          refOrder: "material_name",
          refValue: "material_id",
          refFormat: (r) => `${r.material_name} — مشترى ${qty(r.qty)} × ${money(r.price)}`,
          refFilter: (r, v) => r.invoice_id === v.invoice_id,
          required: true,
        },
        { name: "qty", label: "الكمية المرتجعة (بوحدة الشراء)", type: "number", required: true, min: 0.001 },
        { name: "price", label: "سعر الوحدة", type: "number", required: true, min: 0 },
        { name: "refund_amount", label: "المبلغ المسترد نقداً من المورد", type: "number", min: 0, default: 0 },
        { ...accountField("refund_account_id", "استُلم الاسترداد في", false), show: (v) => toNum(v.refund_amount) > 0 },
        notesField(),
      ]}
      columns={[
        { key: "code", label: "الكود", primary: true },
        { key: "date", label: "التاريخ", type: "date" },
        { key: "invoice_id", label: "الفاتورة", ref: invoices },
        { key: "supplier_id", label: "المورد", ref: suppliers },
        { key: "material_id", label: "المادة", ref: materials },
        { key: "qty", label: "الكمية", type: "qty" },
        { key: "amount", label: "القيمة", type: "money" },
        { key: "refund_amount", label: "المسترد", type: "money", hideOnMobile: true },
      ]}
    />
  );
}
