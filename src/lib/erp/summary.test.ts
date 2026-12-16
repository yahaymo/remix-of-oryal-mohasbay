import { describe, expect, it } from "vitest";
import { changePct, monthlyTotals, netPosition, owed, periodProfit, stockSummary } from "./summary";
import { money } from "./format";

describe("home summary", () => {
  it("counts only money still owed (positive balances) and ignores inactive", () => {
    const g = owed([
      { id: "1", name: "أ", balance: 500 },
      { id: "2", name: "ب", balance: -200 },
      { id: "3", name: "ج", balance: 0 },
      { id: "4", name: "د", balance: 1500 },
      { id: "5", name: "هـ", balance: 900, active: false },
    ]);
    expect(g.total).toBe(2000);
    expect(g.count).toBe(2);
    expect(g.top[0]?.name).toBe("د");
  });

  it("splits depleted materials from low ones and lists out-of-stock products", () => {
    const s = stockSummary(
      [
        { id: "a", stock: 0, min_qty: 5 },
        { id: "b", stock: 3, min_qty: 5 },
        { id: "c", stock: 10, min_qty: 5 },
        { id: "d", stock: -1, min_qty: 0 },
      ],
      [
        { id: "p1", stock: 0 },
        { id: "p2", stock: 4 },
        { id: "p3", stock: 0, active: false },
      ],
    );
    expect(s.materialsOut.map((m) => m.id)).toEqual(["a", "d"]);
    expect(s.materialsLow.map((m) => m.id)).toEqual(["b"]);
    expect(s.productsOut.map((p) => p.id)).toEqual(["p1"]);
  });
});

describe("shop net position", () => {
  it("adds cash, stock at cost and money owed to us, then subtracts what we owe", () => {
    const r = netPosition({
      accounts: [{ balance: 10000 }, { balance: 5000 }],
      materials: [{ id: "m1", stock: 10, stock_value: 2000 }, { id: "m2", stock: 0, stock_value: 0 }, { id: "m3", stock: 5, stock_value: 999, active: false }],
      products: [{ id: "p1", stock: 2 }, { id: "p2", stock: 1 }, { id: "p3", stock: 0 }],
      costs: [{ id: "p1", unit_cost: 3000 }, { id: "p3", unit_cost: 100 }],
      customers: [{ balance: 4000 }, { balance: -500 }],
      suppliers: [{ balance: 7000 }, { balance: -1000 }],
      workers: [{ balance: 2500 }, { balance: -300 }],
    });
    expect(r.cash).toBe(15000);
    expect(r.materials).toBe(2000);
    expect(r.products).toBe(6000);
    expect(r.productsWithoutCost).toBe(1);
    expect(r.receivables).toBe(4000);
    expect(r.advancesPaid).toBe(1300);
    expect(r.suppliers).toBe(7000);
    expect(r.workers).toBe(2500);
    expect(r.advancesReceived).toBe(500);
    expect(r.assets).toBe(28300);
    expect(r.liabilities).toBe(10000);
    expect(r.net).toBe(18300);
  });
});

describe("money display", () => {
  it("shows whole riyals without decimals", () => {
    expect(money(36693.33)).toBe("36,693");
    expect(money(833.5)).toBe("834");
    expect(money(-0.2)).toBe("0");
    expect(money(100)).toBe("100");
  });
});

describe("dashboard monthly sales and profit", () => {
  it("buckets totals into the last N calendar months, oldest first, with Arabic labels", () => {
    const rows = [
      { date: "2026-11-03", total: 1000 },
      { date: "2026-11-20", total: 500 },
      { date: "2026-10-31", total: 300 },
      { date: "2026-06-01", total: 999 },
      { date: "2025-11-10", total: 777 },
    ];
    const m = monthlyTotals(rows, (r) => r.date, (r) => r.total, 5, "2026-11-17");
    expect(m.map((x) => x.key)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]);
    expect(m.map((x) => x.total)).toEqual([0, 0, 0, 300, 1500]);
    expect(m[4]?.label).toBe("نوفمبر");
    expect(monthlyTotals([], () => "", () => 0, 3, "2026-01-05").map((x) => x.key)).toEqual(["2025-11", "2025-12", "2026-01"]);
  });

  it("reports percent change and refuses to compare against zero", () => {
    expect(changePct(118, 100)).toBeCloseTo(18);
    expect(changePct(50, 100)).toBeCloseTo(-50);
    expect(changePct(500, 0)).toBeNull();
  });

  it("profit = sales after returns − cost of sold items − expenses − wages, ignoring cancelled and out-of-range", () => {
    const isIn = (d: unknown) => String(d) >= "2026-11-01" && String(d) <= "2026-11-30";
    const p = periodProfit(
      {
        sales: [
          { id: "s1", date: "2026-11-05", total: 4000, status: "delivered" },
          { id: "s2", date: "2026-11-06", total: 9000, status: "cancelled" },
          { id: "s3", date: "2026-10-30", total: 7000, status: "delivered" },
        ],
        salesLines: [
          { invoice_id: "s1", product_id: "p1", qty: 2 },
          { invoice_id: "s2", product_id: "p1", qty: 5 },
        ],
        costs: [{ id: "p1", unit_cost: 1000 }],
        returns: [{ date: "2026-11-10", amount: 500 }],
        expenses: [{ date: "2026-11-11", amount: 300 }, { date: "2026-10-11", amount: 999 }],
        weeks: [{ id: "w1", week_end: "2026-11-14" }],
        weekLines: [{ week_id: "w1", wage: 200 }],
      },
      isIn,
    );
    expect(p.revenue).toBe(3500);
    expect(p.cogs).toBe(2000);
    expect(p.net).toBe(1000);
  });
});
