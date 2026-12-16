import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { Badge, StatCard, StatGrid } from "@/components/erp/kit";
import { money, sum, today } from "@/lib/erp/format";
import { USED_STATUSES, USED_STATUS_LABEL, STATUS_TONE } from "@/lib/erp/labels";

export const Route = createFileRoute("/_authenticated/sales/used-items")({
  head: () => ({
    meta: [
      { title: "مخزن المستعمل والتجديد — المحاسب الذكي" },
      { name: "description", content: "القطع المستلمة من العملاء بالاستبدال أو المقايضة ومتابعة تجديدها وبيعها." },
      { property: "og:title", content: "مخزن المستعمل والتجديد — المحاسب الذكي" },
      { property: "og:description", content: "القطع المستلمة من العملاء بالاستبدال أو المقايضة ومتابعة تجديدها وبيعها." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <CrudPage
      title="مخزن المستعمل والتجديد"
      subtitle="القطع المستلمة بالاستبدال/المقايضة تُسجّل هنا تلقائياً من فاتورة البيع"
      table="used_items"
      view="v_used_items"
      module="sales"
      newLabel="قطعة مستعملة"
      dateKey="date"
      branchFilter
      searchKeys={["code", "description", "customer_name", "invoice_code"]}
      fields={[
        { name: "date", label: "التاريخ", type: "date", required: true, default: today },
        { name: "description", label: "الوصف", required: true, full: true },
        { name: "customer_id", label: "العميل", type: "ref", ref: "customers" },
        { name: "agreed_price", label: "سعر الاستلام", type: "number", min: 0, required: true },
        { name: "branch_id", label: "الموقع", type: "ref", ref: "branches" },
        { name: "status", label: "الحالة", type: "select", options: USED_STATUSES, default: "in_stock", required: true },
        { name: "sale_price", label: "سعر البيع المتوقع/الفعلي", type: "number", min: 0 },
        { name: "notes", label: "ملاحظات", type: "textarea", full: true },
      ]}
      stats={(rows) => {
        const open = rows.filter((r) => !["sold", "scrapped"].includes(r.status));
        return (
          <StatGrid cols={3}>
            <StatCard label="قطع في المخزن" tone="info" value={open.length} />
            <StatCard label="تكلفة الاستلام للمتوفر" tone="warning" value={money(sum(open, (r) => r.agreed_price))} />
            <StatCard label="ربح المباع" tone="gold" value={money(sum(rows.filter((r) => r.status === "sold"), (r) => Number(r.sale_price ?? 0) - Number(r.agreed_price ?? 0)))} />
          </StatGrid>
        );
      }}
      columns={[
        { key: "code", label: "الرقم", primary: true },
        { key: "description", label: "الوصف" },
        { key: "customer_name", label: "من العميل" },
        { key: "invoice_code", label: "فاتورة الاستبدال" },
        { key: "agreed_price", label: "سعر الاستلام", type: "money" },
        { key: "sale_price", label: "سعر البيع", type: "money" },
        { key: "status", label: "الحالة", render: (r) => <Badge tone={STATUS_TONE[r.status] ?? "default"}>{USED_STATUS_LABEL[r.status] ?? r.status}</Badge>, csv: (r) => USED_STATUS_LABEL[r.status] ?? r.status },
      ]}
    />
  ),
});
