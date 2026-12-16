import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Wallet,
  Factory,
  HardHat,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { to: string; label: string };
export type NavGroup = { id: string; label: string; icon: LucideIcon; items: NavItem[] };

export const HOME: NavItem = { to: "/dashboard", label: "الرئيسية" };
export const HOME_ICON = LayoutDashboard;

export const NAV: NavGroup[] = [
  {
    id: "sales",
    label: "المبيعات والعملاء",
    icon: ShoppingCart,
    items: [
      { to: "/sales/quick", label: "البيع السريع" },
      { to: "/sales/invoices", label: "فواتير البيع" },
      { to: "/sales/custom-orders", label: "طلبيات التفصيل الخاص والعربون" },
      { to: "/sales/services", label: "الصيانة والتجديد" },
      { to: "/sales/used-items", label: "مخزن المستعمل والتجديد" },
      { to: "/customers", label: "العملاء" },
      { to: "/customer-receipts", label: "سندات قبض العملاء" },
      { to: "/sales/orders", label: "طلبيات العملاء" },
      { to: "/sales/radar", label: "رادار المواعيد والتحصيل" },
      { to: "/sales/appointments", label: "مواعيد العملاء" },
      { to: "/sales/estimator", label: "حاسبة المقايسات والتسعير" },
      { to: "/sales/returns", label: "مرتجع المبيعات" },
      { to: "/inventory", label: "مخازن الفروع (المنتجات الجاهزة)" },
      { to: "/inventory/transfers", label: "تحويل منتجات بين الفروع" },
      { to: "/reports/sales", label: "تقارير المبيعات" },
      { to: "/reports/customers", label: "كشوف حسابات العملاء" },
    ],
  },
  {
    id: "purchases",
    label: "المشتريات والموردون",
    icon: Package,
    items: [
      { to: "/purchases/invoices", label: "فواتير الشراء" },
      { to: "/suppliers", label: "الموردون" },
      { to: "/supplier-payments", label: "سندات صرف الموردين" },
      { to: "/purchases/returns", label: "مرتجع المشتريات" },
      { to: "/materials", label: "المواد الأولية والمخزون" },
      { to: "/material-categories", label: "تصنيفات المواد" },
      { to: "/units", label: "الوحدات" },
      { to: "/reports/purchases", label: "تقارير المشتريات" },
      { to: "/reports/suppliers", label: "كشوف حسابات الموردين" },
    ],
  },
  {
    id: "finance",
    label: "الإدارة المالية",
    icon: Wallet,
    items: [
      { to: "/accounts", label: "الصناديق والحافظات" },
      { to: "/transfers", label: "التحويلات المالية" },
      { to: "/expenses", label: "المصروفات" },
      { to: "/loans", label: "السُلف والذمم الخارجية" },
      { to: "/loans/entries", label: "حركات السُلف (صرف / سداد)" },
      { to: "/expense-types", label: "أنواع المصروفات" },
      { to: "/reports/cash", label: "حركة النقد وكشف الحساب" },
      { to: "/reports/expenses", label: "تقارير المصروفات" },
      { to: "/reports/financial", label: "التقرير المالي الشامل" },
    ],
  },
  {
    id: "production",
    label: "الإنتاج والتكاليف",
    icon: Factory,
    items: [
      { to: "/products", label: "المنتجات ومكوناتها وتكلفتها" },
      { to: "/product-categories", label: "تصنيفات المنتجات" },
      { to: "/production/orders", label: "أوامر الإنتاج" },
      { to: "/production/board", label: "لوحة مراحل التصنيع" },
      { to: "/production/consumption", label: "استهلاك المواد" },
      { to: "/materials/issues", label: "صرف مواد عامة (غراء، مسامير…)" },
      { to: "/reports/production", label: "تقارير الإنتاج والتكاليف" },
    ],
  },
  {
    id: "workers",
    label: "العمال والأجور",
    icon: HardHat,
    items: [
      { to: "/workers", label: "العمال" },
      { to: "/workers/weekly", label: "التسجيل الأسبوعي" },
      { to: "/workers/piece-jobs", label: "أعمال بالقطعة والتركيب" },
      { to: "/workers/drawings", label: "السحبيات" },
      { to: "/workers/payments", label: "سداد الأجور" },
      { to: "/reports/workers", label: "تقارير العمال" },
    ],
  },
  {
    id: "admin",
    label: "الإعدادات والإدارة",
    icon: Settings,
    items: [
      { to: "/opening-balances", label: "الأرصدة الافتتاحية" },
      { to: "/branches", label: "الفروع" },
      { to: "/users", label: "المستخدمون والصلاحيات" },
      { to: "/audit-log", label: "سجل العمليات" },
      { to: "/settings", label: "إعدادات النظام" },
    ],
  },
];

export function findNav(pathname: string): { group?: NavGroup; item?: NavItem } {
  if (pathname === HOME.to) return { item: HOME };
  for (const g of NAV) {
    const item = g.items.find((i) => i.to === pathname);
    if (item) return { group: g, item };
  }
  return {};
}
