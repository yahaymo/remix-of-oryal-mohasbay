import { describe, expect, it } from "vitest";
import { fieldErrors } from "./validation";

const fields = [
  { name: "name", label: "الاسم", required: true },
  { name: "price", label: "السعر", type: "number", min: 0 },
  { name: "phone", label: "الهاتف", type: "tel" },
  { name: "hidden", label: "مخفي", required: true, show: () => false },
];

describe("form field errors", () => {
  it("marks an empty required field", () => {
    expect(fieldErrors(fields, { name: "  " }).name).toBe("الحقل «الاسم» مطلوب");
  });
  it("marks a negative number below the minimum", () => {
    expect(fieldErrors(fields, { name: "x", price: "-5" }).price).toBe("قيمة «السعر» يجب ألا تقل عن 0");
  });
  it("marks a phone number with letters", () => {
    expect(fieldErrors(fields, { name: "x", phone: "abc" }).phone).toBe("رقم «الهاتف» غير صحيح");
  });
  it("ignores hidden fields and returns nothing for valid input", () => {
    expect(fieldErrors(fields, { name: "أحمد", price: "10", phone: "777 123 456" })).toEqual({});
  });
});
