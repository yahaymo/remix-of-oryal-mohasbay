import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Badge, DataList, NativeSelect, PageHeader, Panel, PeriodFilter, SearchBox, Toolbar, usePeriod } from "@/components/erp/kit";
import { useRows } from "@/lib/erp/db";
import { fmtDateTime, inRange } from "@/lib/erp/format";
import { useMe } from "@/hooks/use-me";

export const Route = createFileRoute("/_authenticated/audit-log")({
  head: () => ({
    meta: [
      { title: "سجل العمليات — المحاسب الذكي" },
      { name: "description", content: "سجل العمليات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "سجل العمليات — المحاسب الذكي" },
      { property: "og:description", content: "سجل العمليات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuditLog,
});

const TABLE_LABEL: Record<string, string> = {
  settings: "الإعدادات",
  branches: "الفروع",
  customers: "العملاء",
  suppliers: "الموردون",
  units: "الوحدات",
  material_categories: "تصنيفات المواد",
  materials: "المواد",
  product_categories: "تصنيفات المنتجات",
  products: "المنتجات",
  accounts: "الصناديق والحافظات",
  expense_types: "أنواع المصروفات",
  workers: "العمال",
  transfers: "التحويلات",
  expenses: "المصروفات",
  sales_invoices: "فواتير البيع",
  sales_returns: "مرتجع المبيعات",
  customer_receipts: "سندات القبض",
  purchase_invoices: "فواتير الشراء",
  purchase_returns: "مرتجع المشتريات",
  supplier_payments: "سندات صرف الموردين",
  production_orders: "أوامر الإنتاج",
  production_consumption: "استهلاك المواد",
  worker_weeks: "التسجيل الأسبوعي",
  worker_drawings: "السحبيات",
  worker_payments: "سداد الأجور",
  worker_piece_jobs: "أعمال بالقطعة",
  loan_parties: "أشخاص السُلف",
  loan_entries: "حركات السُلف",
};
const ACTIONS = [
  { value: "INSERT", label: "إضافة" },
  { value: "UPDATE", label: "تعديل" },
  { value: "DELETE", label: "حذف" },
];
const ACTION_TONE: Record<string, "success" | "info" | "danger"> = { INSERT: "success", UPDATE: "info", DELETE: "danger" };

function AuditLog() {
  const { canDelete } = useMe();
  const log = useRows("audit_log", { order: "created_at" });
  const period = usePeriod("week");
  const [action, setAction] = useState("");
  const [table, setTable] = useState("");
  const [search, setSearch] = useState("");
  const rows = useMemo(
    () =>
      (log.data ?? []).filter(
        (r) =>
          inRange(r.created_at, period.range) &&
          (!action || r.action === action) &&
          (!table || r.table_name === table) &&
          (!search || [r.record_code, r.user_email].some((x) => String(x ?? "").toLowerCase().includes(search.toLowerCase()))),
      ),
    [log.data, period.range, action, table, search],
  );

  if (!canDelete) {
    return (
      <div>
        <PageHeader title="سجل العمليات" />
        <Panel>
          <p className="py-6 text-center text-sm text-muted-foreground">سجل العمليات متاح لمدير النظام والمدير العام.</p>
        </Panel>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="سجل العمليات" subtitle="كل إضافة وتعديل وحذف تُسجَّل تلقائياً مع المستخدم والوقت" />
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} placeholder="بحث بالكود أو المستخدم…" />
        <PeriodFilter state={period.state} onChange={period.setState} />
        <NativeSelect className="w-auto" value={table} onChange={setTable} placeholder="كل الأقسام" options={Object.entries(TABLE_LABEL).map(([value, label]) => ({ value, label }))} aria-label="القسم" />
        <NativeSelect className="w-auto" value={action} onChange={setAction} placeholder="كل العمليات" options={ACTIONS} aria-label="العملية" />
      </Toolbar>
      <DataList
        loading={log.isLoading}
        rows={rows}
        exportName="سجل العمليات"
        empty="لا توجد عمليات في هذه الفترة"
        columns={[
          { key: "table_name", label: "القسم", primary: true, render: (r) => TABLE_LABEL[r.table_name] ?? r.table_name },
          { key: "action", label: "العملية", render: (r) => <Badge tone={ACTION_TONE[r.action]}>{ACTIONS.find((a) => a.value === r.action)?.label}</Badge>, csv: (r) => r.action },
          { key: "record_code", label: "الكود" },
          { key: "user_email", label: "المستخدم" },
          { key: "created_at", label: "الوقت", render: (r) => fmtDateTime(r.created_at) },
        ]}
      />
    </div>
  );
}
