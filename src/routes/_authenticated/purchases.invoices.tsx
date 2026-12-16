import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge, DataList, PageHeader, PeriodFilter, RefFilter, SearchBox, StatCard, StatGrid, Toolbar, usePeriod, useUrlSearch } from "@/components/erp/kit";
import { NativeSelect } from "@/components/erp/kit";
import { RefSelect } from "@/components/erp/form";
import { LineItems, TotalsBox, linesTotal, newLine, type Line } from "@/components/erp/LineItems";
import { useDeleteFlow } from "@/components/erp/CrudPage";
import { QuickAddButton } from "@/components/erp/QuickAdd";
import { unitChoices } from "@/lib/erp/packs";
import { db, errorMessage, useLookup, useRows, useRpc, type Row } from "@/lib/erp/db";
import { inRange, money, qty, sum, today, toNum } from "@/lib/erp/format";
import { PAYMENT_TYPES, PAYMENT_TYPE_LABEL, accountLabel } from "@/lib/erp/labels";
import { useMe } from "@/hooks/use-me";

export const Route = createFileRoute("/_authenticated/purchases/invoices")({
  head: () => ({
    meta: [
      { title: "فواتير الشراء — المحاسب الذكي" },
      { name: "description", content: "فواتير الشراء ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "فواتير الشراء — المحاسب الذكي" },
      { property: "og:description", content: "فواتير الشراء ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PurchaseInvoices,
});

type Header = {
  id?: string;
  code?: string;
  supplier_ref: string;
  date: string;
  branch_id: string;
  supplier_id: string;
  payment_type: string;
  account_id: string;
  discount: string;
  paid: string;
  notes: string;
};

const emptyHeader = (): Header => ({
  supplier_ref: "",
  date: today(),
  branch_id: "",
  supplier_id: "",
  payment_type: "cash",
  account_id: "",
  discount: "",
  paid: "",
  notes: "",
});

function PurchaseInvoices() {
  const { can, canDelete } = useMe();
  const writable = can("purchases");
  const list = useRows("v_purchase_invoices", { order: "date" });
  const period = usePeriod("month");
  const [search, setSearch] = useState("");
  useUrlSearch((q) => {
    setSearch(q);
    period.setState({ ...period.state, period: "all" });
  });
  const [branch, setBranch] = useState("");
  const [editor, setEditor] = useState<{ header: Header; lines: Line[] } | null>(null);
  const del = useDeleteFlow("purchase_invoices");

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (list.data ?? []).filter(
      (r) =>
        inRange(r.date, period.range) &&
        (!branch || r.branch_id === branch) &&
        (!s || [r.code, r.supplier_name, r.supplier_ref, r.notes].some((x) => String(x ?? "").toLowerCase().includes(s))),
    );
  }, [list.data, period.range, branch, search]);

  async function openEdit(row: Row) {
    const [{ data: inv, error }, { data: lines }] = await Promise.all([
      db.from("purchase_invoices").select("*").eq("id", row.id).single(),
      db.from("purchase_invoice_lines").select("*").eq("invoice_id", row.id).order("created_at"),
    ]);
    if (error || !inv) return toast.error(errorMessage(error));
    setEditor({
      header: {
        id: inv.id,
        code: inv.code,
        supplier_ref: inv.supplier_ref ?? "",
        date: inv.date,
        branch_id: inv.branch_id ?? "",
        supplier_id: inv.supplier_id,
        payment_type: inv.payment_type,
        account_id: inv.account_id ?? "",
        discount: String(inv.discount ?? ""),
        paid: String(inv.paid ?? ""),
        notes: inv.notes ?? "",
      },
      lines: (lines ?? []).map((l: Row) =>
        l.unit_factor
          ? { key: l.id, item_id: l.material_id, qty: String(l.entered_qty), price: String(l.entered_price), unit_label: l.unit_label ?? "", unit_factor: toNum(l.unit_factor) }
          : { key: l.id, item_id: l.material_id, qty: String(l.qty), price: String(l.price) },
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title="فواتير الشراء"
        subtitle="المواد المشتراة تُضاف للمخزون، وتكلفة المادة تتحدث بآخر سعر شراء"
        actions={
          writable && (
            <Button variant="gold" onClick={() => setEditor({ header: emptyHeader(), lines: [newLine()] })}>
              <Plus /> فاتورة شراء جديدة
            </Button>
          )
        }
      />
      <StatGrid cols={4}>
        <StatCard label="عدد الفواتير" value={rows.length} />
        <StatCard label="إجمالي المشتريات" value={money(sum(rows, (r) => r.total))} />
        <StatCard label="المدفوع" tone="success" value={money(sum(rows, (r) => toNum(r.paid) + toNum(r.payments_amount)))} />
        <StatCard label="المتبقي للموردين" tone="danger" value={money(sum(rows, (r) => r.remaining))} />
      </StatGrid>
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} placeholder="بحث برقم الفاتورة أو المورد…" />
        <PeriodFilter state={period.state} onChange={period.setState} />
        <RefFilter table="branches" value={branch} onChange={setBranch} allLabel="كل الفروع" />
      </Toolbar>
      <DataList
        loading={list.isLoading}
        rows={rows}
        exportName="فواتير الشراء"
        columns={[
          { key: "code", label: "الفاتورة", primary: true },
          { key: "date", label: "التاريخ", type: "date" },
          { key: "supplier_name", label: "المورد" },
          { key: "supplier_ref", label: "رقم فاتورة المورد", hideOnMobile: true },
          { key: "payment_type", label: "الدفع", render: (r) => <Badge tone={r.payment_type === "credit" ? "warning" : "success"}>{PAYMENT_TYPE_LABEL[r.payment_type]}</Badge>, csv: (r) => PAYMENT_TYPE_LABEL[r.payment_type] },
          { key: "total", label: "الإجمالي", type: "money" },
          { key: "remaining", label: "المتبقي", type: "money", tone: (r) => (toNum(r.remaining) > 0 ? "danger" : "success") },
        ]}
        actions={
          writable
            ? (row) => (
                <>
                  <Button variant="ghost" size="icon" className="size-8" onClick={() => openEdit(row)} aria-label="تعديل">
                    <Pencil />
                  </Button>
                  {canDelete && (
                    <Button variant="ghost" size="icon" className="size-8 text-destructive" onClick={() => del.ask(row)} aria-label="حذف">
                      <Trash2 />
                    </Button>
                  )}
                </>
              )
            : undefined
        }
      />
      {editor && <PurchaseEditor initial={editor} onClose={() => setEditor(null)} />}
      {del.dialog}
    </div>
  );
}

function PurchaseEditor({ initial, onClose }: { initial: { header: Header; lines: Line[] }; onClose: () => void }) {
  const [h, setH] = useState<Header>(initial.header);
  const [lines, setLines] = useState<Line[]>(initial.lines);
  const units = useLookup("units");
  const packsById = new Map((useRows("materials", { select: "id,packs", order: "name", ascending: true }).data ?? []).map((m) => [m.id, m.packs]));
  const save = useRpc<{ p: Row }>("save_purchase_invoice");
  const set = (k: keyof Header, v: string) => setH((x) => ({ ...x, [k]: v }));
  const subtotal = linesTotal(lines);
  const net = subtotal - toNum(h.discount);
  const paid = h.payment_type === "cash" ? net : h.payment_type === "credit" ? 0 : toNum(h.paid);
  const remaining = net - paid;

  function submit() {
    if (!h.supplier_id) return toast.error("اختر المورد");
    const valid = lines.filter((l) => l.item_id);
    if (valid.length === 0) return toast.error("أضف مادة واحدة على الأقل");
    if (valid.some((l) => toNum(l.qty) <= 0)) return toast.error("الكمية يجب أن تكون أكبر من صفر");
    if (toNum(h.discount) > subtotal) return toast.error("الخصم أكبر من إجمالي الفاتورة");
    if (paid > net) return toast.error("المبلغ المدفوع أكبر من صافي الفاتورة");
    if (paid > 0 && !h.account_id) return toast.error("اختر الصندوق الذي دُفع منه المبلغ");
    save.mutate(
      {
        p: {
          ...h,
          paid,
          account_id: paid > 0 ? h.account_id : "",
          lines: valid.map((l) =>
            l.unit_factor
              ? { material_id: l.item_id, entered_qty: toNum(l.qty), entered_price: toNum(l.price), unit_label: l.unit_label ?? "", unit_factor: l.unit_factor }
              : { material_id: l.item_id, qty: toNum(l.qty), price: toNum(l.price) },
          ),
        },
      },
      {
        onSuccess: () => {
          toast.success(h.id ? "تم حفظ تعديلات الفاتورة" : "تم حفظ فاتورة الشراء");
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
          <DialogTitle className="text-right">{h.id ? `تعديل الفاتورة ${h.code}` : "فاتورة شراء جديدة"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <F label="التاريخ" required>
            <Input type="date" className="h-10" value={h.date} onChange={(e) => set("date", e.target.value)} />
          </F>
          <F label="رقم فاتورة المورد">
            <Input className="h-10" value={h.supplier_ref} onChange={(e) => set("supplier_ref", e.target.value)} />
          </F>
          <F label="الفرع">
            <RefSelect table="branches" select="id,name,active" filter={(r) => r.active !== false} value={h.branch_id} onChange={(v) => set("branch_id", v)} />
          </F>
          <F label="المورد" required className="sm:col-span-2" extra={<QuickAddButton kind="suppliers" onCreated={(r) => set("supplier_id", r.id)} />}>
            <RefSelect
              table="v_supplier_balances"
              select="id,name,balance,active"
              format={(r) => `${r.name} — له ${money(r.balance)}`}
              filter={(r) => r.active !== false}
              value={h.supplier_id}
              onChange={(v) => set("supplier_id", v)}
            />
          </F>
          <F label="طريقة الدفع" required>
            <NativeSelect value={h.payment_type} onChange={(v) => set("payment_type", v)} options={PAYMENT_TYPES} />
          </F>
        </div>

        <div className="mt-2">
          <div className="mb-2 flex items-center justify-between gap-2">
            <Label className="text-sm font-bold">المواد (اختر الشراء بالكرتون أو الباكت أو الحبة)</Label>
            <QuickAddButton
              kind="materials"
              onCreated={(r) =>
                setLines((ls) => {
                  const empty = ls.find((l) => !l.item_id);
                  return empty ? ls.map((l) => (l.key === empty.key ? { ...l, item_id: r.id } : l)) : [...ls, { ...newLine(), item_id: r.id }];
                })
              }
            />
          </div>
          <LineItems
            lines={lines}
            onChange={setLines}
            unitsFor={(r) => unitChoices({ conversion_factor: r.conversion_factor, packs: packsById.get(r.id) }, units.get(r.purchase_unit_id) ?? "", units.get(r.usage_unit_id) ?? "")}
            table="v_material_stock"
            select="id,name,stock,unit_cost,purchase_unit_id,usage_unit_id,conversion_factor,active"
            itemLabel="مادة"
            filter={(r) => r.active !== false}
            format={(r) => `${r.name} (${units.get(r.purchase_unit_id) ?? "—"}) — رصيد ${qty(r.stock)}`}
            defaultPrice={(r) => toNum(r.unit_cost)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <F label="الخصم">
                <Input type="number" inputMode="decimal" min={0} step="any" className="h-10" value={h.discount} onChange={(e) => set("discount", e.target.value)} />
              </F>
              {h.payment_type === "partial" && (
                <F label="المبلغ المدفوع">
                  <Input type="number" inputMode="decimal" min={0} step="any" className="h-10" value={h.paid} onChange={(e) => set("paid", e.target.value)} />
                </F>
              )}
            </div>
            {paid > 0 && (
              <F label="الدفع من (الصندوق / الحافظة)" required>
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
              { label: "المدفوع", value: paid, tone: "success" },
              { label: "المتبقي للمورد", value: remaining, tone: remaining > 0 ? "danger" : "success", strong: true },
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
