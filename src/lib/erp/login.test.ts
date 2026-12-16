import { describe, expect, it } from "vitest";
import { emailToLogin, isValidUsername, loginToEmail } from "./login";
import { nextOrderStage } from "./stages";

describe("staff login", () => {
  it("maps a plain username to an internal email", () => expect(loginToEmail(" Ahmed ")).toBe("ahmed@staff.local"));
  it("keeps real emails", () => expect(loginToEmail("a@b.com")).toBe("a@b.com"));
  it("shows the username back", () => expect(emailToLogin("ahmed@staff.local")).toBe("ahmed"));
  it("rejects too-short usernames", () => expect(isValidUsername("ab")).toBe(false));
  it("accepts phone numbers as usernames", () => expect(isValidUsername("777123456")).toBe(true));
});

describe("production stages", () => {
  it("carpentry runs cutting, assembly, sanding", () => expect([null, "نجارة وتقطيع", "تجميع"].map((s) => nextOrderStage(s, "carpentry", "direct", "finished"))).toEqual(["نجارة وتقطيع", "تجميع", "صنفرة"]));
  it("sanding is the last carpentry stage", () => expect(nextOrderStage("صنفرة", "carpentry", "direct", "finished")).toBeNull());
  it("painting runs prep, paint, final finish", () => expect([null, "تجهيز وأساس", "دهان وتلوين", "تشطيب نهائي"].map((s) => nextOrderStage(s, "painting", "direct", "finished"))).toEqual(["تجهيز وأساس", "دهان وتلوين", "تشطيب نهائي", null]));
  it("semi-finished parts finish after cutting", () => expect(nextOrderStage("نجارة وتقطيع", "carpentry", "direct", "semi")).toBeNull());
  it("assembly orders start at assembly", () => expect(nextOrderStage(null, "carpentry", "assembly", "finished")).toBe("تجميع"));
});
