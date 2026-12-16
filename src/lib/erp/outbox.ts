// Offline outbox: saves made while the device has no connection are written to
// localStorage (survives closing the app) and replayed in order once the
// connection returns. Nothing is ever dropped silently: an item that the server
// rejects stays in the list as "failed" until the user retries or discards it.

export type OutboxOp =
  | { kind: "save"; table: string; values: Record<string, unknown> }
  | { kind: "delete"; table: string; id: string }
  | { kind: "rpc"; fn: string; args: Record<string, unknown> };

export type OutboxItem = {
  id: string;
  userId: string;
  createdAt: number;
  op: OutboxOp;
  status: "pending" | "failed";
  error?: string;
  attempts: number;
};

export const OUTBOX_KEY = "erp-outbox-v1";
const CHANGE_EVENT = "erp-outbox-change";

/** Marker returned to the screen when a save was stored on the device instead of sent. */
export const QUEUED = Object.freeze({ __queued: true as const });
export function isQueued(v: unknown): boolean {
  return !!v && typeof v === "object" && (v as { __queued?: boolean }).__queued === true;
}

const TABLE_LABELS: Record<string, string> = {
  customers: "عميل",
  suppliers: "مورد",
  workers: "عامل",
  accounts: "حساب",
  branches: "فرع",
  units: "وحدة",
  products: "منتج",
  product_categories: "فئة منتجات",
  materials: "مادة خام",
  material_categories: "فئة مواد",
  expense_types: "نوع مصروف",
  expenses: "مصروف",
  customer_receipts: "سند قبض",
  supplier_payments: "سند صرف لمورد",
  transfers: "تحويل بين الحسابات",
  product_transfers: "تحويل مخزون",
  production_orders: "أمر إنتاج",
  production_consumption: "صرف مواد",
  sales_invoices: "فاتورة مبيعات",
  sales_returns: "مرتجع مبيعات",
  purchase_returns: "مرتجع مشتريات",
  worker_drawings: "مسحوبات عامل",
  worker_payments: "دفعة عامل",
};
const RPC_LABELS: Record<string, string> = {
  save_sales_invoice: "فاتورة مبيعات",
  save_purchase_invoice: "فاتورة مشتريات",
  save_worker_week: "أسبوع عمل",
  save_product_full: "منتج مع مكوناته",
};

export function describeOp(op: OutboxOp): string {
  if (op.kind === "rpc") {
    const p = (op.args.p ?? {}) as Record<string, unknown>;
    return `${p.id ? "تعديل" : "حفظ"} ${RPC_LABELS[op.fn] ?? op.fn}`;
  }
  const what = TABLE_LABELS[op.table] ?? op.table;
  if (op.kind === "delete") return `حذف ${what}`;
  return `${op.values.id ? "تعديل" : "إضافة"} ${what}`;
}

/** True when the request never reached the server (no connection, DNS failure, timeout). */
export function isNetworkError(e: unknown): boolean {
  if (!e) return false;
  const err = e as { name?: string; message?: string; status?: number; code?: string };
  if (err.name === "AuthRetryableFetchError") return true;
  if (err.name === "TypeError" && /fetch|network|load failed/i.test(err.message ?? "")) return true;
  return /Failed to fetch|NetworkError|Load failed|network request failed|ERR_INTERNET_DISCONNECTED/i.test(err.message ?? "");
}

// ---------- storage ----------

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadOutbox(): OutboxItem[] {
  const s = storage();
  if (!s) return [];
  try {
    const v = JSON.parse(s.getItem(OUTBOX_KEY) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function writeOutbox(items: OutboxItem[]) {
  const s = storage();
  if (!s) return;
  s.setItem(OUTBOX_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeOutbox(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => e.key === OUTBOX_KEY && cb();
  window.addEventListener(CHANGE_EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function enqueue(userId: string, op: OutboxOp): OutboxItem {
  const item: OutboxItem = { id: newId(), userId, createdAt: Date.now(), op, status: "pending", attempts: 0 };
  // Throws (instead of silently losing the save) when the device storage is full.
  writeOutbox([...loadOutbox(), item]);
  return item;
}

export function discardItem(id: string) {
  writeOutbox(loadOutbox().filter((x) => x.id !== id));
}

export function retryItem(id: string) {
  writeOutbox(loadOutbox().map((x) => (x.id === id ? { ...x, status: "pending" as const, error: undefined } : x)));
}

// ---------- replay ----------

export type FlushResult = { sent: number; failed: number; remaining: number; stoppedOffline: boolean };

/**
 * Replays this user's pending items oldest-first. Pure apart from the injected
 * `run`, `load` and `save`, so the ordering/failure rules can be unit-tested.
 * - success: item removed
 * - network failure: stop, keep this and all later items pending
 * - server rejection: item kept as "failed" with the message, continue with the rest
 */
export async function flushItems(
  userId: string,
  run: (op: OutboxOp) => Promise<void>,
  load: () => OutboxItem[],
  save: (items: OutboxItem[]) => void,
  describeError: (e: unknown) => string,
): Promise<FlushResult> {
  const result: FlushResult = { sent: 0, failed: 0, remaining: 0, stoppedOffline: false };
  const queue = load()
    .filter((x) => x.userId === userId && x.status === "pending")
    .sort((a, b) => a.createdAt - b.createdAt);
  for (const item of queue) {
    try {
      await run(item.op);
      save(load().filter((x) => x.id !== item.id));
      result.sent++;
    } catch (e) {
      if (isNetworkError(e)) {
        result.stoppedOffline = true;
        break;
      }
      save(load().map((x) => (x.id === item.id ? { ...x, status: "failed" as const, error: describeError(e), attempts: x.attempts + 1 } : x)));
      result.failed++;
    }
  }
  result.remaining = load().filter((x) => x.userId === userId && x.status === "pending").length;
  return result;
}

let flushing: Promise<FlushResult> | null = null;

/** Replays the outbox once at a time, across tabs too (Web Locks), so no item is sent twice. */
export function flushOutbox(userId: string, run: (op: OutboxOp) => Promise<void>, describeError: (e: unknown) => string): Promise<FlushResult> {
  if (flushing) return flushing;
  const job = () => flushItems(userId, run, loadOutbox, writeOutbox, describeError);
  const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  flushing = (locks ? (locks.request("erp-outbox", job) as Promise<FlushResult>) : job()).finally(() => {
    flushing = null;
  });
  return flushing;
}
