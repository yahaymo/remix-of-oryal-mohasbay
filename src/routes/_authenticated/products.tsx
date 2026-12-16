import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Palette, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ProductCostingEditor } from "@/components/erp/ProductCosting";
import { CrudPage, useDeleteFlow } from "@/components/erp/CrudPage";
import { Badge, DataList, NativeSelect, Panel, SearchBox, StatCard, StatGrid, Toolbar } from "@/components/erp/kit";
import { FormFields, type FieldDef } from "@/components/erp/form";
import { QuickAddButton } from "@/components/erp/QuickAdd";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { db, errorMessage, useRows, useRpc, useSaveRow, type Row } from "@/lib/erp/db";
import { money, qty, sum, toNum } from "@/lib/erp/format";
import { useMe } from "@/hooks/use-me";
import { ItemThumb, useImageUrls } from "@/components/erp/ItemImage";
import { baseLabel, isBaseProduct, isFinished, variantName } from "@/lib/erp/production";
import { CatalogImport } from "@/components/erp/CatalogImport";

export const Route = createFileRoute("/_authenticated/products")({
  head: () => ({
    meta: [
      { title: "المنتجات والأصناف الملوّنة — المحاسب الذكي" },
      { name: "description", content: "تعريف المنتج الأساسي (الصنف والموديل والمقاس) ومواد النجارة، ومتابعة المنتجات التامة بألوانها وتكلفتها." },
      { property: "og:title", content: "المنتجات والأصناف الملوّنة — المحاسب الذكي" },
      { property: "og:description", content: "تعريف المنتج الأساسي (الصنف والموديل والمقاس) ومواد النجارة، ومتابعة المنتجات التامة بألوانها وتكلفتها." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Products,
});

function Products() {
  const [tab, setTab] = useState("base");
  return (
    <Tabs value={tab} onValueChange={setTab} dir="rtl">
      <TabsList className="mb-3 h-auto flex-wrap">
        <TabsTrigger value="base">المنتجات الأساسية (بدون لون)</TabsTrigger>
        <TabsTrigger value="colored">المنتجات التامة باللون</TabsTrigger>
      </TabsList>
      <TabsContent value="base">
        <BaseProducts />
      </TabsContent>
      <TabsContent value="colored">
        <ColoredProducts />
      </TabsContent>
    </Tabs>
  );
}

function useModelOptions() {
  const options = useRows("product_options", { order: "name", ascending: true }).data ?? [];
  return {
    models: options.filter((o) => o.kind === "model").map((o) => ({ value: o.name as string, label: o.name as string })),
    colors: options.filter((o) => o.kind === "color").map((o) => ({ value: o.name as string, label: o.name as string })),
  };
}

function BaseProducts() {
  const costs = useRows("v_product_costs", { order: "code" }).data ?? [];
  const stock = useRows("v_product_stock", { order: "code" }).data ?? [];
  const stages = useRows("v_production_stage_stock", { order: "name", ascending: true }).data ?? [];
  const costMap = new Map(costs.map((c) => [c.id, c]));
  const stockMap = new Map(stock.map((s) => [s.id, s]));
  const stageOf = (id: string) => stages.filter((s) => s.product_id === id);
  const coloredOf = (id: string) => stock.filter((s) => s.base_product_id === id);
  const [bomFor, setBomFor] = useState<Row | null>(null);
  const [model, setModel] = useState("");
  const { models } = useModelOptions();
  const photos = useRows("products", { select: "id,image_url", order: "code" }).data ?? [];
  const urls = useImageUrls(photos.map((p) => p.image_url));

  return (
    <>
      <CrudPage
        title="المنتجات الأساسية"
        subtitle="اسم الصنف + الموديل (+ المقاس) ومواد النجارة والتجميع والصنفرة — اللون يُحدد لاحقاً في أمر الدهان"
        table="products"
        module="production"
        newLabel="منتج أساسي جديد"
        onNew={() => setBomFor({})}
        onEdit={async (row) => {
          const { data, error } = await db.from("products").select("*").eq("id", row.id).maybeSingle();
          if (error || !data) return toast.error(error ? errorMessage(error) : "المنتج غير موجود");
          setBomFor(data as Row);
        }}
        order="code"
        ascending
        branchFilter
        searchKeys={["code", "name", "model", "size"]}
        filterRows={(rows) => rows.filter((r) => isBaseProduct(r) && (!model || String(r.model ?? "").trim() === model))}
        toolbarExtra={<><NativeSelect className="w-auto min-w-[140px]" aria-label="الموديل" value={model} onChange={setModel} placeholder="كل الموديلات" options={models} /><CatalogImport kind="products" /></>}
        stats={(rows) => (
          <StatGrid cols={4}>
            <StatCard label="المنتجات الأساسية" value={rows.length} />
            <StatCard label="قيد النجارة والتجميع" tone="warning" value={qty(sum(rows, (r) => sum(stageOf(r.id), (s) => s.in_carpentry)))} />
            <StatCard label="جاهز للدهان" tone="info" value={qty(sum(rows, (r) => sum(stageOf(r.id), (s) => s.ready_for_paint)))} />
            <StatCard label="تام باللون (قطع)" tone="success" value={qty(sum(rows, (r) => sum(coloredOf(r.id), (s) => s.stock)))} />
          </StatGrid>
        )}
        fields={[]}
        columns={[
          {
            key: "name",
            label: "اسم الصنف",
            primary: true,
            render: (r) => (
              <span className="flex items-center gap-2">
                <ItemThumb url={urls.get(r.image_url ?? "")} alt={r.name} className="size-8" />
                {r.name}
              </span>
            ),
            csv: (r) => r.name,
          },
          { key: "model", label: "الموديل / الشكل", render: (r) => r.model || "—", csv: (r) => r.model ?? "" },
          { key: "size", label: "المقاس", render: (r) => r.size || "—", csv: (r) => r.size ?? "" },
          { key: "code", label: "الكود" },
          { key: "kind", label: "النوع", render: (r) => (r.kind === "semi" ? "نصف مصنع" : "منتج يُدهن"), csv: (r) => (r.kind === "semi" ? "نصف مصنع" : "منتج يُدهن") },
          { key: "unit_cost", label: "تكلفة النجارة للقطعة", render: (r) => <span className="num">{money(costMap.get(r.id)?.unit_cost)}</span>, csv: (r) => toNum(costMap.get(r.id)?.unit_cost) },
          { key: "in_carpentry", label: "قيد النجارة", render: (r) => <span className="num">{qty(sum(stageOf(r.id), (s) => s.in_carpentry))}</span>, csv: (r) => sum(stageOf(r.id), (s) => s.in_carpentry) },
          { key: "ready", label: "جاهز للدهان", render: (r) => <span className="num font-bold text-info">{qty(sum(stageOf(r.id), (s) => s.ready_for_paint))}</span>, csv: (r) => sum(stageOf(r.id), (s) => s.ready_for_paint) },
          { key: "in_painting", label: "قيد الدهان", render: (r) => <span className="num">{qty(sum(stageOf(r.id), (s) => s.in_painting))}</span>, csv: (r) => sum(stageOf(r.id), (s) => s.in_painting) },
          {
            key: "stock",
            label: "تام / مخزون",
            render: (r) => <span className="num">{qty(isFinished(r) ? sum(coloredOf(r.id), (s) => s.stock) : stockMap.get(r.id)?.stock)}</span>,
            csv: (r) => (isFinished(r) ? sum(coloredOf(r.id), (s) => s.stock) : toNum(stockMap.get(r.id)?.stock)),
          },
          { key: "colors", label: "الألوان", render: (r) => (coloredOf(r.id).length ? coloredOf(r.id).map((c) => c.color).join("، ") : "—"), csv: (r) => coloredOf(r.id).map((c) => c.color).join("، ") },
        ]}
      />
      {bomFor && <BomDialog product={bomFor} onClose={() => setBomFor(null)} />}
    </>
  );
}

function BomDialog({ product, onClose }: { product: Row; onClose: () => void }) {
  const { can } = useMe();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[95vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-right">{product.id ? `المنتج «${baseLabel(product)}»` : "منتج أساسي جديد"}</DialogTitle>
        </DialogHeader>
        <ProductCostingEditor product={product} withDetails canEdit={can("production")} onSaved={onClose} onCancel={onClose} />
      </DialogContent>
    </Dialog>
  );
}

const variantFields: FieldDef[] = [
  { name: "sale_price", label: "سعر البيع", type: "number", min: 0, required: true },
  { name: "active", label: "منتج نشط", type: "switch" },
  { name: "image_url", label: "صورة المنتج باللون", type: "image", full: true },
  { name: "notes", label: "ملاحظات", type: "textarea", full: true },
];

function ColoredProducts() {
  const { can, canDelete } = useMe();
  const stock = useRows("v_product_stock", { order: "name", ascending: true });
  const stageCosts = useRows("v_product_stage_costs", { order: "name", ascending: true }).data ?? [];
  const products = useRows("products", { select: "id,name,model,kind,active,base_product_id,image_url", order: "name", ascending: true }).data ?? [];
  const costMap = new Map(stageCosts.map((c) => [c.id, c]));
  const productMap = new Map(products.map((p) => [p.id, p]));
  const urls = useImageUrls(products.map((p) => p.image_url));
  const { models, colors } = useModelOptions();
  const [search, setSearch] = useState("");
  const [model, setModel] = useState("");
  const [color, setColor] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [adding, setAdding] = useState(false);
  const del = useDeleteFlow("products");

  const rows = useMemo(() => {
    const s = search.trim();
    return (stock.data ?? [])
      .filter((r) => r.base_product_id)
      .filter((r) => (!model || r.model === model) && (!color || r.color === color) && (!s || String(r.name).includes(s) || String(r.code ?? "").includes(s)))
      .map((r): Row => {
        const c = costMap.get(r.id);
        return {
          ...r,
          base_name: baseLabel(productMap.get(r.base_product_id)),
          carpentry: toNum(c?.carpentry_unit_cost),
          painting: toNum(c?.painting_unit_cost),
          other: toNum(c?.other_unit_cost),
          total: toNum(c?.total_unit_cost),
          margin: toNum(c?.unit_margin),
          value: toNum(r.stock) * toNum(c?.total_unit_cost),
        };
      });
  }, [stock.data, costMap, productMap, search, model, color]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h2 className="text-xl font-extrabold sm:text-2xl">المنتجات التامة باللون</h2>
          <p className="mt-1 text-sm text-muted-foreground">تتكوّن تلقائياً عند اكتمال أمر الدهان باسم «الصنف - الموديل - اللون»، وهي وحدها التي تُباع</p>
        </div>
        {can("production") && (
          <Button variant="gold" onClick={() => setAdding(true)}>
            <Palette /> إضافة لون لمنتج
          </Button>
        )}
      </div>
      <StatGrid cols={4}>
        <StatCard label="أصناف ملوّنة" value={rows.length} />
        <StatCard label="قطع جاهزة للبيع" tone="success" value={qty(sum(rows, (r) => Math.max(0, toNum(r.stock))))} />
        <StatCard label="متوسط تكلفة القطعة التامة" tone="gold" value={money(rows.length ? sum(rows, (r) => r.total) / rows.length : 0)} />
        <StatCard label="قيمة المخزون بالتكلفة" tone="info" value={money(sum(rows, (r) => r.value))} />
      </StatGrid>
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} placeholder="ابحث باسم الصنف أو الكود" />
        <NativeSelect className="w-auto min-w-[140px]" aria-label="الموديل" value={model} onChange={setModel} placeholder="كل الموديلات" options={models} />
        <NativeSelect className="w-auto min-w-[130px]" aria-label="اللون" value={color} onChange={setColor} placeholder="كل الألوان" options={colors} />
      </Toolbar>
      <Panel>
        <DataList
          loading={stock.isLoading}
          rows={rows}
          exportName="المنتجات التامة باللون"
          empty="لا توجد منتجات ملوّنة بعد — تتكوّن عند اكتمال أول أمر دهان"
          columns={[
            {
              key: "name",
              label: "المنتج التام",
              primary: true,
              render: (r) => (
                <span className="flex items-center gap-2">
                  <ItemThumb url={urls.get(productMap.get(r.id)?.image_url ?? "")} alt={r.name} className="size-8" />
                  {r.name}
                </span>
              ),
              csv: (r) => r.name,
            },
            { key: "color", label: "اللون", render: (r) => <Badge tone="gold">{r.color}</Badge>, csv: (r) => r.color ?? "" },
            { key: "model", label: "الموديل", render: (r) => r.model || "—", csv: (r) => r.model ?? "" },
            { key: "stock", label: "المخزون", type: "qty", tone: (r) => (toNum(r.stock) > 0 ? "success" : "danger") },
            { key: "carpentry", label: "نجارة وصنفرة/قطعة", type: "money" },
            { key: "painting", label: "دهان وتشطيب/قطعة", type: "money" },
            { key: "other", label: "أجور ومصاريف/قطعة", type: "money" },
            { key: "total", label: "تكلفة القطعة التامة", type: "money" },
            { key: "sale_price", label: "سعر البيع", type: "money" },
            { key: "margin", label: "الربح/قطعة", type: "money", tone: (r) => (r.margin < 0 ? "danger" : "success") },
          ]}
          actions={
            can("production")
              ? (row) => (
                  <>
                    <Button variant="ghost" size="icon" className="size-8" aria-label="تعديل" onClick={async () => {
                      const { data, error } = await db.from("products").select("id,name,sale_price,active,image_url,notes").eq("id", row.id).maybeSingle();
                      if (error || !data) return void toast.error(error ? errorMessage(error) : "المنتج غير موجود");
                      setEditing({ ...data, sale_price: toNum(data.sale_price), active: data.active !== false, image_url: data.image_url ?? "", notes: data.notes ?? "" });
                    }}>
                      <Pencil />
                    </Button>
                    {canDelete && (
                      <Button variant="ghost" size="icon" className="size-8 text-destructive" aria-label="حذف" onClick={() => del.ask(row)}>
                        <Trash2 />
                      </Button>
                    )}
                  </>
                )
              : undefined
          }
        />
      </Panel>
      {editing && <VariantDialog row={editing} onClose={() => setEditing(null)} />}
      {adding && <AddColorDialog products={products} colors={colors} onClose={() => setAdding(false)} />}
      {del.dialog}
    </div>
  );
}

function VariantDialog({ row, onClose }: { row: Row; onClose: () => void }) {
  const save = useSaveRow("products");
  const [values, setValues] = useState<Row>(row);
  async function submit() {
    if (toNum(values.sale_price) < 0) return toast.error("سعر البيع لا يمكن أن يكون سالباً");
    save.mutate(
      { id: row.id, sale_price: toNum(values.sale_price), active: !!values.active, image_url: values.image_url || null, notes: values.notes || null },
      { onSuccess: () => { toast.success("تم الحفظ"); onClose(); }, onError: (e) => toast.error(errorMessage(e)) },
    );
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-right">{row.name}</DialogTitle>
        </DialogHeader>
        <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <FormFields fields={variantFields} values={values} onChange={(n, v) => setValues((x) => ({ ...x, [n]: v }))} />
          <DialogFooter className="mt-4 gap-2 sm:justify-start">
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "جارٍ الحفظ…" : "حفظ"}</Button>
            <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Creates a colored finished product without a painting order (e.g. for opening stock or a customer order). */
function AddColorDialog({ products, colors, onClose }: { products: Row[]; colors: { value: string; label: string }[]; onClose: () => void }) {
  const ensure = useRpc<{ _base: string; _color: string }>("ensure_product_variant");
  const [base, setBase] = useState("");
  const [color, setColor] = useState("");
  const bases = products.filter((p) => isBaseProduct(p) && isFinished(p) && p.active !== false);
  const b = products.find((p) => p.id === base);
  const list = color && !colors.some((c) => c.value === color) ? [{ value: color, label: color }, ...colors] : colors;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-right">إضافة لون لمنتج أساسي</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="block text-xs text-muted-foreground">المنتج الأساسي</span>
            <NativeSelect value={base} onChange={setBase} placeholder="اختر الصنف والموديل" options={bases.map((p) => ({ value: p.id, label: baseLabel(p) }))} />
          </label>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="block text-xs text-muted-foreground">اللون</span>
              <QuickAddButton kind="option:color" className="h-auto p-0 text-[11px] font-bold" onCreated={(r) => setColor(r.name)} />
            </div>
            <NativeSelect value={color} onChange={setColor} placeholder="اختر اللون" options={list} />
          </div>
          {b && color && <p className="rounded-lg bg-secondary/60 px-3 py-2 text-sm">سيُضاف: <b>{variantName(b.name, b.model, color)}</b></p>}
          <p className="text-xs text-muted-foreground">عادةً يتكوّن المنتج الملوّن تلقائياً عند اكتمال أمر الدهان. استخدم هذا لإدخال رصيد افتتاحي أو لطلب عميل بلون جديد.</p>
        </div>
        <DialogFooter className="mt-4 gap-2 sm:justify-start">
          <Button
            disabled={!base || !color || ensure.isPending}
            onClick={() =>
              ensure.mutate(
                { _base: base, _color: color },
                { onSuccess: () => { toast.success("تمت إضافة المنتج الملوّن"); onClose(); }, onError: (e) => toast.error(errorMessage(e)) },
              )
            }
          >
            <Plus /> إضافة
          </Button>
          <Button variant="outline" onClick={onClose}>إلغاء</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
