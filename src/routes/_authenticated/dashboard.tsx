import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, Boxes, CalendarDays, ChartColumn, Clock, Coins, Factory, HandCoins, HardHat, Layers, PackageX, ReceiptText, RefreshCw, Scale, Settings, ShoppingCart, Truck, Users, Wallet, type LucideIcon } from "lucide-react";
import { changePct, monthlyTotals, netPosition, owed, periodProfit, stockSummary, type NetPosition, type OwedGroup } from "@/lib/erp/summary";
import { Badge, DataList, Panel, PeriodFilter, usePeriod } from "@/components/erp/kit";
import { MonthlySalesChart } from "@/components/erp/ActivityChart";
import { Button } from "@/components/ui/button";
import { errorMessage, useRows } from "@/lib/erp/db";
import { inRange, money, qty, sum, today, toNum } from "@/lib/erp/format";
import { PRODUCTION_STATUS_LABEL, PRODUCTION_STATUS_TONE, SALE_STATUS_LABEL, SALE_STATUS_TONE } from "@/lib/erp/labels";
import { ROLE_LABELS, canSeeSensitiveDashboard } from "@/lib/erp/permissions";
import { useMe, useSettings } from "@/hooks/use-me";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "لوحة التحكم — المحاسب الذكي" },
      { name: "description", content: "ملخص المبيعات والنقدية والديون والمخزون في مكان واحد." },
      { property: "og:title", content: "لوحة التحكم — المحاسب الذكي" },
      { property: "og:description", content: "ملخص المبيعات والنقدية والإنتاج حسب الفترة والصلاحيات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

const REPORT_PAGES = ["/reports/sales", "/reports/financial", "/reports/purchases", "/reports/production", "/reports/workers", "/reports/cash", "/reports/customers", "/reports/expenses", "/reports/suppliers"];

function longDate(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function Dashboard() {
  const { me, roles, canRead, canSee } = useMe();
  const sensitive = canSeeSensitiveDashboard(roles);
  const seeSales = sensitive && canRead("sales");
  const seeFinance = sensitive && canRead("finance");
  const seePurchases = sensitive && canRead("purchases");
  const seeProduction = canRead("production");
  const seeWorkers = sensitive && canRead("workers");
  const seeMaterials = canRead("purchases") || seeProduction;
  const seeProducts = canRead("sales") || seeProduction;
  const countCustomers = canRead("sales");
  const countSuppliers = canRead("purchases");
  // Net position and profit need every section's figures; partial roles would see a misleading total.
  const seeNet = seeSales && seeFinance && seePurchases && seeProduction && seeWorkers;
  const seeProfit = seeNet && canSee("/reports/financial");
  const settings = useSettings();
  const period = usePeriod("month");
  const sales = useRows("v_sales_invoices", { order: "date", enabled: seeSales });
  const accountsQuery = useRows("v_account_balances", { order: "name", ascending: true, enabled: seeFinance });
  const customersQuery = useRows("v_customer_balances", { order: "name", enabled: countCustomers });
  const suppliersQuery = useRows("v_supplier_balances", { order: "name", enabled: countSuppliers });
  const materialsQuery = useRows("v_material_stock", { order: "name", enabled: seeMaterials });
  const expensesQuery = useRows("expenses", { order: "date", enabled: seeFinance });
  const purchasesQuery = useRows("purchase_invoices", { order: "date", select: "id,date,total", enabled: seePurchases });
  const receiptsQuery = useRows("customer_receipts", { order: "date", select: "id,date,amount", enabled: seeSales });
  const production = useRows("production_orders", { order: "date", enabled: seeProduction });
  const productsQuery = useRows("products", { order: "name", select: "id,name", enabled: seeProduction });
  const workersQuery = useRows("v_worker_balances", { order: "name", enabled: seeWorkers });
  const productStockQuery = useRows("v_product_stock", { order: "name", select: "id,name,stock,active,kind", enabled: seeProducts });
  const costsQuery = useRows("v_product_costs", { order: "name", select: "id,unit_cost", enabled: seeNet });
  const salesLinesQuery = useRows("v_sales_invoice_lines", { order: "date", select: "invoice_id,product_id,qty", enabled: seeProfit });
  const returnsQuery = useRows("sales_returns", { order: "date", select: "id,date,amount", enabled: seeProfit });
  const weeksQuery = useRows("worker_weeks", { order: "week_end", select: "id,week_end", enabled: seeProfit });
  const weekLinesQuery = useRows("worker_week_lines", { order: "created_at", select: "week_id,wage", enabled: seeProfit });
  const accounts = accountsQuery.data ?? [];
  const customers = customersQuery.data ?? [];
  const suppliers = suppliersQuery.data ?? [];
  const materials = materialsQuery.data ?? [];
  const expenses = expensesQuery.data ?? [];
  const purchases = purchasesQuery.data ?? [];
  const tracked: [{ error: unknown; isFetching: boolean; isLoading: boolean; refetch: () => unknown }, boolean][] = [
    [sales, seeSales], [accountsQuery, seeFinance], [customersQuery, countCustomers], [suppliersQuery, countSuppliers], [materialsQuery, seeMaterials],
    [expensesQuery, seeFinance], [purchasesQuery, seePurchases], [receiptsQuery, seeSales], [production, seeProduction], [productsQuery, seeProduction],
    [workersQuery, seeWorkers], [productStockQuery, seeProducts], [costsQuery, seeNet], [salesLinesQuery, seeProfit], [returnsQuery, seeProfit],
    [weeksQuery, seeProfit], [weekLinesQuery, seeProfit],
  ];
  const enabledQueries = tracked.filter(([, on]) => on).map(([q]) => q);
  const failed = enabledQueries.find((q) => q.error);
  const busy = enabledQueries.some((q) => q.isFetching);
  const initialLoading = enabledQueries.some((q) => q.isLoading);
  const show = (v: string) => (initialLoading || failed ? "—" : v);

  const t = today();
  const isIn = (d: unknown) => inRange(d, period.range);
  const active = (sales.data ?? []).filter((s) => s.status !== "cancelled");
  const periodSales = active.filter((s) => isIn(s.date));
  const periodSalesTotal = sum(periodSales, (s) => s.total);
  const periodPurchases = sum(purchases.filter((p) => isIn(p.date)), (p) => p.total);
  const periodExpenses = sum(expenses.filter((e) => isIn(e.date)), (e) => e.amount);
  const profit = periodProfit({ sales: sales.data ?? [], salesLines: salesLinesQuery.data ?? [], costs: costsQuery.data ?? [], returns: returnsQuery.data ?? [], expenses, weeks: weeksQuery.data ?? [], weekLines: weekLinesQuery.data ?? [] }, isIn);
  const months = monthlyTotals(active, (s) => s.date, (s) => s.total, 6, t);
  const change = changePct(months[months.length - 1]?.total ?? 0, months[months.length - 2]?.total ?? 0);
  const cash = sum(accounts, (a) => a.balance);
  const owedCustomers = owed(seeSales ? customers : []);
  const owedSuppliers = owed(seePurchases ? suppliers : []);
  const owedWorkers = owed(workersQuery.data ?? []);
  const readyProducts = (productStockQuery.data ?? []).filter((p) => p.kind !== "semi");
  const stock = stockSummary(seeMaterials ? materials : [], readyProducts);
  const net = netPosition({ accounts, materials, products: productStockQuery.data ?? [], costs: costsQuery.data ?? [], customers, suppliers, workers: workersQuery.data ?? [] });
  const openOrders = active.filter((s) => s.sale_type !== "ready" && s.status !== "delivered");
  const late = openOrders.filter((s) => s.delivery_date && s.delivery_date < t);
  const dueToday = openOrders.filter((s) => s.delivery_date === t);
  const inProgress = (production.data ?? []).filter((o) => o.status === "in_progress");
  const productionRows = (production.data ?? []).filter((o) => isIn(o.date));
  const productNames = new Map((productsQuery.data ?? []).map((p) => [p.id, p.name]));
  const activeCount = (rows: Record<string, any>[]) => rows.filter((r) => r.active !== false).length;
  const firstReport = REPORT_PAGES.find((p) => canSee(p));

  const kpis = [
    seeFinance && { key: "cash", label: "رصيد النقدية", value: show(money(cash)), unit: settings.currency, icon: Coins, to: "/accounts", primary: true },
    countSuppliers && { key: "suppliers", label: "الموردون", value: show(qty(activeCount(suppliers))), icon: Truck, to: "/suppliers" },
    countCustomers && { key: "customers", label: "العملاء", value: show(qty(activeCount(customers))), icon: Users, to: "/customers" },
    seeNet
      ? { key: "stock", label: "قيمة المخزون", value: show(money(net.materials + net.products)), unit: settings.currency, icon: Boxes, to: canSee("/inventory") ? "/inventory" : "/materials" }
      : seeMaterials && { key: "stock", label: "أصناف المواد", value: show(qty(activeCount(materials))), icon: Boxes, to: "/materials" },
  ].filter(Boolean) as { key: string; label: string; value: string; unit?: string; icon: LucideIcon; to: string; primary?: boolean }[];

  const modules = [
    { to: "/sales/invoices", label: "المبيعات", icon: ReceiptText },
    { to: "/purchases/invoices", label: "المشتريات", icon: ShoppingCart },
    { to: canSee("/inventory") ? "/inventory" : "/materials", label: "المخزون", icon: Boxes },
    { to: "/production/orders", label: "التصنيع", icon: Factory },
    { to: "/customers", label: "العملاء", icon: Users },
    { to: "/workers", label: "العمال", icon: HardHat },
    { to: "/settings", label: "الإعدادات", icon: Settings },
    ...(firstReport ? [{ to: firstReport, label: "التقارير", icon: ChartColumn }] : []),
  ].filter((m) => canSee(m.to));

  const lowMaterials = stock.materialsOut.length + stock.materialsLow.length;
  const alerts = [
    seeMaterials && lowMaterials > 0 && { key: "mat", text: `${qty(lowMaterials)} مواد تحت الحد الأدنى`, icon: AlertTriangle, tone: "danger" as const, to: "/materials" },
    seeProducts && stock.productsOut.length > 0 && { key: "prod-out", text: `${qty(stock.productsOut.length)} منتجات جاهزة نافذة`, icon: PackageX, tone: "danger" as const, to: canSee("/inventory") ? "/inventory" : "/products" },
    seeProduction && inProgress.length > 0 && { key: "prod", text: `${qty(inProgress.length)} طلبات إنتاج قيد التنفيذ`, icon: Factory, tone: "info" as const, to: canSee("/production/board") ? "/production/board" : "/production/orders" },
    seeSales && late.length > 0 && { key: "late", text: `${qty(late.length)} طلبيات متأخرة عن التسليم`, icon: Clock, tone: "danger" as const, to: "/sales/orders" },
    seeSales && dueToday.length > 0 && { key: "today", text: `${qty(dueToday.length)} طلبيات مستحقة التسليم اليوم`, icon: CalendarDays, tone: "warning" as const, to: "/sales/orders" },
  ].filter(Boolean) as { key: string; text: string; icon: LucideIcon; tone: "danger" | "info" | "warning"; to: string }[];
  const showAlerts = seeMaterials || seeProducts || seeProduction || seeSales;

  const todayMoves = [
    seeSales && { key: "s", label: "مبيعات", value: sum(active.filter((s) => s.date === t), (s) => s.total), icon: ShoppingCart, dir: "in" as const },
    seePurchases && { key: "p", label: "مشتريات", value: sum(purchases.filter((p) => p.date === t), (p) => p.total), icon: Boxes, dir: "out" as const },
    seeFinance && { key: "e", label: "مصروفات", value: sum(expenses.filter((e) => e.date === t), (e) => e.amount), icon: Wallet, dir: "out" as const },
    seeSales && { key: "r", label: "تحصيلات", value: sum((receiptsQuery.data ?? []).filter((r) => r.date === t), (r) => r.amount), icon: HandCoins, dir: "in" as const },
  ].filter(Boolean) as { key: string; label: string; value: number; icon: LucideIcon; dir: "in" | "out" }[];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="navy-panel grid size-10 shrink-0 place-items-center rounded-full font-display text-base font-extrabold text-sidebar-primary">{(me?.fullName ?? "").slice(0, 1) || "؟"}</span>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-sm font-bold">{me?.fullName}</div>
            <div className="truncate text-xs text-muted-foreground">{me?.roles.map((r) => ROLE_LABELS[r]).join("، ")}</div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 border-r pr-3 text-xs font-semibold sm:text-sm">
          <CalendarDays className="size-5 text-primary" />
          <span>{longDate(t)}</span>
        </div>
        <Button variant="ghost" size="icon" className="shrink-0" aria-label="تحديث الملخصات" title="تحديث الملخصات" disabled={busy} onClick={() => { enabledQueries.forEach((q) => { void q.refetch(); }); }}><RefreshCw className={busy ? "animate-spin motion-reduce:animate-none" : ""} /></Button>
      </div>

      {sensitive && <div className="flex flex-wrap items-center gap-2"><PeriodFilter state={period.state} onChange={period.setState} />{busy && <span role="status" className="text-xs text-muted-foreground">جارٍ التحديث…</span>}</div>}
      {failed && <div role="alert" className="border-r-4 border-destructive bg-destructive-soft p-3 text-sm text-destructive">تعذّر تحديث الملخصات: {errorMessage(failed.error)}</div>}

      {kpis.length > 0 && (
        <div className={cn("grid gap-2", kpis.length >= 4 ? "grid-cols-2 sm:grid-cols-4" : kpis.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <Link key={k.key} to={k.to} className={cn("flex min-w-0 flex-col items-center gap-1 rounded-xl border px-2 py-3 text-center shadow-[var(--shadow-card)] transition-transform active:scale-[0.98]", k.primary ? "navy-panel border-transparent" : "cream-card border-gold/40")}>
                <Icon className={cn("size-7", k.primary ? "text-sidebar-primary" : "text-accent-foreground")} />
                <span className={cn("text-xs font-semibold", k.primary ? "text-sidebar-primary" : "text-foreground")}>{k.label}</span>
                <span className="flex max-w-full items-baseline gap-1">
                  <span className="num font-display text-lg font-extrabold leading-tight sm:text-xl">{k.value}</span>
                  {k.unit && <span className={cn("text-[10px]", k.primary ? "text-sidebar-muted" : "text-muted-foreground")}>{k.unit}</span>}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      {(seeSales || seePurchases || seeFinance) && (
        <div className="grid gap-3 md:grid-cols-2">
          {(seePurchases || seeFinance || seeSales) && (
            <section aria-labelledby="fin-title" className="rounded-2xl border bg-card p-4 shadow-[var(--shadow-card)]">
              <h2 id="fin-title" className="mb-3 flex items-center gap-2 font-display text-base font-extrabold"><Scale className="size-5 text-accent-foreground" /> ملخص الوضع المالي</h2>
              <div className="space-y-2">
                {seeSales && <FinRow label="إجمالي المبيعات" value={show(money(periodSalesTotal))} icon={<ArrowUp className="size-4 text-success" />} />}
                {seePurchases && <FinRow label="إجمالي المشتريات" value={show(money(periodPurchases))} icon={<ArrowDown className="size-4 text-destructive" />} />}
                {seeFinance && <FinRow label="إجمالي المصروفات" value={show(money(periodExpenses))} icon={<Layers className="size-4 text-accent-foreground" />} />}
                {seeProfit && (
                  <Link to="/reports/financial" className="cream-card flex items-center justify-between gap-2 rounded-xl border border-gold/50 px-3 py-3 shadow-[var(--shadow-card)]">
                    <span className="min-w-0">
                      <span className="block text-sm font-extrabold">صافي الربح</span>
                      <span className="block text-[11px] text-muted-foreground">تقديري بعد تكلفة البضاعة والمصروفات والأجور</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={cn("num font-display text-lg font-extrabold", !initialLoading && !failed && profit.net < 0 && "text-destructive")}>{show(money(profit.net))}</span>
                      <Coins className="size-5 text-accent-foreground" />
                    </span>
                  </Link>
                )}
              </div>
            </section>
          )}
          {seeSales && (
            <section aria-labelledby="sales-title" className="rounded-2xl border bg-card p-4 shadow-[var(--shadow-card)]">
              <h2 id="sales-title" className="flex items-center gap-2 font-display text-base font-extrabold"><ChartColumn className="size-5 text-accent-foreground" /> مبيعات الفترة</h2>
              <div className="mt-2 flex flex-wrap items-baseline justify-center gap-1.5">
                <span className="num font-display text-2xl font-extrabold">{show(money(periodSalesTotal))}</span>
                <span className="text-xs text-muted-foreground">{settings.currency}</span>
              </div>
              <div className="mt-1 text-center text-xs text-muted-foreground">{qty(periodSales.length)} فاتورة في الفترة</div>
              {change !== null && !initialLoading && (
                <div className="mt-2 flex justify-center">
                  <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", change >= 0 ? "bg-success-soft text-success" : "bg-destructive-soft text-destructive")}>
                    {change >= 0 ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />}
                    هذا الشهر مقارنة بالسابق <span className="num">{`${change >= 0 ? "+" : ""}${Math.round(change)}%`}</span>
                  </span>
                </div>
              )}
              <div className="mt-3">{initialLoading ? <div role="status" className="h-52 py-20 text-center text-muted-foreground">جارٍ تحميل المبيعات…</div> : <MonthlySalesChart rows={months} currency={settings.currency} />}</div>
            </section>
          )}
        </div>
      )}

      {modules.length > 0 && (
        <nav aria-label="الأقسام" className="grid grid-cols-4 gap-2 sm:gap-3">
          {modules.map((m) => {
            const Icon = m.icon;
            return (
              <Link key={m.label} to={m.to} className="flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border bg-card px-1 py-3 text-center shadow-[var(--shadow-card)] transition-colors hover:border-gold active:scale-[0.98]">
                <Icon className="size-7 text-primary" strokeWidth={1.8} />
                <span className="truncate text-xs font-bold sm:text-sm">{m.label}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {(showAlerts || todayMoves.length > 0) && (
        <div className="grid gap-3 md:grid-cols-2">
          {todayMoves.length > 0 && (
            <section aria-labelledby="today-title" className="rounded-2xl border bg-card p-4 shadow-[var(--shadow-card)]">
              <h2 id="today-title" className="mb-2 flex items-center gap-2 font-display text-base font-extrabold"><Clock className="size-5 text-accent-foreground" /> حركات اليوم</h2>
              <ul className="divide-y">
                {todayMoves.map((m) => {
                  const Icon = m.icon;
                  return (
                    <li key={m.key} className="flex items-center gap-2.5 py-2.5 text-sm">
                      <Icon className="size-5 shrink-0 text-accent-foreground" />
                      <span className="flex-1 font-semibold">{m.label}</span>
                      <span className="num font-bold">{show(money(m.value))}</span>
                      {m.dir === "in" ? <ArrowUp className="size-4 text-success" aria-label="داخل" /> : <ArrowDown className="size-4 text-destructive" aria-label="خارج" />}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {showAlerts && (
            <section aria-labelledby="alerts-title" className="rounded-2xl border bg-card p-4 shadow-[var(--shadow-card)]">
              <h2 id="alerts-title" className="mb-2 flex items-center gap-2 font-display text-base font-extrabold"><AlertTriangle className="size-5 text-accent-foreground" /> تنبيهات مهمة</h2>
              {initialLoading ? <div role="status" className="py-6 text-center text-sm text-muted-foreground">جارٍ التحميل…</div> : alerts.length === 0 ? (
                <div className="rounded-xl bg-success-soft px-3 py-4 text-center text-sm font-semibold text-success">لا توجد تنبيهات — كل شيء على ما يرام</div>
              ) : (
                <ul className="space-y-2">
                  {alerts.map((a) => {
                    const Icon = a.icon;
                    return (
                      <li key={a.key}>
                        <Link to={a.to} className={cn("flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-bold", ALERT_TONE[a.tone])}>
                          <Icon className="size-5 shrink-0" />
                          <span className="flex-1 text-foreground">{a.text}</span>
                          <ArrowLeft className="size-4 shrink-0 opacity-60" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </div>
      )}

      {seeNet && <NetCard net={net} loading={initialLoading} failed={!!failed} />}

      {(seeSales || seePurchases || seeWorkers) && (
        <section aria-labelledby="owed-title">
          <h2 id="owed-title" className="mb-2 font-display text-base font-extrabold">الفلوس المتبقية</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {seeSales && <OwedCard title="عند العملاء" note="مبالغ لنا لم تُحصَّل" group={owedCustomers} tone="success" icon={Users} to={canSee("/reports/customers") ? "/reports/customers" : "/customers"} loading={initialLoading} unit="عميل" />}
            {seePurchases && <OwedCard title="للموردين" note="مبالغ علينا لم تُدفع" group={owedSuppliers} tone="danger" icon={Truck} to={canSee("/reports/suppliers") ? "/reports/suppliers" : "/suppliers"} loading={initialLoading} unit="مورد" />}
            {seeWorkers && <OwedCard title="للعمال" note="أجور مستحقة لم تُصرف" group={owedWorkers} tone="warning" icon={HandCoins} to={canSee("/reports/workers") ? "/reports/workers" : "/workers"} loading={initialLoading} unit="عامل" />}
          </div>
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        {seeSales && <Panel
          title="آخر فواتير البيع"
          className={seeFinance ? "xl:col-span-2" : "xl:col-span-3"}
          actions={<Link to="/sales/invoices" className="text-sm text-info hover:underline">عرض الكل</Link>}
        >
          <DataList
            loading={sales.isLoading}
            rows={periodSales.slice(0, 6)}
            empty="لم تُسجَّل أي فاتورة بعد"
            columns={[
              { key: "code", label: "الفاتورة", primary: true },
              { key: "customer_name", label: "العميل" },
              { key: "date", label: "التاريخ", type: "date", hideOnMobile: true },
              { key: "total", label: "الإجمالي", type: "money" },
              { key: "status", label: "الحالة", render: (r) => <Badge tone={SALE_STATUS_TONE[r.status]}>{SALE_STATUS_LABEL[r.status]}</Badge> },
            ]}
          />
        </Panel>}
        {seeFinance && <Panel title="الصناديق والحافظات" actions={<Link to="/accounts" className="text-sm text-info hover:underline">إدارة</Link>}>
          {accounts.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              لا توجد صناديق بعد.{" "}
              <Link to="/accounts" className="font-semibold text-info hover:underline">أضف أول صندوق</Link>
            </div>
          ) : (
            <div className="space-y-2">
              {accounts.filter((a) => a.active).map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-3 text-sm">
                  <span className="font-semibold">{a.name}</span>
                  <span className={`num font-bold ${toNum(a.balance) < 0 ? "text-destructive" : ""}`}>{money(a.balance)}</span>
                </div>
              ))}
            </div>
          )}
          {openOrders.length > 0 && (
            <div className="mt-4 border-t pt-3 text-sm">
              <div className="text-muted-foreground">طلبيات مفتوحة</div>
              <div className="num text-right font-display text-xl font-extrabold">{qty(openOrders.length)}</div>
            </div>
          )}
        </Panel>}
      </div>
      {seeProduction && <Panel title="متابعة الإنتاج" actions={canSee("/production/orders") ? <Link to="/production/orders" className="text-sm text-info hover:underline">عرض الكل</Link> : undefined}>
        <DataList loading={production.isLoading} rows={productionRows.slice(0, 6)} empty="لا توجد أوامر إنتاج في هذه الفترة" columns={[
          { key: "code", label: "الأمر", primary: true },
          { key: "product_id", label: "المنتج", ref: productNames },
          { key: "qty", label: "الكمية", type: "qty" },
          { key: "status", label: "الحالة", render: (r) => <Badge tone={PRODUCTION_STATUS_TONE[r.status]}>{PRODUCTION_STATUS_LABEL[r.status]}</Badge> },
          { key: "due_date", label: "موعد الإنجاز", type: "date" },
        ]} />
      </Panel>}
    </div>
  );
}

const ALERT_TONE = { danger: "bg-destructive-soft text-destructive", info: "bg-info-soft text-info", warning: "bg-warning-soft text-warning" } as const;

function FinRow({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2.5 text-sm">
      <span className="font-semibold">{label}</span>
      <span className="flex items-center gap-2"><span className="num font-display text-base font-extrabold">{value}</span>{icon}</span>
    </div>
  );
}

type CardTone = "success" | "danger" | "warning";
const TONE_TEXT: Record<CardTone, string> = { success: "text-success", danger: "text-destructive", warning: "text-warning" };
const TONE_ICON: Record<CardTone, string> = { success: "bg-success-soft text-success", danger: "bg-destructive-soft text-destructive", warning: "bg-warning-soft text-warning" };

function OwedCard({ title, note, group, tone, icon: Icon, to, loading, unit }: { title: string; note: string; group: OwedGroup; tone: CardTone; icon: LucideIcon; to: string; loading: boolean; unit: string }) {
  return (
    <Link to={to} className="group flex min-w-0 flex-col rounded-lg border bg-card p-3.5 shadow-[var(--shadow-card)] transition-colors hover:border-gold">
      <div className="flex items-center gap-2">
        <span className={`grid size-9 shrink-0 place-items-center rounded-md ${TONE_ICON[tone]}`}><Icon className="size-5" /></span>
        <div className="min-w-0">
          <div className="text-sm font-bold">{title}</div>
          <div className="text-xs text-muted-foreground">{note}</div>
        </div>
        <ArrowLeft className="mr-auto size-4 text-muted-foreground transition-transform group-hover:-translate-x-0.5" />
      </div>
      <div className={`num mt-3 text-right font-display text-2xl font-extrabold ${TONE_TEXT[tone]}`}>{loading ? "—" : money(group.total)}</div>
      <div className="text-xs text-muted-foreground">{loading ? "" : group.count === 0 ? "لا توجد مبالغ متبقية" : `${qty(group.count)} ${unit}`}</div>
      {!loading && group.top.length > 0 && (
        <ul className="mt-2 space-y-1 border-t pt-2 text-xs">
          {group.top.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2">
              <span className="truncate">{r.name}</span>
              <span className="num shrink-0 font-semibold">{money(r.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </Link>
  );
}

function NetCard({ net, loading, failed }: { net: NetPosition; loading: boolean; failed: boolean }) {
  const show = (v: number) => (loading || failed ? "—" : money(v));
  const assets = [
    { label: "النقدية في الصناديق والحافظات", value: net.cash },
    { label: "مخزون المواد الخام (بالتكلفة)", value: net.materials },
    { label: "المنتجات الجاهزة (بتكلفة التصنيع)", value: net.products },
    { label: "ديون لنا عند العملاء", value: net.receivables },
    ...(net.advancesPaid > 0 ? [{ label: "سلف ومقدمات مدفوعة للموردين والعمال", value: net.advancesPaid }] : []),
  ];
  const liabilities = [
    { label: "ديون علينا للموردين", value: net.suppliers },
    { label: "أجور مستحقة للعمال", value: net.workers },
    ...(net.advancesReceived > 0 ? [{ label: "عرابين ومقدمات من العملاء", value: net.advancesReceived }] : []),
  ];
  const positive = net.net >= 0;
  return (
    <section aria-labelledby="net-title" className="mb-5 rounded-lg border border-gold/50 bg-card p-4 shadow-[var(--shadow-card)]">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-md bg-gold-soft text-accent-foreground"><Scale className="size-5" /></span>
        <div className="min-w-0">
          <h2 id="net-title" className="font-display text-base font-extrabold">صافي وضع المحل</h2>
          <p className="text-xs text-muted-foreground">ما يملكه المحل ناقص ما عليه · الرصيد الحالي لكل الفترات</p>
        </div>
      </div>
      <div className={`num mt-3 text-right font-display text-3xl font-extrabold ${loading || failed ? "text-muted-foreground" : positive ? "text-success" : "text-destructive"}`}>{show(net.net)}</div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <NetList title="ما يملكه المحل" total={show(net.assets)} rows={assets} show={show} tone="text-success" />
        <NetList title="ما على المحل" total={show(net.liabilities)} rows={liabilities} show={show} tone="text-destructive" sign="−" />
      </div>
      {!loading && !failed && net.productsWithoutCost > 0 && (
        <Link to="/production/costing" className="mt-3 flex items-center gap-2 rounded-md bg-warning-soft p-2 text-xs text-warning">
          <AlertTriangle className="size-4 shrink-0" /> {qty(net.productsWithoutCost)} منتج في المخزون بدون تكلفة محسوبة، لذلك حُسبت قيمته صفراً. أكمل مكوناته وتكلفته.
          <ArrowLeft className="mr-auto size-4 shrink-0" />
        </Link>
      )}
    </section>
  );
}

function NetList({ title, total, rows, show, tone, sign = "+" }: { title: string; total: string; rows: { label: string; value: number }[]; show: (v: number) => string; tone: string; sign?: string }) {
  return (
    <div className="rounded-md border p-3">
      <div className="flex items-center justify-between gap-2 border-b pb-2 text-sm font-bold">
        <span>{sign} {title}</span>
        <span className={`num ${tone}`}>{total}</span>
      </div>
      <ul className="mt-2 space-y-1.5 text-xs">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">{r.label}</span>
            <span className="num shrink-0 font-semibold">{show(r.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
