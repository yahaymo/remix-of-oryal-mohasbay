import { describe, expect, it } from "vitest";
import { addOne, cartTotals, checkoutErrors, setQty } from "./pos";

const chair = { id: "p1", name: "كرسي", price: 100 };
const base = { needBranch: true, branch: "b1", discount: 0, subtotal: 200, paid: 200, net: 200, account: "a1", namedCustomer: false };

describe("quick sale cart", () => {
  it("cannot add more than the stock available in the branch", () => {
    const one = addOne([], chair, 1);
    expect(one.cart[0]?.qty).toBe(1);
    const two = addOne(one.cart, chair, 1);
    expect(two.error).toBe("لا يتوفر من «كرسي» إلا 1");
    expect(two.cart[0]?.qty).toBe(1);
  });
  it("blocks an out-of-stock product", () => {
    expect(addOne([], chair, 0).error).toBe("«كرسي» نافد في هذا الفرع");
  });
  it("setting quantity to zero removes the line", () => {
    expect(setQty([{ product_id: "p1", name: "كرسي", price: 100, qty: 2 }], "p1", 0, 5).cart).toEqual([]);
  });
  it("paid defaults to the full net amount after discount", () => {
    expect(cartTotals([{ product_id: "p1", name: "كرسي", price: 100, qty: 3 }], 50, null)).toEqual({ subtotal: 300, net: 250, paid: 250, remaining: 0 });
  });
  it("a credit sale needs a named customer", () => {
    expect(checkoutErrors({ cart: [{ product_id: "p1", name: "كرسي", price: 100, qty: 2 }], ...base, paid: 50 }).customer).toBe("البيع الآجل يحتاج اختيار عميل باسمه");
  });
  it("received money needs a cash box", () => {
    expect(checkoutErrors({ cart: [{ product_id: "p1", name: "كرسي", price: 100, qty: 2 }], ...base, account: "" }).account).toBe("اختر الصندوق الذي استلمت فيه المبلغ");
  });
  it("an empty cart cannot be sold", () => {
    expect(checkoutErrors({ cart: [], ...base }).cart).toBe("السلة فارغة — اضغط على منتج لإضافته");
  });
});
