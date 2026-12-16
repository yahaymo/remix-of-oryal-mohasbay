import type { Row } from "./db";
import { money } from "./format";

export const SALE_TYPES = [
  { value: "ready", label: "بيع جاهز" },
  { value: "ready_deposit", label: "عربون جاهز" },
  { value: "order_deposit", label: "عربون طلب (تصنيع)" },
];
export const SALE_TYPE_LABEL: Record<string, string> = { ...Object.fromEntries(SALE_TYPES.map((x) => [x.value, x.label])), service: "فاتورة خدمة" };

export const BRANCH_KINDS = [
  { value: "showroom", label: "صالة العرض" },
  { value: "workshop", label: "مستودع الورشة" },
  { value: "other", label: "أخرى" },
];
export const BRANCH_KIND_LABEL: Record<string, string> = Object.fromEntries(BRANCH_KINDS.map((x) => [x.value, x.label]));

export const USED_STATUSES = [
  { value: "in_stock", label: "في المخزن" },
  { value: "refurbishing", label: "قيد التجديد" },
  { value: "ready", label: "جاهزة للبيع" },
  { value: "sold", label: "مباعة" },
  { value: "scrapped", label: "تالفة" },
];
export const USED_STATUS_LABEL: Record<string, string> = Object.fromEntries(USED_STATUSES.map((x) => [x.value, x.label]));

export const SERVICE_KINDS = [
  { value: "renovation", label: "تجديد" },
  { value: "maintenance", label: "صيانة" },
  { value: "service", label: "خدمة أخرى" },
];
export const SERVICE_KIND_LABEL: Record<string, string> = Object.fromEntries(SERVICE_KINDS.map((x) => [x.value, x.label]));
export const SERVICE_STATUSES = [
  { value: "received", label: "مستلمة" },
  { value: "in_progress", label: "قيد العمل" },
  { value: "ready", label: "جاهزة" },
  { value: "delivered", label: "سُلّمت" },
  { value: "cancelled", label: "ملغاة" },
];
export const SERVICE_STATUS_LABEL: Record<string, string> = Object.fromEntries(SERVICE_STATUSES.map((x) => [x.value, x.label]));

export const CUSTOM_STATUSES = [
  { value: "new", label: "جديد" },
  { value: "in_production", label: "قيد التصنيع" },
  { value: "ready", label: "جاهز" },
  { value: "delivered", label: "سُلّم" },
  { value: "cancelled", label: "ملغى" },
];
export const CUSTOM_STATUS_LABEL: Record<string, string> = Object.fromEntries(CUSTOM_STATUSES.map((x) => [x.value, x.label]));
export const STATUS_TONE: Record<string, "warning" | "info" | "success" | "danger" | "default"> = {
  new: "info", received: "info", in_stock: "info", in_production: "warning", in_progress: "warning", refurbishing: "warning",
  ready: "success", delivered: "default", sold: "default", cancelled: "danger", scrapped: "danger",
};

export const SALE_STATUSES = [
  { value: "pending", label: "قيد التنفيذ" },
  { value: "ready", label: "جاهزة للتسليم" },
  { value: "delivered", label: "تم التسليم" },
  { value: "cancelled", label: "ملغاة" },
];
export const SALE_STATUS_LABEL: Record<string, string> = Object.fromEntries(SALE_STATUSES.map((x) => [x.value, x.label]));
export const SALE_STATUS_TONE: Record<string, "warning" | "info" | "success" | "danger"> = {
  pending: "warning",
  ready: "info",
  delivered: "success",
  cancelled: "danger",
};

export const PAYMENT_TYPES = [
  { value: "cash", label: "نقداً (كامل المبلغ)" },
  { value: "partial", label: "دفع جزئي" },
  { value: "credit", label: "آجل" },
];
export const PAYMENT_TYPE_LABEL: Record<string, string> = Object.fromEntries(PAYMENT_TYPES.map((x) => [x.value, x.label]));

export const ACCOUNT_KINDS = [
  { value: "cash", label: "صندوق نقدي" },
  { value: "wallet", label: "حافظة / محفظة" },
];
export const ACCOUNT_KIND_LABEL: Record<string, string> = Object.fromEntries(ACCOUNT_KINDS.map((x) => [x.value, x.label]));

export const PRODUCTION_STATUSES = [
  { value: "planned", label: "مخطط" },
  { value: "in_progress", label: "قيد التنفيذ" },
  { value: "completed", label: "مكتمل" },
  { value: "cancelled", label: "ملغى" },
];
export const PRODUCTION_STATUS_LABEL: Record<string, string> = Object.fromEntries(PRODUCTION_STATUSES.map((x) => [x.value, x.label]));
export const PRODUCTION_STATUS_TONE: Record<string, "warning" | "info" | "success" | "danger" | "default"> = {
  planned: "default",
  in_progress: "warning",
  completed: "success",
  cancelled: "danger",
};

/** Carpentry department: cutting → assembly → sanding (ends in "ready for painting"). */
export const CARPENTRY_STAGES = ["نجارة وتقطيع", "تجميع", "صنفرة"];
/** Painting department: prep/sealer → painting → final finish (ends in colored finished stock). */
export const PAINT_STAGES = ["تجهيز وأساس", "دهان وتلوين", "تشطيب نهائي"];
export const STAGES = [...CARPENTRY_STAGES, ...PAINT_STAGES].map((s) => ({ value: s, label: s }));
export const CARPENTRY_STAGE_OPTIONS = CARPENTRY_STAGES.map((s) => ({ value: s, label: s }));
export const PAINT_STAGE_OPTIONS = PAINT_STAGES.map((s) => ({ value: s, label: s }));

export const DEPARTMENTS = [
  { value: "carpentry", label: "قسم النجارة والصنفرة" },
  { value: "painting", label: "قسم الدهان والتشطيب" },
];
export const DEPARTMENT_LABEL: Record<string, string> = Object.fromEntries(DEPARTMENTS.map((x) => [x.value, x.label]));

export const PRODUCT_KINDS = [
  { value: "finished", label: "منتج تام" },
  { value: "semi", label: "نصف مصنع" },
];

// Balance is hidden (null) for roles without finance access.
export const accountLabel = (r: Row) =>
  r.balance === null || r.balance === undefined ? String(r.name ?? "") : `${r.name} — رصيد ${money(r.balance)}`;
