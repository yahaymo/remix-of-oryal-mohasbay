import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, DataList, NativeSelect, PageHeader, SearchBox, StatCard, StatGrid, Toolbar } from "@/components/erp/kit";
import { WhatsAppShare } from "@/components/erp/WhatsAppShare";
import { errorMessage, useRows, type Row } from "@/lib/erp/db";
import { dueBucket, reminderText } from "@/lib/erp/customer-tools";
import { money, sum, today, toNum } from "@/lib/erp/format";
import { useMe, useSettings } from "@/hooks/use-me";

export const Route = createFileRoute("/_authenticated/sales/radar")({ head: () => ({ meta: [
  { title: "رادار المواعيد والتحصيل — بن هائل للنجارة والديكور" },
  { name: "description", content: "متابعة ديون العملاء ومواعيد التحصيل وتسليم طلبيات النجارة." },
  { property: "og:title", content: "رادار المواعيد والتحصيل — بن هائل للنجارة والديكور" },
  { property: "og:description", content: "متابعة ديون العملاء ومواعيد التحصيل وتسليم طلبيات النجارة." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: Radar });
const buckets = [{ value: "late", label: "متأخر" }, { value: "today", label: "اليوم" }, { value: "week", label: "خلال 7 أيام" }, { value: "later", label: "لاحقاً" }, { value: "undated", label: "دون موعد" }];
function Radar() {
  const customers = useRows("v_customer_balances", { order: "name" });
  const invoices = useRows("v_sales_invoices", { order: "delivery_date" });
  const appointments = useRows("customer_appointments", { order: "date" });
  const settings = useSettings();
  const { can } = useMe();
  const [search, setSearch] = useState("");
  const [bucket, setBucket] = useState("");
  const [kind, setKind] = useState("");
  const t = today();
  const all: Row[] = [];
  for (const a of appointments.data ?? []) {
    if (a.status !== "pending") continue;
    const c = customers.data?.find((c) => c.id === a.customer_id);
    // Settled debts are not overdue collection work; reminder targets do not alter balances.
    const inv = invoices.data?.find((i) => i.id === a.invoice_id);
    const owed = toNum(inv ? inv.remaining : c?.balance);
    if (a.kind === "collection" && owed <= 0) continue;
    all.push({ ...a, id: `a:${a.id}`, customer_name: c?.name, phone: c?.phone, amount: a.kind === "collection" ? Math.min(toNum(a.amount) || owed, owed) : 0 });
  }
  for (const i of invoices.data ?? []) {
    if (i.sale_type === "ready" || !["pending", "ready"].includes(i.status)) continue;
    if (all.some((a) => a.invoice_id === i.id && a.kind === "delivery")) continue;
    all.push({ id: `i:${i.id}`, kind: "delivery", title: `تسليم طلبية ${i.code}`, code: i.code, customer_name: i.customer_name, phone: i.customer_phone, date: i.delivery_date, amount: 0 });
  }
  for (const c of customers.data ?? []) {
    if (toNum(c.balance) <= 0 || all.some((a) => a.customer_id === c.id && a.kind === "collection")) continue;
    all.push({ id: `c:${c.id}`, kind: "collection", title: "مديونية دون موعد سداد", customer_name: c.name, phone: c.phone, date: null, amount: toNum(c.balance) });
  }
  const rows = all.filter((r) => (!kind || r.kind === kind) && (!bucket || dueBucket(r.date, t) === bucket) && `${r.customer_name ?? ""} ${r.title} ${r.code ?? ""}`.includes(search.trim())).sort((a, b) => String(a.date ?? "9999").localeCompare(String(b.date ?? "9999")));
  const error = customers.error ?? invoices.error ?? appointments.error;
  return <div>
    <PageHeader title="رادار المواعيد والتحصيل" actions={can("sales") ? <Button asChild><Link to="/sales/appointments"><CalendarPlus />مواعيد العملاء</Link></Button> : undefined} />
    <StatGrid>
      <StatCard label="متأخر" value={all.filter((r) => dueBucket(r.date, t) === "late").length} tone="danger" />
      <StatCard label="مواعيد اليوم" value={all.filter((r) => r.date === t).length} tone="warning" />
      <StatCard label="خلال 7 أيام" value={all.filter((r) => dueBucket(r.date, t) === "week").length} tone="info" />
      <StatCard label="إجمالي ديون العملاء" value={money(sum((customers.data ?? []).filter((c) => toNum(c.balance) > 0), (c) => c.balance))} hint={settings.currency} tone="gold" />
    </StatGrid>
    <Toolbar><SearchBox value={search} onChange={setSearch} /><NativeSelect value={bucket} onChange={setBucket} options={buckets} placeholder="كل المواعيد" aria-label="توقيت الموعد" className="w-auto" /><NativeSelect value={kind} onChange={setKind} options={[{ value: "collection", label: "التحصيل" }, { value: "delivery", label: "التسليم" }, { value: "appointment", label: "مواعيد العملاء" }]} placeholder="كل الأنواع" aria-label="نوع المتابعة" className="w-auto" /></Toolbar>
    {error && <p role="alert" className="mb-3 text-destructive">{errorMessage(error)}</p>}
    <DataList rows={rows} loading={customers.isLoading || invoices.isLoading || appointments.isLoading} exportName="المواعيد والتحصيل" columns={[
      { key: "customer_name", label: "العميل", primary: true }, { key: "title", label: "المتابعة" }, { key: "date", label: "الموعد", type: "date" }, { key: "time", label: "الوقت" },
      { key: "bucket", label: "التوقيت", render: (r) => <Badge tone={dueBucket(r.date, t) === "late" ? "danger" : "info"}>{buckets.find((b) => b.value === dueBucket(r.date, t))?.label}</Badge>, csv: (r) => buckets.find((b) => b.value === dueBucket(r.date, t))?.label ?? "" },
      { key: "amount", label: "للتحصيل", type: "money" },
    ]} actions={(r) => <WhatsAppShare phone={r.phone} message={reminderText(settings.company_name, r.customer_name ?? "", r.title, r.date, r.amount, settings.currency)} />} />
  </div>;
}