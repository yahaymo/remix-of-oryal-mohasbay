import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, DataList, Panel, StatCard, StatGrid } from "@/components/erp/kit";
import { ExcelSheet } from "@/components/erp/ExcelSheet";
import { Statement } from "@/components/erp/Statement";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRows } from "@/lib/erp/db";
import { money, sum, toNum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/reports/workers")({
  head: () => ({
    meta: [
      { title: "تقارير العمال — المحاسب الذكي" },
      { name: "description", content: "تقارير العمال ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "تقارير العمال — المحاسب الذكي" },
      { property: "og:description", content: "تقارير العمال ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WorkerReports,
});

function WorkerReports() {
  const balances = useRows("v_worker_balances", { order: "name", ascending: true });
  const rows = balances.data ?? [];
  return (
    <div>
      <PageHeader title="تقارير العمال" subtitle="الأجر المستحق والسحبيات والرصيد لكل عامل" />
      <Tabs defaultValue="sheet" dir="rtl">
        <TabsList className="mb-3">
          <TabsTrigger value="sheet">كشف إجمالي</TabsTrigger>
          <TabsTrigger value="summary">ملخص كل العمال</TabsTrigger>
          <TabsTrigger value="statement">كشف حساب عامل</TabsTrigger>
        </TabsList>
        <TabsContent value="sheet">
          <ExcelSheet
            title="كشف إجمالي العمال"
            loading={balances.isLoading}
            rows={rows}
            columns={[
              { key: "name", label: "اسم العامل" },
              { key: "total_days", label: "عدد الأيام", type: "qty", total: true },
              { key: "daily_wage", label: "الأجر اليومي", type: "money" },
              { key: "total_earned", label: "إجمالي المستحق", type: "money", total: true },
              { key: "total_paid", label: "إجمالي السحبيات", type: "money", total: true },
              { key: "balance", label: "إجمالي المتبقي", type: "money", total: true, tone: (r) => (toNum(r.balance) < 0 ? "danger" : undefined) },
            ]}
          />
        </TabsContent>
        <TabsContent value="summary">
          <StatGrid cols={3}>
            <StatCard label="إجمالي الأجور المستحقة" tone="gold" value={money(sum(rows, (r) => r.total_earned))} />
            <StatCard label="إجمالي المسحوب والمدفوع" tone="success" value={money(sum(rows, (r) => r.total_paid))} />
            <StatCard label="صافي المستحق للعمال" tone="danger" value={money(sum(rows, (r) => r.balance))} />
          </StatGrid>
          <Panel>
            <DataList
              loading={balances.isLoading}
              rows={rows}
              exportName="ملخص العمال"
              columns={[
                { key: "name", label: "العامل", primary: true },
                { key: "code", label: "الكود" },
                { key: "daily_wage", label: "الأجر اليومي", type: "money" },
                { key: "opening_balance", label: "افتتاحي", type: "money", hideOnMobile: true },
                { key: "total_earned", label: "المستحق", type: "money" },
                { key: "total_paid", label: "المسحوب والمدفوع", type: "money" },
                { key: "balance", label: "الرصيد", type: "money", tone: (r) => (toNum(r.balance) < 0 ? "danger" : undefined) },
              ]}
            />
          </Panel>
        </TabsContent>
        <TabsContent value="statement">
          <Statement
            entities="v_worker_balances"
            ledger="v_worker_ledger"
            entityKey="worker_id"
            entityLabel="العامل"
            chargeLabel="مستحق له"
            paymentLabel="مسحوب / مدفوع"
            balanceLabel="الرصيد"
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
