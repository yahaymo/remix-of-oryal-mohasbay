type Row = Record<string, any>;

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export interface OwedGroup {
  total: number;
  count: number;
  top: { id: string; name: string; amount: number }[];
}

/** Sums only positive balances (money still outstanding), largest first. */
export function owed(rows: Row[], topN = 3): OwedGroup {
  const list = rows
    .filter((r) => r.active !== false && num(r.balance) > 0)
    .sort((a, b) => num(b.balance) - num(a.balance));
  return {
    total: list.reduce((s, r) => s + num(r.balance), 0),
    count: list.length,
    top: list.slice(0, topN).map((r) => ({ id: String(r.id), name: String(r.name ?? ""), amount: num(r.balance) })),
  };
}

export interface StockSummary {
  materialsOut: Row[];
  materialsLow: Row[];
  productsOut: Row[];
}

/**
 * materialsOut: active materials with stock ≤ 0.
 * materialsLow: active materials above 0 but at/below their minimum.
 * productsOut: active ready products with total stock ≤ 0.
 */
export function stockSummary(materials: Row[], products: Row[]): StockSummary {
  const activeMats = materials.filter((m) => m.active !== false);
  return {
    materialsOut: activeMats.filter((m) => num(m.stock) <= 0),
    materialsLow: activeMats.filter((m) => num(m.stock) > 0 && num(m.min_qty) > 0 && num(m.stock) <= num(m.min_qty)),
    productsOut: products.filter((p) => p.active !== false && num(p.stock) <= 0),
  };
}

export interface NetPosition {
  cash: number;
  materials: number;
  products: number;
  receivables: number;
  /** Advances we paid: suppliers or workers with negative balances (they owe us). */
  advancesPaid: number;
  suppliers: number;
  workers: number;
  /** Advances received: customers with negative balances (we owe them). */
  advancesReceived: number;
  assets: number;
  liabilities: number;
  net: number;
  /** Products in stock whose unit cost is not set (counted at 0). */
  productsWithoutCost: number;
}

/**
 * Shop net position at cost:
 * (cash + materials stock + finished products stock at unit cost + money owed to us)
 * − (money owed to suppliers + to workers + customer prepayments).
 * Inactive customers/suppliers/workers/materials/products are ignored, like the "money owed" cards.
 */
export function netPosition(input: {
  accounts: Row[];
  materials: Row[];
  products: Row[];
  costs: Row[];
  customers: Row[];
  suppliers: Row[];
  workers: Row[];
}): NetPosition {
  const active = (rows: Row[]) => rows.filter((r) => r.active !== false);
  const pos = (rows: Row[]) => active(rows).reduce((s, r) => s + Math.max(num(r.balance), 0), 0);
  const neg = (rows: Row[]) => active(rows).reduce((s, r) => s + Math.max(-num(r.balance), 0), 0);
  const unitCost = new Map(input.costs.map((c) => [String(c.id), num(c.unit_cost)]));

  const cash = input.accounts.reduce((s, a) => s + num(a.balance), 0);
  const materials = active(input.materials).reduce((s, m) => {
    const stock = num(m.stock);
    if (stock <= 0) return s;
    const value = m.stock_value !== undefined && m.stock_value !== null ? num(m.stock_value) : stock * num(m.unit_cost);
    return s + Math.max(value, 0);
  }, 0);
  let productsWithoutCost = 0;
  const products = active(input.products).reduce((s, p) => {
    const stock = num(p.stock);
    if (stock <= 0) return s;
    const cost = unitCost.get(String(p.id)) ?? 0;
    if (cost <= 0) productsWithoutCost += 1;
    return s + stock * Math.max(cost, 0);
  }, 0);
  const receivables = pos(input.customers);
  const advancesPaid = neg(input.suppliers) + neg(input.workers);
  const suppliers = pos(input.suppliers);
  const workers = pos(input.workers);
  const advancesReceived = neg(input.customers);
  const assets = cash + materials + products + receivables + advancesPaid;
  const liabilities = suppliers + workers + advancesReceived;
  return { cash, materials, products, receivables, advancesPaid, suppliers, workers, advancesReceived, assets, liabilities, net: assets - liabilities, productsWithoutCost };
}

const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

export interface MonthTotal {
  /** YYYY-MM */
  key: string;
  label: string;
  total: number;
}

/** Totals per calendar month for the `months` months ending with the month of `ref` (oldest first). */
export function monthlyTotals(rows: Row[], pickDate: (r: Row) => unknown, pickValue: (r: Row) => unknown, months: number, ref: string): MonthTotal[] {
  const [y, m] = ref.slice(0, 7).split("-").map(Number);
  const list: MonthTotal[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y ?? 2000, (m ?? 1) - 1 - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    list.push({ key, label: AR_MONTHS[d.getUTCMonth()] ?? key, total: 0 });
  }
  const index = new Map(list.map((x, i) => [x.key, i]));
  for (const r of rows) {
    const i = index.get(String(pickDate(r) ?? "").slice(0, 7));
    if (i !== undefined) list[i]!.total += num(pickValue(r));
  }
  return list;
}

/** Percent change from previous to current; null when there is no previous figure to compare with. */
export function changePct(current: number, previous: number): number | null {
  if (!previous) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export interface ProfitSummary {
  revenue: number;
  cogs: number;
  gross: number;
  expenses: number;
  wages: number;
  net: number;
}

/**
 * Estimated profit for a date range (same formula as the comprehensive financial report):
 * (non-cancelled sales − sales returns) − product cost of sold lines − expenses − weekly worker wages.
 */
export function periodProfit(
  input: { sales: Row[]; salesLines: Row[]; costs: Row[]; returns: Row[]; expenses: Row[]; weeks: Row[]; weekLines: Row[] },
  isIn: (date: unknown) => boolean,
): ProfitSummary {
  const total = <T extends Row>(rows: T[], pick: (r: T) => unknown) => rows.reduce((s, r) => s + num(pick(r)), 0);
  const activeSales = input.sales.filter((s) => s.status !== "cancelled" && isIn(s.date));
  const salesIds = new Set(activeSales.map((s) => s.id));
  const costMap = new Map(input.costs.map((c) => [c.id, num(c.unit_cost)]));
  const revenue = total(activeSales, (s) => s.total) - total(input.returns.filter((x) => isIn(x.date)), (x) => x.amount);
  const cogs = total(input.salesLines.filter((l) => salesIds.has(l.invoice_id)), (l) => num(l.qty) * (costMap.get(l.product_id) ?? 0));
  const expenses = total(input.expenses.filter((e) => isIn(e.date)), (e) => e.amount);
  const weekIds = new Set(input.weeks.filter((w) => isIn(w.week_end)).map((w) => w.id));
  const wages = total(input.weekLines.filter((l) => weekIds.has(l.week_id)), (l) => l.wage);
  const gross = revenue - cogs;
  return { revenue, cogs, gross, expenses, wages, net: gross - expenses - wages };
}
