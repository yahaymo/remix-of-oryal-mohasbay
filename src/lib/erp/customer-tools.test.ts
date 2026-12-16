import { describe, expect, it } from "vitest";
import { dueBucket, estimateTotal, measureTotal, whatsappUrl } from "./customer-tools";

describe("quick estimates", () => {
  const line = { id: "1", description: "دولاب", basis: "area" as const, width: 2, height: 3, quantity: 2, rate: 100 };
  it("calculates area times quantity and entered price", () => expect(measureTotal(line)).toBe(1200));
  it("supports linear metres without height", () => expect(measureTotal({ ...line, basis: "length" })).toBe(400));
  it("supports a per-piece price", () => expect(measureTotal({ ...line, basis: "unit" })).toBe(200));
  it("adds extras and subtracts discount", () => expect(estimateTotal([line], 50, 20).total).toBe(1230));
  it("rejects a discount larger than total", () => expect(() => estimateTotal([line], 0, 1201)).toThrow());
  it("rejects negative measurements", () => expect(() => measureTotal({ ...line, width: -1 })).toThrow());
});
describe("appointments and manual WhatsApp", () => {
  it("distinguishes overdue, today and next seven days", () => {
    expect(dueBucket("2026-11-12", "2026-11-13")).toBe("late");
    expect(dueBucket("2026-11-13", "2026-11-13")).toBe("today");
    expect(dueBucket("2026-11-20", "2026-11-13")).toBe("week");
    expect(dueBucket("2026-11-21", "2026-11-13")).toBe("later");
    expect(dueBucket(null, "2026-11-13")).toBe("undated");
  });
  it("opens an encoded draft for a local mobile number", () => expect(whatsappUrl("٧٧٠١٢٣٤٥٦", "موعد اليوم")).toBe(`https://wa.me/967770123456?text=${encodeURIComponent("موعد اليوم")}`));
  it("retains an explicit international number", () => expect(whatsappUrl("+966 50 123 4567", "test")).toContain("wa.me/966501234567"));
  it("does not open WhatsApp for missing numbers", () => expect(whatsappUrl("", "test")).toBeNull());
});