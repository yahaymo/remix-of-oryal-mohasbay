import type { FieldDef } from "@/components/erp/form";
import { accountLabel } from "./labels";
import { money, today } from "./format";

export const dateField = (label = "التاريخ"): FieldDef => ({ name: "date", label, type: "date", required: true, default: today });

export const branchField = (required = false): FieldDef => ({
  name: "branch_id",
  label: "الفرع",
  type: "ref",
  ref: "branches",
  required,
  refFilter: (r) => r.active !== false,
  refSelect: "id,name,active",
});

export const accountField = (name = "account_id", label = "الصندوق / الحافظة", required = true): FieldDef => ({
  name,
  label,
  type: "ref",
  ref: "v_account_balances",
  refSelect: "id,name,balance,active",
  refFormat: accountLabel,
  refFilter: (r) => r.active !== false,
  required,
});

export const notesField = (label = "البيان / ملاحظات"): FieldDef => ({ name: "notes", label, type: "textarea" });

export const amountField = (label = "المبلغ"): FieldDef => ({ name: "amount", label, type: "number", required: true, min: 0.01 });

export const activeField: FieldDef = { name: "active", label: "نشط", type: "switch", default: true };

export const workerField: FieldDef = {
  name: "worker_id",
  label: "العامل",
  type: "ref",
  ref: "v_worker_balances",
  refSelect: "id,name,balance,active",
  refFormat: (r) => `${r.name} — رصيده ${money(r.balance)}`,
  refFilter: (r) => r.active !== false,
  required: true,
};
