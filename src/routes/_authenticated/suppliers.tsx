import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup } from "@/lib/erp/db";
import { activeField, branchField } from "@/lib/erp/fields";
import { money, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/suppliers")({
  head: () => ({
    meta: [
      { title: "الموردون — المحاسب الذكي" },
      { name: "description", content: "الموردون ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "الموردون — المحاسب الذكي" },
      { property: "og:description", content: "الموردون ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Suppliers,
});

function Suppliers() {
  const branches = useLookup("branches");
  return (
    <CrudPage
      title="الموردون"
      subtitle="بيانات الموردين والمستحقات لهم"
      table="suppliers"
      view="v_supplier_balances"
      module="purchases"
      newLabel="مورد جديد"
      order="code"
      ascending
      branchFilter
      searchKeys={["code", "name", "phone"]}
      stats={(rows) => (
        <StatGrid cols={3}>
          <StatCard label="عدد الموردين" value={rows.length} />
          <StatCard label="المستحق للموردين" tone="danger" value={money(sum(rows.filter((r) => toNum(r.balance) > 0), (r) => r.balance))} />
          <StatCard label="إجمالي المشتريات" value={money(sum(rows, (r) => r.total_purchases))} />
        </StatGrid>
      )}
      fields={[
        { name: "name", label: "اسم المورد", required: true },
        { name: "phone", label: "الهاتف", type: "tel" },
        { name: "address", label: "العنوان" },
        branchField(),
        { name: "opening_balance", label: "الرصيد الافتتاحي (دائن)", type: "number", default: 0, help: "مبلغ مستحق للمورد قبل بدء استخدام النظام" },
        { name: "notes", label: "ملاحظات", type: "textarea" },
        activeField,
      ]}
      columns={[
        { key: "name", label: "المورد", primary: true },
        { key: "code", label: "الكود" },
        { key: "phone", label: "الهاتف" },
        { key: "branch_id", label: "الفرع", ref: branches, hideOnMobile: true },
        { key: "total_purchases", label: "المشتريات", type: "money", hideOnMobile: true },
        { key: "balance", label: "المستحق له", type: "money", tone: (r) => (toNum(r.balance) > 0 ? "danger" : undefined) },
      ]}
    />
  );
}
