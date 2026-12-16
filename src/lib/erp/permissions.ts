// Mirrors public.can_write / public.can_read / public.can_delete in the database.
// The database is the real enforcement; this only hides menus, pages and buttons in the UI.
export type AppRole = "admin" | "manager" | "accountant" | "sales" | "purchases" | "storekeeper" | "viewer";
export type Module = "admin" | "sales" | "purchases" | "finance" | "production" | "workers";

export const ROLES: AppRole[] = ["admin", "manager", "accountant", "sales", "purchases", "storekeeper", "viewer"];

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "مدير النظام",
  manager: "مدير عام",
  accountant: "محاسب",
  sales: "مبيعات",
  purchases: "مشتريات",
  storekeeper: "أمين مخزن / إنتاج",
  viewer: "اطلاع فقط",
};

export const ROLE_HINTS: Record<AppRole, string> = {
  admin: "كل الشاشات والصلاحيات وإدارة المستخدمين",
  manager: "كل العمليات والحذف والإعدادات",
  accountant: "المبيعات والمشتريات والمالية والعمال والتقارير",
  sales: "فواتير البيع والعملاء وسندات القبض والطلبيات فقط",
  purchases: "المشتريات والموردون والمواد فقط",
  storekeeper: "الإنتاج والمواد ومخازن الفروع فقط",
  viewer: "عرض كل البيانات والتقارير بدون تعديل",
};

const MODULE_ACCESS: Record<AppRole, Module[]> = {
  admin: ["admin", "sales", "purchases", "finance", "production", "workers"],
  manager: ["admin", "sales", "purchases", "finance", "production", "workers"],
  accountant: ["sales", "purchases", "finance", "workers"],
  sales: ["sales"],
  purchases: ["purchases"],
  storekeeper: ["production", "purchases"],
  viewer: [],
};

// Which sections' data each role may read (mirror of public.can_read).
const READ_ACCESS: Record<AppRole, Module[]> = {
  admin: ["sales", "purchases", "finance", "production", "workers"],
  manager: ["sales", "purchases", "finance", "production", "workers"],
  accountant: ["sales", "purchases", "finance", "production", "workers"],
  viewer: ["sales", "purchases", "finance", "production", "workers"],
  sales: ["sales"],
  purchases: ["purchases"],
  storekeeper: ["production", "purchases"],
};

const SALES_PAGES = ["/sales/quick", "/sales/invoices", "/customers", "/customer-receipts", "/sales/orders", "/sales/radar", "/sales/appointments", "/sales/estimator", "/sales/used-items", "/sales/services", "/sales/custom-orders"];
const SALES_GROUP = [...SALES_PAGES, "/sales/returns", "/inventory", "/inventory/transfers", "/reports/sales", "/reports/customers"];
const PURCHASES_GROUP = [
  "/purchases/invoices",
  "/suppliers",
  "/supplier-payments",
  "/purchases/returns",
  "/materials",
  "/material-categories",
  "/units",
  "/reports/purchases",
  "/reports/suppliers",
];
const FINANCE_GROUP = ["/accounts", "/transfers", "/expenses", "/loans", "/loans/entries", "/expense-types", "/reports/cash", "/reports/expenses"];
const PRODUCTION_GROUP = [
  "/products",
  "/production/costing",
  "/product-categories",
  "/production/orders",
  "/production/board",
  "/production/consumption",
  "/materials/issues",
  "/reports/production",
];
const WORKERS_GROUP = ["/workers", "/workers/weekly", "/workers/piece-jobs", "/workers/drawings", "/workers/payments", "/reports/workers"];
const ADMIN_ONLY = ["/opening-balances", "/branches", "/users", "/audit-log", "/settings", "/reports/financial"];

// Pages each role can open. "all" = every page.
const PAGE_ACCESS: Record<AppRole, "all" | string[]> = {
  admin: "all",
  manager: "all",
  viewer: [...SALES_GROUP, ...PURCHASES_GROUP, ...FINANCE_GROUP, ...PRODUCTION_GROUP, ...WORKERS_GROUP],
  accountant: [...SALES_GROUP, ...PURCHASES_GROUP, ...FINANCE_GROUP, ...WORKERS_GROUP, "/reports/production"],
  sales: SALES_PAGES,
  purchases: PURCHASES_GROUP,
  storekeeper: [...PRODUCTION_GROUP, "/materials", "/material-categories", "/units", "/inventory", "/inventory/transfers"],
};

export function canWrite(roles: AppRole[], module: Module): boolean {
  return roles.some((r) => MODULE_ACCESS[r]?.includes(module));
}

export function canRead(roles: AppRole[], module: Module): boolean {
  if (module === "admin") return roles.includes("admin") || roles.includes("manager");
  return roles.some((r) => READ_ACCESS[r]?.includes(module));
}

export function canDelete(roles: AppRole[]): boolean {
  return roles.includes("admin") || roles.includes("manager");
}

export function isAdmin(roles: AppRole[]): boolean {
  return roles.includes("admin");
}

// Homepage privacy only: existing module permissions remain unchanged.
export function canSeeSensitiveDashboard(roles: AppRole[]): boolean {
  return roles.some((role) => role === "admin" || role === "manager");
}

/** Header bell (alerts + other users' activity): administration and accountants only. */
export function canSeeNotifications(roles: AppRole[]): boolean {
  return roles.some((role) => role === "admin" || role === "manager" || role === "accountant");
}

export function canSeePage(roles: AppRole[], path: string): boolean {
  const p = path.length > 1 ? path.replace(/\/+$/, "") : path;
  if (p === "/dashboard") return roles.length > 0;
  return roles.some((r) => {
    const a = PAGE_ACCESS[r];
    if (!a) return false;
    return a === "all" || a.includes(p);
  });
}

export const ADMIN_PAGES = ADMIN_ONLY;
