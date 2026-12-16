import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup, useRows } from "@/lib/erp/db";
import { dateField, notesField } from "@/lib/erp/fields";
import { qty, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/inventory/transfers")({
  head: () => ({
    meta: [
      { title: "تحويل منتجات بين الفروع — المحاسب الذكي" },
      { name: "description", content: "تحويل منتجات بين الفروع ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "تحويل منتجات بين الفروع — المحاسب الذكي" },
      { property: "og:description", content: "تحويل منتجات بين الفروع ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Transfers,
});

function Transfers() {
  const products = useLookup("products");
  const branches = useLookup("branches");
  const stock = useRows("v_product_branch_stock", { order: "name", ascending: true }).data ?? [];
  const available = (product: string, branch: string) =>
    toNum(stock.find((s) => s.product_id === product && (s.branch_id ?? "") === (branch ?? ""))?.stock);

  return (
    <CrudPage
      title="تحويل منتجات بين الفروع"
      subtitle=""
      table="product_transfers"
      module="production"
      newLabel="تحويل جديد"
      order="date"
      dateKey="date"
      searchKeys={["code", "notes"]}
      stats={(rows) => (
        <StatGrid cols={2}>
          <StatCard label="عدد التحويلات" value={rows.length} />
          <StatCard label="القطع المحوّلة" tone="info" value={qty(sum(rows, (r) => r.qty))} />
        </StatGrid>
      )}
      prepare={(p) => {
        if ((p.from_branch_id ?? null) === (p.to_branch_id ?? null)) return "اختر فرعين مختلفين";
        return p;
      }}
      fields={[
        dateField(),
        { name: "product_id", label: "المنتج / القطعة", type: "ref", ref: "products", refSelect: "id,name,active,kind", refFormat: (r) => `${r.name} — ${r.kind === "semi" ? "نصف مصنع" : "تام الصنع"}`, refFilter: (r) => r.active !== false, required: true },
        { name: "from_branch_id", label: "من فرع", type: "ref", ref: "branches", required: true },
        { name: "to_branch_id", label: "إلى فرع", type: "ref", ref: "branches", required: true, refFilter: (r, v) => r.id !== v.from_branch_id },
        { name: "qty", label: "الكمية", type: "number", required: true, min: 0.001 },
        notesField(),
      ]}
      formExtra={(v) =>
        v.product_id && v.from_branch_id ? (
          <p className="mt-3 rounded-lg bg-secondary p-3 text-sm">
            المتاح في الفرع المحوّل منه: <b className="num">{qty(available(v.product_id, v.from_branch_id))}</b>
          </p>
        ) : null
      }
      columns={[
        { key: "code", label: "الكود", primary: true },
        { key: "date", label: "التاريخ", type: "date" },
        { key: "product_id", label: "المنتج", ref: products },
        { key: "from_branch_id", label: "من", ref: branches },
        { key: "to_branch_id", label: "إلى", ref: branches },
        { key: "qty", label: "الكمية", type: "qty" },
        { key: "notes", label: "البيان", hideOnMobile: true },
      ]}
    />
  );
}
