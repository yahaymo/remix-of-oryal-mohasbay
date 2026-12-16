import { describe, expect, it } from "vitest";
import { buildAlerts, unseenCount } from "./alerts";

const today = "2026-11-08";

describe("bell alerts", () => {
  it("includes customer appointment changes in management activity", () => {
    const alerts = buildAlerts({ today, activity: [{ id: 12, table_name: "customer_appointments", action: "INSERT" }] });
    expect(alerts.map((a) => [a.key, a.to])).toEqual([["act:12", "/sales/appointments"]]);
  });
  it("monitors new user registrations and product additions", () => {
    const alerts = buildAlerts({ today, activity: [{ id: 1, table_name: "profiles", action: "INSERT" }, { id: 2, table_name: "products", action: "INSERT" }, { id: 3, table_name: "assembly_lines", action: "INSERT" }] });
    expect(alerts.map((a) => [a.key, a.to])).toEqual([["act:1", "/users"], ["act:2", "/products"], ["act:3", "/production/costing"]]);
  });
  it("flags a material only when it has a minimum and stock is at or below it", () => {
    const alerts = buildAlerts({
      today,
      materials: [
        { id: "a", name: "خشب", stock: 5, min_qty: 10 },
        { id: "b", name: "مسامير", stock: 10, min_qty: 10 },
        { id: "c", name: "غراء", stock: 11, min_qty: 10 },
        { id: "d", name: "طلاء", stock: 0, min_qty: 0 },
      ],
    });
    expect(alerts.filter((a) => a.kind === "stock").map((a) => a.key)).toEqual(["stock:a:5", "stock:b:10"]);
  });

  it("lists customers who still owe money, largest debt first", () => {
    const alerts = buildAlerts({
      today,
      customers: [
        { id: "x", name: "أحمد", balance: 500 },
        { id: "y", name: "علي", balance: 0 },
        { id: "z", name: "سالم", balance: 2000 },
      ],
    });
    expect(alerts.map((a) => a.key)).toEqual(["debt:z:2000", "debt:x:500"]);
  });

  it("marks orders late only when past their date and not delivered or completed", () => {
    const alerts = buildAlerts({
      today,
      salesOrders: [
        { id: "s1", sale_type: "order_deposit", status: "pending", delivery_date: "2026-11-01" },
        { id: "s2", sale_type: "order_deposit", status: "delivered", delivery_date: "2026-11-01" },
        { id: "s3", sale_type: "order_deposit", status: "pending", delivery_date: "2026-11-08" },
      ],
      productionOrders: [
        { id: "p1", status: "in_progress", due_date: "2026-11-07" },
        { id: "p2", status: "completed", due_date: "2026-11-01" },
      ],
    });
    expect(alerts.map((a) => a.key)).toEqual(["late-sale:s1", "late-po:p1"]);
  });

  it("counts only alerts the user has not seen", () => {
    const alerts = buildAlerts({ today, customers: [{ id: "x", name: "أحمد", balance: 500 }], activity: [{ id: 7, table_name: "expenses" }] });
    expect(unseenCount(alerts, new Set(["act:7"]))).toBe(1);
  });
});
