import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup, useRows } from "@/lib/erp/db";
import { accountField, dateField, notesField } from "@/lib/erp/fields";
import { money, qty, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/sales/returns")({
  head: () => ({
    meta: [
      { title: "مرتجع المبيعات — المحاسب الذكي" },
      { name: "description", content: "مرتجع المبيعات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "مرتجع المبيعات — المحاسب الذكي" },
      { property: "og:description", content: "مرتجع المبيعات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SalesReturns,
});

function SalesReturns() {
  const customers = useLookup("customers");
  const products = useLookup("products");
  const invoices = useLookup("sales_invoices", "code");
  const lines = useRows("v_sales_invoice_lines", { order: "created_at" }).data ?? [];
  return (
    <CrudPage
      title="مرتجع المبيعات"
      subtitle="إرجاع منتجات من فاتورة بيع — يُعاد المنتج للمخزون ويُخفَّض رصيد العميل"
      table="sales_returns"
      module="sales"
      newLabel="مرتجع جديد"
      order="date"
      dateKey="date"
      searchKeys={["code", "notes"]}
      stats={(rows) => (
        <StatGrid cols={3}>
          <StatCard label="عدد المرتجعات" value={rows.length} />
          <StatCard label="قيمة المرتجعات" tone="warning" value={money(sum(rows, (r) => r.amount))} />
          <StatCard label="المسترد نقداً" tone="danger" value={money(sum(rows, (r) => r.refund_amount))} />
        </StatGrid>
      )}
      onFieldChange={(name, v, values) => {
        if (name === "invoice_id") return { ...values, product_id: "", price: "" };
        if (name === "product_id") {
          const line = lines.find((l) => l.invoice_id === values.invoice_id && l.product_id === v);
          return { ...values, price: line ? line.price : values.price };
        }
        return values;
      }}
      prepare={(p) => {
        if (toNum(p.refund_amount) > toNum(p.qty) * toNum(p.price)) return "مبلغ الاسترداد أكبر من قيمة المرتجع";
        if (toNum(p.refund_amount) > 0 && !p.refund_account_id) return "اختر الحساب الذي سيُصرف منه الاسترداد";
        if (toNum(p.refund_amount) === 0) p.refund_account_id = null;
        return p;
      }}
      formExtra={(v) => (
        <p className="mt-3 rounded-lg bg-secondary p-3 text-sm">
          قيمة المرتجع: <b className="num">{money(toNum(v.qty) * toNum(v.price))}</b> — تُخصم من رصيد العميل
          {toNum(v.refund_amount) > 0 ? "، والمسترد نقداً يُصرف من الصندوق المختار" : ""}.
        </p>
      )}
      fields={[
        dateField(),
        {
          name: "invoice_id",
          label: "فاتورة البيع",
          type: "ref",
          ref: "v_sales_invoices",
          refSelect: "id,code,customer_name,status",
          refOrder: "code",
          refFormat: (r) => `${r.code} — ${r.customer_name}`,
          refFilter: (r) => r.status !== "cancelled",
          required: true,
        },
        {
          name: "product_id",
          label: "المنتج",
          type: "ref",
          ref: "v_sales_invoice_lines",
          refSelect: "id,invoice_id,product_id,product_name,qty,price",
          refOrder: "product_name",
          refValue: "product_id",
          refFormat: (r) => `${r.product_name} — مباع ${qty(r.qty)} × ${money(r.price)}`,
          refFilter: (r, v) => r.invoice_id === v.invoice_id,
          required: true,
        },
        { name: "qty", label: "الكمية المرتجعة", type: "number", required: true, min: 0.001 },
        { name: "price", label: "سعر الوحدة", type: "number", required: true, min: 0 },
        { name: "refund_amount", label: "المبلغ المسترد نقداً للعميل", type: "number", min: 0, default: 0, help: "اتركه صفراً إذا كان المرتجع يُخصم من دين العميل فقط" },
        { ...accountField("refund_account_id", "صُرف الاسترداد من", false), show: (v) => toNum(v.refund_amount) > 0 },
        notesField(),
      ]}
      columns={[
        { key: "code", label: "الكود", primary: true },
        { key: "date", label: "التاريخ", type: "date" },
        { key: "invoice_id", label: "الفاتورة", ref: invoices },
        { key: "customer_id", label: "العميل", ref: customers },
        { key: "product_id", label: "المنتج", ref: products },
        { key: "qty", label: "الكمية", type: "qty" },
        { key: "amount", label: "القيمة", type: "money" },
        { key: "refund_amount", label: "المسترد", type: "money", hideOnMobile: true },
      ]}
    />
  );
}
