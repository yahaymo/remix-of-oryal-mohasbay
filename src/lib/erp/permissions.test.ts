import { describe, expect, it } from "vitest";
import { canDelete, canSeeNotifications, canSeePage, canWrite, canSeeSensitiveDashboard } from "./permissions";
import { periodRange } from "./format";

describe("role permissions (mirror of database rules)", () => {
  it("only admin, general manager and accountant get the notifications bell", () => {
    for (const role of ["admin", "manager", "accountant"] as const) expect(canSeeNotifications([role])).toBe(true);
    for (const role of ["sales", "purchases", "storekeeper", "viewer"] as const) expect(canSeeNotifications([role])).toBe(false);
  });
  it("storekeeper can open the general material issues page, sales cannot", () => {
    expect(canSeePage(["storekeeper"], "/materials/issues")).toBe(true);
    expect(canSeePage(["sales"], "/materials/issues")).toBe(false);
  });
  it("only administrator and general manager see sensitive homepage figures", () => {
    expect(canSeeSensitiveDashboard(["admin"])).toBe(true);
    expect(canSeeSensitiveDashboard(["manager"])).toBe(true);
    for (const role of ["accountant", "sales", "purchases", "storekeeper", "viewer"] as const) expect(canSeeSensitiveDashboard([role])).toBe(false);
    expect(canSeeSensitiveDashboard([])).toBe(false);
  });
  it("admin and manager can write every module", () => {
    for (const m of ["admin", "sales", "purchases", "finance", "production", "workers"] as const) {
      expect(canWrite(["admin"], m)).toBe(true);
      expect(canWrite(["manager"], m)).toBe(true);
    }
  });
  it("accountant writes sales, purchases, finance, workers but not production or admin", () => {
    expect(canWrite(["accountant"], "finance")).toBe(true);
    expect(canWrite(["accountant"], "workers")).toBe(true);
    expect(canWrite(["accountant"], "production")).toBe(false);
    expect(canWrite(["accountant"], "admin")).toBe(false);
  });
  it("sales role writes only sales", () => {
    expect(canWrite(["sales"], "sales")).toBe(true);
    expect(canWrite(["sales"], "finance")).toBe(false);
  });
  it("storekeeper writes production and purchases", () => {
    expect(canWrite(["storekeeper"], "production")).toBe(true);
    expect(canWrite(["storekeeper"], "purchases")).toBe(true);
    expect(canWrite(["storekeeper"], "sales")).toBe(false);
  });
  it("viewer cannot write anything", () => {
    expect(canWrite(["viewer"], "sales")).toBe(false);
  });
  it("only admin and manager can delete", () => {
    expect(canDelete(["admin"])).toBe(true);
    expect(canDelete(["manager"])).toBe(true);
    expect(canDelete(["accountant", "sales"])).toBe(false);
  });
});

describe("quick sale screen access", () => {
  it("customer tools share sales screen permissions without opening production access", () => {
    for (const path of ["/sales/radar", "/sales/appointments", "/sales/estimator"]) {
      expect(canSeePage(["sales"], path)).toBe(true);
      expect(canSeePage(["accountant"], path)).toBe(true);
      expect(canSeePage(["purchases"], path)).toBe(false);
      expect(canSeePage(["storekeeper"], path)).toBe(false);
    }
  });
  it("sales, accountant and admin roles can open quick sale", () => {
    expect(canSeePage(["sales"], "/sales/quick")).toBe(true);
    expect(canSeePage(["accountant"], "/sales/quick")).toBe(true);
    expect(canSeePage(["admin"], "/sales/quick")).toBe(true);
  });
  it("storekeeper and purchases roles cannot open quick sale", () => {
    expect(canSeePage(["storekeeper"], "/sales/quick")).toBe(false);
    expect(canSeePage(["purchases"], "/sales/quick")).toBe(false);
  });
});

describe("report periods", () => {
  it("week starts on Saturday", () => {
    // 2026-10-27 is a Tuesday -> week is Sat 24 to Fri 30
    expect(periodRange("week", "2026-10-27")).toEqual(["2026-10-24", "2026-10-30"]);
  });
  it("month covers the whole month", () => {
    expect(periodRange("month", "2026-10-27")).toEqual(["2026-10-01", "2026-10-31"]);
  });
});
