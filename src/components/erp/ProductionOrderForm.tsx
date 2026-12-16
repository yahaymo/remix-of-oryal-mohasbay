import { useMemo, useState } from "react";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect, StatCard, StatGrid } from "@/components/erp/kit";
import { QuickAddButton } from "@/components/erp/QuickAdd";
import { errorMessage, useLookup, useRows, useRpc, type Row } from "@/lib/erp/db";
import { money, qty, today, toNum } from "@/lib/erp/format";
import { DEPARTMENT_LABEL, PRODUCTION_STATUSES } from "@/lib/erp/labels";
import {
  PRODUCTION_PATHS,
  assemblyRequirements,
  baseLabel,
  completionQtyError,
  isCarpentryTarget,
  isFinished,
  materialFitsDepartment,
  paintQtyError,
  stageBalanceTotals,
  variantName,
} from "@/lib/erp/production";
import { normalizeStage, orderStages, stageDepartment, type Department } from "@/lib/erp/stages";

const AUTO_NOTE = "صرف تلقائي حسب مكونات المنتج";

type MLine = { key: string; material_id: string; qty: string; stage: string };

function F({ label, children, full, action }: { label: string; children: React.ReactNode; full?: boolean; action?: React.ReactNode }) {
  return (
    <div className={full ? "space-y-1 sm:col-span-2" : "space-y-1"}>
      <div className="flex items-center justify-between gap-1">
        <span className="block text-xs font-medium text-muted-foreground">{label}</span>
        {action}
      </div>
      {children}
    </div>
  );
}

