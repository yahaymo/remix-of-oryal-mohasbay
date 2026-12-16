import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup, useRows } from "@/lib/erp/db";
import { branchField, dateField, notesField } from "@/lib/erp/fields";
import { money, qty, sum, toNum } from "@/lib/erp/format";
import { packBreakdown, unitChoices } from "@/lib/erp/packs";

export const Route = createFileRoute("/_authenticated/materials/issues")({
  head: () => ({
    meta: [
      { title: "صرف مواد عامة — المحاسب الذكي" },
      { name: "description", content: "صرف الغراء والمسامير والمواد العامة من المخزن إلى الورشة ضمن نظام المحاسب الذكي." },
      { property: "og:title", content: "صرف مواد عامة — المحاسب الذكي" },
      { property: "og:description", content: "صرف الغراء والمسامير والمواد العامة من المخزن إلى الورشة ضمن نظام المحاسب الذكي." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MaterialIssues,
});

function MaterialIssues() {
  const units = useLookup("units");
  const stock = useRows("v_material_stock", { order: "name", ascending: true }).data ?? [];
  const extra = useRows("materials", { select: "id,name,tracking,packs,usage_unit_id,purchase_unit_id,conversion_factor,unit_cost,active", order: "name", ascending: true }).data ?? [];
  const byId = new Map(extra.map((m) => [m.id, m]));
  const stockById = new Map(stock.map((m) => [m.id, m]));
  const unitCostPerUsage = (id: string) => {
    const m = byId.get(id);
    return m ? toNum(m.unit_cost) / (toNum(m.conversion_factor) || 1) : 0;
  };
  const left = (id: string) => {
    const m = byId.get(id);
    const s = stockById.get(id);
    if (!m || !s) return "";
    const levels = unitChoices(m, units.get(m.purchase_unit_id) ?? "", units.get(m.usage_unit_id) ?? "");
    return packBreakdown(toNum(s.stock) * (toNum(m.conversion_factor) || 1), levels, units.get(m.usage_unit_id) ?? "");
  };

  return (
    <CrudPage
      title="صرف مواد عامة"
      subtitle="للمواد التي لا تُحسب لكل منتج بدقة (الغراء، المسامير…): سجّل ما تأخذه الورشة من المخزن ليُخصم من الرصيد"
      table="material_issues"
      module="production"
      newLabel="تسجيل صرف"
      order="date"
      dateKey="date"
      branchFilter
      searchKeys={["code", "notes"]}
      stats={(rows) => (
        <StatGrid cols={2}>
          <StatCard label="عدد مرات الصرف" value={rows.length} />
          <StatCard label="تكلفة تقديرية للمصروف" tone="gold" value={money(sum(rows, (r) => toNum(r.qty) * unitCostPerUsage(r.material_id)))} />
        </StatGrid>
      )}
      fields={[
        dateField(),
        {
          name: "material_id",
          label: "المادة",
          type: "ref",
          ref: "materials",
          refSelect: "id,name,tracking,active",
          refFormat: (r) => `${r.name}${r.tracking === "bulk" ? "" : " (تُحسب بدقة)"}${left(r.id) ? ` — الرصيد ${left(r.id)}` : ""}`,
          refFilter: (r) => r.active !== false,
          required: true,
        },
        {
          name: "qty",
          label: "الكمية المصروفة (بوحدة الاستخدام)",
          type: "number",
          required: true,
          min: 0.0001,
          help: "مثال: علبة غراء = 1، باكت مسامير = 1 إذا كانت وحدة الاستخدام علبة / باكت",
        },
        branchField(),
        notesField("لأي شغل؟ (اختياري)"),
      ]}
      columns={[
        { key: "code", label: "الرقم", primary: true },
        { key: "date", label: "التاريخ", type: "date" },
        { key: "material_id", label: "المادة", render: (r) => byId.get(r.material_id)?.name ?? "—", csv: (r) => byId.get(r.material_id)?.name ?? "" },
        {
          key: "qty",
          label: "الكمية",
          render: (r) => <span className="num">{qty(r.qty)} {units.get(byId.get(r.material_id)?.usage_unit_id) ?? ""}</span>,
          csv: (r) => toNum(r.qty),
        },
        { key: "cost", label: "التكلفة التقديرية", render: (r) => <span className="num">{money(toNum(r.qty) * unitCostPerUsage(r.material_id))}</span>, csv: (r) => toNum(r.qty) * unitCostPerUsage(r.material_id), hideOnMobile: true },
        { key: "notes", label: "البيان", hideOnMobile: true },
      ]}
    />
  );
}
