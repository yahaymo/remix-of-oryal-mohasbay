import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";

const EXPENSE_CATEGORIES = [
  { value: "تشغيلية", label: "تشغيلية" },
  { value: "إدارية", label: "إدارية" },
  { value: "صناعية", label: "صناعية" },
  { value: "نقل", label: "نقل ومواصلات" },
  { value: "إيجارات", label: "إيجارات" },
  { value: "خدمات", label: "كهرباء وماء وخدمات" },
  { value: "أخرى", label: "أخرى" },
];

export const Route = createFileRoute("/_authenticated/expense-types")({
  head: () => ({
    meta: [
      { title: "أنواع المصروفات — المحاسب الذكي" },
      { name: "description", content: "أنواع المصروفات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "أنواع المصروفات — المحاسب الذكي" },
      { property: "og:description", content: "أنواع المصروفات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <CrudPage
      title="أنواع المصروفات"
      subtitle="أسماء المصروفات المستخدمة عند تسجيل أي مصروف"
      table="expense_types"
      module="finance"
      newLabel="نوع مصروف جديد"
      order="name"
      ascending
      fields={[
        { name: "name", label: "اسم المصروف", required: true },
        { name: "category", label: "التصنيف", type: "select", options: EXPENSE_CATEGORIES },
      ]}
      columns={[
        { key: "name", label: "المصروف", primary: true },
        { key: "code", label: "الكود" },
        { key: "category", label: "التصنيف" },
      ]}
    />
  ),
});
