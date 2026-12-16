import { describe, expect, it } from "vitest";
import { dataFailure } from "./load-status";

describe("unavailable accounting data", () => {
  it("distinguishes missing views and functions from valid empty results", () => {
    expect(dataFailure(null)).toBe(null);
    for (const code of ["PGRST205", "PGRST202", "42P01", "42883"]) {
      expect(dataFailure({ code })).toBe("missing");
    }
  });
  it("keeps network and access failures visible rather than treating them as empty data", () => {
    expect(dataFailure({ code: "42501" })).toBe("other");
    expect(dataFailure(new Error("Failed to fetch"))).toBe("other");
  });
});