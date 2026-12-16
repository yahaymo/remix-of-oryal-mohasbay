import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { NativeSelect, PageHeader, SearchBox, Toolbar } from "@/components/erp/kit";
import { ItemThumb, useImageUrls } from "@/components/erp/ItemImage";
import { db, errorMessage, useRows, useRpc, type Row } from "@/lib/erp/db";
import { money, qty, today, toNum } from "@/lib/erp/format";
import { accountLabel } from "@/lib/erp/labels";
import { addOne, cartTotals, checkoutErrors, setQty, type CartLine } from "@/lib/erp/pos";
import { useMe, useSettings } from "@/hooks/use-me";
import { cn } from "@/lib/utils";
import { isSellable } from "@/lib/erp/production";
import { QuickAddButton } from "@/components/erp/QuickAdd";

export const Route = createFileRoute("/_authenticated/sales/quick")({
  head: () => ({
    meta: [
      { title: "البيع السريع — المحاسب الذكي" },
      { name: "description", content: "شاشة بيع سريعة للمنتجات الجاهزة: اضغط على المنتج وأتمم البيع في ثوانٍ." },
      { property: "og:title", content: "البيع السريع — المحاسب الذكي" },
      { property: "og:description", content: "بيع المنتجات الجاهزة من مخزون الفرع بلمسة واحدة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuickSale,
});

const CASH_CUSTOMER = "عميل نقدي";
const LS_BRANCH = "quick-sale-branch";
const LS_ACCOUNT = "quick-sale-account";

function QuickSale() {
  const { can } = useMe();
  const writable = can("sales");
  const settings = useSettings();
  const branches = (useRows("branches", { select: "id,name,active", order: "name", ascending: true }).data ?? []).filter((b) => b.active !== false);
  const productsQ = useRows("v_product_stock", { select: "id,code,name,size,sale_price,stock,active,kind,category_id,unit", order: "name", ascending: true });
  const branchStock = useRows("v_product_branch_stock", { select: "product_id,branch_id,stock", order: "product_id", ascending: true }).data ?? [];
  const photos = useRows("products", { select: "id,image_url", order: "code" }).data ?? [];
  const cats = useRows("product_categories", { select: "id,name", order: "name", ascending: true }).data ?? [];
  const customers = (useRows("v_customer_balances", { select: "id,name,balance,active", order: "name", ascending: true }).data ?? []).filter((c) => c.active !== false);
  const accounts = (useRows("v_account_balances", { select: "id,name,balance,active", order: "name", ascending: true }).data ?? []).filter((a) => a.active !== false);
  const save = useRpc<{ p: Row }>("save_sales_invoice");

  const [branch, setBranch] = useState("");
  const [account, setAccount] = useState("");
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customer, setCustomer] = useState("");
  const [discount, setDiscount] = useState("");
  const [paid, setPaid] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sheet, setSheet] = useState(false);
  const [done, setDone] = useState<{ code: string; total: number } | null>(null);

  // Remember the cashier's branch and cash box between visits.
  useEffect(() => {
    if (!branch && branches.length) {
      const saved = localStorage.getItem(LS_BRANCH);
      setBranch(branches.find((b) => b.id === saved)?.id ?? branches[0]?.id ?? "");
    }
  }, [branches, branch]);
  useEffect(() => {
    if (!account && accounts.length) {
      const saved = localStorage.getItem(LS_ACCOUNT);
      setAccount(accounts.find((a) => a.id === saved)?.id ?? accounts[0]?.id ?? "");
    }
  }, [accounts, account]);

  const imageOf = new Map(photos.map((p) => [p.id, p.image_url as string | null]));
  const urls = useImageUrls(photos.map((p) => p.image_url));
  const needBranch = branches.length > 0;
  const stockOf = (id: string) =>
    needBranch ? toNum(branchStock.find((s) => s.product_id === id && s.branch_id === branch)?.stock) : toNum((productsQ.data ?? []).find((p) => p.id === id)?.stock);

  const products = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (productsQ.data ?? []).filter(
      (p) => isSellable(p) && (!cat || p.category_id === cat) && (!s || [p.name, p.code, p.size].some((x) => String(x ?? "").toLowerCase().includes(s))),
    );
  }, [productsQ.data, search, cat]);

  const cashCustomer = customers.find((c) => String(c.name).trim() === CASH_CUSTOMER);
  const namedCustomer = !!customer && customer !== cashCustomer?.id;
  const totals = cartTotals(cart, toNum(discount), paid === null ? null : toNum(paid));
  const count = cart.reduce((a, l) => a + l.qty, 0);

  function clearError(k: string) {
    if (errors[k]) setErrors(({ [k]: _x, ...rest }) => rest);
  }
  function add(p: Row) {
    const r = addOne(cart, { id: p.id, name: p.name, price: toNum(p.sale_price) }, stockOf(p.id));
    if (r.error) return toast.error(r.error);
    setCart(r.cart);
    clearError("cart");
  }
  function changeQty(id: string, q: number) {
    const r = setQty(cart, id, q, stockOf(id));
    if (r.error) return toast.error(r.error);
    setCart(r.cart);
  }
  function changeBranch(v: string) {
    setBranch(v);
    localStorage.setItem(LS_BRANCH, v);
    if (cart.length) {
      setCart([]);
      toast.info("تم تفريغ السلة لأن المخزون يختلف بين الفروع");
    }
    clearError("branch");
  }

  async function checkout() {
    const errs = checkoutErrors({ cart, needBranch, branch, discount: toNum(discount), subtotal: totals.subtotal, paid: totals.paid, net: totals.net, account, namedCustomer });
    if (Object.keys(errs).length) {
      setErrors(errs);
      setSheet(true);
      return toast.error(Object.values(errs)[0]);
    }
    let customerId = customer || cashCustomer?.id || "";
    if (!customerId) {
      const { data, error } = await db.from("customers").insert({ name: CASH_CUSTOMER, notes: "يُستخدم للبيع النقدي السريع" }).select("id").single();
      if (error) return toast.error(errorMessage(error));
      customerId = data.id;
    }
    localStorage.setItem(LS_ACCOUNT, account);
    save.mutate(
      {
        p: {
          date: today(),
          branch_id: branch,
          customer_id: customerId,
          sale_type: "ready",
          discount: toNum(discount),
          paid: totals.paid,
          account_id: totals.paid > 0 ? account : "",
          notes: "بيع سريع",
          lines: cart.map((l) => ({ product_id: l.product_id, qty: l.qty, price: l.price })),
        },
      },
      {
        onSuccess: async (id) => {
          const { data } = await db.from("sales_invoices").select("code").eq("id", id as string).maybeSingle();
          setDone({ code: data?.code ?? "", total: totals.net });
          setCart([]);
          setDiscount("");
          setPaid(null);
          setCustomer("");
          setErrors({});
          setSheet(false);
          toast.success(`تم البيع${data?.code ? ` — ${data.code}` : ""}`);
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  const cartPanel = (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-bold">
          <ShoppingCart className="size-5 text-accent-foreground" /> السلة {count > 0 && <span className="num text-sm text-muted-foreground">({qty(count)})</span>}
        </h3>
        {cart.length > 0 && (
          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setCart([])}>
            تفريغ
          </Button>
        )}
      </div>
      {errors.cart && <ErrorLine text={errors.cart} />}
      {cart.length === 0 ? (
        <p className="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">اضغط على أي منتج لإضافته هنا</p>
      ) : (
        <div className="divide-y rounded-lg border">
          {cart.map((l) => (
            <div key={l.product_id} className="flex items-center gap-2 p-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{l.name}</div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Input
                    aria-label={`سعر ${l.name}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    className="h-7 w-20 px-1.5 text-xs"
                    value={l.price}
                    onChange={(e) => setCart(cart.map((x) => (x.product_id === l.product_id ? { ...x, price: toNum(e.target.value) } : x)))}
                  />
                  <span className="num">= {money(l.qty * l.price)}</span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="size-8" aria-label="زيادة" onClick={() => changeQty(l.product_id, l.qty + 1)}>
                  <Plus />
                </Button>
                <span className="num w-7 text-center font-bold">{l.qty}</span>
                <Button variant="outline" size="icon" className="size-8" aria-label={l.qty === 1 ? "حذف" : "إنقاص"} onClick={() => changeQty(l.product_id, l.qty - 1)}>
                  {l.qty === 1 ? <Trash2 className="text-destructive" /> : <Minus />}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Labeled
        label="العميل"
        error={errors.customer}
        extra={
          <QuickAddButton
            kind="customers"
            onCreated={(r) => {
              setCustomer(r.id);
              clearError("customer");
            }}
          />
        }
      >
        <NativeSelect
          aria-label="العميل"
          aria-invalid={errors.customer ? "true" : undefined}
          value={customer}
          placeholder={`${CASH_CUSTOMER} (نقداً)`}
          options={customers.filter((c) => c.id !== cashCustomer?.id).map((c) => ({ value: c.id, label: `${c.name} — رصيده ${money(c.balance)}` }))}
          onChange={(v) => {
            setCustomer(v);
            clearError("customer");
          }}
        />
      </Labeled>
      <div className="grid grid-cols-2 gap-2">
        <Labeled label="الخصم" error={errors.discount}>
          <Input
            aria-label="الخصم"
            aria-invalid={errors.discount ? true : undefined}
            type="number"
            inputMode="decimal"
            min={0}
            className="h-10"
            value={discount}
            onChange={(e) => {
              setDiscount(e.target.value);
              clearError("discount");
            }}
          />
        </Labeled>
        <Labeled label="المستلم" error={errors.paid}>
          <Input
            aria-label="المبلغ المستلم"
            aria-invalid={errors.paid ? true : undefined}
            type="number"
            inputMode="decimal"
            min={0}
            className="h-10"
            value={paid ?? String(Math.max(totals.net, 0))}
            onChange={(e) => {
              setPaid(e.target.value);
              clearError("paid");
              clearError("customer");
            }}
          />
        </Labeled>
      </div>
      {totals.paid > 0 && (
        <Labeled label="استُلم في" error={errors.account}>
          <NativeSelect
            aria-label="الصندوق"
            aria-invalid={errors.account ? "true" : undefined}
            value={account}
            placeholder="اختر الصندوق…"
            options={accounts.map((a) => ({ value: a.id, label: accountLabel(a) }))}
            onChange={(v) => {
              setAccount(v);
              clearError("account");
            }}
          />
        </Labeled>
      )}
      <div className="space-y-1 rounded-lg bg-secondary p-3 text-sm">
        <Row2 label="الإجمالي" value={money(totals.subtotal)} />
        {toNum(discount) > 0 && <Row2 label="الخصم" value={money(toNum(discount))} />}
        <Row2 label="الصافي" value={money(totals.net)} strong />
        {totals.remaining > 0 && <Row2 label="آجل على العميل" value={money(totals.remaining)} danger />}
      </div>
      {writable ? (
        <Button variant="gold" size="lg" className="h-12 text-base" disabled={save.isPending} onClick={checkout}>
          {save.isPending ? "جارٍ الحفظ…" : `إتمام البيع · ${money(totals.net)}`}
        </Button>
      ) : (
        <p className="text-center text-sm text-muted-foreground">صلاحيتك للاطلاع فقط</p>
      )}
    </div>
  );

  return (
    <div className="pb-24 lg:pb-0">
      <PageHeader title="البيع السريع" subtitle={`اضغط على المنتج لإضافته للسلة، ثم «إتمام البيع» · ${settings.currency}`} />
      {done && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-success">
          <CheckCircle2 className="size-5 shrink-0" />
          <span className="flex-1">
            تم حفظ البيع <b className="num">{done.code}</b> بمبلغ <b className="num">{money(done.total)}</b>
          </span>
          <button type="button" className="text-xs underline" onClick={() => setDone(null)}>
            إخفاء
          </button>
        </div>
      )}
      <Toolbar>
        {needBranch && (
          <div className={cn("min-w-40", errors.branch && "field-wrap")} data-invalid={errors.branch ? "true" : undefined}>
            <NativeSelect aria-label="الفرع" value={branch} placeholder="اختر الفرع…" options={branches.map((b) => ({ value: b.id, label: `فرع ${b.name}` }))} onChange={changeBranch} />
          </div>
        )}
        <SearchBox value={search} onChange={setSearch} placeholder="ابحث عن منتج…" />
        {cats.length > 0 && <NativeSelect className="w-auto" aria-label="التصنيف" value={cat} placeholder="كل التصنيفات" options={cats.map((c) => ({ value: c.id, label: c.name }))} onChange={setCat} />}
      </Toolbar>
      {errors.branch && <ErrorLine text={errors.branch} />}

      <div className="lg:grid lg:grid-cols-[1fr_360px] lg:items-start lg:gap-4">
        <div>
          {productsQ.isLoading ? (
            <p role="status" className="py-10 text-center text-muted-foreground">جارٍ تحميل المنتجات…</p>
          ) : products.length === 0 ? (
            <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">لا توجد منتجات مطابقة</p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              {products.map((p) => {
                const avail = stockOf(p.id);
                const inCart = cart.find((l) => l.product_id === p.id)?.qty ?? 0;
                const out = avail <= 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!writable}
                    onClick={() => add(p)}
                    className={cn(
                      "relative flex flex-col overflow-hidden rounded-lg border bg-card text-right shadow-[var(--shadow-card)] transition active:scale-[0.98]",
                      inCart > 0 ? "border-gold ring-2 ring-gold/40" : "hover:border-gold",
                      out && "opacity-60",
                    )}
                  >
                    <ItemThumb url={urls.get(imageOf.get(p.id) ?? "")} alt={p.name} className="aspect-[4/3] h-auto w-full rounded-none border-0 border-b" />
                    {inCart > 0 && <span className="num absolute left-2 top-2 grid size-7 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{inCart}</span>}
                    <div className="flex flex-1 flex-col gap-1 p-2">
                      <span className="line-clamp-2 text-sm font-semibold leading-5">
                        {p.name}
                        {p.size ? ` — ${p.size}` : ""}
                      </span>
                      <span className="num mt-auto text-base font-extrabold text-accent-foreground">{money(p.sale_price)}</span>
                      <span className={cn("text-xs", out ? "font-bold text-destructive" : avail <= 3 ? "text-warning" : "text-muted-foreground")}>
                        {out ? "نافد" : `متاح ${qty(avail)}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <aside className="sticky top-20 hidden rounded-lg border bg-card p-3 shadow-[var(--shadow-card)] lg:block">{cartPanel}</aside>
      </div>

      <div className="no-print fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 p-2 backdrop-blur lg:hidden">
        <Button variant="gold" size="lg" className="h-12 w-full justify-between text-base" onClick={() => setSheet(true)}>
          <span className="flex items-center gap-2">
            <ShoppingCart className="size-5" /> السلة {count > 0 && <span className="num">({qty(count)})</span>}
          </span>
          <span className="num font-extrabold">{money(totals.net)}</span>
        </Button>
      </div>
      <Sheet open={sheet} onOpenChange={setSheet}>
        <SheetContent side="bottom" dir="rtl" className="max-h-[90vh] overflow-y-auto rounded-t-2xl p-4">
          <SheetTitle className="sr-only">السلة وإتمام البيع</SheetTitle>
          {cartPanel}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ErrorLine({ text }: { text: string }) {
  return (
    <p role="alert" className="mb-2 flex items-center gap-1 text-xs font-semibold text-destructive">
      <AlertCircle className="size-3.5 shrink-0" /> {text}
    </p>
  );
}

function Labeled({ label, error, children, extra }: { label: string; error?: string; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className="field-wrap space-y-1" data-invalid={error ? "true" : undefined}>
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-muted-foreground">{label}</label>
        {extra}
      </div>
      {children}
      {error && <ErrorLine text={error} />}
    </div>
  );
}

function Row2({ label, value, strong, danger }: { label: string; value: string; strong?: boolean; danger?: boolean }) {
  return (
    <div className={cn("flex justify-between", strong && "text-base font-extrabold", danger && "font-bold text-destructive")}>
      <span>{label}</span>
      <span className="num">{value}</span>
    </div>
  );
}
