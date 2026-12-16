import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup } from "@/lib/erp/db";
import { accountField, amountField, dateField, notesField } from "@/lib/erp/fields";
import { money, sum } from "@/lib/erp/format";

const KINDS = [
  { value: "give", label: "صرف سلفة (خروج من الصندوق)" },
  { value: "repay", label: "سداد سلفة (دخول للصندوق)" },
];
const KIND_LABEL: Record<string, string> = { give: "صرف سلفة", repay: "سداد" };

export const Route = createFileRoute("/_authenticated/loans/entries")({
  head: () => ({
    meta: [
      { title: "حركات السُلف — المحاسب الذكي" },
      { name: "description", content: "صرف السلف للأشخاص الخارجيين وتسجيل سدادها من وإلى الصناديق." },
      { property: "og:title", content: "حركات السُلف — المحاسب الذكي" },
      { property: "og:description", content: "صرف السلف للأشخاص الخارجيين وتسجيل سدادها من وإلى الصناديق." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoanEntries,
});

function LoanEntries() {
  const parties = useLookup("loan_parties");
  const accounts = useLookup("accounts");
  return (
    <CrudPage
      title="حركات السُلف"
      subtitle="الصرف يخرج من الصندوق ويُسجل ديناً على الشخص، والسداد يعيده للصندوق"
      table="loan_entries"
      module="finance"
      newLabel="حركة جديدة"
      order="date"
      dateKey="date"
      searchKeys={["code", "notes"]}
      stats={(rows) => (
        <StatGrid cols={2}>
          <StatCard label="إجمالي المصروف كسلف" tone="danger" value={money(sum(rows.filter((r) => r.kind === "give"), (r) => r.amount))} />
          <StatCard label="إجمالي المسدد" tone="success" value={money(sum(rows.filter((r) => r.kind === "repay"), (r) => r.amount))} />
        </StatGrid>
      )}
      fields={[
        dateField(),
        { name: "party_id", label: "الشخص", type: "ref", ref: "v_loan_balances", refSelect: "id,name,balance,active", refFormat: (r) => `${r.name} — عليه ${money(r.balance)}`, refFilter: (r) => r.active !== false, required: true, quickAdd: "loan_parties" },
        { name: "kind", label: "نوع الحركة", type: "select", options: KINDS, required: true, default: "give" },
        amountField(),
        accountField("account_id", "الصندوق / الحافظة"),
        notesField(),
      ]}
      columns={[
        { key: "code", label: "الكود", primary: true },
        { key: "date", label: "التاريخ", type: "date" },
        { key: "party_id", label: "الشخص", ref: parties },
        { key: "kind", label: "النوع", render: (r) => KIND_LABEL[r.kind] ?? r.kind, csv: (r) => KIND_LABEL[r.kind] ?? r.kind },
        { key: "amount", label: "المبلغ", type: "money" },
        { key: "account_id", label: "الصندوق", ref: accounts, hideOnMobile: true },
      ]}
    />
  );
}
