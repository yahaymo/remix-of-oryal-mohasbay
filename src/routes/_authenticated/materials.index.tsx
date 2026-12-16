import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CrudPage } from "@/components/erp/CrudPage";
import { Badge, RefFilter, StatCard, StatGrid } from "@/components/erp/kit";
import { NativeSelect } from "@/components/erp/kit";
import { useLookup, useRows, type Row } from "@/lib/erp/db";
import { ItemThumb, useImageUrls } from "@/components/erp/ItemImage";
import { activeField } from "@/lib/erp/fields";
import { STAGES } from "@/lib/erp/labels";
import { money, qty, sum, toNum } from "@/lib/erp/format";
import { packBreakdown, parsePacks, unitChoices } from "@/lib/erp/packs";
import { CatalogImport } from "@/components/erp/CatalogImport";

export const Route = createFileRoute("/_authenticated/materials/")({
  head: () => ({
    meta: [
      { title: "المواد الأولية والمخزون — المحاسب الذكي" },
      { name: "description", content: "المواد الأولية والمخزون ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "المواد الأولية والمخزون — المحاسب الذكي" },
      { property: "og:description", content: "المواد الأولية والمخزون ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Materials,
});

const TRACKING = [
  { value: "exact", label: "بدقة لكل منتج (ألواح، مفصلات، أقفال)" },
  { value: "bulk", label: "عامة تُصرف يدوياً (غراء، مسامير)" },
];

function Materials() {
  const units = useLookup("units");
  const cats = useLookup("material_categories");
  const [cat, setCat] = useState("");
  const [tracking, setTracking] = useState("");
  const extra = useRows("materials", { select: "id,image_url,tracking,packs", order: "code" }).data ?? [];
  const photos = new Map(extra.map((m) => [m.id, m.image_url as string | null]));
  const info = new Map(extra.map((m) => [m.id, m]));
  const urls = useImageUrls([...photos.values()]);
  const breakdown = (r: Row) => {
    const levels = unitChoices({ conversion_factor: r.conversion_factor, packs: info.get(r.id)?.packs }, units.get(r.purchase_unit_id) ?? "", units.get(r.usage_unit_id) ?? "");
    return packBreakdown(toNum(r.stock) * (toNum(r.conversion_factor) || 1), levels, units.get(r.usage_unit_id) ?? "");
  };
  return (
    <CrudPage
      title="المواد الأولية والمخزون"
      subtitle="الرصيد يُحسب تلقائياً: الافتتاحي + المشتريات − المرتجعات − الاستهلاك والصرف. يظهر بالكرتون والباكت والحبة"
      table="materials"
      view="v_material_stock"
      module="purchases"
      newLabel="مادة جديدة"
      order="code"
      ascending
      searchKeys={["code", "name", "location"]}
      filterRows={(rows) => rows.filter((r) => (!cat || r.category_id === cat) && (!tracking || (info.get(r.id)?.tracking ?? "exact") === tracking))}
      toolbarExtra={
        <>
          <RefFilter table="material_categories" value={cat} onChange={setCat} allLabel="كل التصنيفات" />
          <NativeSelect aria-label="طريقة الصرف" className="w-auto" value={tracking} onChange={setTracking} placeholder="كل طرق الصرف" options={TRACKING} />
          <CatalogImport kind="materials" />
        </>
      }
      prepare={(payload, values) => {
        const raw = Array.isArray(values.packs) ? values.packs : [];
        if (raw.some((p: Row) => String(p.name ?? "").trim() && !(toNum(p.factor) > 0))) return "اكتب محتوى كل عبوة (كم وحدة استخدام بداخلها)";
        if (raw.some((p: Row) => !String(p.name ?? "").trim() && toNum(p.factor) > 0)) return "اكتب اسم كل عبوة";
        return { ...payload, packs: parsePacks(raw) };
      }}
      stats={(rows) => (
        <StatGrid cols={3}>
          <StatCard label="عدد المواد" value={rows.length} />
          <StatCard label="قيمة المخزون" tone="gold" value={money(sum(rows, (r) => r.stock_value))} />
          <StatCard
            label="تحت الحد الأدنى"
            tone="danger"
            value={rows.filter((r) => toNum(r.min_qty) > 0 && toNum(r.stock) <= toNum(r.min_qty)).length}
          />
        </StatGrid>
      )}
      fields={[
        { name: "name", label: "اسم المادة", required: true },
        { name: "category_id", label: "التصنيف", type: "ref", ref: "material_categories", required: true, quickAdd: "material_categories" },
        {
          name: "tracking",
          label: "طريقة الصرف في الإنتاج",
          type: "select",
          required: true,
          default: "exact",
          options: TRACKING,
          help: "«عامة» للمواد التي لا تُحسب لكل منتج (الغراء، المسامير): تُصرف من شاشة «صرف مواد عامة» وتُقدَّر تكلفتها ضمن «مصروف صناعي» في بطاقة المنتج.",
        },
        { name: "usage_unit_id", label: "وحدة الاستخدام (أصغر وحدة: حبة، متر…)", type: "ref", ref: "units", required: true, quickAdd: "units" },
        { name: "purchase_unit_id", label: "وحدة الشراء الأساسية (كرتون، لوح…)", type: "ref", ref: "units", required: true, quickAdd: "units" },
        {
          name: "conversion_factor",
          label: "كم وحدة استخدام في وحدة الشراء؟",
          type: "number",
          required: true,
          min: 0.0001,
          default: 1,
          help: "مثال: كرتون مفصلات أبواب = 200 حبة، كرتون أقفال = 240 حبة (20 باكت × 12)، اللوح = 2.98 متر مربع",
        },
        {
          name: "packs",
          label: "عبوات شراء أخرى (اختياري)",
          type: "packs",
          help: "إذا كنت تشتري المادة أحياناً بعبوة أخرى: مثال «باكت = 12» حبة. عند الشراء تختار العبوة وتُحوَّل الكمية تلقائياً.",
        },
        { name: "unit_cost", label: "تكلفة وحدة الشراء", type: "number", min: 0, default: 0, help: "تتحدث تلقائياً مع كل فاتورة شراء" },
        { name: "opening_qty", label: "الكمية الافتتاحية (بوحدة الشراء)", type: "number", min: 0, default: 0 },
        { name: "min_qty", label: "الحد الأدنى للمخزون", type: "number", min: 0, default: 0 },
        { name: "stage", label: "مرحلة الاستخدام في الإنتاج", type: "select", options: STAGES },
        { name: "location", label: "الموقع / المخزن" },
        { name: "image_url", label: "صورة المادة", type: "image" },
        { name: "notes", label: "ملاحظات", type: "textarea" },
        activeField,
      ]}
      columns={[
        {
          key: "name",
          label: "المادة",
          primary: true,
          render: (r) => (
            <span className="flex items-center gap-2">
              <ItemThumb url={urls.get(photos.get(r.id) ?? "")} alt={r.name} className="size-8" />
              {r.name}
            </span>
          ),
          csv: (r) => r.name,
        },
        { key: "code", label: "الكود" },
        { key: "category_id", label: "التصنيف", ref: cats, hideOnMobile: true },
        {
          key: "stock",
          label: "الرصيد الحالي",
          render: (r) => (
            <span className="num">
              {qty(r.stock)} {units.get(r.purchase_unit_id) ?? ""}
            </span>
          ),
          csv: (r) => toNum(r.stock),
          tone: (r) => (toNum(r.min_qty) > 0 && toNum(r.stock) <= toNum(r.min_qty) ? "danger" : undefined),
        },
        {
          key: "usage",
          label: "تفصيل الرصيد",
          render: (r) => <span className="num whitespace-nowrap text-xs">{breakdown(r)}</span>,
          csv: (r) => breakdown(r),
        },
        {
          key: "tracking",
          label: "الصرف",
          render: (r) => ((info.get(r.id)?.tracking ?? "exact") === "bulk" ? <Badge tone="info">عامة</Badge> : <Badge>بدقة</Badge>),
          csv: (r) => ((info.get(r.id)?.tracking ?? "exact") === "bulk" ? "عامة" : "بدقة"),
          hideOnMobile: true,
        },
        { key: "unit_cost", label: "تكلفة الوحدة", type: "money" },
        { key: "stock_value", label: "قيمة المخزون", type: "money", hideOnMobile: true },
        {
          key: "status",
          label: "الحالة",
          render: (r) =>
            toNum(r.stock) <= 0 ? (
              <Badge tone="danger">نفد</Badge>
            ) : toNum(r.min_qty) > 0 && toNum(r.stock) <= toNum(r.min_qty) ? (
              <Badge tone="warning">منخفض</Badge>
            ) : (
              <Badge tone="success">متوفر</Badge>
            ),
          hideOnMobile: true,
        },
      ]}
    />
  );
}
