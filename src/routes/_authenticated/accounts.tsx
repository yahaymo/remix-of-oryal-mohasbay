import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CrudPage } from "@/components/erp/CrudPage";
import { Badge, NativeSelect, StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup } from "@/lib/erp/db";
import { activeField, branchField } from "@/lib/erp/fields";
import { ACCOUNT_KINDS, ACCOUNT_KIND_LABEL } from "@/lib/erp/labels";
import { money, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/accounts")({
  head: () => ({
    meta: [
      { title: "الصناديق والحافظات — المحاسب الذكي" },
      { name: "description", content: "الصناديق والحافظات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "الصناديق والحافظات — المحاسب الذكي" },
      { property: "og:description", content: "الصناديق والحافظات ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Accounts,
});

function Accounts() {
  const branches = useLookup("branches");
  const [kind, setKind] = useState("");
  return (
    <CrudPage
      title="الصناديق والحافظات"
      subtitle="الرصيد = الافتتاحي + كل المقبوضات − كل المدفوعات (يُحسب تلقائياً)"
      table="accounts"
      view="v_account_balances"
      module="admin"
      newLabel="صندوق / حافظة"
      order="code"
      ascending
      branchFilter
      filterRows={(rows) => (kind ? rows.filter((r) => r.kind === kind) : rows)}
      toolbarExtra={
        <NativeSelect className="w-auto" value={kind} onChange={setKind} placeholder="الكل" options={ACCOUNT_KINDS} aria-label="النوع" />
      }
      stats={(rows) => (
        <StatGrid cols={3}>
          <StatCard label="إجمالي الأرصدة" tone="gold" value={money(sum(rows, (r) => r.balance))} />
          <StatCard label="الصناديق النقدية" value={money(sum(rows.filter((r) => r.kind === "cash"), (r) => r.balance))} />
          <StatCard label="الحافظات" value={money(sum(rows.filter((r) => r.kind === "wallet"), (r) => r.balance))} />
        </StatGrid>
      )}
      fields={[
        { name: "name", label: "الاسم", required: true },
        { name: "kind", label: "النوع", type: "select", options: ACCOUNT_KINDS, required: true, default: "cash" },
        { name: "holder", label: "المستلم / المسؤول" },
        branchField(),
        { name: "opening_balance", label: "الرصيد الافتتاحي", type: "number", default: 0 },
        { name: "notes", label: "ملاحظات", type: "textarea" },
        activeField,
      ]}
      columns={[
        { key: "name", label: "الحساب", primary: true },
        { key: "code", label: "الكود" },
        { key: "kind", label: "النوع", render: (r) => <Badge tone={r.kind === "cash" ? "gold" : "info"}>{ACCOUNT_KIND_LABEL[r.kind]}</Badge>, csv: (r) => ACCOUNT_KIND_LABEL[r.kind] },
        { key: "holder", label: "المسؤول", hideOnMobile: true },
        { key: "branch_id", label: "الفرع", ref: branches, hideOnMobile: true },
        { key: "total_in", label: "المقبوضات", type: "money", hideOnMobile: true },
        { key: "total_out", label: "المدفوعات", type: "money", hideOnMobile: true },
        { key: "balance", label: "الرصيد", type: "money", tone: (r) => (toNum(r.balance) < 0 ? "danger" : "success") },
      ]}
    />
  );
}
