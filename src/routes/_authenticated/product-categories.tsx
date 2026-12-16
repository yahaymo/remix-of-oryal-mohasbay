import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";

export const Route = createFileRoute("/_authenticated/product-categories")({
  head: () => ({
    meta: [
      { title: "تصنيفات المنتجات — المحاسب الذكي" },
      { name: "description", content: "تصنيفات المنتجات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "تصنيفات المنتجات — المحاسب الذكي" },
      { property: "og:description", content: "تصنيفات المنتجات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <CrudPage
      title="تصنيفات المنتجات"
      subtitle="مثل: غرف نوم، دواليب، أسرّة، مطابخ"
      table="product_categories"
      module="production"
      newLabel="تصنيف جديد"
      order="name"
      ascending
      fields={[{ name: "name", label: "اسم التصنيف", required: true }]}
      columns={[
        { key: "name", label: "التصنيف", primary: true },
        { key: "code", label: "الكود" },
      ]}
    />
  ),
});
