import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Boxes, FileText, HardHat, LayoutGrid, Package, PackagePlus, Search, Truck, Users, type LucideIcon } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useMe } from "@/hooks/use-me";
import { useRows } from "@/lib/erp/db";
import { money, qty } from "@/lib/erp/format";
import { HOME, NAV } from "./nav";

type Hit = { key: string; label: string; hint?: string; to: string; q?: string };
type Group = { id: string; title: string; icon: LucideIcon; hits: Hit[] };

const PER_GROUP = 6;

function norm(v: unknown) {
  return String(v ?? "")
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();
}

/** Header search: finds screens, people, items and documents the user is allowed to see. */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const { canRead, canSee } = useMe();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const on = (path: string) => open && canSee(path);
  const customers = useRows("v_customer_balances", { select: "id,code,name,phone,balance", order: "name", ascending: true, enabled: on("/customers") });
  const suppliers = useRows("v_supplier_balances", { select: "id,code,name,phone,balance", order: "name", ascending: true, enabled: on("/suppliers") });
  const workers = useRows("v_worker_balances", { select: "id,code,name,phone,job,balance", order: "name", ascending: true, enabled: on("/workers") });
  const products = useRows("v_product_stock", { select: "id,code,name,size,stock,sale_price", order: "name", ascending: true, enabled: on("/products") || on("/inventory") });
  const materials = useRows("v_material_stock", { select: "id,code,name,stock", order: "name", ascending: true, enabled: on("/materials") });
  const sales = useRows("v_sales_invoices", { select: "id,code,customer_name,total,date", order: "date", enabled: on("/sales/invoices") && canRead("sales") });
  const purchases = useRows("v_purchase_invoices", { select: "id,code,supplier_name,total,date", order: "date", enabled: on("/purchases/invoices") && canRead("purchases") });

  const groups = useMemo<Group[]>(() => {
    const s = norm(term);
    const match = (...vals: unknown[]) => !s || vals.some((v) => norm(v).includes(s));
    const pages = [HOME, ...NAV.flatMap((g) => g.items.map((i) => ({ ...i, label: i.label, group: g.label })))]
      .filter((p) => canSee(p.to) && match(p.label, "group" in p ? p.group : ""))
      .map((p) => ({ key: p.to, label: p.label, hint: "group" in p ? String(p.group) : undefined, to: p.to }));
    const productsTo = canSee("/products") ? "/products" : "/inventory";
    const list: Group[] = [{ id: "pages", title: "الشاشات", icon: LayoutGrid, hits: pages }];
    if (!s) return [{ ...list[0]!, hits: pages.slice(0, 8) }];
    const pick = (rows: Record<string, any>[] | undefined, fn: (r: Record<string, any>) => Hit | null) =>
      (rows ?? []).map(fn).filter((h): h is Hit => !!h).slice(0, PER_GROUP);
    list.push(
      { id: "customers", title: "العملاء", icon: Users, hits: pick(customers.data, (r) => (match(r.name, r.code, r.phone) ? { key: r.id, label: r.name, hint: `${r.code ?? ""} · الرصيد ${money(r.balance)}`, to: "/customers", q: r.name } : null)) },
      { id: "suppliers", title: "الموردون", icon: Truck, hits: pick(suppliers.data, (r) => (match(r.name, r.code, r.phone) ? { key: r.id, label: r.name, hint: `${r.code ?? ""} · الرصيد ${money(r.balance)}`, to: "/suppliers", q: r.name } : null)) },
      { id: "workers", title: "العمال", icon: HardHat, hits: pick(workers.data, (r) => (match(r.name, r.code, r.phone, r.job) ? { key: r.id, label: r.name, hint: `${r.job ?? ""} · المستحق ${money(r.balance)}`, to: "/workers", q: r.name } : null)) },
      { id: "products", title: "المنتجات", icon: Package, hits: pick(products.data, (r) => (match(r.name, r.code, r.size) ? { key: r.id, label: `${r.name}${r.size ? ` — ${r.size}` : ""}`, hint: `المتاح ${qty(r.stock)} · ${money(r.sale_price)}`, to: productsTo, q: r.name } : null)) },
      { id: "materials", title: "المواد", icon: Boxes, hits: pick(materials.data, (r) => (match(r.name, r.code) ? { key: r.id, label: r.name, hint: `الرصيد ${qty(r.stock)}`, to: "/materials", q: r.name } : null)) },
      { id: "sales", title: "فواتير البيع", icon: FileText, hits: pick(sales.data, (r) => (match(r.code, r.customer_name) ? { key: r.id, label: `${r.code} — ${r.customer_name ?? ""}`, hint: money(r.total), to: "/sales/invoices", q: r.code } : null)) },
      { id: "purchases", title: "فواتير الشراء", icon: PackagePlus, hits: pick(purchases.data, (r) => (match(r.code, r.supplier_name) ? { key: r.id, label: `${r.code} — ${r.supplier_name ?? ""}`, hint: money(r.total), to: "/purchases/invoices", q: r.code } : null)) },
    );
    return list.filter((g) => g.hits.length > 0);
  }, [term, canSee, customers.data, suppliers.data, workers.data, products.data, materials.data, sales.data, purchases.data]);

  const flat = groups.flatMap((g) => g.hits);
  const loading = [customers, suppliers, workers, products, materials, sales, purchases].some((q) => q.isFetching && !q.data);

  useEffect(() => setActive(0), [term]);

  function go(h: Hit) {
    setOpen(false);
    setTerm("");
    void navigate({ href: h.q ? `${h.to}?q=${encodeURIComponent(h.q)}` : h.to });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="بحث في البرنامج"
        className="flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent sm:w-56 sm:border sm:border-sidebar-border sm:bg-sidebar-accent sm:px-3 sm:text-sidebar-muted"
      >
        <Search className="size-5 shrink-0 sm:size-4" />
        <span className="hidden flex-1 text-right sm:inline">بحث في البرنامج…</span>
        <kbd className="hidden rounded border border-sidebar-border bg-sidebar px-1.5 text-[10px] text-sidebar-muted lg:inline">Ctrl K</kbd>
      </button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setTerm(""); }}>
        <DialogContent dir="rtl" className="top-4 max-h-[88vh] translate-y-0 gap-0 overflow-hidden p-0 sm:top-[10vh] sm:max-w-xl [&>button]:hidden">
          <DialogTitle className="sr-only">بحث في البرنامج</DialogTitle>
          <div className="flex items-center gap-2 border-b px-3">
            <Search className="size-5 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, flat.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
                if (e.key === "Enter" && flat[active]) { e.preventDefault(); go(flat[active]!); }
              }}
              placeholder="ابحث عن عميل، منتج، مادة، فاتورة، شاشة…"
              aria-label="كلمة البحث"
              className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
            <button type="button" onClick={() => setOpen(false)} className="shrink-0 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted">إغلاق</button>
          </div>
          <div className="max-h-[70vh] overflow-y-auto p-2">
            {loading && <p role="status" className="px-3 py-2 text-xs text-muted-foreground">جارٍ تحميل البيانات…</p>}
            {groups.length === 0 && !loading && <p className="px-3 py-8 text-center text-sm text-muted-foreground">لا توجد نتائج لـ «{term}»</p>}
            {groups.map((g) => {
              const Icon = g.icon;
              return (
                <div key={g.id} className="mb-2">
                  <div className="px-2 py-1 text-xs font-bold text-muted-foreground">{g.title}</div>
                  {g.hits.map((h) => {
                    const idx = flat.indexOf(h);
                    return (
                      <button
                        key={g.id + h.key}
                        type="button"
                        onMouseEnter={() => setActive(idx)}
                        onClick={() => go(h)}
                        className={`flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-right text-sm ${idx === active ? "bg-gold-soft" : "hover:bg-muted"}`}
                      >
                        <Icon className="size-4 shrink-0 text-accent-foreground" />
                        <span className="min-w-0 flex-1 truncate font-semibold">{h.label}</span>
                        {h.hint && <span className="max-w-[45%] shrink-0 truncate text-xs text-muted-foreground">{h.hint}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
