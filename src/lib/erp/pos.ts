// Pure cart rules for the quick-sale screen (the database re-checks stock and amounts on save).
export type CartLine = { product_id: string; name: string; price: number; qty: number };

export function addOne(cart: CartLine[], item: { id: string; name: string; price: number }, available: number): { cart: CartLine[]; error?: string } {
  const line = cart.find((l) => l.product_id === item.id);
  const next = (line?.qty ?? 0) + 1;
  if (next > available) {
    return { cart, error: available <= 0 ? `«${item.name}» نافد في هذا الفرع` : `لا يتوفر من «${item.name}» إلا ${available}` };
  }
  if (line) return { cart: cart.map((l) => (l.product_id === item.id ? { ...l, qty: next } : l)) };
  return { cart: [...cart, { product_id: item.id, name: item.name, price: item.price, qty: 1 }] };
}

export function setQty(cart: CartLine[], id: string, qty: number, available: number): { cart: CartLine[]; error?: string } {
  if (qty <= 0) return { cart: cart.filter((l) => l.product_id !== id) };
  if (qty > available) return { cart, error: `الكمية المتاحة ${available} فقط` };
  return { cart: cart.map((l) => (l.product_id === id ? { ...l, qty } : l)) };
}

export function cartTotals(cart: CartLine[], discount: number, paid: number | null) {
  const subtotal = cart.reduce((a, l) => a + l.qty * l.price, 0);
  const net = subtotal - discount;
  const received = paid === null ? Math.max(net, 0) : paid;
  return { subtotal, net, paid: received, remaining: net - received };
}

export function checkoutErrors(p: {
  cart: CartLine[];
  needBranch: boolean;
  branch: string;
  discount: number;
  subtotal: number;
  paid: number;
  net: number;
  account: string;
  namedCustomer: boolean;
}): Record<string, string> {
  const e: Record<string, string> = {};
  if (p.needBranch && !p.branch) e.branch = "اختر الفرع الذي تبيع منه";
  if (p.cart.length === 0) e.cart = "السلة فارغة — اضغط على منتج لإضافته";
  if (p.cart.some((l) => l.price < 0)) e.cart = "السعر لا يمكن أن يكون سالباً";
  if (p.discount < 0) e.discount = "الخصم لا يمكن أن يكون سالباً";
  else if (p.discount > p.subtotal) e.discount = "الخصم أكبر من الإجمالي";
  if (p.paid < 0) e.paid = "المبلغ المستلم لا يمكن أن يكون سالباً";
  else if (p.paid > p.net) e.paid = "المبلغ المستلم أكبر من الصافي";
  if (p.paid > 0 && !p.account) e.account = "اختر الصندوق الذي استلمت فيه المبلغ";
  if (p.paid < p.net && !p.namedCustomer) e.customer = "البيع الآجل يحتاج اختيار عميل باسمه";
  return e;
}
