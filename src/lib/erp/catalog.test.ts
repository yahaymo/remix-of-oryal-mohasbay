import { describe, expect, it } from "vitest";
import { rankSales } from "./catalog";
import { packBreakdown, toPurchaseUnits, unitChoices } from "./packs";
import { presenceLabel } from "./presence";

describe("product classification", () => {
  it("ranks best-selling colors by quantity", () => {
    const products = new Map([
      ["a", { id: "a", name: "A", color: "أبيض", category_id: "c" }],
      ["b", { id: "b", name: "B", color: "بني", category_id: "c" }],
      ["c", { id: "c", name: "C", color: "أبيض", category_id: "c" }],
    ]);
    const lines = [
      { product_id: "a", qty: 2, line_total: 200, invoice_id: "1" },
      { product_id: "b", qty: 3, line_total: 600, invoice_id: "2" },
      { product_id: "c", qty: 2, line_total: 150, invoice_id: "2" },
    ];
    const r = rankSales(lines, products, "color");
    expect(r.map((x) => [x.label, x.qty, x.total, x.invoices])).toEqual([["أبيض", 4, 350, 2], ["بني", 3, 600, 1]]);
  });
});

describe("material packaging", () => {
  it("locks bought by packet convert to cartons of 20 packets × 12", () => {
    const m = { conversion_factor: 240, packs: [{ name: "باكت", factor: 12 }] };
    const units = unitChoices(m, "كرتون", "حبة");
    expect(units.map((u) => [u.label, u.factor])).toEqual([["كرتون", 240], ["باكت", 12], ["حبة", 1]]);
    // 5 packets at 1,000 each = 0.25 carton at 20,000; total stays 5,000
    const r = toPurchaseUnits(5, 1000, 12, 240);
    expect(r.qty).toBeCloseTo(0.25);
    expect(r.qty * r.price).toBeCloseTo(5000);
  });
  it("shows stock as cartons, packets and pieces", () => {
    const units = unitChoices({ conversion_factor: 240, packs: [{ name: "باكت", factor: 12 }] }, "كرتون", "حبة");
    expect(packBreakdown(521, units, "حبة")).toBe("2 كرتون + 3 باكت + 5 حبة");
    expect(packBreakdown(0, units, "حبة")).toBe("0 حبة");
  });
});

describe("user presence", () => {
  it("is online within 3 minutes, then shows last seen", () => {
    const now = new Date("2026-11-19T10:00:00Z");
    expect(presenceLabel("2026-11-19T09:58:30Z", now)).toEqual({ online: true, label: "متصل الآن" });
    expect(presenceLabel("2026-11-19T09:40:00Z", now).label).toBe("آخر ظهور قبل 20 دقيقة");
    expect(presenceLabel(null, now).online).toBe(false);
  });
});
