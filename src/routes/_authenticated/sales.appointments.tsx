import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/erp/CrudPage";
import { Badge } from "@/components/erp/kit";
import { WhatsAppShare } from "@/components/erp/WhatsAppShare";
import { useLookup, useRows } from "@/lib/erp/db";
import { today } from "@/lib/erp/format";
import { reminderText } from "@/lib/erp/customer-tools";
import { useSettings } from "@/hooks/use-me";

export const Route = createFileRoute("/_authenticated/sales/appointments")({
  head: () => ({ meta: [
    { title: "مواعيد العملاء — بن هائل للنجارة والديكور" },
    { name: "description", content: "تنظيم مواعيد سداد العملاء وتسليم الطلبيات والمتابعة." },
    { property: "og:title", content: "مواعيد العملاء — بن هائل للنجارة والديكور" },
    { property: "og:description", content: "تنظيم مواعيد سداد العملاء وتسليم الطلبيات والمتابعة." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: Appointments,
});
const kinds = [{ value: "collection", label: "تحصيل" }, { value: "delivery", label: "تسليم طلبية" }, { value: "appointment", label: "موعد عميل" }];
const statuses = [{ value: "pending", label: "مفتوح" }, { value: "done", label: "تمت المتابعة" }, { value: "cancelled", label: "ملغى" }];
function Appointments() {
  const customers = useRows("customers", { select: "id,name,phone", order: "name" });
  const names = useLookup("customers");
  const settings = useSettings();
  return <CrudPage title="مواعيد العملاء والتحصيل" table="customer_appointments" module="sales" newLabel="موعد جديد" dateKey="date" order="date" ascending
    searchKeys={["code", "title", "notes"]}
    onFieldChange={(name, _value, values) => name === "customer_id" ? { ...values, invoice_id: "" } : values}
    fields={[
      { name: "customer_id", label: "العميل", type: "ref", ref: "customers", required: true, quickAdd: "customers" },
      { name: "invoice_id", label: "الطلبية / الفاتورة", type: "ref", ref: "sales_invoices", refSelect: "id,code,customer_id", refOrder: "code", refFormat: (r) => r.code, refFilter: (r, v) => r.customer_id === v.customer_id },
      { name: "kind", label: "نوع الموعد", type: "select", options: kinds, default: "appointment", required: true },
      { name: "title", label: "موضوع الموعد", required: true },
      { name: "date", label: "التاريخ", type: "date", default: today, required: true },
      { name: "time", label: "الوقت (اختياري)", placeholder: "14:30" },
      { name: "amount", label: "مبلغ التحصيل المستهدف", type: "number", min: 0, default: 0 },
      { name: "status", label: "الحالة", type: "select", options: statuses, default: "pending", required: true },
      { name: "notes", label: "ملاحظات", type: "textarea" },
    ]}
    prepare={(payload) => payload.time && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(payload.time) ? "أدخل الوقت بصيغة 14:30" : payload}
    columns={[
      { key: "title", label: "الموعد", primary: true }, { key: "code", label: "الرقم" },
      { key: "customer_id", label: "العميل", ref: names },
      { key: "kind", label: "النوع", render: (r) => kinds.find((k) => k.value === r.kind)?.label },
      { key: "date", label: "التاريخ", type: "date", tone: (r) => r.status === "pending" && r.date < today() ? "danger" : undefined },
      { key: "time", label: "الوقت" }, { key: "amount", label: "المستهدف", type: "money" },
      { key: "status", label: "الحالة", render: (r) => <Badge tone={r.status === "done" ? "success" : "warning"}>{statuses.find((s) => s.value === r.status)?.label}</Badge> },
    ]}
    rowActions={(r) => {
      const c = customers.data?.find((c) => c.id === r.customer_id);
      return <WhatsAppShare phone={c?.phone} message={reminderText(settings.company_name, c?.name ?? "", r.title, r.date, Number(r.amount), settings.currency)} />;
    }} />;
}