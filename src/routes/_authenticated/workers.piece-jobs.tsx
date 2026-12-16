import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { StatCard, StatGrid } from "@/components/erp/kit";
import { useLookup } from "@/lib/erp/db";
import { amountField, dateField, notesField, workerField } from "@/lib/erp/fields";
import { money, sum } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/workers/piece-jobs")({
  head: () => ({
    meta: [
      { title: "أعمال بالقطعة والتركيب — المحاسب الذكي" },
      { name: "description", content: "تسجيل مستحقات عمال التركيب والعمل بالقطعة وإضافتها إلى حساب العامل." },
      { property: "og:title", content: "أعمال بالقطعة والتركيب — المحاسب الذكي" },
      { property: "og:description", content: "تسجيل مستحقات عمال التركيب والعمل بالقطعة وإضافتها إلى حساب العامل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PieceJobs,
});

function PieceJobs() {
  const workers = useLookup("workers");
  const customers = useLookup("customers");
  return (
    <CrudPage
      title="أعمال بالقطعة والتركيب"
      subtitle="مبلغ يُضاف إلى حساب العامل (مستحق له) دون خروج نقد — يُصرف لاحقاً من «سداد الأجور»"
      table="worker_piece_jobs"
      module="workers"
      newLabel="تسجيل عمل"
      order="date"
      dateKey="date"
      searchKeys={["code", "description", "notes"]}
      stats={(rows) => (
        <StatGrid cols={2}>
          <StatCard label="عدد الأعمال" value={rows.length} />
          <StatCard label="إجمالي المستحقات" tone="warning" value={money(sum(rows, (r) => r.amount))} />
        </StatGrid>
      )}
      fields={[
        dateField(),
        workerField,
        { name: "description", label: "البيان (مثال: تركيب غرفة نوم 6 أبواب)", required: true },
        { name: "customer_id", label: "العميل (اختياري)", type: "ref", ref: "customers", quickAdd: "customers" },
        amountField("المبلغ المستحق للعامل"),
        notesField(),
      ]}
      columns={[
        { key: "code", label: "الكود", primary: true },
        { key: "date", label: "التاريخ", type: "date" },
        { key: "worker_id", label: "العامل", ref: workers },
        { key: "description", label: "البيان" },
        { key: "customer_id", label: "العميل", ref: customers, hideOnMobile: true },
        { key: "amount", label: "المبلغ", type: "money" },
      ]}
    />
  );
}
