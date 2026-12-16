import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Panel, SearchBox, StatCard, StatGrid } from "@/components/erp/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { db, errorMessage, useLookup, useRows, type Row } from "@/lib/erp/db";
import { money, qty, toNum } from "@/lib/erp/format";
import type { Module } from "@/lib/erp/permissions";
import { useMe } from "@/hooks/use-me";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/opening-balances")({
  head: () => ({
    meta: [
      { title: "الأرصدة الافتتاحية — المحاسب الذكي" },
      { name: "description", content: "أدخل أرصدة أول المدة للمنتجات في كل فرع والمواد والعملاء والموردين والعمال والصناديق." },
      { property: "og:title", content: "الأرصدة الافتتاحية — المحاسب الذكي" },
      { property: "og:description", content: "أدخل أرصدة أول المدة للمنتجات في كل فرع والمواد والعملاء والموردين والعمال والصناديق." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OpeningBalances,
});

type TabId = "products" | "materials" | "customers" | "suppliers" | "workers" | "accounts";
type SimpleTab = { id: Exclude<TabId, "products" | "materials">; label: string; table: string; module: Module; field: string; hint: string; signLabel: string };

const SIMPLE: SimpleTab[] = [
  { id: "customers", label: "العملاء", table: "customers", module: "sales", field: "opening_balance", hint: "المبلغ المستحق على كل عميل قبل بدء النظام", signLabel: "مدين (عليه)" },
  { id: "suppliers", label: "الموردون", table: "suppliers", module: "purchases", field: "opening_balance", hint: "المبلغ المستحق لكل مورد قبل بدء النظام", signLabel: "دائن (له)" },
  { id: "workers", label: "العمال", table: "workers", module: "workers", field: "opening_balance", hint: "الأجور المستحقة لكل عامل قبل بدء النظام", signLabel: "مستحق له" },
  { id: "accounts", label: "الصناديق", table: "accounts", module: "finance", field: "opening_balance", hint: "النقد الموجود في كل صندوق أو حافظة عند البدء", signLabel: "الرصيد" },
];

const TABS: { id: TabId; label: string }[] = [
  { id: "products", label: "المنتجات الجاهزة" },
  { id: "materials", label: "المواد الأولية" },
  ...SIMPLE.map((s) => ({ id: s.id, label: s.label })),
];

/** edits[tab][`${id}|${field}`] = typed value */
type Edits = Partial<Record<TabId, Record<string, string>>>;

function OpeningBalances() {
  const [tab, setTab] = useState<TabId>("products");
  const [edits, setEdits] = useState<Edits>({});
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const qc = useQueryClient();
  const { can } = useMe();

  const products = useRows("products", { order: "name", ascending: true });
  const openings = useRows("product_opening_stock", { order: "created_at", ascending: true });
  const branches = useRows("branches", { order: "name", ascending: true }).data ?? [];
  const costs = useRows("v_product_costs", { order: "code" }).data ?? [];
  const materials = useRows("materials", { order: "name", ascending: true });
  const units = useLookup("units");
  const simple = SIMPLE.find((s) => s.id === tab);
  const simpleRows = useRows(simple?.table ?? "customers", { order: "name", ascending: true, enabled: !!simple });

  const tabEdits = edits[tab] ?? {};
  const dirty = Object.keys(tabEdits).length;
  const module: Module = tab === "products" ? "production" : tab === "materials" ? "purchases" : simple!.module;
  const canEdit = can(module);
  const costMap = new Map(costs.map((c) => [c.id, toNum(c.unit_cost)]));

  const openingMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of openings.data ?? []) m.set(`${o.product_id}|${o.branch_id ?? "none"}`, toNum(o.qty));
    return m;
  }, [openings.data]);
  const hasGeneral = (openings.data ?? []).some((o) => !o.branch_id);
  const stores = [
    ...branches.filter((b) => b.active !== false).map((b) => ({ id: b.id as string, name: b.name as string })),
    ...(hasGeneral || branches.length === 0 ? [{ id: "none", name: "المخزن العام (بدون فرع)" }] : []),
  ];

  const match = (r: Row) => !search || String(r.name).includes(search) || String(r.code ?? "").includes(search);

  function val(key: string, saved: unknown): string {
    return tabEdits[key] ?? String(toNum(saved));
  }
  function setVal(key: string, v: string, saved: unknown) {
    setEdits((prev) => {
      const t = { ...(prev[tab] ?? {}) };
      if (v !== "" && toNum(v) === toNum(saved)) delete t[key];
      else t[key] = v;
      return { ...prev, [tab]: t };
    });
  }

  function switchTab(next: TabId) {
    if (dirty && !window.confirm("لديك تعديلات غير محفوظة في هذا القسم. هل تريد تركها؟")) return;
    setEdits((prev) => ({ ...prev, [tab]: {} }));
    setTab(next);
    setSearch("");
  }

  async function saveAll() {
    const entries = Object.entries(tabEdits);
    if (!entries.length) return;
    if (entries.some(([k, v]) => v === "" || Number.isNaN(Number(v)) || ((tab === "products" || tab === "materials" || tab === "accounts") && toNum(v) < 0))) {
      return toast.error("تأكد أن كل القيم أرقام صحيحة وليست سالبة");
    }
    setSaving(true);
    const groups = new Map<string, Record<string, number>>();
    for (const [k, v] of entries) {
      const [id, field] = k.split("|") as [string, string];
      groups.set(id, { ...(groups.get(id) ?? {}), [field]: toNum(v) });
    }
    const failed: string[] = [];
    const remaining: Record<string, string> = {};
    for (const [id, fields] of groups) {
      let error: unknown = null;
      if (tab === "products") {
        const lines = Object.entries(fields).map(([branch, q]) => ({ branch_id: branch === "none" ? null : branch, qty: q }));
        ({ error } = await db.rpc("save_product_opening", { p: { product_id: id, lines } }));
      } else {
        const table = tab === "materials" ? "materials" : simple!.table;
        ({ error } = await db.from(table).update(fields).eq("id", id));
      }
      if (error) {
        const name = nameOf(id);
        failed.push(`${name}: ${errorMessage(error)}`);
        for (const [k, v] of entries) if (k.startsWith(id + "|")) remaining[k] = v;
      }
    }
    setSaving(false);
    setEdits((prev) => ({ ...prev, [tab]: remaining }));
    await qc.invalidateQueries();
    if (failed.length) toast.error(failed.join("\n"), { duration: 9000 });
    else toast.success("تم حفظ الأرصدة الافتتاحية");
  }

  function nameOf(id: string): string {
    const src = tab === "products" ? products.data : tab === "materials" ? materials.data : simpleRows.data;
    return (src ?? []).find((r) => r.id === id)?.name ?? "سجل";
  }

  // ---- totals for the current tab (including unsaved edits)
  let totalLabel = "";
  let totalValue = "";
  let secondLabel = "";
  let secondValue = "";
  if (tab === "products") {
    let pieces = 0;
    let value = 0;
    for (const p of products.data ?? []) {
      for (const s of stores) {
        const q = toNum(val(`${p.id}|${s.id}`, openingMap.get(`${p.id}|${s.id}`) ?? 0));
        pieces += q;
        value += q * (costMap.get(p.id) ?? 0);
      }
    }
    totalLabel = "إجمالي القطع الجاهزة";
    totalValue = qty(pieces);
    secondLabel = "قيمتها بسعر التكلفة";
    secondValue = money(value);
  } else if (tab === "materials") {
    let value = 0;
    for (const m of materials.data ?? []) value += toNum(val(`${m.id}|opening_qty`, m.opening_qty)) * toNum(val(`${m.id}|unit_cost`, m.unit_cost));
    totalLabel = "عدد المواد";
    totalValue = String((materials.data ?? []).length);
    secondLabel = "قيمة المخزون الافتتاحي";
    secondValue = money(value);
  } else if (simple) {
    const total = (simpleRows.data ?? []).reduce((a, r) => a + toNum(val(`${r.id}|${simple.field}`, r[simple.field])), 0);
    totalLabel = "العدد";
    totalValue = String((simpleRows.data ?? []).length);
    secondLabel = "إجمالي الأرصدة الافتتاحية";
    secondValue = money(total);
  }

  const loading = tab === "products" ? products.isLoading || openings.isLoading : tab === "materials" ? materials.isLoading : simpleRows.isLoading;

  return (
    <div className="pb-20">
      <PageHeader title="الأرصدة الافتتاحية" subtitle="أدخل ما كان موجوداً قبل بدء استخدام النظام، وتدخل هذه الأرصدة تلقائياً في المخزون والكشوف والتقارير" />

      <div role="tablist" aria-label="نوع الرصيد" className="no-scrollbar -mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => tab !== t.id && switchTab(t.id)}
            className={cn(
              "shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
              tab === t.id ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground hover:bg-muted",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <StatGrid cols={2}>
        <StatCard label={totalLabel} value={totalValue} />
        <StatCard label={secondLabel} value={secondValue} tone="gold" />
      </StatGrid>

      <Panel className="mt-4">
        <p className="mb-3 text-sm text-muted-foreground">
          {tab === "products"
            ? "اكتب الكمية الجاهزة الموجودة من كل منتج في كل فرع. اترك الصفر للفرع الذي لا يوجد فيه المنتج."
            : tab === "materials"
              ? "اكتب الكمية الموجودة من كل مادة بوحدة الشراء، وسعر الوحدة الذي تُحسب منه تكلفة المنتجات."
              : simple?.hint}
        </p>
        {!canEdit && <p className="mb-3 rounded-lg bg-warning/10 p-2 text-sm text-warning">لا تملك صلاحية تعديل هذا القسم — العرض فقط.</p>}
        <div className="mb-3">
          <SearchBox value={search} onChange={setSearch} placeholder="ابحث بالاسم أو الكود" />
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">جارٍ التحميل…</p>
        ) : tab === "products" ? (
          <ul className="space-y-2">
            {(products.data ?? []).filter((p) => (p.active !== false || p.opening_qty > 0) && match(p)).map((p) => (
              <li key={p.id} className="rounded-lg border bg-muted/20 p-3">
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <span className="font-bold">{p.name}{p.size ? <span className="text-xs font-normal text-muted-foreground"> — {p.size}</span> : null}</span>
                  <span className="num shrink-0 text-xs text-muted-foreground">{p.code}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {stores.map((s) => {
                    const key = `${p.id}|${s.id}`;
                    const saved = openingMap.get(key) ?? 0;
                    return (
                      <NumField key={key} label={s.name} unit={p.unit} value={val(key, saved)} changed={key in tabEdits} disabled={!canEdit} onChange={(v) => setVal(key, v, saved)} />
                    );
                  })}
                </div>
              </li>
            ))}
            {stores.length === 0 && <li className="text-sm text-muted-foreground">أضف الفروع أولاً من «الإعدادات والإدارة ← الفروع».</li>}
          </ul>
        ) : tab === "materials" ? (
          <ul className="space-y-2">
            {(materials.data ?? []).filter(match).map((m) => {
              const kq = `${m.id}|opening_qty`;
              const kc = `${m.id}|unit_cost`;
              const unit = units.get(m.purchase_unit_id) ?? "وحدة";
              return (
                <li key={m.id} className="rounded-lg border bg-muted/20 p-3">
                  <div className="mb-2 flex items-baseline justify-between gap-2">
                    <span className="font-bold">{m.name}</span>
                    <span className="num shrink-0 text-xs text-muted-foreground">{m.code}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <NumField label={`الكمية (${unit})`} value={val(kq, m.opening_qty)} changed={kq in tabEdits} disabled={!canEdit} onChange={(v) => setVal(kq, v, m.opening_qty)} />
                    <NumField label={`سعر ${unit}`} value={val(kc, m.unit_cost)} changed={kc in tabEdits} disabled={!canEdit} onChange={(v) => setVal(kc, v, m.unit_cost)} />
                  </div>
                  <p className="mt-1 text-left text-xs text-muted-foreground">
                    القيمة: <span className="num font-bold text-foreground">{money(toNum(val(kq, m.opening_qty)) * toNum(val(kc, m.unit_cost)))}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        ) : (
          simple && (
            <ul className="divide-y">
              {(simpleRows.data ?? []).filter(match).map((r) => {
                const key = `${r.id}|${simple.field}`;
                return (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{r.name}</span>
                      <span className="num text-xs text-muted-foreground">{r.code}</span>
                    </span>
                    <div className="w-36 shrink-0">
                      <NumField label={simple.signLabel} value={val(key, r[simple.field])} changed={key in tabEdits} disabled={!canEdit} onChange={(v) => setVal(key, v, r[simple.field])} />
                    </div>
                  </li>
                );
              })}
              {(simpleRows.data ?? []).length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">لا توجد سجلات بعد</li>}
            </ul>
          )
        )}
      </Panel>

      {canEdit && (
        <div className="sticky bottom-3 z-10 mt-4 flex items-center justify-between gap-3 rounded-xl border bg-card/95 p-3 shadow-lg backdrop-blur">
          <span className="text-sm text-muted-foreground">{dirty ? `${dirty} تعديل غير محفوظ` : "لا توجد تعديلات"}</span>
          <Button onClick={saveAll} disabled={!dirty || saving}>
            <Save /> {saving ? "جارٍ الحفظ…" : "حفظ الأرصدة"}
          </Button>
        </div>
      )}
    </div>
  );
}

function NumField({
  label,
  unit,
  value,
  onChange,
  changed,
  disabled,
}: {
  label: string;
  unit?: string;
  value: string;
  onChange: (v: string) => void;
  changed?: boolean;
  disabled?: boolean;
}) {
  return (
    <label className="block space-y-1">
      <span className="block truncate text-[11px] text-muted-foreground">
        {label}
        {unit ? ` (${unit})` : ""}
      </span>
      <Input
        type="number"
        inputMode="decimal"
        step="any"
        className={cn("num h-10", changed && "border-gold ring-1 ring-gold")}
        value={value}
        disabled={disabled}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
