import { addDays, fmtDate, money } from "./format";

export type MeasureLine = { id: string; description: string; basis: "area" | "length" | "unit"; width: number; height: number; quantity: number; rate: number };
export function measureTotal(line: MeasureLine): number {
  const values = [line.width, line.height, line.quantity, line.rate];
  if (values.some((v) => !Number.isFinite(v) || v < 0)) throw new Error("المقاسات والأسعار يجب أن تكون أرقاماً موجبة");
  const units = line.basis === "area" ? line.width * line.height : line.basis === "length" ? line.width : 1;
  return units * line.quantity * line.rate;
}
export function estimateTotal(lines: MeasureLine[], extras: number, discount: number) {
  if (![extras, discount].every((v) => Number.isFinite(v) && v >= 0)) throw new Error("الإضافات والخصم يجب ألا تكون سالبة");
  const subtotal = lines.reduce((s, l) => s + measureTotal(l), 0);
  if (discount > subtotal + extras) throw new Error("الخصم يتجاوز الإجمالي");
  return { subtotal, total: subtotal + extras - discount };
}
export function dueBucket(date: string | null, current: string): "late" | "today" | "week" | "later" | "undated" {
  if (!date) return "undated";
  if (date < current) return "late";
  if (date === current) return "today";
  return date <= addDays(current, 7) ? "week" : "later";
}
export function whatsappUrl(phone: string, message: string): string | null {
  const digits = phone.replace(/[٠-٩]/g, (v) => String("٠١٢٣٤٥٦٧٨٩".indexOf(v))).replace(/[^0-9]/g, "").replace(/^00/, "");
  // Local Yemeni mobile numbers use the workshop's country code; explicit international numbers remain unchanged.
  const normalized = /^7\d{8}$/.test(digits) ? `967${digits}` : digits;
  if (!/^[1-9]\d{7,14}$/.test(normalized)) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
export function reminderText(company: string, customer: string, title: string, date: string | null, amount: number, currency: string) {
  return `${company}\nمرحباً ${customer}\n${title}${date ? `\nالموعد: ${fmtDate(date)}` : ""}${amount > 0 ? `\nالمبلغ المطلوب: ${money(amount)} ${currency}` : ""}\nنرجو تأكيد الموعد، وشكراً لكم.`;
}