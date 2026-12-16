import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { activeField } from "@/lib/erp/fields";
import { money, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/loans/")({
  head: () => ({
    meta: [
      { title: "السُلف والذمم الخارجية — المحاسب الذكي" },
      { name: "description", content: "أشخاص خارج العمل تم تسليفهم ورصيد كل شخص." },
      { property: "og:title", content: "السُلف والذمم الخارجية — المحاسب الذكي" },
      { property: "og:description", content: "أشخاص خارج العمل تم تسليفهم ورصيد كل شخص." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoanParties,
});

function LoanParties() {
  return (
    <CrudPage
      title="السُلف والذمم الخارجية"
      subtitle="الرصيد = ما سلّفته − ما سدده (لا يؤثر على الأرباح)"
      table="loan_parties"
      view="v_loan_balances"
      module="finance"
      newLabel="شخص جديد"
      order="code"
      ascending
      searchKeys={["code", "name", "phone"]}
      stats={(rows) => (
        <StatGrid cols={2}>
          <StatCard label="عدد الأشخاص" value={rows.length} />
          <StatCard label="إجمالي المتبقي لك" tone="gold" value={money(sum(rows.filter((r) => toNum(r.balance) > 0), (r) => r.balance))} />
        </StatGrid>
      )}
      fields={[
        { name: "name", label: "الاسم", required: true },
        { name: "phone", label: "الهاتف", type: "tel" },
        { name: "opening_balance", label: "رصيد سابق عليه", type: "number", default: 0 },
        { name: "notes", label: "ملاحظات", type: "textarea" },
        activeField,
      ]}
      columns={[
        { key: "name", label: "الاسم", primary: true },
        { key: "code", label: "الكود" },
        { key: "phone", label: "الهاتف", hideOnMobile: true },
        { key: "total_given", label: "المسلَّف", type: "money", hideOnMobile: true },
        { key: "total_repaid", label: "المسدَّد", type: "money", hideOnMobile: true },
        { key: "balance", label: "المتبقي عليه", type: "money" },
      ]}
    />
  );
}
