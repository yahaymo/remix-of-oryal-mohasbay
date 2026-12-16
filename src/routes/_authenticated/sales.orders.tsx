import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge, DataList, NativeSelect, PageHeader, RefFilter, StatCard, StatGrid, Toolbar } from "@/components/erp/kit";
import { Button } from "@/components/ui/button";
import { errorMessage, useRows, useSaveRow, type Row } from "@/lib/erp/db";
import { money, sum, today, toNum } from "@/lib/erp/format";
import { SALE_STATUS_LABEL, SALE_STATUS_TONE, SALE_TYPE_LABEL } from "@/lib/erp/labels";
import { useMe, useSettings } from "@/hooks/use-me";
import { WhatsAppShare } from "@/components/erp/WhatsAppShare";
import { reminderText } from "@/lib/erp/customer-tools";

export const Route = createFileRoute("/_authenticated/sales/orders")({
  head: () => ({
    meta: [
      { title: "طلبيات العملاء — المحاسب الذكي" },
      { name: "description", content: "طلبيات العملاء ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "طلبيات العملاء — المحاسب الذكي" },
      { property: "og:description", content: "طلبيات العملاء ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Orders,
});

const FILTERS = [
  { value: "pending", label: "قيد التنفيذ" },
  { value: "late", label: "متأخرة" },
  { value: "ready", label: "جاهزة للتسليم" },
  { value: "delivered", label: "تم التسليم" },
];

function Orders() {
  const list = useRows("v_sales_invoices", { order: "delivery_date", ascending: true });
  const save = useSaveRow("sales_invoices");
  const { can } = useMe();
  const settings = useSettings();
  const [status, setStatus] = useState("");
  const [branch, setBranch] = useState("");
  const t = today();
  const isLate = (r: Row) => r.status !== "delivered" && r.delivery_date && r.delivery_date < t;

  const all = useMemo(() => (list.data ?? []).filter((r) => r.sale_type !== "ready" && r.status !== "cancelled"), [list.data]);
  const rows = all.filter(
    (r) => (!branch || r.branch_id === branch) && (!status || (status === "late" ? isLate(r) : r.status === status)),
  );

  function setOrderStatus(row: Row, next: string) {
    save.mutate(
      { id: row.id, status: next },
      {
        onSuccess: () => toast.success(next === "delivered" ? "تم تسليم الطلبية وخصمها من المخزون" : "تم تحديث الحالة"),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  return (
    <div>
      <PageHeader title="طلبيات العملاء" subtitle="متابعة فواتير العربون حتى التسليم — عند التسليم تُخصم المنتجات من المخزون الجاهز" />
      <StatGrid cols={4}>
        <StatCard label="قيد التنفيذ" tone="warning" value={all.filter((r) => r.status === "pending").length} />
        <StatCard label="متأخرة" tone="danger" value={all.filter(isLate).length} />
        <StatCard label="جاهزة للتسليم" tone="info" value={all.filter((r) => r.status === "ready").length} />
        <StatCard label="المتبقي على الطلبيات" tone="gold" value={money(sum(all.filter((r) => r.status !== "delivered"), (r) => r.remaining))} />
      </StatGrid>
      <Toolbar>
        <NativeSelect className="w-auto" value={status} onChange={setStatus} placeholder="كل الحالات" options={FILTERS} aria-label="الحالة" />
        <RefFilter table="branches" value={branch} onChange={setBranch} allLabel="كل الفروع" />
      </Toolbar>
      <DataList
        loading={list.isLoading}
        rows={rows}
        exportName="طلبيات العملاء"
        empty="لا توجد طلبيات"
        columns={[
          { key: "code", label: "الفاتورة", primary: true },
          { key: "customer_name", label: "العميل" },
          { key: "date", label: "التاريخ", type: "date", hideOnMobile: true },
          { key: "delivery_date", label: "التسليم", type: "date", tone: (r) => (isLate(r) ? "danger" : undefined) },
          { key: "sale_type", label: "النوع", render: (r) => SALE_TYPE_LABEL[r.sale_type], hideOnMobile: true },
          {
            key: "status",
            label: "الحالة",
            render: (r) => (isLate(r) ? <Badge tone="danger">متأخرة</Badge> : <Badge tone={SALE_STATUS_TONE[r.status]}>{SALE_STATUS_LABEL[r.status]}</Badge>),
            csv: (r) => (isLate(r) ? "متأخرة" : SALE_STATUS_LABEL[r.status]),
          },
          { key: "remaining", label: "الباقي", type: "money", tone: (r) => (toNum(r.remaining) > 0 ? "danger" : "success") },
        ]}
        actions={(row) => (
                <>
                  <WhatsAppShare phone={row.customer_phone} message={reminderText(settings.company_name, row.customer_name, `متابعة طلبية ${row.code}`, row.delivery_date, Math.max(0, toNum(row.remaining)), settings.currency)} />
                  {can("sales") && row.status === "pending" && (
                    <Button size="sm" variant="soft" onClick={() => setOrderStatus(row, "ready")}>
                      جاهزة
                    </Button>
                  )}
                  {can("sales") && row.status !== "delivered" && (
                    <Button size="sm" variant="default" onClick={() => setOrderStatus(row, "delivered")}>
                      تسليم
                    </Button>
                  )}
                </>
              )
        }
      />
    </div>
  );
}
