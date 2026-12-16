import { BRANCH_KINDS, BRANCH_KIND_LABEL } from "@/lib/erp/labels";
import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { Badge } from "@/components/erp/kit";
import { activeField } from "@/lib/erp/fields";

export const Route = createFileRoute("/_authenticated/branches")({
  head: () => ({
    meta: [
      { title: "الفروع — المحاسب الذكي" },
      { name: "description", content: "الفروع ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "الفروع — المحاسب الذكي" },
      { property: "og:description", content: "الفروع ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <CrudPage
      title="الفروع"
      subtitle="فروع المنشأة ومسؤولوها"
      table="branches"
      module="admin"
      newLabel="فرع جديد"
      order="code"
      ascending
      searchKeys={["code", "name", "manager_name", "phone"]}
      fields={[
        { name: "name", label: "اسم الفرع", required: true },
        { name: "kind", label: "نوع الموقع", type: "select", required: true, default: "other", options: BRANCH_KINDS, help: "صالة العرض أو مستودع الورشة — يظهر في المخزون وفاتورة البيع" },
        { name: "manager_name", label: "المسؤول / المستلم" },
        { name: "phone", label: "الهاتف", type: "tel" },
        activeField,
      ]}
      columns={[
        { key: "name", label: "الفرع", primary: true },
        { key: "kind", label: "نوع الموقع", render: (r) => BRANCH_KIND_LABEL[r.kind] ?? "أخرى", csv: (r) => BRANCH_KIND_LABEL[r.kind] ?? "أخرى" },
        { key: "code", label: "الكود" },
        { key: "manager_name", label: "المسؤول" },
        { key: "phone", label: "الهاتف" },
        { key: "active", label: "الحالة", render: (r) => (r.active ? <Badge tone="success">نشط</Badge> : <Badge>موقوف</Badge>) },
      ]}
    />
  ),
});
