import { describe, expect, it } from "vitest";
import { MATERIAL_COLUMNS, PRODUCT_COLUMNS, planMaterials, planProducts, readTable } from "./import";

describe("catalog import validation", () => {
  it("rejects absent name columns", () => {
    expect(readTable([["السعر"], [20]], PRODUCT_COLUMNS, ["name"])).toBeNull();
  });
  it("blocks duplicate material names including Arabic spelling variants", () => {
    const table = readTable([["اسم المادة", "التصنيف", "وحدة الشراء"], ["أقفال", "قطع", "حبة"], ["اقفال", "قطع", "حبة"]], MATERIAL_COLUMNS, ["name"]);
    if (!table) throw new Error("missing table");
    const plan = planMaterials(table, { materials: [], categories: [{ id: "c", name: "قطع" }], units: [{ id: "u", name: "حبة" }] });
    expect(plan.rows[1]?.action).toBe("error");
  });
  it("blocks existing names unless an explicit record code requests an update", () => {
    const table = readTable([["اسم المنتج"], ["دولاب"]], PRODUCT_COLUMNS, ["name"]);
    const plan = planProducts(table, null, { products: [{ id: "p", name: "دولاب", code: "PR-1" }], categories: [], branches: [], materials: [], bomLines: [] });
    expect(plan.rows[0]?.action).toBe("error");
  });
  it("rejects negative costs", () => {
    const table = readTable([["اسم المنتج", "سعر البيع"], ["دولاب", -5]], PRODUCT_COLUMNS, ["name"]);
    expect(planProducts(table, null, { products: [], categories: [], branches: [], materials: [], bomLines: [] }).rows[0]?.action).toBe("error");
  });
});