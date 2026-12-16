import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";

export const Route = createFileRoute("/_authenticated/material-categories")({
  head: () => ({
    meta: [
      { title: "تصنيفات المواد — المحاسب الذكي" },
      { name: "description", content: "تصنيفات المواد ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "تصنيفات المواد — المحاسب الذكي" },
      { property: "og:description", content: "تصنيفات المواد ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <CrudPage
      title="تصنيفات المواد"
      subtitle="مثل: أخشاب، دهانات، إكسسوارات، أقمشة"
      table="material_categories"
      module="purchases"
      newLabel="تصنيف جديد"
      order="name"
      ascending
      fields={[
        { name: "name", label: "اسم التصنيف", required: true },
        { name: "notes", label: "ملاحظات", type: "textarea" },
      ]}
      columns={[
        { key: "name", label: "التصنيف", primary: true },
        { key: "code", label: "الكود" },
        { key: "notes", label: "ملاحظات" },
      ]}
    />
  ),
});
