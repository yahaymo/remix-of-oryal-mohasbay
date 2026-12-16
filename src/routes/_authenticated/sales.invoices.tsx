import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge, DataList, NativeSelect, PageHeader, PeriodFilter, RefFilter, SearchBox, StatCard, StatGrid, Toolbar, usePeriod, useUrlSearch } from "@/components/erp/kit";
import { RefSelect } from "@/components/erp/form";
import { LineItems, TotalsBox, linesTotal, newLine, type Line } from "@/components/erp/LineItems";
import { useDeleteFlow } from "@/components/erp/CrudPage";
import { db, errorMessage, useRows, useRpc, type Row } from "@/lib/erp/db";
import { fmtDate, inRange, money, qty, sum, today, toNum } from "@/lib/erp/format";
import { BRANCH_KIND_LABEL, SALE_STATUSES, SALE_STATUS_LABEL, SALE_STATUS_TONE, SALE_TYPES, SALE_TYPE_LABEL, accountLabel } from "@/lib/erp/labels";
import { useMe, useSettings } from "@/hooks/use-me";
import { isSellable } from "@/lib/erp/production";
import { ProgramLogo } from "@/components/erp/ProgramLogo";
import { QuickAddButton } from "@/components/erp/QuickAdd";

export const Route = createFileRoute("/_authenticated/sales/invoices")({
  head: () => ({
    meta: [
      { title: "فواتير البيع — المحاسب الذكي" },
      { name: "description", content: "فواتير البيع ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "فواتير البيع — المحاسب الذكي" },
      { property: "og:description", content: "فواتير البيع ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SalesInvoices,
});

type MatLine = { key: string; material_id: string; qty: string; price: string };
type SvcLine = { key: string; description: string; amount: string; cost: string };
type Editor = { header: Header; lines: Line[]; sources: Record<string, string>; materials: MatLine[]; services: SvcLine[]; tradeDesc: string; tradeAmount: string };
const newMat = (): MatLine => ({ key: crypto.randomUUID(), material_id: "", qty: "1", price: "" });
const newSvc = (): SvcLine => ({ key: crypto.randomUUID(), description: "", amount: "", cost: "" });
const blankEditor = (): Editor => ({ header: emptyHeader(), lines: [newLine()], sources: {}, materials: [], services: [], tradeDesc: "", tradeAmount: "" });

type Header = {
  id?: string;
  code?: string;
  date: string;
  branch_id: string;
  customer_id: string;
  sale_type: string;
  delivery_date: string;
  account_id: string;
  discount: string;
  paid: string;
  status: string;
  notes: string;
};

const emptyHeader = (): Header => ({
  date: today(),
  branch_id: "",
  customer_id: "",
  sale_type: "ready",
  delivery_date: "",
  account_id: "",
  discount: "",
  paid: "",
  status: "",
  notes: "",
});

function SalesInvoices() {
  const { can, canDelete } = useMe();
  const writable = can("sales");
  const list = useRows("v_sales_invoices", { order: "date" });
  const period = usePeriod("month");
  const [search, setSearch] = useState("");
  useUrlSearch((q) => {
    setSearch(q);
    period.setState({ ...period.state, period: "all" });
  });
  const [branch, setBranch] = useState("");
  const [type, setType] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [printing, setPrinting] = useState<Row | null>(null);
  const del = useDeleteFlow("sales_invoices");

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (list.data ?? []).filter(
      (r) =>
        inRange(r.date, period.range) &&
        (!branch || r.branch_id === branch) &&
        (!type || r.sale_type === type) &&
        (!s || [r.code, r.customer_name, r.notes].some((x) => String(x ?? "").toLowerCase().includes(s))),
    );
  }, [list.data, period.range, branch, type, search]);
  const active = rows.filter((r) => r.status !== "cancelled");

  async function openEdit(row: Row) {
    const [{ data: inv, error }, { data: lines }, { data: mats }, { data: svcs }] = await Promise.all([
      db.from("sales_invoices").select("*").eq("id", row.id).single(),
      db.from("sales_invoice_lines").select("*").eq("invoice_id", row.id).order("created_at"),
      db.from("sales_material_lines").select("*").eq("invoice_id", row.id).order("created_at"),
      db.from("sales_service_lines").select("*").eq("invoice_id", row.id).order("created_at"),
    ]);
    if (error || !inv) return toast.error(errorMessage(error));
    setEditor({
      header: {
        id: inv.id,
        code: inv.code,
        date: inv.date,
        branch_id: inv.branch_id ?? "",
        customer_id: inv.customer_id,
        sale_type: inv.sale_type,
        delivery_date: inv.delivery_date ?? "",
        account_id: inv.account_id ?? "",
        discount: String(inv.discount ?? ""),
        paid: String(inv.paid ?? ""),
        status: inv.status,
        notes: inv.notes ?? "",
      },
      lines: (lines ?? []).map((l: Row) => ({ key: l.id, item_id: l.product_id, qty: String(l.qty), price: String(l.price) })),
      sources: Object.fromEntries((lines ?? []).filter((l: Row) => l.source_branch_id).map((l: Row) => [l.id, l.source_branch_id])),
      materials: (mats ?? []).map((l: Row) => ({ key: l.id, material_id: l.material_id, qty: String(l.qty), price: String(l.price) })),
      services: (svcs ?? []).map((l: Row) => ({ key: l.id, description: l.description, amount: String(l.amount), cost: String(l.cost) })),
      tradeDesc: inv.trade_in_description ?? "",
      tradeAmount: toNum(inv.trade_in_amount) ? String(inv.trade_in_amount) : "",
    });
  }

  return (
    <div>
      <PageHeader
        title="فواتير البيع"
        subtitle="البيع الجاهز يُخصم من المخزون فوراً، وعربون الطلب يُخصم عند التسليم"
        actions={
          writable && (
            <Button variant="gold" onClick={() => setEditor(blankEditor())}>
              <Plus /> فاتورة بيع جديدة
            </Button>
          )
        }
      />
      <StatGrid cols={4}>
        <StatCard label="عدد الفواتير" value={active.length} />
        <StatCard label="إجمالي المبيعات" tone="success" value={money(sum(active, (r) => r.total))} />
        <StatCard label="المحصّل" tone="info" value={money(sum(active, (r) => toNum(r.paid) + toNum(r.receipts_amount)))} />
        <StatCard label="المتبقي على العملاء" tone="danger" value={money(sum(active, (r) => r.remaining))} />
      </StatGrid>
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} placeholder="بحث برقم الفاتورة أو العميل…" />
        <PeriodFilter state={period.state} onChange={period.setState} />
        <RefFilter table="branches" value={branch} onChange={setBranch} allLabel="كل الفروع" />
        <NativeSelect className="w-auto" value={type} onChange={setType} placeholder="كل أنواع البيع" options={SALE_TYPES} aria-label="نوع البيع" />
      </Toolbar>
      <DataList
        loading={list.isLoading}
        rows={rows}
        exportName="فواتير البيع"
        columns={[
          { key: "code", label: "الفاتورة", primary: true },
          { key: "date", label: "التاريخ", type: "date" },
          { key: "customer_name", label: "العميل" },
          { key: "sale_type", label: "النوع", render: (r) => SALE_TYPE_LABEL[r.sale_type], hideOnMobile: true },
          { key: "total", label: "الإجمالي", type: "money" },
          { key: "remaining", label: "المتبقي", type: "money", tone: (r) => (toNum(r.remaining) > 0 ? "danger" : "success") },
          { key: "status", label: "الحالة", render: (r) => <Badge tone={SALE_STATUS_TONE[r.status]}>{SALE_STATUS_LABEL[r.status]}</Badge>, csv: (r) => SALE_STATUS_LABEL[r.status] },
        ]}
        actions={(row) => (
          <>
            <Button variant="ghost" size="icon" className="size-8" onClick={() => setPrinting(row)} aria-label="طباعة">
              <Printer />
            </Button>
            {writable && (
              <Button variant="ghost" size="icon" className="size-8" onClick={() => openEdit(row)} aria-label="تعديل">
                <Pencil />
              </Button>
            )}
            {writable && canDelete && (
              <Button variant="ghost" size="icon" className="size-8 text-destructive" onClick={() => del.ask(row)} aria-label="حذف">
                <Trash2 />
              </Button>
            )}
          </>
        )}
      />
      {editor && <InvoiceEditor initial={editor} onClose={() => setEditor(null)} />}
      {printing && <InvoicePrint invoice={printing} onClose={() => setPrinting(null)} />}
      {del.dialog}
    </div>
  );
}

function InvoiceEditor({ initial, onClose }: { initial: Editor; onClose: () => void }) {
  const [h, setH] = useState<Header>(initial.header);
  const [lines, setLines] = useState<Line[]>(initial.lines);
  const [sources, setSources] = useState<Record<string, string>>(initial.sources);
  const [mats, setMats] = useState<MatLine[]>(initial.materials);
  const [svcs, setSvcs] = useState<SvcLine[]>(initial.services);
  const [trade, setTrade] = useState(!!toNum(initial.tradeAmount));
  const [tradeDesc, setTradeDesc] = useState(initial.tradeDesc);
  const [tradeAmount, setTradeAmount] = useState(initial.tradeAmount);
  const materialStock = useRows("v_material_stock", { order: "name", ascending: true }).data ?? [];
  const matMap = new Map(materialStock.map((m) => [m.id, m]));
  const productNames = new Map((useRows("products", { select: "id,name", order: "name", ascending: true }).data ?? []).map((p) => [p.id, p.name]));
  const stockAt = (productId: string, branchId: string) => toNum(branchStock.find((s) => s.product_id === productId && (s.branch_id ?? "") === branchId)?.stock);
  const branchKind = (b: Row) => (BRANCH_KIND_LABEL[b.kind] && b.kind !== "other" ? ` (${BRANCH_KIND_LABEL[b.kind]})` : "");
  const save = useRpc<{ p: Row }>("save_sales_invoice");
  const branchList = (useRows("branches", { order: "name", ascending: true }).data ?? []).filter((b) => b.active !== false);
  const branchStock = useRows("v_product_branch_stock", { order: "name", ascending: true }).data ?? [];
  const stockIn = (productId: string) =>
    toNum(branchStock.find((s) => s.product_id === productId && (s.branch_id ?? "") === (h.branch_id ?? ""))?.stock);
  const set = (k: keyof Header, v: string) => setH((x) => ({ ...x, [k]: v }));
  const matTotal = mats.reduce((a, l) => a + toNum(l.qty) * toNum(l.price), 0);
  const svcTotal = svcs.reduce((a, l) => a + toNum(l.amount), 0);
  const subtotal = linesTotal(lines) + matTotal + svcTotal;
  const net = subtotal - toNum(h.discount);
  const tradeValue = trade ? toNum(tradeAmount) : 0;
  const remaining = net - tradeValue - toNum(h.paid);

  function submit() {
    if (branchList.length > 0 && !h.branch_id) return toast.error("اختر الفرع الذي تُباع منه البضاعة");
    if (!h.customer_id) return toast.error("اختر العميل");
    const valid = lines.filter((l) => l.item_id);
    const validMats = mats.filter((l) => l.material_id);
    const validSvcs = svcs.filter((l) => l.description.trim() || toNum(l.amount));
    if (valid.length + validMats.length + validSvcs.length === 0) return toast.error("أضف منتجاً أو مادة أو خدمة واحدة على الأقل");
    if (valid.some((l) => toNum(l.qty) <= 0) || validMats.some((l) => toNum(l.qty) <= 0)) return toast.error("الكمية يجب أن تكون أكبر من صفر");
    if (validSvcs.some((l) => !l.description.trim())) return toast.error("اكتب وصف كل خدمة");
    if (toNum(h.discount) > subtotal) return toast.error("الخصم أكبر من إجمالي الفاتورة");
    if (trade && (!tradeDesc.trim() || tradeValue <= 0)) return toast.error("اكتب وصف القطعة المستبدلة وقيمتها");
    if (tradeValue + toNum(h.paid) > net) return toast.error("الواصل مع قيمة القطعة المستبدلة أكبر من صافي الفاتورة");
    if (toNum(h.paid) > 0 && !h.account_id) return toast.error("اختر الصندوق الذي استُلم فيه المبلغ الواصل");
    save.mutate(
      {
        p: {
          ...h,
          account_id: toNum(h.paid) > 0 ? h.account_id : "",
          lines: valid.map((l) => ({ product_id: l.item_id, qty: toNum(l.qty), price: toNum(l.price), source_branch_id: sources[l.key] || h.branch_id || null })),
          materials: validMats.map((l) => ({ material_id: l.material_id, qty: toNum(l.qty), price: toNum(l.price) })),
          services: validSvcs.map((l) => ({ description: l.description.trim(), amount: toNum(l.amount), cost: toNum(l.cost) })),
          trade_in_amount: tradeValue,
          trade_in_description: trade ? tradeDesc.trim() : "",
        },
      },
      {
        onSuccess: () => {
          toast.success(h.id ? "تم حفظ تعديلات الفاتورة" : "تم حفظ الفاتورة");
          onClose();
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[95vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-right">{h.id ? `تعديل الفاتورة ${h.code}` : "فاتورة بيع جديدة"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <F label="التاريخ" required>
            <Input type="date" className="h-10" value={h.date} onChange={(e) => set("date", e.target.value)} />
          </F>
          <F label="نوع البيع" required>
            <NativeSelect value={h.sale_type} onChange={(v) => set("sale_type", v)} options={SALE_TYPES} />
          </F>
          <F label="الفرع (المخزن)" required={branchList.length > 0}>
            <RefSelect table="branches" select="id,name,active" filter={(r) => r.active !== false} value={h.branch_id} onChange={(v) => set("branch_id", v)} />
          </F>
          <F label="العميل" required className="sm:col-span-2" extra={<QuickAddButton kind="customers" onCreated={(r) => set("customer_id", r.id)} />}>
            <RefSelect
              table="v_customer_balances"
              select="id,name,balance,active"
              format={(r) => `${r.name} — رصيده ${money(r.balance)}`}
              filter={(r) => r.active !== false}
              value={h.customer_id}
              onChange={(v) => set("customer_id", v)}
            />
          </F>
          {h.sale_type !== "ready" && (
            <F label="موعد التسليم">
              <Input type="date" className="h-10" value={h.delivery_date} onChange={(e) => set("delivery_date", e.target.value)} />
            </F>
          )}
          {h.id && (
            <F label="حالة الفاتورة">
              <NativeSelect value={h.status} onChange={(v) => set("status", v)} options={SALE_STATUSES} />
            </F>
          )}
        </div>

        <div className="mt-2">
          <Label className="mb-2 block text-sm font-bold">المنتجات</Label>
          <LineItems
            lines={lines}
            onChange={setLines}
            table="v_product_stock"
            select="id,name,stock,sale_price,unit,active,kind"
            itemLabel="منتج"
            filter={isSellable}
            format={(r) => `${r.name} — متاح ${qty(h.branch_id ? stockIn(r.id) : r.stock)}${h.branch_id ? " بالفرع" : ""} — ${money(r.sale_price)}`}
            defaultPrice={(r) => toNum(r.sale_price)}
          />
          {branchList.length > 1 && lines.some((l) => l.item_id) && (
            <div className="mt-3 space-y-2 rounded-lg border bg-muted/30 p-3">
              <p className="text-xs font-bold">مصدر كل منتج (صالة العرض / مستودع الورشة)</p>
              {lines.filter((l) => l.item_id).map((l) => {
                const src = sources[l.key] || h.branch_id;
                const avail = stockAt(l.item_id, src ?? "");
                return (
                  <div key={l.key} className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_260px]">
                    <span className="text-sm">{productNames.get(l.item_id)} <span className="text-xs text-muted-foreground">× {qty(toNum(l.qty))}</span></span>
                    <NativeSelect
                      aria-label="مصدر المنتج"
                      value={src}
                      placeholder="فرع الفاتورة"
                      options={branchList.map((b) => ({ value: b.id, label: `${b.name}${branchKind(b)} — متاح ${qty(stockAt(l.item_id, b.id))}` }))}
                      onChange={(v) => setSources((x) => ({ ...x, [l.key]: v }))}
                    />
                    {toNum(l.qty) > avail + 0.0005 && h.sale_type === "ready" && <p className="text-xs font-bold text-destructive sm:col-span-2">الكمية أكبر من المتاح في هذا الموقع ({qty(avail)})</p>}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label className="block text-sm font-bold">مواد خام وقطع غيار (تُخصم من مخزون المواد)</Label>
          {mats.map((l, i) => {
            const m = matMap.get(l.material_id);
            return (
              <div key={l.key} className="grid grid-cols-[1fr_1fr_36px] items-center gap-2 sm:grid-cols-[1fr_90px_110px_36px]">
                <div className="col-span-3 sm:col-span-1">
                  <NativeSelect
                    aria-label={`مادة ${i + 1}`}
                    value={l.material_id}
                    placeholder="اختر المادة / قطعة الغيار"
                    options={materialStock.filter((x) => x.active !== false || x.id === l.material_id).map((x) => ({ value: x.id, label: `${x.name} — متاح ${qty(toNum(x.stock) * (toNum(x.conversion_factor) || 1))}` }))}
                    onChange={(v) => setMats(mats.map((y) => (y.key === l.key ? { ...y, material_id: v } : y)))}
                  />
                </div>
                <Input aria-label="الكمية" type="number" inputMode="decimal" min={0} step="any" className="h-10" value={l.qty} onChange={(e) => setMats(mats.map((y) => (y.key === l.key ? { ...y, qty: e.target.value } : y)))} />
                <Input aria-label="سعر البيع" placeholder={m ? `التكلفة ${money(toNum(m.unit_cost) / (toNum(m.conversion_factor) || 1))}` : "السعر"} type="number" inputMode="decimal" min={0} step="any" className="h-10" value={l.price} onChange={(e) => setMats(mats.map((y) => (y.key === l.key ? { ...y, price: e.target.value } : y)))} />
                <Button type="button" variant="ghost" size="icon" className="text-destructive" aria-label="حذف المادة" onClick={() => setMats(mats.filter((y) => y.key !== l.key))}><Trash2 /></Button>
              </div>
            );
          })}
          <Button type="button" variant="soft" size="sm" onClick={() => setMats([...mats, newMat()])}><Plus /> إضافة مادة / قطعة غيار</Button>
        </div>

        <div className="space-y-2">
          <Label className="block text-sm font-bold">خدمات (تركيب، صيانة، نقل…)</Label>
          {svcs.map((l) => (
            <div key={l.key} className="grid grid-cols-[1fr_1fr_36px] items-center gap-2 sm:grid-cols-[1fr_110px_110px_36px]">
              <Input aria-label="وصف الخدمة" placeholder="وصف الخدمة" className="col-span-3 h-10 sm:col-span-1" value={l.description} onChange={(e) => setSvcs(svcs.map((y) => (y.key === l.key ? { ...y, description: e.target.value } : y)))} />
              <Input aria-label="المبلغ" placeholder="المبلغ" type="number" inputMode="decimal" min={0} step="any" className="h-10" value={l.amount} onChange={(e) => setSvcs(svcs.map((y) => (y.key === l.key ? { ...y, amount: e.target.value } : y)))} />
              <Input aria-label="التكلفة علينا" placeholder="التكلفة علينا" type="number" inputMode="decimal" min={0} step="any" className="h-10" value={l.cost} onChange={(e) => setSvcs(svcs.map((y) => (y.key === l.key ? { ...y, cost: e.target.value } : y)))} />
              <Button type="button" variant="ghost" size="icon" className="text-destructive" aria-label="حذف الخدمة" onClick={() => setSvcs(svcs.filter((y) => y.key !== l.key))}><Trash2 /></Button>
            </div>
          ))}
          <Button type="button" variant="soft" size="sm" onClick={() => setSvcs([...svcs, newSvc()])}><Plus /> إضافة خدمة</Button>
        </div>

        <div className="space-y-2 rounded-lg border p-3">
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={trade} onChange={(e) => setTrade(e.target.checked)} /> استبدال قطعة قديمة من العميل (تدخل مخزن المستعمل)
          </label>
          {trade && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_160px]">
              <Input aria-label="وصف القطعة القديمة" placeholder="وصف القطعة القديمة" className="h-10" value={tradeDesc} onChange={(e) => setTradeDesc(e.target.value)} />
              <Input aria-label="القيمة المتفق عليها" placeholder="القيمة المتفق عليها" type="number" inputMode="decimal" min={0} step="any" className="h-10" value={tradeAmount} onChange={(e) => setTradeAmount(e.target.value)} />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <F label="الخصم">
                <Input type="number" inputMode="decimal" min={0} step="any" className="h-10" value={h.discount} onChange={(e) => set("discount", e.target.value)} />
              </F>
              <F label={h.sale_type === "ready" ? "المبلغ الواصل" : "العربون الواصل"}>
                <Input type="number" inputMode="decimal" min={0} step="any" className="h-10" value={h.paid} onChange={(e) => set("paid", e.target.value)} />
              </F>
            </div>
            {toNum(h.paid) > 0 && (
              <F label="استُلم في (الصندوق / الحافظة)" required>
                <RefSelect table="v_account_balances" select="id,name,balance,active" format={accountLabel} filter={(r) => r.active !== false} value={h.account_id} onChange={(v) => set("account_id", v)} />
              </F>
            )}
            <F label="البيان">
              <Textarea rows={2} value={h.notes} onChange={(e) => set("notes", e.target.value)} />
            </F>
          </div>
          <TotalsBox
            rows={[
              { label: "الإجمالي", value: subtotal },
              { label: "الخصم", value: toNum(h.discount) },
              { label: "الصافي", value: net, strong: true },
              ...(tradeValue ? [{ label: "قيمة القطعة المستبدلة", value: tradeValue }, { label: "المطلوب من العميل", value: net - tradeValue, strong: true }] : []),
              { label: "الواصل", value: toNum(h.paid), tone: "success" as const },
              { label: "المتبقي على العميل", value: remaining, tone: remaining > 0 ? "danger" : "success", strong: true },
            ]}
          />
        </div>
        <DialogFooter className="gap-2 sm:justify-start">
          <Button onClick={submit} disabled={save.isPending}>
            {save.isPending ? "جارٍ الحفظ…" : "حفظ الفاتورة"}
          </Button>
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function F({ label, required, children, className, extra }: { label: string; required?: boolean; children: React.ReactNode; className?: string; extra?: React.ReactNode }) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <div className="flex items-center justify-between gap-2">
        <Label className="text-sm font-semibold">
          {label}
          {required && <span className="text-destructive"> *</span>}
        </Label>
        {extra}
      </div>
      {children}
    </div>
  );
}

function InvoicePrint({ invoice, onClose }: { invoice: Row; onClose: () => void }) {
  const settings = useSettings();
  const lines = useRows("v_sales_invoice_lines", { eq: { invoice_id: invoice.id }, order: "created_at", ascending: true }).data ?? [];
  const matLines = useRows("v_sales_material_lines", { eq: { invoice_id: invoice.id }, order: "created_at", ascending: true }).data ?? [];
  const svcLines = useRows("v_sales_service_lines", { eq: { invoice_id: invoice.id }, order: "created_at", ascending: true }).data ?? [];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[95vh] overflow-y-auto sm:max-w-2xl">
        <div className="print-area" dir="rtl">
          <div className="flex items-start justify-between border-b pb-3">
            <div>
              <ProgramLogo image={settings.logo_data} name={settings.company_name} />
              <h2 className="text-xl font-extrabold">{settings.company_name}</h2>
              <p className="text-xs text-muted-foreground">{[settings.address, settings.phone].filter(Boolean).join(" — ")}</p>
            </div>
            <div className="text-left">
              <div className="text-lg font-bold">فاتورة بيع</div>
              <div className="num text-sm">{invoice.code}</div>
              <div className="text-xs text-muted-foreground">{fmtDate(invoice.date)}</div>
            </div>
          </div>
          <div className="my-3 grid grid-cols-2 gap-2 text-sm">
            <div>
              العميل: <b>{invoice.customer_name}</b>
            </div>
            <div>
              النوع: <b>{SALE_TYPE_LABEL[invoice.sale_type]}</b>
            </div>
            {invoice.customer_phone && <div>الهاتف: <span className="num">{invoice.customer_phone}</span></div>}
            {invoice.delivery_date && <div>موعد التسليم: {fmtDate(invoice.delivery_date)}</div>}
          </div>
          <table className="w-full border text-sm">
            <thead className="bg-secondary">
              <tr>
                <th className="border p-2 text-right">#</th>
                <th className="border p-2 text-right">المنتج</th>
                <th className="border p-2 text-right">الكمية</th>
                <th className="border p-2 text-right">السعر</th>
                <th className="border p-2 text-right">الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={l.id}>
                  <td className="border p-2">{i + 1}</td>
                  <td className="border p-2">{l.product_name}{l.source_branch_name ? <span className="text-xs text-muted-foreground"> — من {l.source_branch_name}</span> : null}</td>
                  <td className="num border p-2">{qty(l.qty)}</td>
                  <td className="num border p-2">{money(l.price)}</td>
                  <td className="num border p-2">{money(l.line_total)}</td>
                </tr>
              ))}
              {matLines.map((l, i) => (
                <tr key={l.id}>
                  <td className="border p-2">{lines.length + i + 1}</td>
                  <td className="border p-2">{l.material_name}</td>
                  <td className="num border p-2">{qty(l.qty)}</td>
                  <td className="num border p-2">{money(l.price)}</td>
                  <td className="num border p-2">{money(l.line_total)}</td>
                </tr>
              ))}
              {svcLines.map((l, i) => (
                <tr key={l.id}>
                  <td className="border p-2">{lines.length + matLines.length + i + 1}</td>
                  <td className="border p-2">خدمة: {l.description}</td>
                  <td className="num border p-2">1</td>
                  <td className="num border p-2">{money(l.amount)}</td>
                  <td className="num border p-2">{money(l.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {toNum(invoice.trade_in_amount) > 0 && <p className="mt-2 text-sm">قطعة مستبدلة من العميل: {invoice.trade_in_description} — <b className="num">{money(invoice.trade_in_amount)}</b></p>}
          <div className="mr-auto mt-3 w-full max-w-xs">
            <TotalsBox
              rows={[
                { label: "الإجمالي", value: toNum(invoice.subtotal) },
                { label: "الخصم", value: toNum(invoice.discount) },
                { label: "الصافي", value: toNum(invoice.total), strong: true },
                ...(toNum(invoice.trade_in_amount) ? [{ label: "قيمة القطعة المستبدلة", value: toNum(invoice.trade_in_amount) }] : []),
                { label: "المدفوع", value: toNum(invoice.paid) + toNum(invoice.receipts_amount) },
                { label: "المتبقي", value: toNum(invoice.remaining), strong: true },
              ]}
            />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">العملة: {settings.currency}</p>
          {invoice.notes && <p className="mt-2 text-sm">البيان: {invoice.notes}</p>}
          {settings.invoice_note && <p className="mt-4 border-t pt-2 text-center text-xs text-muted-foreground">{settings.invoice_note}</p>}
        </div>
        <DialogFooter className="no-print gap-2 sm:justify-start">
          <Button onClick={() => window.print()}>
            <Printer /> طباعة
          </Button>
          <Button variant="outline" onClick={onClose}>
            إغلاق
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
