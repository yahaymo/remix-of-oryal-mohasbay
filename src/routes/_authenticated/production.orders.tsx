import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { CrudPage } from "@/components/erp/CrudPage";
import { Badge, NativeSelect, StatCard, StatGrid } from "@/components/erp/kit";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CompleteOrderDialog, ProductionOrderDialog, StageBalanceCards } from "@/components/erp/ProductionOrderForm";
import { db, errorMessage, useRows, type Row } from "@/lib/erp/db";
import { PRODUCTION_STATUSES, PRODUCTION_STATUS_LABEL, PRODUCTION_STATUS_TONE } from "@/lib/erp/labels";
import { money, qty, sum, toNum } from "@/lib/erp/format";
import { useMe } from "@/hooks/use-me";
import { baseLabel } from "@/lib/erp/production";
import type { Department } from "@/lib/erp/stages";

export const Route = createFileRoute("/_authenticated/production/orders")({
  head: () => ({
    meta: [
      { title: "أوامر الإنتاج: النجارة والدهان — المحاسب الذكي" },
      { name: "description", content: "أوامر قسم النجارة والتجميع والصنفرة وأوامر قسم الدهان والتشطيب، مع الرصيد الجاهز للدهان وتكلفة كل مرحلة." },
      { property: "og:title", content: "أوامر الإنتاج: النجارة والدهان — المحاسب الذكي" },
      { property: "og:description", content: "أوامر قسم النجارة والتجميع والصنفرة وأوامر قسم الدهان والتشطيب، مع الرصيد الجاهز للدهان وتكلفة كل مرحلة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Orders,
});

function Orders() {
  const products = useRows("products", { select: "id,name,model,kind", order: "name", ascending: true }).data ?? [];
  const productMap = new Map(products.map((p) => [p.id, p]));
  const costs = useRows("v_production_order_costs", { order: "date" }).data ?? [];
  const costMap = new Map(costs.map((c) => [c.id, c]));
  const options = useRows("product_options", { order: "name", ascending: true }).data ?? [];
  const [department, setDepartment] = useState<Department>("carpentry");
  const [status, setStatus] = useState("");
  const [model, setModel] = useState("");
  const [color, setColor] = useState("");
  const [editing, setEditing] = useState<Row | null | undefined>(undefined);
  const [completing, setCompleting] = useState<Row | null>(null);
  const { can } = useMe();
  const painting = department === "painting";

  return (
    <>
      <Tabs value={department} onValueChange={(v) => setDepartment(v as Department)} dir="rtl" className="mb-3">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="carpentry">قسم النجارة والصنفرة</TabsTrigger>
          <TabsTrigger value="painting">قسم الدهان والتشطيب</TabsTrigger>
        </TabsList>
      </Tabs>
      <StageBalanceCards />
      <CrudPage
        key={department}
        title={painting ? "أوامر الدهان والتشطيب" : "أوامر النجارة والتجميع والصنفرة"}
        subtitle={painting ? "يُختار المنتج من الرصيد الجاهز للدهان مع لون الدفعة ومواد الدهان" : "عند إتمام الصنفرة تتحول الكمية تلقائياً إلى رصيد «جاهز للدهان»"}
        table="production_orders"
        module="production"
        newLabel={painting ? "أمر دهان جديد" : "أمر نجارة جديد"}
        onNew={() => setEditing(null)}
        onEdit={async (row) => {
          const { data, error } = await db.from("production_orders").select("*").eq("id", row.id).maybeSingle();
          if (error || !data) return toast.error(error ? errorMessage(error) : "الأمر غير موجود");
          setEditing(data as Row);
        }}
        order="date"
        dateKey="date"
        branchFilter
        searchKeys={["code", "notes", "stage", "product_name", "color"]}
        filterRows={(rows) =>
          rows
            .filter((r) => r.department === department)
            .map((r): Row => ({ ...r, product_name: baseLabel(productMap.get(r.product_id)) }))
            .filter((r) => (!status || r.status === status) && (!model || productMap.get(r.product_id)?.model === model) && (!color || r.color === color))
        }
        toolbarExtra={
          <>
            <NativeSelect className="w-auto" value={status} onChange={setStatus} placeholder="كل الحالات" options={PRODUCTION_STATUSES} aria-label="الحالة" />
            <NativeSelect className="w-auto" value={model} onChange={setModel} placeholder="كل الموديلات" options={options.filter((o) => o.kind === "model").map((o) => ({ value: o.name, label: o.name }))} aria-label="الموديل" />
            {painting && <NativeSelect className="w-auto" value={color} onChange={setColor} placeholder="كل الألوان" options={options.filter((o) => o.kind === "color").map((o) => ({ value: o.name, label: o.name }))} aria-label="اللون" />}
          </>
        }
        stats={(rows) => (
          <StatGrid cols={4}>
            <StatCard label="أوامر مفتوحة" tone="warning" value={rows.filter((r) => r.status === "in_progress" || r.status === "planned").length} />
            <StatCard label={painting ? "كمية قيد الدهان" : "كمية قيد النجارة"} value={qty(sum(rows.filter((r) => r.status === "in_progress" || r.status === "planned"), (r) => r.qty))} />
            <StatCard label={painting ? "كمية مدهونة مكتملة" : "كمية أتمّت الصنفرة"} tone="success" value={qty(sum(rows.filter((r) => r.status === "completed"), (r) => r.qty))} />
            <StatCard label={painting ? "مواد الدهان المصروفة" : "مواد النجارة المصروفة"} tone="gold" value={money(sum(rows, (r) => costMap.get(r.id)?.material_cost))} />
          </StatGrid>
        )}
        rowActions={(row) =>
          can("production") && row.status !== "completed" && row.status !== "cancelled" ? (
            <Button variant="ghost" size="icon" className="size-8 text-success" title={painting ? "اعتماد اكتمال الدهان" : "اعتماد إتمام الصنفرة"} aria-label={painting ? "اعتماد اكتمال الدهان" : "اعتماد إتمام الصنفرة"} onClick={() => setCompleting(row)}>
              <CheckCircle2 />
            </Button>
          ) : null
        }
        fields={[]}
        columns={[
          { key: "code", label: "الأمر", primary: true },
          { key: "date", label: "التاريخ", type: "date" },
          { key: "product_name", label: "الصنف - الموديل" },
          ...(painting ? [{ key: "color", label: "اللون", render: (r: Row) => <Badge tone="gold">{r.color}</Badge>, csv: (r: Row) => r.color ?? "" }] : []),
          { key: "qty", label: "الكمية", type: "qty" },
          { key: "stage", label: "المرحلة", render: (r) => r.stage || "—", csv: (r) => r.stage ?? "" },
          { key: "status", label: "الحالة", render: (r) => <Badge tone={PRODUCTION_STATUS_TONE[r.status]}>{PRODUCTION_STATUS_LABEL[r.status]}</Badge>, csv: (r) => PRODUCTION_STATUS_LABEL[r.status] ?? "" },
          { key: "material_cost", label: "المواد المصروفة", render: (r) => <span className="num">{money(costMap.get(r.id)?.material_cost)}</span>, csv: (r) => toNum(costMap.get(r.id)?.material_cost) },
          { key: "unit_cost", label: painting ? "تكلفة الدهان/قطعة" : "تكلفة النجارة/قطعة", render: (r) => <span className="num">{money(costMap.get(r.id)?.material_unit_cost)}</span>, csv: (r) => toNum(costMap.get(r.id)?.material_unit_cost) },
          { key: "due_date", label: "موعد الإنجاز", type: "date" },
        ]}
      />
      {editing !== undefined && <ProductionOrderDialog department={department} order={editing} onClose={() => setEditing(undefined)} />}
      {completing && <CompleteOrderDialog order={completing} onClose={() => setCompleting(null)} />}
    </>
  );
}
