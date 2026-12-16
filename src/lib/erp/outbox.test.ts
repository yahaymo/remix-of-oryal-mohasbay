import { beforeEach, describe, expect, it } from "vitest";
import { enqueue, flushItems, isNetworkError, loadOutbox, OUTBOX_KEY, type OutboxItem, type OutboxOp } from "./outbox";

const op = (name: string): OutboxOp => ({ kind: "save", table: "units", values: { name } });
const item = (id: string, createdAt: number, userId = "u1", status: OutboxItem["status"] = "pending"): OutboxItem => ({
  id,
  userId,
  createdAt,
  op: op(id),
  status,
  attempts: 0,
});

function memoryStore(initial: OutboxItem[]) {
  let items = initial;
  return { load: () => items, save: (next: OutboxItem[]) => void (items = next), get: () => items };
}
const offline = new TypeError("Failed to fetch");
const nameOf = (o: OutboxOp) => (o.kind === "save" ? String(o.values.name) : "");

describe("offline outbox", () => {
  beforeEach(() => localStorage.clear());

  it("keeps a save made offline in device storage so it survives closing the app", () => {
    enqueue("u1", op("لوح"));
    const raw = JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? "[]");
    expect(raw).toHaveLength(1);
    expect(loadOutbox()[0]?.status).toBe("pending");
  });

  it("sends waiting operations oldest first and removes each one once accepted", async () => {
    const store = memoryStore([item("b", 2), item("a", 1), item("c", 3)]);
    const sent: string[] = [];
    const r = await flushItems("u1", async (o) => void sent.push(nameOf(o)), store.load, store.save, String);
    expect(sent).toEqual(["a", "b", "c"]);
    expect(r.sent).toBe(3);
    expect(store.get()).toHaveLength(0);
  });

  it("stops on a lost connection and keeps that operation and the rest waiting", async () => {
    const store = memoryStore([item("a", 1), item("b", 2), item("c", 3)]);
    let calls = 0;
    const r = await flushItems("u1", async () => {
      calls++;
      if (calls === 2) throw offline;
    }, store.load, store.save, String);
    expect(r.stoppedOffline).toBe(true);
    expect(store.get().map((x) => x.id)).toEqual(["b", "c"]);
    expect(store.get().every((x) => x.status === "pending")).toBe(true);
  });

  it("never drops an operation the server rejects: it stays as failed with the reason", async () => {
    const store = memoryStore([item("a", 1), item("b", 2)]);
    const r = await flushItems("u1", async (o) => {
      if (nameOf(o) === "a") throw new Error("لا يمكن أن يصبح المخزون سالباً");
    }, store.load, store.save, (e) => (e as Error).message);
    expect(r.failed).toBe(1);
    expect(r.sent).toBe(1);
    expect(store.get()).toHaveLength(1);
    expect(store.get()[0]).toMatchObject({ id: "a", status: "failed", error: "لا يمكن أن يصبح المخزون سالباً" });
  });

  it("only sends the signed-in user's own operations", async () => {
    const store = memoryStore([item("mine", 1, "u1"), item("theirs", 2, "u2")]);
    const r = await flushItems("u1", async () => {}, store.load, store.save, String);
    expect(r.sent).toBe(1);
    expect(store.get().map((x) => x.id)).toEqual(["theirs"]);
  });

  it("recognises no-connection errors from browsers and the sign-in client", () => {
    expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkError({ message: "TypeError: Load failed" })).toBe(true);
    expect(isNetworkError({ name: "AuthRetryableFetchError", message: "x" })).toBe(true);
    expect(isNetworkError({ code: "23514", message: "violates check constraint" })).toBe(false);
  });
});
