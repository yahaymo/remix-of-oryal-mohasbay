import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup, useRows } from "@/lib/erp/db";
import { dateField, notesField } from "@/lib/erp/fields";
import { STAGES } from "@/lib/erp/labels";
import { money, qty, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/production/consumption")({
  head: () => ({
    meta: [
      { title: "استهلاك المواد — المحاسب الذكي" },
      { name: "description", content: "استهلاك المواد ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "استهلاك المواد — المحاسب الذكي" },
      { property: "og:description", content: "استهلاك المواد ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Consumption,
});

function Consumption() {
  const units = useLookup("units");
  const materials = useRows("v_material_stock", { order: "name", ascending: true }).data ?? [];
  const orders = useRows("production_orders", { order: "code" }).data ?? [];
  const bom = useRows("bom_lines", { order: "created_at" }).data ?? [];
  const matMap = new Map(materials.map((m) => [m.id, m]));

  return (
    <CrudPage
      title="استهلاك المواد"
      subtitle="صرف المواد الأولية على أوامر الإنتاج — يُخصم من المخزون تلقائياً"
      table="production_consumption"
      view="v_consumption"
      module="production"
      newLabel="تسجيل استهلاك"
      order="date"
      dateKey="date"
      searchKeys={["code", "material_name", "order_code", "product_name"]}
      stats={(rows) => (
        <StatGrid cols={2}>
          <StatCard label="عدد الحركات" value={rows.length} />
          <StatCard label="تكلفة المواد المستهلكة" tone="gold" value={money(sum(rows, (r) => r.cost))} />
        </StatGrid>
      )}
      fields={[
        dateField(),
        {
          name: "order_id",
          label: "أمر الإنتاج",
          type: "ref",
          ref: "production_orders",
          refSelect: "id,code,status,qty,production_path",
          refOrder: "code",
          refFormat: (r) => `${r.code} — كمية ${qty(r.qty)}`,
          refFilter: (r) => r.status !== "cancelled" && r.production_path !== "assembly",
          required: true,
        },
        {
          name: "material_id",
          label: "المادة الأولية",
          type: "ref",
          ref: "v_material_stock",
          refSelect: "id,name,stock,conversion_factor,usage_unit_id,active",
          refFormat: (r) => `${r.name} — متوفر ${qty(toNum(r.stock) * toNum(r.conversion_factor))} ${units.get(r.usage_unit_id) ?? ""}`,
          refFilter: (r) => r.active !== false,
          required: true,
        },
        {
          name: "qty",
          label: "الكمية المستهلكة (بوحدة الاستخدام)",
          type: "number",
          required: true,
          min: 0.001,
        },
        { name: "stage", label: "المرحلة", type: "select", options: STAGES },
        notesField(),
      ]}
      formExtra={(v) => {
        const m = matMap.get(v.material_id);
        const order = orders.find((o) => o.id === v.order_id);
        const planned = order ? bom.filter((b) => b.product_id === order.product_id && b.material_id === v.material_id) : [];
        const plannedQty = planned.reduce((a, b) => a + toNum(b.qty), 0) * toNum(order?.qty);
        if (!m) return null;
        return (
          <div className="mt-3 space-y-1 rounded-lg bg-secondary p-3 text-sm">
            <div>
              تكلفة الكمية: <b className="num">{money((toNum(v.qty) / toNum(m.conversion_factor)) * toNum(m.unit_cost))}</b>
            </div>
            {plannedQty > 0 && (
              <div>
                المخطط لهذا الأمر حسب مكونات المنتج: <b className="num">{qty(plannedQty)}</b> {units.get(m.usage_unit_id) ?? ""}
              </div>
            )}
          </div>
        );
      }}
      columns={[
        { key: "code", label: "الكود", primary: true },
        { key: "date", label: "التاريخ", type: "date" },
        { key: "order_code", label: "الأمر" },
        { key: "product_name", label: "المنتج", hideOnMobile: true },
        { key: "material_name", label: "المادة" },
        {
          key: "qty",
          label: "الكمية",
          render: (r) => (
            <span className="num">
              {qty(r.qty)} {units.get(matMap.get(r.material_id)?.usage_unit_id) ?? ""}
            </span>
          ),
          csv: (r) => toNum(r.qty),
        },
        { key: "stage", label: "المرحلة", hideOnMobile: true },
        { key: "cost", label: "التكلفة", type: "money" },
      ]}
    />
  );
}
