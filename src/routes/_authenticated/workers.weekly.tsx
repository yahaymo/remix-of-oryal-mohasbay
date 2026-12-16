import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DataList, NativeSelect, PageHeader, PeriodFilter, StatCard, StatGrid, Toolbar, usePeriod } from "@/components/erp/kit";
import { RefSelect } from "@/components/erp/form";
import { useDeleteFlow } from "@/components/erp/CrudPage";
import { db, errorMessage, useRows, useRpc, type Row } from "@/lib/erp/db";
import { addDays, inRange, money, sum, today, toNum } from "@/lib/erp/format";
import { accountLabel } from "@/lib/erp/labels";
import { useMe } from "@/hooks/use-me";

export const Route = createFileRoute("/_authenticated/workers/weekly")({
  head: () => ({
    meta: [
      { title: "التسجيل الأسبوعي للعمال — المحاسب الذكي" },
      { name: "description", content: "التسجيل الأسبوعي للعمال ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:title", content: "التسجيل الأسبوعي للعمال — المحاسب الذكي" },
      { property: "og:description", content: "التسجيل الأسبوعي للعمال ضمن نظام المحاسب الذكي لإدارة المصنع والحسابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Weekly,
});

type WLine = { key: string; worker_id: string; days: string; daily_wage: string; bonus: string; deduction: string; drawing: string };
type WHeader = { id?: string; code?: string; week_start: string; week_end: string; account_id: string; notes: string };


function Weekly() {
  const { can, canDelete } = useMe();
  const writable = can("workers");
  const weeks = useRows("worker_weeks", { order: "week_start" });
  const lines = useRows("worker_week_lines", { order: "created_at" });
  const period = usePeriod("all");
  const [editor, setEditor] = useState<{ header: WHeader; lines: WLine[] } | null>(null);
  const del = useDeleteFlow("worker_weeks");

  const rows = useMemo(() => {
    const byWeek = new Map<string, Row[]>();
    for (const l of lines.data ?? []) byWeek.set(l.week_id, [...(byWeek.get(l.week_id) ?? []), l]);
    return (weeks.data ?? [])
      .filter((w) => inRange(w.week_start, period.range))
      .map((w) => {
        const ls = byWeek.get(w.id) ?? [];
        return { ...w, workers: ls.length, days: sum(ls, (l) => l.days), wages: sum(ls, (l) => l.wage), drawings: sum(ls, (l) => l.drawing) };
      });
  }, [weeks.data, lines.data, period.range]);

  async function openEdit(row: Row) {
    const { data: ls, error } = await db.from("worker_week_lines").select("*").eq("week_id", row.id).order("created_at");
    if (error) return toast.error(errorMessage(error));
    setEditor({
      header: { id: row.id, code: row.code, week_start: row.week_start, week_end: row.week_end, account_id: row.account_id ?? "", notes: row.notes ?? "" },
      lines: (ls ?? []).map((l: Row) => ({
        key: l.id,
        worker_id: l.worker_id,
        days: String(l.days),
        daily_wage: String(l.daily_wage),
        bonus: String(l.bonus || ""),
        deduction: String(l.deduction || ""),
        drawing: String(l.drawing || ""),
      })),
    });
  }

  function openNew() {
    const start = today();
    setEditor({ header: { week_start: start, week_end: addDays(start, 6), account_id: "", notes: "" }, lines: [] });
  }

  return (
    <div>
      <PageHeader
        title="التسجيل الأسبوعي"
        subtitle="عملية واحدة لعدة عمال: سجّل أيام العمل والسحبيات فقط — الأجر يُحسب تلقائياً من بيانات العامل"
        actions={
          writable && (
            <Button variant="gold" onClick={openNew}>
              <Plus /> تسجيل أسبوع
            </Button>
          )
        }
      />
      <StatGrid cols={3}>
        <StatCard label="عدد الأسابيع" value={rows.length} />
        <StatCard label="إجمالي أيام العمل" tone="gold" value={sum(rows, (r) => r.days)} />
        <StatCard label="سحبيات الأسابيع" tone="danger" value={money(sum(rows, (r) => r.drawings))} />
      </StatGrid>
      <Toolbar>
        <PeriodFilter state={period.state} onChange={period.setState} />
      </Toolbar>
      <DataList
        loading={weeks.isLoading}
        rows={rows}
        exportName="التسجيل الأسبوعي"
        columns={[
          { key: "code", label: "العملية", primary: true },
          { key: "week_start", label: "من", type: "date" },
          { key: "week_end", label: "إلى", type: "date" },
          { key: "workers", label: "عدد العمال" },
          { key: "days", label: "أيام العمل", type: "qty" },
          { key: "drawings", label: "السحبيات", type: "money" },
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
      {editor && <WeekEditor initial={editor} onClose={() => setEditor(null)} />}
      {del.dialog}
    </div>
  );
}

function WeekEditor({ initial, onClose }: { initial: { header: WHeader; lines: WLine[] }; onClose: () => void }) {
  const workers = (useRows("workers", { order: "name", ascending: true }).data ?? []).filter((w) => w.active);
  const [h, setH] = useState<WHeader>(initial.header);
  const [ls, setLs] = useState<WLine[]>(initial.lines);
  const save = useRpc<{ p: Row }>("save_worker_week");
  const set = (k: keyof WHeader, v: string) => setH((x) => ({ ...x, [k]: v }));
  const upd = (key: string, patch: Partial<WLine>) => setLs((x) => x.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const used = new Set(ls.map((l) => l.worker_id));
  const totalDraw = ls.reduce((a, l) => a + toNum(l.drawing), 0);

  function addAll() {
    const add = workers
      .filter((w) => !used.has(w.id))
      .map((w) => ({ key: crypto.randomUUID(), worker_id: w.id, days: "6", daily_wage: String(w.daily_wage), bonus: "", deduction: "", drawing: "" }));
    setLs((x) => [...x, ...add]);
  }

  function submit() {
    const valid = ls.filter((l) => l.worker_id);
    if (valid.length === 0) return toast.error("أضف عاملاً واحداً على الأقل");
    if (valid.some((l) => toNum(l.days) < 0 || toNum(l.days) > 7)) return toast.error("عدد الأيام يجب أن يكون بين 0 و 7");
    if (h.week_end < h.week_start) return toast.error("تاريخ نهاية الأسبوع قبل بدايته");
    if (totalDraw > 0 && !h.account_id) return toast.error("اختر الصندوق الذي صُرفت منه السحبيات");
    save.mutate(
      {
        p: {
          ...h,
          account_id: totalDraw > 0 ? h.account_id : "",
          lines: valid.map((l) => ({
            worker_id: l.worker_id,
            days: toNum(l.days),
            daily_wage: toNum(l.daily_wage),
            bonus: toNum(l.bonus),
            deduction: toNum(l.deduction),
            drawing: toNum(l.drawing),
          })),
        },
      },
      {
        onSuccess: () => {
          toast.success("تم حفظ الأسبوع");
          onClose();
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[95vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="text-right">{h.id ? `تعديل ${h.code}` : "تسجيل أسبوع جديد"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>بداية الأسبوع</Label>
            <Input type="date" className="h-10" value={h.week_start} onChange={(e) => setH((x) => ({ ...x, week_start: e.target.value, week_end: addDays(e.target.value, 6) }))} />
          </div>
          <div className="space-y-1.5">
            <Label>نهاية الأسبوع</Label>
            <Input type="date" className="h-10" value={h.week_end} onChange={(e) => set("week_end", e.target.value)} />
          </div>
          <div className="col-span-2 space-y-1.5 sm:col-span-1">
            <Label>صندوق صرف السحبيات</Label>
            <RefSelect table="v_account_balances" select="id,name,balance,active" format={accountLabel} filter={(r) => r.active !== false} value={h.account_id} onChange={(v) => set("account_id", v)} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="soft" size="sm" onClick={addAll}>
            <Users /> إضافة كل العمال النشطين
          </Button>
          <Button
            type="button"
            variant="soft"
            size="sm"
            onClick={() => setLs((x) => [...x, { key: crypto.randomUUID(), worker_id: "", days: "6", daily_wage: "", bonus: "", deduction: "", drawing: "" }])}
          >
            <Plus /> إضافة عامل
          </Button>
        </div>

        <div className="space-y-2">
          {ls.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">أضف العمال لهذا الأسبوع</p>}
          {ls.map((l) => (
            <div key={l.key} className="rounded-lg border bg-muted/30 p-2">
              <div className="grid grid-cols-[1fr_1fr_36px] items-end gap-2 sm:grid-cols-[1.6fr_90px_130px_36px]">
                <div className="col-span-3 sm:col-span-1">
                  <NativeSelect
                    aria-label="العامل"
                    value={l.worker_id}
                    placeholder="اختر العامل"
                    options={workers.filter((w) => w.id === l.worker_id || !used.has(w.id)).map((w) => ({ value: w.id, label: w.name }))}
                    onChange={(v) => upd(l.key, { worker_id: v, daily_wage: String(workers.find((w) => w.id === v)?.daily_wage ?? l.daily_wage) })}
                  />
                </div>
                <Lbl t="أيام العمل">
                  <Input type="number" inputMode="decimal" min={0} max={7} step="0.5" className="h-10" value={l.days} onChange={(e) => upd(l.key, { days: e.target.value })} />
                </Lbl>
                <Lbl t="سحب الأسبوع">
                  <Input type="number" inputMode="decimal" min={0} step="any" className="h-10" value={l.drawing} onChange={(e) => upd(l.key, { drawing: e.target.value })} />
                </Lbl>
                <Button type="button" variant="ghost" size="icon" className="self-end text-destructive" aria-label="حذف" onClick={() => setLs((x) => x.filter((y) => y.key !== l.key))}>
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>ملاحظات</Label>
            <Textarea rows={2} value={h.notes} onChange={(e) => set("notes", e.target.value)} />
          </div>
          <div className="rounded-xl border bg-secondary/60 p-3 text-sm">
            <div className="flex justify-between py-1">
              <span className="text-muted-foreground">عدد العمال</span>
              <span className="num font-bold">{ls.filter((l) => l.worker_id).length}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-muted-foreground">إجمالي أيام العمل</span>
              <span className="num font-bold">{ls.reduce((a, l) => a + toNum(l.days), 0)}</span>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-extrabold">
              <span>إجمالي السحبيات</span>
              <span className="num text-destructive">{money(totalDraw)}</span>
            </div>
          </div>
        </div>
        <DialogFooter className="gap-2 sm:justify-start">
          <Button onClick={submit} disabled={save.isPending}>
            {save.isPending ? "جارٍ الحفظ…" : "حفظ الأسبوع"}
          </Button>
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Lbl({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <label className="space-y-1">
      <span className="block text-[11px] text-muted-foreground">{t}</span>
      {children}
    </label>
  );
}
