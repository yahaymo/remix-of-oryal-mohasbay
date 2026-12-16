import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup } from "@/lib/erp/db";
import { activeField, branchField } from "@/lib/erp/fields";
import { money, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/workers/")({
  head: () => ({
    meta: [
      { title: "العمال — المحاسب الذكي" },
      { name: "description", content: "العمال ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "العمال — المحاسب الذكي" },
      { property: "og:description", content: "العمال ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Workers,
});

function Workers() {
  const branches = useLookup("branches");
  return (
    <CrudPage
      title="العمال"
      subtitle="الرصيد = المستحق للعامل بعد خصم السحبيات والسداد"
      table="workers"
      view="v_worker_balances"
      module="workers"
      newLabel="عامل جديد"
      order="code"
      ascending
      branchFilter
      searchKeys={["code", "name", "phone", "job"]}
      stats={(rows) => (
        <StatGrid cols={3}>
          <StatCard label="عدد العمال" value={rows.filter((r) => r.active).length} hint="النشطون" />
          <StatCard label="إجمالي المستحق للعمال" tone="danger" value={money(sum(rows.filter((r) => toNum(r.balance) > 0), (r) => r.balance))} />
          <StatCard label="سُلف زائدة على العمال" tone="warning" value={money(-sum(rows.filter((r) => toNum(r.balance) < 0), (r) => r.balance))} />
        </StatGrid>
      )}
      fields={[
        { name: "name", label: "اسم العامل", required: true },
        { name: "job", label: "المهنة / القسم" },
        { name: "phone", label: "الهاتف", type: "tel" },
        { name: "daily_wage", label: "الأجر اليومي", type: "number", min: 0, required: true, default: 0 },
        branchField(),
        { name: "opening_balance", label: "الرصيد الافتتاحي (مستحق له)", type: "number", default: 0 },
        activeField,
      ]}
      columns={[
        { key: "name", label: "العامل", primary: true },
        { key: "code", label: "الكود" },
        { key: "job", label: "المهنة", hideOnMobile: true },
        { key: "branch_id", label: "الفرع", ref: branches, hideOnMobile: true },
        { key: "daily_wage", label: "الأجر اليومي", type: "money" },
        { key: "total_earned", label: "إجمالي المستحق", type: "money", hideOnMobile: true },
        { key: "total_paid", label: "المسحوب والمدفوع", type: "money", hideOnMobile: true },
        { key: "balance", label: "الرصيد", type: "money", tone: (r) => (toNum(r.balance) < 0 ? "danger" : undefined) },
      ]}
    />
  );
}
