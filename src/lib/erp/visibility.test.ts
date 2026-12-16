import { describe, expect, it } from "vitest";
import { canRead, canSeePage } from "./permissions";

describe("role visibility (mirror of database read rules)", () => {
  it("sales sees only invoices, customers, receipts and orders", () => {
    for (const p of ["/sales/invoices", "/customers", "/customer-receipts", "/sales/orders", "/dashboard"]) {
      expect(canSeePage(["sales"], p)).toBe(true);
    }
    for (const p of ["/expenses", "/accounts", "/reports/sales", "/inventory", "/purchases/invoices", "/workers", "/users", "/products"]) {
      expect(canSeePage(["sales"], p)).toBe(false);
    }
  });
  it("sales cannot read finance, purchases, production or workers data", () => {
    expect(canRead(["sales"], "sales")).toBe(true);
    for (const m of ["finance", "purchases", "production", "workers", "admin"] as const) {
      expect(canRead(["sales"], m)).toBe(false);
    }
  });
  it("purchases role sees only the purchases section", () => {
    expect(canSeePage(["purchases"], "/purchases/invoices")).toBe(true);
    expect(canSeePage(["purchases"], "/materials")).toBe(true);
    expect(canSeePage(["purchases"], "/sales/invoices")).toBe(false);
    expect(canSeePage(["purchases"], "/expenses")).toBe(false);
  });
  it("storekeeper sees production and materials but not sales or finance", () => {
    expect(canSeePage(["storekeeper"], "/production/orders")).toBe(true);
    expect(canSeePage(["storekeeper"], "/materials")).toBe(true);
    expect(canSeePage(["storekeeper"], "/sales/invoices")).toBe(false);
    expect(canSeePage(["storekeeper"], "/accounts")).toBe(false);
  });
  it("accountant does not open production work pages or admin pages", () => {
    expect(canSeePage(["accountant"], "/reports/financial")).toBe(false);
    expect(canSeePage(["accountant"], "/production/orders")).toBe(false);
    expect(canSeePage(["accountant"], "/users")).toBe(false);
  });
  it("only admin and manager open user management", () => {
    expect(canSeePage(["admin"], "/users")).toBe(true);
    expect(canSeePage(["manager"], "/settings")).toBe(true);
    expect(canSeePage(["viewer"], "/users")).toBe(false);
  });
  it("users without a role see nothing", () => {
    expect(canSeePage([], "/dashboard")).toBe(false);
  });
});

describe("profit report and accounts are management-only", () => {
  it("only admin/manager see the financial report", () => {
    expect(canSeePage(["admin"], "/reports/financial")).toBe(true);
    expect(canSeePage(["manager"], "/reports/financial")).toBe(true);
    for (const r of ["accountant", "sales", "purchases", "storekeeper", "viewer"] as const) expect(canSeePage([r], "/reports/financial")).toBe(false);
  });
});

describe("piece work and outside loans pages", () => {
  it("accountant sees piece jobs and loans; sales does not see loans", () => {
    expect(canSeePage(["accountant"], "/workers/piece-jobs")).toBe(true);
    expect(canSeePage(["accountant"], "/loans")).toBe(true);
    expect(canSeePage(["sales"], "/loans")).toBe(false);
  });
});
