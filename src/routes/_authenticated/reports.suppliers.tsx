import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader, DataList, Panel, SearchBox, Toolbar } from "@/components/erp/kit";
import { Statement } from "@/components/erp/Statement";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRows } from "@/lib/erp/db";
import { money, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/reports/suppliers")({
  head: () => ({
    meta: [
      { title: "كشوف حسابات الموردين — المحاسب الذكي" },
      { name: "description", content: "كشوف حسابات الموردين ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "كشوف حسابات الموردين — المحاسب الذكي" },
      { property: "og:description", content: "كشوف حسابات الموردين ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SupplierReports,
});

function SupplierReports() {
  const balances = useRows("v_supplier_balances", { order: "name", ascending: true });
  const [search, setSearch] = useState("");
  const rows = (balances.data ?? []).filter((r) => !search || String(r.name).includes(search) || String(r.code).includes(search));
  return (
    <div>
      <PageHeader title="كشوف حسابات الموردين" subtitle="كشف حساب تفصيلي لكل مورد مع ملخص المستحقات" />
      <Tabs defaultValue="statement" dir="rtl">
        <TabsList className="mb-3">
          <TabsTrigger value="statement">كشف حساب مورد</TabsTrigger>
          <TabsTrigger value="summary">ملخص المستحقات</TabsTrigger>
        </TabsList>
        <TabsContent value="statement">
          <Statement
            entities="v_supplier_balances"
            ledger="v_supplier_ledger"
            entityKey="supplier_id"
            entityLabel="المورد"
            chargeLabel="مشتريات (له)"
            paymentLabel="مدفوعات ومرتجعات"
            balanceLabel="المستحق للمورد"
            formatEntity={(r) => `${r.name} — ${money(r.balance)}`}
          />
        </TabsContent>
        <TabsContent value="summary">
          <Toolbar>
            <SearchBox value={search} onChange={setSearch} />
          </Toolbar>
          <Panel>
            <DataList
              loading={balances.isLoading}
              rows={rows}
              exportName="ملخص مستحقات الموردين"
              columns={[
                { key: "name", label: "المورد", primary: true },
                { key: "code", label: "الكود" },
                { key: "invoices_count", label: "الفواتير" },
                { key: "total_purchases", label: "المشتريات", type: "money" },
                { key: "total_payments", label: "المدفوع والمرتجع", type: "money" },
                { key: "balance", label: "الباقي له", type: "money", tone: (r) => (toNum(r.balance) > 0 ? "danger" : "success") },
              ]}
              footer={
                <span>
                  إجمالي المستحقات: <b className="num">{money(sum(rows.filter((r) => toNum(r.balance) > 0), (r) => r.balance))}</b>
                </span>
              }
            />
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
