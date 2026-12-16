import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup } from "@/lib/erp/db";
import { activeField, branchField } from "@/lib/erp/fields";
import { money, sum, toNum } from "@/lib/erp/format";
import { WhatsAppShare } from "@/components/erp/WhatsAppShare";
import { useSettings } from "@/hooks/use-me";
import { reminderText } from "@/lib/erp/customer-tools";

export const Route = createFileRoute("/_authenticated/customers")({
  head: () => ({
    meta: [
      { title: "العملاء — المحاسب الذكي" },
      { name: "description", content: "العملاء ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "العملاء — المحاسب الذكي" },
      { property: "og:description", content: "العملاء ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Customers,
});

function Customers() {
  const branches = useLookup("branches");
  const settings = useSettings();
  return (
    <CrudPage
      title="العملاء"
      subtitle="بيانات العملاء وأرصدتهم المحسوبة تلقائياً من الفواتير والسندات"
      table="customers"
      view="v_customer_balances"
      module="sales"
      newLabel="عميل جديد"
      order="code"
      ascending
      branchFilter
      searchKeys={["code", "name", "phone"]}
      rowActions={(r) => <WhatsAppShare phone={r.phone} message={reminderText(settings.company_name, r.name, toNum(r.balance) > 0 ? "تذكير بالمبلغ المستحق" : "متابعة طلباتكم", null, Math.max(0, toNum(r.balance)), settings.currency)} />}
      stats={(rows) => (
        <StatGrid cols={3}>
          <StatCard label="عدد العملاء" value={rows.length} />
          <StatCard label="إجمالي المديونية" tone="danger" value={money(sum(rows.filter((r) => toNum(r.balance) > 0), (r) => r.balance))} />
          <StatCard label="إجمالي المبيعات" tone="success" value={money(sum(rows, (r) => r.total_sales))} />
        </StatGrid>
      )}
      fields={[
        { name: "name", label: "اسم العميل", required: true },
        { name: "phone", label: "الهاتف", type: "tel" },
        { name: "address", label: "العنوان" },
        branchField(),
        { name: "opening_balance", label: "الرصيد الافتتاحي (مدين)", type: "number", default: 0, help: "مبلغ مستحق على العميل قبل بدء استخدام النظام" },
        { name: "notes", label: "ملاحظات", type: "textarea" },
        activeField,
      ]}
      columns={[
        { key: "name", label: "العميل", primary: true },
        { key: "code", label: "الكود" },
        { key: "phone", label: "الهاتف" },
        { key: "branch_id", label: "الفرع", ref: branches, hideOnMobile: true },
        { key: "total_sales", label: "المبيعات", type: "money", hideOnMobile: true },
        { key: "balance", label: "الرصيد المستحق", type: "money", tone: (r) => (toNum(r.balance) > 0 ? "danger" : undefined) },
      ]}
    />
  );
}
