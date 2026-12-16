import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";

export const Route = createFileRoute("/_authenticated/units")({
  head: () => ({
    meta: [
      { title: "الوحدات — المحاسب الذكي" },
      { name: "description", content: "الوحدات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "الوحدات — المحاسب الذكي" },
      { property: "og:description", content: "الوحدات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <CrudPage
      title="الوحدات"
      subtitle="وحدات الشراء والاستخدام (لوح، متر، كيلو، علبة…)"
      table="units"
      module="purchases"
      newLabel="وحدة جديدة"
      order="name"
      ascending
      fields={[
        { name: "name", label: "اسم الوحدة", required: true },
        {
          name: "kind",
          label: "نوع الوحدة",
          type: "select",
          options: [
            { value: "count", label: "عدد" },
            { value: "length", label: "طول" },
            { value: "area", label: "مساحة" },
            { value: "weight", label: "وزن" },
            { value: "volume", label: "حجم" },
            { value: "pack", label: "عبوة" },
          ],
        },
        { name: "notes", label: "ملاحظات", type: "textarea" },
      ]}
      columns={[
        { key: "name", label: "الوحدة", primary: true },
        { key: "code", label: "الكود" },
        {
          key: "kind",
          label: "النوع",
          render: (r) => ({ count: "عدد", length: "طول", area: "مساحة", weight: "وزن", volume: "حجم", pack: "عبوة" })[r.kind as string] ?? "—",
        },
        { key: "notes", label: "ملاحظات", hideOnMobile: true },
      ]}
    />
  ),
});