/** Create / edit a production order for one department (carpentry or painting). */
export function ProductionOrderDialog({ department, order, onClose }: { department: Department; order?: Row | null; onClose: () => void }) {
  const isEdit = !!order?.id;
  const products = useRows("products", { select: "id,name,model,kind,active,base_product_id,unit", order: "name", ascending: true }).data ?? [];
  const branches = useRows("branches", { select: "id,name,active", order: "name", ascending: true }).data ?? [];
  const stageRows = useRows("v_production_stage_stock", { order: "name", ascending: true }).data ?? [];
  const bom = useRows("bom_lines", { order: "created_at" }).data ?? [];
  const materials = useRows("v_material_stock", { order: "name", ascending: true }).data ?? [];
  const assembly = useRows("assembly_lines", { order: "created_at" }).data ?? [];
  const branchStock = useRows("v_product_branch_stock", { order: "name" }).data ?? [];
  const options = useRows("product_options", { order: "name", ascending: true }).data ?? [];
  const existing = useRows("production_consumption", { eq: { order_id: order?.id ?? "00000000-0000-0000-0000-000000000000" }, order: "created_at", ascending: true });
  const units = useLookup("units");
  const save = useRpc<{ p: Row }>("save_production_order");

  const productMap = new Map(products.map((p) => [p.id, p]));
  const matMap = new Map(materials.map((m) => [m.id, m]));
  const branchName = (id: string | null | undefined) => (id ? branches.find((b) => b.id === id)?.name ?? "" : "المخزن العام");

  const [h, setH] = useState<Row>(() => ({
    date: order?.date ?? today(),
    product_id: order?.product_id ?? "",
    qty: order?.qty != null ? String(order.qty) : "",
    due_date: order?.due_date ?? "",
    branch_id: order?.branch_id ?? (branches.length === 1 ? branches[0]!.id : ""),
    status: order?.status ?? "planned",
    stage: normalizeStage(order?.stage) ?? "",
    notes: order?.notes ?? "",
    production_path: order?.production_path ?? "direct",
    source_branch_id: order?.source_branch_id ?? "",
    color: order?.color ?? "",
  }));
  const [mlines, setMlines] = useState<MLine[] | null>(isEdit ? null : []);
  const set = (k: string, v: unknown) => setH((x) => ({ ...x, [k]: v }));
  const product = productMap.get(h.product_id);
  const stages = orderStages(department, h.production_path, product?.kind);

  // ---------- painting: source = ready-for-painting balances ----------
  const ownQty = (pid: string, bid: string) =>
    isEdit && order!.status !== "cancelled" && order!.product_id === pid && (order!.branch_id ?? "") === bid ? toNum(order!.qty) : 0;
  const sources = useMemo(() => {
    const multiBranch = new Set(stageRows.map((r) => r.branch_id ?? "")).size > 1;
    return stageRows
      .map((r): Row => ({ ...r, available: toNum(r.ready_for_paint) + ownQty(r.product_id, r.branch_id ?? "") }))
      .filter((r) => r.available > 0.0005 || (isEdit && r.product_id === order!.product_id))
      .map((r) => ({
        value: `${r.product_id}|${r.branch_id ?? ""}`,
        available: r.available,
        label: `${baseLabel(productMap.get(r.product_id) ?? r)}${multiBranch ? ` — ${r.branch_name ?? "المخزن العام"}` : ""} [المتاح: ${qty(r.available)} قطع]`,
      }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageRows, products, order]);
  const sourceKey = `${h.product_id}|${h.branch_id ?? ""}`;
  const available = sources.find((s) => s.value === sourceKey)?.available ?? 0;

  const colorOptions = options.filter((o) => o.kind === "color").map((o) => ({ value: o.name as string, label: o.name as string }));
  if (h.color && !colorOptions.some((o) => o.value === h.color)) colorOptions.unshift({ value: h.color, label: h.color });

  const shownLines: MLine[] =
    mlines ??
    (existing.data ?? [])
      .filter((c) => c.notes !== AUTO_NOTE)
      .map((c) => ({ key: c.id, material_id: c.material_id, qty: String(c.qty), stage: normalizeStage(c.stage) ?? "" }));
  const setLines = (next: MLine[]) => setMlines(next);
  const lineCost = (l: MLine) => {
    const m = matMap.get(l.material_id);
    return m ? (toNum(l.qty) / (toNum(m.conversion_factor) || 1)) * toNum(m.unit_cost) : 0;
  };
  const paintCost = shownLines.reduce((a, l) => a + lineCost(l), 0);

  // ---------- carpentry: planned BOM materials ----------
  const bomRows = bom
    .filter((b) => b.product_id === h.product_id)
    .map((b): Row => {
      const m = matMap.get(b.material_id);
      const factor = toNum(m?.conversion_factor) || 1;
      return {
        ...b,
        name: m?.name ?? "—",
        unit: units.get(m?.usage_unit_id) ?? "",
        required: toNum(b.qty) * toNum(h.qty),
        available: toNum(m?.stock) * factor,
        cost: ((toNum(b.qty) * toNum(h.qty)) / factor) * toNum(m?.unit_cost),
      };
    });
  const bomCost = bomRows.reduce((a, r) => a + r.cost, 0);
  const assemblyRows = assemblyRequirements(assembly.filter((a) => a.product_id === h.product_id), h.qty, branchStock, h.source_branch_id ?? "");

  function submit() {
    if (!h.product_id) return toast.error(department === "painting" ? "اختر المنتج الجاهز من الصنفرة" : "اختر المنتج الأساسي");
    if (toNum(h.qty) <= 0) return toast.error("الكمية يجب أن تكون أكبر من صفر");
    const p: Row = { ...h, id: order?.id ?? null, department, qty: toNum(h.qty) };
    if (department === "painting") {
      if (!String(h.color).trim()) return toast.error("اختر لون دفعة الدهان");
      if (h.status !== "cancelled") {
        const err = paintQtyError(h.qty, available);
        if (err) return toast.error(err);
      }
      if (shownLines.some((l) => !l.material_id || toNum(l.qty) <= 0)) return toast.error("كل مادة دهان تحتاج اسماً وكمية أكبر من صفر");
      p.materials = shownLines.map((l) => ({ material_id: l.material_id, qty: toNum(l.qty), stage: l.stage }));
      p.production_path = "direct";
      p.source_branch_id = null;
    } else {
      p.color = null;
      if (!product || !isFinished(product)) p.production_path = "direct";
      if (p.production_path !== "assembly") p.source_branch_id = null;
    }
    save.mutate(
      { p },
      {
        onSuccess: () => {
          toast.success(isEdit ? "تم حفظ أمر الإنتاج" : department === "painting" ? "تم فتح أمر الدهان وصرف المواد" : "تم فتح أمر النجارة");
          onClose();
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  const statusOptions = PRODUCTION_STATUSES;
  const title = `${isEdit ? `تعديل ${order!.code ?? ""}` : "أمر إنتاج جديد"} — ${DEPARTMENT_LABEL[department]}`;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[94vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-right">{title}</DialogTitle>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {department === "painting" ? (
              <F label="المنتج الجاهز من الصنفرة *" full>
                <NativeSelect
                  aria-label="المنتج الجاهز من الصنفرة"
                  value={h.product_id ? sourceKey : ""}
                  placeholder={sources.length ? "اختر من المنتجات التي أتمّت الصنفرة" : "لا يوجد رصيد جاهز للدهان — أتمّ الصنفرة في أمر نجارة أولاً"}
                  options={sources}
                  onChange={(v) => {
                    const [pid, bid] = v.split("|");
                    setH((x) => ({ ...x, product_id: pid ?? "", branch_id: bid ?? "" }));
                  }}
                />
              </F>
            ) : (
              <F label="المنتج الأساسي (الصنف + الموديل) *" full>
                <NativeSelect
                  aria-label="المنتج الأساسي"
                  value={h.product_id}
                  placeholder="اختر المنتج"
                  options={products
                    .filter((p) => isCarpentryTarget(p, h.production_path) || p.id === h.product_id)
                    .map((p) => ({ value: p.id, label: `${baseLabel(p)}${p.kind === "semi" ? " (قطعة نصف مصنعة)" : ""}` }))}
                  onChange={(v) => setH((x) => ({ ...x, product_id: v, stage: "" }))}
                />
              </F>
            )}
            <F label="الكمية *">
              <Input type="number" inputMode="decimal" min={0} step="any" className="h-10" value={h.qty} onChange={(e) => set("qty", e.target.value)} />
              {department === "painting" && h.product_id && (
                <p className={`text-xs ${toNum(h.qty) > available + 0.0005 ? "font-bold text-destructive" : "text-muted-foreground"}`}>المتاح للدهان: {qty(available)} — يمكن دهان جزء من الكمية</p>
              )}
            </F>
            {department === "painting" ? (
              <F label="اللون المطلوب لهذه الدفعة *" action={<QuickAddButton kind="option:color" className="h-auto p-0 text-[11px] font-bold" onCreated={(r) => set("color", r.name)} />}>
                <NativeSelect aria-label="اللون" value={h.color} placeholder="اختر اللون" options={colorOptions} onChange={(v) => set("color", v)} />
              </F>
            ) : (
              <F label="فرع الاستلام (رصيد جاهز للدهان)">
                <NativeSelect value={h.branch_id} placeholder="المخزن العام" options={branches.filter((b) => b.active !== false || b.id === h.branch_id).map((b) => ({ value: b.id, label: b.name }))} onChange={(v) => set("branch_id", v)} />
              </F>
            )}
            {department === "carpentry" && product && isFinished(product) && (
              <F label="طريقة التصنيع">
                <NativeSelect value={h.production_path} options={PRODUCTION_PATHS} onChange={(v) => setH((x) => ({ ...x, production_path: v || "direct", stage: "", source_branch_id: "" }))} />
              </F>
            )}
            {department === "carpentry" && h.production_path === "assembly" && (
              <F label="مخزن القطع النصف مصنعة">
                <NativeSelect value={h.source_branch_id} placeholder="المخزن العام" options={branches.map((b) => ({ value: b.id, label: b.name }))} onChange={(v) => set("source_branch_id", v)} />
              </F>
            )}
            <F label="التاريخ">
              <Input type="date" className="h-10" value={h.date} onChange={(e) => set("date", e.target.value)} />
            </F>
            <F label="موعد الإنجاز">
              <Input type="date" className="h-10" value={h.due_date} onChange={(e) => set("due_date", e.target.value)} />
            </F>
            <F label="الحالة">
              <NativeSelect value={h.status} options={statusOptions} onChange={(v) => set("status", v || "planned")} />
            </F>
            <F label="المرحلة الحالية">
              <NativeSelect value={h.stage} placeholder="لم يبدأ" options={stages.map((s) => ({ value: s, label: s }))} onChange={(v) => set("stage", v)} />
            </F>
            <F label="ملاحظات" full>
              <Input className="h-10" value={h.notes} onChange={(e) => set("notes", e.target.value)} />
            </F>
          </div>

          {department === "painting" && h.product_id && h.color && (
            <p className="rounded-lg bg-gold-soft px-3 py-2 text-sm">
              عند الاكتمال تُضاف الكمية إلى مخزون: <b>{variantName(product?.name, product?.model, h.color)}</b>
            </p>
          )}

          {department === "carpentry" && h.product_id && h.production_path !== "assembly" && (
            <section className="space-y-2">
              <h3 className="text-sm font-bold">مواد النجارة والتجميع والصنفرة المصروفة (حسب مكونات المنتج)</h3>
              {bomRows.length === 0 ? (
                <p role="alert" className="rounded-lg border border-dashed p-3 text-sm text-warning">لا توجد مواد معرّفة لهذا المنتج — أضفها من شاشة المنتجات، أو سجّل الاستهلاك يدوياً.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-sm">
                    <thead>
                      <tr className="border-b text-xs text-muted-foreground">
                        <th className="py-2">المادة</th>
                        <th>المرحلة</th>
                        <th>المطلوب</th>
                        <th>المتوفر</th>
                        <th>التكلفة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bomRows.map((r) => (
                        <tr key={r.id} className="border-b">
                          <td className="py-2">{r.name}</td>
                          <td className="text-xs">{normalizeStage(r.stage) ?? "—"}</td>
                          <td className="num">{qty(r.required)} {r.unit}</td>
                          <td className={`num ${r.required > r.available + 0.0005 ? "text-destructive" : "text-success"}`}>{qty(r.available)}</td>
                          <td className="num">{money(r.cost)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="text-xs text-muted-foreground">تُصرف هذه المواد تلقائياً من المخزون عند اعتماد إتمام الصنفرة. تكلفة النجارة المتوقعة: <b className="num">{money(bomCost)}</b> ({money(toNum(h.qty) ? bomCost / toNum(h.qty) : 0)} للقطعة)</p>
            </section>
          )}
          {department === "carpentry" && h.product_id && h.production_path === "assembly" && (
            <div className="overflow-x-auto text-sm">
              <table className="w-full text-right">
                <thead><tr className="border-b"><th className="py-2">القطعة</th><th>المطلوب</th><th>المتاح بالمخزن</th></tr></thead>
                <tbody>
                  {assemblyRows.map((c) => (
                    <tr key={c.component_id} className="border-b">
                      <td className="py-2">{productMap.get(c.component_id)?.name}</td>
                      <td className="num">{qty(c.required)}</td>
                      <td className={c.required > c.available ? "num text-destructive" : "num text-success"}>{qty(c.available)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {assemblyRows.length === 0 && <p role="alert" className="py-2 text-destructive">عرّف قطع التجميع في مكونات المنتج أولاً</p>}
            </div>
          )}

          {department === "painting" && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">مواد الدهان والتشطيب المصروفة على الأمر</h3>
                <span className="text-xs text-muted-foreground">{shownLines.length} مادة</span>
              </div>
              {shownLines.length === 0 && <p className="rounded-lg border border-dashed p-3 text-center text-sm text-muted-foreground">أضف المواد (بوية، سيلر، تنر، ورنيش، معجون…) — تُخصم من المخزون عند الحفظ.</p>}
              {shownLines.map((l, i) => {
                const m = matMap.get(l.material_id);
                return (
                  <div key={l.key} className="grid grid-cols-2 items-end gap-2 rounded-lg border bg-muted/30 p-2 sm:grid-cols-[1fr_110px_140px_auto]">
                    <label className="col-span-2 space-y-1 sm:col-span-1">
                      <span className="block text-[11px] text-muted-foreground">{i + 1}. المادة</span>
                      <NativeSelect
                        aria-label="المادة"
                        value={l.material_id}
                        placeholder="اختر المادة"
                        options={materials
                          .filter((x) => (x.active !== false && materialFitsDepartment(x, "painting")) || x.id === l.material_id)
                          .map((x) => ({ value: x.id, label: `${x.name} — متوفر ${qty(toNum(x.stock) * (toNum(x.conversion_factor) || 1))} ${units.get(x.usage_unit_id) ?? ""}` }))}
                        onChange={(v) => setLines(shownLines.map((y) => (y.key === l.key ? { ...y, material_id: v, stage: y.stage || (stageDepartment(matMap.get(v)?.stage) === "painting" ? normalizeStage(matMap.get(v)?.stage) ?? "" : "") } : y)))}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[11px] text-muted-foreground">الكمية ({m ? units.get(m.usage_unit_id) ?? "وحدة" : "وحدة"})</span>
                      <Input type="number" inputMode="decimal" min={0} step="any" className="h-10" value={l.qty} onChange={(e) => setLines(shownLines.map((y) => (y.key === l.key ? { ...y, qty: e.target.value } : y)))} />
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[11px] text-muted-foreground">المرحلة</span>
                      <NativeSelect value={l.stage} placeholder="—" options={stages.map((s) => ({ value: s, label: s }))} onChange={(v) => setLines(shownLines.map((y) => (y.key === l.key ? { ...y, stage: v } : y)))} />
                    </label>
                    <div className="col-span-2 flex items-center justify-between gap-2 sm:col-span-1">
                      <span className="num text-sm font-bold">{money(lineCost(l))}</span>
                      <Button type="button" variant="ghost" size="icon" className="size-9 text-destructive" aria-label="حذف المادة" onClick={() => setLines(shownLines.filter((y) => y.key !== l.key))}>
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                );
              })}
              <Button type="button" variant="soft" size="sm" onClick={() => setLines([...shownLines, { key: crypto.randomUUID(), material_id: "", qty: "", stage: "" }])}>
                <Plus /> إضافة مادة دهان
              </Button>
              <div className="rounded-lg bg-secondary/60 p-3 text-sm">
                تكلفة مواد الدهان: <b className="num">{money(paintCost)}</b> — للقطعة: <b className="num">{money(toNum(h.qty) ? paintCost / toNum(h.qty) : 0)}</b>
              </div>
            </section>
          )}

          <DialogFooter className="gap-2 sm:justify-start">
            <Button type="submit" disabled={save.isPending || (isEdit && existing.isLoading)}>{save.isPending ? "جارٍ الحفظ…" : "حفظ الأمر"}</Button>
            <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
          </DialogFooter>
        </form>
        {department === "carpentry" && h.branch_id === "" && branches.length > 1 && <p className="text-xs text-muted-foreground">بدون فرع: يُسجل الرصيد الجاهز للدهان في المخزن العام ({branchName(null)}).</p>}
      </DialogContent>
    </Dialog>
  );
}

/** Approve completion of all or part of an order: carpentry → ready for painting, painting → colored finished stock. */
export function CompleteOrderDialog({ order, onClose }: { order: Row; onClose: () => void }) {
  const products = useRows("products", { select: "id,name,model,kind", order: "name", ascending: true }).data ?? [];
  const product = products.find((p) => p.id === order.product_id);
  const complete = useRpc<{ _order: string; _qty: number }>("complete_production_order");
  const [done, setDone] = useState(String(order.qty ?? ""));
  const rest = toNum(order.qty) - toNum(done);
  const target =
    order.department === "painting"
      ? `مخزون المنتج التام «${variantName(product?.name, product?.model, order.color)}»`
      : product?.kind === "semi"
        ? "مخزون القطع النصف مصنعة"
        : `رصيد «جاهز للدهان» من «${baseLabel(product)}»`;
  function submit() {
    const err = completionQtyError(done, order.qty);
    if (err) return toast.error(err);
    complete.mutate(
      { _order: order.id, _qty: toNum(done) },
      {
        onSuccess: () => {
          toast.success(order.department === "painting" ? "اكتمل الدهان والتشطيب وأُضيفت الكمية للمنتج التام باللون" : product?.kind === "semi" ? "اكتمل التصنيع وأُضيفت القطع للمخزون" : "اعتُمد إتمام الصنفرة وأصبحت الكمية جاهزة للدهان");
          onClose();
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-right">{order.department === "painting" ? "اعتماد اكتمال الدهان والتشطيب" : product?.kind === "semi" ? "اعتماد اكتمال التصنيع" : "اعتماد إتمام الصنفرة"} — {order.code}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <p>
            {baseLabel(product)}
            {order.color ? ` — ${order.color}` : ""} · كمية الأمر <b className="num">{qty(order.qty)}</b>
          </p>
          <label className="block space-y-1">
            <span className="block text-xs text-muted-foreground">الكمية المنجزة</span>
            <Input type="number" inputMode="decimal" min={0} step="any" className="h-11 text-lg" value={done} onChange={(e) => setDone(e.target.value)} autoFocus />
          </label>
          <p className="rounded-lg bg-secondary/60 px-3 py-2">
            تُضاف <b className="num">{qty(toNum(done))}</b> إلى {target}.
            {rest > 0.0005 && <> يبقى <b className="num">{qty(rest)}</b> قيد التنفيذ في نفس الأمر.</>}
          </p>
        </div>
        <DialogFooter className="mt-2 gap-2 sm:justify-start">
          <Button variant="gold" onClick={submit} disabled={complete.isPending}>
            <CheckCircle2 /> {complete.isPending ? "جارٍ الاعتماد…" : "اعتماد"}
          </Button>
          <Button variant="outline" onClick={onClose}>إلغاء</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The four tracked balances: in carpentry, ready for painting, in painting, finished by color. */
export function StageBalanceCards({ branch = "" }: { branch?: string }) {
  const stageRows = useRows("v_production_stage_stock", { order: "name", ascending: true }).data ?? [];
  const branchStock = useRows("v_product_branch_stock", { order: "name" }).data ?? [];
  const inBranch = (r: Row) => !branch || (r.branch_id ?? "") === branch;
  const t = stageBalanceTotals(stageRows.filter(inBranch), branchStock.filter((r) => r.base_product_id && inBranch(r)));
  return (
    <StatGrid cols={4}>
      <StatCard label="قيد النجارة والتجميع" tone="warning" value={qty(t.inCarpentry)} hint="قبل إتمام الصنفرة" />
      <StatCard label="جاهز للدهان" tone="info" value={qty(t.ready)} hint="بعد الصنفرة — متاح لأوامر الدهان" />
      <StatCard label="قيد الدهان والتشطيب" tone="gold" value={qty(t.inPainting)} hint="بلون محدد ولم يكتمل" />
      <StatCard label="منتج تام باللون" tone="success" value={qty(t.finished)} hint="جاهز للبيع" />
    </StatGrid>
  );
}
