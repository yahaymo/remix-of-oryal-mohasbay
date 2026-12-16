import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Printer } from "lucide-react";
import { CrudPage } from "@/components/erp/CrudPage";
import { RpcFormDialog } from "@/components/erp/RpcFormDialog";
import { Badge, StatCard, StatGrid } from "@/components/erp/kit";
import { Button } from "@/components/ui/button";
import type { FieldDef } from "@/components/erp/form";
import type { Row } from "@/lib/erp/db";
import { money, sum, today } from "@/lib/erp/format";
import { CUSTOM_STATUSES, CUSTOM_STATUS_LABEL, STATUS_TONE } from "@/lib/erp/labels";
import { useSettings } from "@/hooks/use-me";

export const Route = createFileRoute("/_authenticated/sales/custom-orders")({
  head: () => ({
    meta: [
      { title: "طلبيات التفصيل الخاص والعربون — المحاسب الذكي" },
      { name: "description", content: "متابعة داخلية لمقاسات ومواصفات طلبيات التفصيل والعربون وتاريخ التسليم." },
      { property: "og:title", content: "طلبيات التفصيل الخاص والعربون — المحاسب الذكي" },
      { property: "og:description", content: "متابعة داخلية لمقاسات ومواصفات طلبيات التفصيل والعربون وتاريخ التسليم." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CustomOrders,
});

const FIELDS: FieldDef[] = [
  { name: "date", label: "التاريخ", type: "date", required: true, default: today },
  { name: "customer_id", label: "العميل", type: "ref", ref: "customers", required: true, quickAdd: "customers" },
  { name: "title", label: "وصف الطلب", required: true, full: true, placeholder: "مثال: دولاب 4 أبواب تفصيل" },
  { name: "measurements", label: "المقاسات", type: "textarea", full: true },
  { name: "specs", label: "المواصفات", type: "textarea", full: true },
  { name: "color", label: "اللون" },
  { name: "branch_id", label: "الفرع", type: "ref", ref: "branches" },
  { name: "total_price", label: "السعر المتفق", type: "number", min: 0, required: true },
  { name: "deposit", label: "العربون", type: "number", min: 0, default: 0 },
  { name: "account_id", label: "صندوق استلام العربون", type: "ref", ref: "accounts", show: (v) => Number(v.deposit) > 0 },
  { name: "delivery_date", label: "تاريخ التسليم", type: "date" },
  { name: "status", label: "الحالة", type: "select", options: CUSTOM_STATUSES, default: "new" },
  { name: "notes", label: "ملاحظات", type: "textarea", full: true },
];

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

function printReceipt(r: Row, company: string, currency: string) {
  const w = window.open("", "_blank");
  if (!w) return;
  const line = (k: string, v: unknown) => (v ? `<tr><th>${k}</th><td>${esc(v)}</td></tr>` : "");
  w.document.write(`<html dir="rtl"><head><meta charset="utf-8"><title>سند استلام ${esc(r.code)}</title>
<style>body{font-family:system-ui,sans-serif;padding:24px;max-width:700px;margin:auto}h1{font-size:20px;margin:0}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #999;padding:8px;text-align:right;vertical-align:top}th{width:30%;background:#f2f2f2}.sign{display:flex;justify-content:space-between;margin-top:48px}</style></head><body>
<h1>${esc(company)}</h1><h2>سند استلام طلب تفصيل وعربون</h2>
<table>${line("رقم الطلب", r.code)}${line("التاريخ", r.date)}${line("العميل", r.customer_name)}${line("الهاتف", r.customer_phone)}${line("الطلب", r.title)}${line("المقاسات", r.measurements)}${line("المواصفات", r.specs)}${line("اللون", r.color)}
${line("السعر المتفق", money(r.total_price) + " " + currency)}${line("العربون المستلم", money(r.deposit) + " " + currency)}${line("المتبقي", money(r.remaining) + " " + currency)}${line("تاريخ التسليم", r.delivery_date)}${line("ملاحظات", r.notes)}</table>
<div class="sign"><span>توقيع المستلم: ............</span><span>توقيع العميل: ............</span></div>
<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}

function CustomOrders() {
  const settings = useSettings();
  const [edit, setEdit] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <CrudPage
        title="طلبيات التفصيل الخاص والعربون"
        subtitle="متابعة داخلية فقط — لا تُرسل أي رسائل للعميل"
        table="custom_orders"
        view="v_custom_orders"
        module="sales"
        newLabel="طلب تفصيل جديد"
        dateKey="date"
        branchFilter
        searchKeys={["code", "customer_name", "title", "color"]}
        fields={FIELDS}
        onNew={() => { setEdit(null); setOpen(true); }}
        onEdit={(r) => { setEdit(r); setOpen(true); }}
        stats={(rows) => (
          <StatGrid cols={4}>
            <StatCard label="طلبات مفتوحة" tone="warning" value={rows.filter((r) => !["delivered", "cancelled"].includes(r.status)).length} />
            <StatCard label="متأخرة" tone="danger" value={rows.filter((r) => !["delivered", "cancelled"].includes(r.status) && r.delivery_date && r.delivery_date < today()).length} />
            <StatCard label="العربون المستلم" tone="info" value={money(sum(rows, (r) => r.deposit))} />
            <StatCard label="المتبقي على العملاء" tone="gold" value={money(sum(rows.filter((r) => r.status !== "cancelled"), (r) => r.remaining))} />
          </StatGrid>
        )}
        rowActions={(r) => (
          <Button size="sm" variant="ghost" onClick={() => printReceipt(r, settings.company_name, settings.currency)} aria-label="طباعة سند الاستلام">
            <Printer className="h-4 w-4" />
          </Button>
        )}
        columns={[
          { key: "code", label: "الرقم", primary: true },
          { key: "customer_name", label: "العميل" },
          { key: "title", label: "الطلب" },
          { key: "delivery_date", label: "التسليم", type: "date" },
          { key: "total_price", label: "السعر", type: "money" },
          { key: "deposit", label: "العربون", type: "money" },
          { key: "remaining", label: "المتبقي", type: "money" },
          { key: "status", label: "الحالة", render: (r) => <Badge tone={STATUS_TONE[r.status] ?? "default"}>{CUSTOM_STATUS_LABEL[r.status] ?? r.status}</Badge>, csv: (r) => CUSTOM_STATUS_LABEL[r.status] ?? r.status },
        ]}
      />
      <RpcFormDialog open={open} onClose={() => setOpen(false)} title={edit ? "تعديل طلب التفصيل" : "طلب تفصيل جديد"} fields={FIELDS} initial={edit} fn="save_custom_order" />
    </>
  );
}
