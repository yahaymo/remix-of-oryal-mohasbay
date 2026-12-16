import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FileText, Loader2 } from "lucide-react";
import { CrudPage } from "@/components/erp/CrudPage";
import { RefSelect } from "@/components/erp/form";
import { Badge, StatCard, StatGrid } from "@/components/erp/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorMessage, useRpc, type Row } from "@/lib/erp/db";
import { money, sum, today } from "@/lib/erp/format";
import { SERVICE_KINDS, SERVICE_KIND_LABEL, SERVICE_STATUSES, SERVICE_STATUS_LABEL, STATUS_TONE } from "@/lib/erp/labels";

export const Route = createFileRoute("/_authenticated/sales/services")({
  head: () => ({
    meta: [
      { title: "الصيانة والتجديد — المحاسب الذكي" },
      { name: "description", content: "أوامر صيانة وتجديد أثاث العملاء بأجور العمل والمواد وإصدار فاتورة خدمة." },
      { property: "og:title", content: "الصيانة والتجديد — المحاسب الذكي" },
      { property: "og:description", content: "أوامر صيانة وتجديد أثاث العملاء بأجور العمل والمواد وإصدار فاتورة خدمة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Services,
});

function InvoiceDialog({ order, onClose }: { order: Row | null; onClose: () => void }) {
  const rpc = useRpc("issue_service_invoice");
  const [account, setAccount] = useState("");
  const [paid, setPaid] = useState("0");
  function submit() {
    if (rpc.isPending) return;
    if (Number(paid) > 0 && !account) return toast.error("اختر الصندوق المستلم");
    rpc.mutate({ _order: order!.id, _account: account || null, _paid: Number(paid) || 0 }, {
      onSuccess: () => { toast.success("صدرت فاتورة الخدمة"); onClose(); },
      onError: (e) => toast.error(errorMessage(e)),
    });
  }
  return (
    <Dialog open={!!order} onOpenChange={(o) => !o && !rpc.isPending && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>فاتورة خدمة — {order?.code}</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">السعر: {money(order?.price)} — لا تُضاف القطعة للمخزون.</p>
        <div className="grid gap-3">
          <div><Label>المبلغ المستلم الآن</Label><Input type="number" min={0} value={paid} onChange={(e) => setPaid(e.target.value)} /></div>
          <div><Label>الصندوق</Label><RefSelect table="accounts" value={account} onChange={setAccount} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={rpc.isPending}>إلغاء</Button>
          <Button onClick={submit} disabled={rpc.isPending}>{rpc.isPending && <Loader2 className="ml-1 h-4 w-4 animate-spin" />}إصدار</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Services() {
  const [inv, setInv] = useState<Row | null>(null);
  return (
    <>
      <CrudPage
        title="الصيانة والتجديد"
        subtitle="خدمة بمقابل لأثاث العميل: أجور العمل + المواد، دون تملّك القطعة"
        table="service_orders"
        view="v_service_orders"
        module="sales"
        newLabel="أمر صيانة جديد"
        dateKey="date"
        branchFilter
        searchKeys={["code", "customer_name", "item_description", "invoice_code"]}
        fields={[
          { name: "date", label: "التاريخ", type: "date", required: true, default: today },
          { name: "customer_id", label: "العميل", type: "ref", ref: "customers", required: true, quickAdd: "customers" },
          { name: "kind", label: "النوع", type: "select", options: SERVICE_KINDS, default: "renovation", required: true },
          { name: "branch_id", label: "الفرع", type: "ref", ref: "branches" },
          { name: "item_description", label: "القطعة", required: true, full: true },
          { name: "work_description", label: "العمل المطلوب", type: "textarea", full: true },
          { name: "price", label: "سعر الخدمة", type: "number", min: 0, required: true },
          { name: "labor_cost", label: "أجور العمل (تكلفة)", type: "number", min: 0, default: 0 },
          { name: "status", label: "الحالة", type: "select", options: SERVICE_STATUSES, default: "received", required: true },
          { name: "delivery_date", label: "تاريخ التسليم", type: "date" },
          { name: "notes", label: "ملاحظات", type: "textarea", full: true },
        ]}
        stats={(rows) => (
          <StatGrid cols={3}>
            <StatCard label="أوامر مفتوحة" tone="warning" value={rows.filter((r) => !["delivered", "cancelled"].includes(r.status)).length} />
            <StatCard label="إيراد الخدمات" tone="info" value={money(sum(rows.filter((r) => r.status !== "cancelled"), (r) => r.price))} />
            <StatCard label="هامش الربح" tone="gold" value={money(sum(rows.filter((r) => r.status !== "cancelled"), (r) => r.margin))} />
          </StatGrid>
        )}
        rowActions={(r) =>
          !r.invoice_id && r.status !== "cancelled" ? (
            <Button size="sm" variant="ghost" onClick={() => setInv(r)} aria-label="إصدار فاتورة خدمة"><FileText className="h-4 w-4" /></Button>
          ) : null
        }
        columns={[
          { key: "code", label: "الرقم", primary: true },
          { key: "customer_name", label: "العميل" },
          { key: "kind", label: "النوع", render: (r) => SERVICE_KIND_LABEL[r.kind] ?? r.kind, csv: (r) => SERVICE_KIND_LABEL[r.kind] ?? r.kind },
          { key: "item_description", label: "القطعة" },
          { key: "price", label: "السعر", type: "money" },
          { key: "total_cost", label: "التكلفة", type: "money" },
          { key: "margin", label: "الهامش", type: "money" },
          { key: "invoice_code", label: "الفاتورة" },
          { key: "status", label: "الحالة", render: (r) => <Badge tone={STATUS_TONE[r.status] ?? "default"}>{SERVICE_STATUS_LABEL[r.status] ?? r.status}</Badge>, csv: (r) => SERVICE_STATUS_LABEL[r.status] ?? r.status },
        ]}
      />
      <InvoiceDialog order={inv} onClose={() => setInv(null)} />
    </>
  );
}
