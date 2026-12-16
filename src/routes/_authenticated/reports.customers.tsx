import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader, DataList, Panel, SearchBox, Toolbar } from "@/components/erp/kit";
import { Statement } from "@/components/erp/Statement";
import { ExcelSheet } from "@/components/erp/ExcelSheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRows } from "@/lib/erp/db";
import { money, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/reports/customers")({
  head: () => ({
    meta: [
      { title: "كشوف حسابات العملاء — المحاسب الذكي" },
      { name: "description", content: "كشوف حسابات العملاء ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "كشوف حسابات العملاء — المحاسب الذكي" },
      { property: "og:description", content: "كشوف حسابات العملاء ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CustomerReports,
});

function CustomerReports() {
  const balances = useRows("v_customer_balances", { order: "name", ascending: true });
  const [search, setSearch] = useState("");
  const rows = (balances.data ?? []).filter((r) => !search || String(r.name).includes(search) || String(r.code).includes(search));
  return (
    <div>
      <PageHeader title="كشوف حسابات العملاء" subtitle="كشف حساب تفصيلي لكل عميل مع ملخص المديونيات" />
      <Tabs defaultValue="sheet" dir="rtl">
        <TabsList className="mb-3">
          <TabsTrigger value="sheet">كشف إجمالي</TabsTrigger>
          <TabsTrigger value="statement">كشف حساب عميل</TabsTrigger>
          <TabsTrigger value="summary">ملخص المديونيات</TabsTrigger>
        </TabsList>
        <TabsContent value="sheet">
          <ExcelSheet
            title="كشف إجمالي العملاء"
            loading={balances.isLoading}
            rows={balances.data ?? []}
            columns={[
              { key: "name", label: "اسم العميل" },
              { key: "phone", label: "الهاتف" },
              { key: "invoices_count", label: "عدد الفواتير", type: "qty", total: true },
              { key: "opening_balance", label: "رصيد افتتاحي", type: "money", total: true },
              { key: "total_sales", label: "إجمالي المبيعات", type: "money", total: true },
              { key: "total_payments", label: "إجمالي المدفوع", type: "money", total: true },
              { key: "balance", label: "إجمالي المتبقي", type: "money", total: true, tone: (r) => (toNum(r.balance) > 0 ? "danger" : undefined) },
            ]}
          />
        </TabsContent>
        <TabsContent value="statement">
          <Statement
            entities="v_customer_balances"
            ledger="v_customer_ledger"
            entityKey="customer_id"
            entityLabel="العميل"
            chargeLabel="عليه (مدين)"
            paymentLabel="له (دائن)"
            balanceLabel="الرصيد المستحق"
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
              exportName="ملخص مديونيات العملاء"
              columns={[
                { key: "name", label: "العميل", primary: true },
                { key: "code", label: "الكود" },
                { key: "invoices_count", label: "الفواتير" },
                { key: "total_sales", label: "المبيعات", type: "money" },
                { key: "total_payments", label: "المدفوع والمرتجع", type: "money" },
                { key: "balance", label: "الباقي", type: "money", tone: (r) => (toNum(r.balance) > 0 ? "danger" : "success") },
              ]}
              footer={
                <span>
                  إجمالي المديونية: <b className="num">{money(sum(rows.filter((r) => toNum(r.balance) > 0), (r) => r.balance))}</b>
                </span>
              }
            />
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
