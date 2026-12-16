import { describe, expect, it } from "vitest";
import { toCsv } from "./format";

const body = (csv: string) => csv.replace(/^\uFEFF/, "").split("\n")[1];

describe("CSV export safety", () => {
  it("neutralizes text that would run as a spreadsheet formula", () => {
    expect(body(toCsv(["a", "b", "c"], [["=HYPERLINK(1)", "@cmd", "+1+2"]]))).toBe("'=HYPERLINK(1),'@cmd,'+1+2");
  });

  it("keeps negative numbers numeric", () => {
    expect(body(toCsv(["a", "b"], [[-500, "-1500.5"]]))).toBe("-500,-1500.5");
  });
});
