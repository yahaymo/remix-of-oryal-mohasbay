import { money, qty, fmtDate, fmtDateTime } from "./format";

export type AlertKind = "stock" | "debt" | "late" | "activity";
export type ErpAlert = { key: string; kind: AlertKind; title: string; detail: string; to: string };
type R = Record<string, any>;

export const ALERT_KIND_LABEL: Record<AlertKind, string> = {
  activity: "عمليات جديدة",
  late: "طلبات متأخرة",
  stock: "نقص المخزون",
  debt: "ديون العملاء",
};

const ACTIVITY: Record<string, { label: string; to: string }> = {
  sales_invoices: { label: "فاتورة بيع", to: "/sales/invoices" },
  customer_receipts: { label: "سند قبض", to: "/customer-receipts" },
  customer_appointments: { label: "موعد عميل", to: "/sales/appointments" },
  sales_returns: { label: "مرتجع مبيعات", to: "/sales/returns" },
  product_transfers: { label: "تحويل منتجات", to: "/inventory/transfers" },
  purchase_invoices: { label: "فاتورة شراء", to: "/purchases/invoices" },
  supplier_payments: { label: "سند صرف مورد", to: "/supplier-payments" },
  purchase_returns: { label: "مرتجع مشتريات", to: "/purchases/returns" },
  expenses: { label: "مصروف", to: "/expenses" },
  transfers: { label: "تحويل مالي", to: "/transfers" },
  production_orders: { label: "أمر إنتاج", to: "/production/orders" },
  worker_weeks: { label: "تسجيل أسبوعي", to: "/workers/weekly" },
  worker_drawings: { label: "سحبية عامل", to: "/workers/drawings" },
  worker_payments: { label: "سداد أجور", to: "/workers/payments" },
  profiles: { label: "حساب مستخدم", to: "/users" },
  user_roles: { label: "صلاحية مستخدم", to: "/users" },
  products: { label: "منتج", to: "/products" },
  materials: { label: "مادة أولية", to: "/materials" },
  customers: { label: "عميل", to: "/customers" },
  suppliers: { label: "مورد", to: "/suppliers" },
  workers: { label: "عامل", to: "/workers" },
  branches: { label: "فرع", to: "/branches" },
  accounts: { label: "حساب مالي", to: "/accounts" },
  units: { label: "وحدة", to: "/units" },
  expense_types: { label: "نوع مصروف", to: "/expense-types" },
  material_categories: { label: "تصنيف مواد", to: "/material-categories" },
  product_categories: { label: "تصنيف منتجات", to: "/product-categories" },
  product_opening_stock: { label: "رصيد منتج افتتاحي", to: "/opening-balances" },
  settings: { label: "إعدادات البرنامج", to: "/settings" },
  bom_lines: { label: "مكوّن مادة أولية", to: "/production/costing" },
  assembly_lines: { label: "قطعة تجميع", to: "/production/costing" },
  assembly_consumption: { label: "استهلاك قطع تجميع", to: "/production/orders" },
  production_consumption: { label: "استهلاك مواد", to: "/production/consumption" },
  sales_invoice_lines: { label: "بند فاتورة بيع", to: "/sales/invoices" },
  purchase_invoice_lines: { label: "بند فاتورة شراء", to: "/purchases/invoices" },
  worker_week_lines: { label: "تسجيل أجور عامل", to: "/workers/weekly" },
  ALL: { label: "تصفير البيانات", to: "/audit-log" },
};

const num = (v: unknown) => Number(v ?? 0) || 0;

/** Builds the bell's alert list. `today` is YYYY-MM-DD; keys change when the underlying value changes so it shows as new again. */
export function buildAlerts(input: {
  today: string;
  materials?: R[];
  customers?: R[];
  salesOrders?: R[];
  productionOrders?: R[];
  activity?: R[];
}): ErpAlert[] {
  const out: ErpAlert[] = [];

  for (const a of input.activity ?? []) {
    const meta = ACTIVITY[a.table_name];
    if (!meta) continue;
    out.push({
      key: `act:${a.id}`,
      kind: "activity",
      title: `${a.action === "UPDATE" ? "تعديل" : a.action === "DELETE" ? "حذف" : a.action === "RESET" ? "تنفيذ" : "إضافة"}: ${meta.label}${a.record_code ? ` ${a.record_code}` : ""}`,
      detail: `${a.action === "UPDATE" ? "تعديل" : a.action === "DELETE" ? "حذف" : a.action === "RESET" ? "تصفير" : "إضافة"} · ${a.user_email ?? "مستخدم"} · ${fmtDateTime(a.created_at)}`,
      to: meta.to,
    });
  }

  for (const o of input.salesOrders ?? []) {
    if (o.sale_type === "ready" || !["pending", "ready"].includes(o.status)) continue;
    if (!o.delivery_date || o.delivery_date >= input.today) continue;
    out.push({
      key: `late-sale:${o.id}`,
      kind: "late",
      title: `طلبية متأخرة ${o.code ?? ""}`.trim(),
      detail: `${o.customer_name ?? ""} · موعد التسليم ${fmtDate(o.delivery_date)}`,
      to: "/sales/orders",
    });
  }
  for (const o of input.productionOrders ?? []) {
    if (!["planned", "in_progress"].includes(o.status)) continue;
    if (!o.due_date || o.due_date >= input.today) continue;
    out.push({
      key: `late-po:${o.id}`,
      kind: "late",
      title: `أمر إنتاج متأخر ${o.code ?? ""}`.trim(),
      detail: `الموعد ${fmtDate(o.due_date)}`,
      to: "/production/orders",
    });
  }

  for (const m of input.materials ?? []) {
    const min = num(m.min_qty);
    if (m.active === false || min <= 0 || num(m.stock) > min) continue;
    out.push({
      key: `stock:${m.id}:${num(m.stock)}`,
      kind: "stock",
      title: `نقص مخزون: ${m.name}`,
      detail: `المتوفر ${qty(m.stock)} — الحد الأدنى ${qty(min)}`,
      to: "/materials",
    });
  }

  const debtors = (input.customers ?? []).filter((c) => num(c.balance) > 0).sort((a, b) => num(b.balance) - num(a.balance));
  for (const c of debtors) {
    out.push({
      key: `debt:${c.id}:${num(c.balance)}`,
      kind: "debt",
      title: `مديونية عميل: ${c.name}`,
      detail: `المتبقي عليه ${money(c.balance)}`,
      to: "/reports/customers",
    });
  }
  return out;
}

export function unseenCount(alerts: ErpAlert[], seen: Set<string>) {
  return alerts.filter((a) => !seen.has(a.key)).length;
}
