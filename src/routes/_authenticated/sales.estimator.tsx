import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, PageHeader, Panel, StatCard, StatGrid } from "@/components/erp/kit";
import { WhatsAppShare } from "@/components/erp/WhatsAppShare";
import { ProgramLogo } from "@/components/erp/ProgramLogo";
import { useSettings } from "@/hooks/use-me";
import { estimateTotal, measureTotal, type MeasureLine } from "@/lib/erp/customer-tools";
import { money, qty } from "@/lib/erp/format";

export const Route = createFileRoute("/_authenticated/sales/estimator")({ head: () => ({ meta: [
  { title: "حاسبة المقايسات — بن هائل للنجارة والديكور" },
  { name: "description", content: "تقدير أعمال النجارة بالمتر المربع أو الطولي أو القطعة ومشاركة عرض السعر." },
  { property: "og:title", content: "حاسبة المقايسات — بن هائل للنجارة والديكور" },
  { property: "og:description", content: "تقدير أعمال النجارة بالمتر المربع أو الطولي أو القطعة ومشاركة عرض السعر." },
  { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: Estimator });
const basisOptions = [{ value: "area", label: "متر مربع" }, { value: "length", label: "متر طولي" }, { value: "unit", label: "قطعة" }];
function newLine(id: string): MeasureLine { return { id, description: "", basis: "area", width: 0, height: 0, quantity: 1, rate: 0 }; }
function Estimator() {
  const settings = useSettings();
  const [lines, setLines] = useState<MeasureLine[]>([newLine("first")]);
  const [customer, setCustomer] = useState("");
  const [phone, setPhone] = useState("");
  const [extras, setExtras] = useState(0);
  const [discount, setDiscount] = useState(0);
  let totals = { subtotal: 0, total: 0 };
  let error = "";
  try { totals = estimateTotal(lines, extras, discount); } catch (e) { error = e instanceof Error ? e.message : "قيم غير صحيحة"; }
  const valid = !error && lines.length > 0 && lines.every((l) => l.description.trim() && l.quantity > 0 && l.rate > 0 && (l.basis === "unit" || l.width > 0) && (l.basis !== "area" || l.height > 0));
  const message = `${settings.company_name}\nعرض سعر تقديري${customer ? ` — ${customer}` : ""}\n${lines.map((l) => {
    const dimensions = l.basis === "unit" ? "" : `${qty(l.width)}${l.basis === "area" ? ` × ${qty(l.height)}` : ""} م، `;
    return `${l.description} — ${basisOptions.find((b) => b.value === l.basis)?.label}: ${dimensions}العدد ${qty(l.quantity)}، السعر ${money(l.rate)}، الإجمالي ${money(measureTotal(l))}`;
  }).join("\n")}\nإكسسوارات / تركيب وإضافات: ${money(extras)}\nالخصم: ${money(discount)}\nالإجمالي: ${money(totals.total)} ${settings.currency}\nعرض تقديري وليس فاتورة بيع.`;
  function update(id: string, patch: Partial<MeasureLine>) { setLines((prev) => prev.map((l) => l.id === id ? { ...l, ...patch } : l)); }
  const numeric = (l: MeasureLine, key: "width" | "height" | "quantity" | "rate", label: string, disabled = false) => <label className="min-w-0 text-xs text-muted-foreground">{label}<Input aria-label={`${label} ${lines.indexOf(l) + 1}`} className="mt-1" type="number" min="0" step="any" value={l[key]} disabled={disabled} onChange={(e) => update(l.id, { [key]: Math.max(0, Number(e.target.value) || 0) })} /></label>;
  return <div>
    <PageHeader title="حاسبة المقايسات والتسعير" actions={<Button variant="outline" disabled={!valid} onClick={() => window.print()}><Printer />طباعة العرض</Button>} />
    <div className="mb-4 flex items-center gap-3"><ProgramLogo name={settings.company_name} image={settings.logo_data} /><span className="font-bold">{settings.company_name}</span></div>
    <div className="mb-5 grid gap-3 sm:grid-cols-2">
      <label className="text-sm">اسم العميل<Input className="mt-1" value={customer} onChange={(e) => setCustomer(e.target.value)} /></label>
      <label className="text-sm">هاتف العميل<Input className="mt-1" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
    </div>
    <Panel title="بنود المقايسة" actions={<Button variant="soft" onClick={() => setLines((prev) => [...prev, newLine(crypto.randomUUID())])}><Plus />بند جديد</Button>}>
      {lines.map((l, i) => <div key={l.id} className="mb-4 grid items-end gap-3 border-b pb-4 sm:grid-cols-4 lg:grid-cols-8">
        <label className="min-w-0 text-xs text-muted-foreground sm:col-span-2">البند {i + 1}<Input aria-label={`وصف البند ${i + 1}`} className="mt-1" value={l.description} onChange={(e) => update(l.id, { description: e.target.value })} /></label>
        <label className="text-xs text-muted-foreground">التسعير<NativeSelect aria-label={`طريقة التسعير ${i + 1}`} className="mt-1 w-full" value={l.basis} options={basisOptions} onChange={(v) => update(l.id, { basis: v as MeasureLine["basis"] })} /></label>
        {numeric(l, "width", "الطول (م)", l.basis === "unit")}{numeric(l, "height", "الارتفاع (م)", l.basis !== "area")}{numeric(l, "quantity", "العدد")}{numeric(l, "rate", "سعر الوحدة")}
        <div className="flex items-center justify-between gap-2"><span className="num font-bold">{money(measureTotal(l))}</span><Button variant="ghost" size="icon" aria-label={`حذف البند ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines((prev) => prev.filter((x) => x.id !== l.id))}><Trash2 /></Button></div>
      </div>)}
    </Panel>
    <div className="my-5 grid gap-3 sm:grid-cols-2"><label className="text-sm">الإكسسوارات والتركيب والإضافات<Input className="mt-1" type="number" min="0" value={extras} onChange={(e) => setExtras(Math.max(0, Number(e.target.value) || 0))} /></label><label className="text-sm">الخصم<Input className="mt-1" type="number" min="0" value={discount} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))} /></label></div>
    {error && <p role="alert" className="mb-3 text-destructive">{error}</p>}
    <StatGrid cols={3}><StatCard label="البنود" value={money(totals.subtotal)} /><StatCard label="الإضافات" value={money(extras)} /><StatCard label="الإجمالي التقديري" value={error ? "—" : money(totals.total)} hint={settings.currency} tone="success" /></StatGrid>
    <div className="no-print flex flex-wrap items-center gap-3">{valid && <WhatsAppShare phone={phone} message={message} />}<span className="text-sm text-muted-foreground">عرض تقديري — لا يؤثر على المديونية أو المخزون.</span></div>
  </div>;
}