import { describe, expect, it } from "vitest";
import { displayPage, sortDisplayRows } from "./list-display";

describe("list display", () => {
  it("keeps all records reachable across pages", () => {
    const rows = Array.from({ length: 43 }, (_, id) => ({ id }));
    expect(displayPage(rows, 0).rows.length).toBe(20);
    expect(displayPage(rows, 1).rows[0]?.id).toBe(20);
    expect(displayPage(rows, 2).rows.map((r) => r.id)).toEqual([40, 41, 42]);
    expect(displayPage(rows.slice(0, 2), 2).current).toBe(0);
  });
  it("sorts numeric strings without changing the source rows", () => {
    const rows = [{ total: "120" }, { total: "9" }, { total: "45" }];
    expect(sortDisplayRows(rows, "total", true, true).map((r) => r.total)).toEqual(["9", "45", "120"]);
    expect(rows[0]?.total).toBe("120");
  });
});