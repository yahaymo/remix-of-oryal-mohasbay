import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { describe, expect, it } from "vitest";

// Explicit opt-in: these tests call the real database, never replace RLS with mocks.
const live = process.env.ERP_DATABASE_AUTH_TESTS === "1";
function query(sql: string): Record<string, unknown>[] {
  const result = JSON.parse(execFileSync("lovable", ["supabase", "query", sql, "--json"], { encoding: "utf8" }));
  return result.rows;
}
function publicClient() {
  const env = readFileSync(".env", "utf8");
  const value = (name: string) => env.match(new RegExp(`^${name}=["']?([^"'\\n]+)`, "m"))?.[1];
  const url = value("VITE_SUPABASE_URL");
  const key = value("VITE_SUPABASE_PUBLISHABLE_KEY");
  if (!url || !key) throw new Error("Missing public client configuration");
  return { url, key };
}

describe.runIf(live)("database authorization boundary", () => {
  it("denies anonymous execution of every exposed business function", () => {
    expect(query("select proname from pg_proc where pronamespace='public'::regnamespace and prorettype <> 'trigger'::regtype and has_function_privilege('anon',oid,'EXECUTE')")).toEqual([]);
  });
  it("keeps every application table under RLS and every view security-invoker", () => {
    expect(query("select relname from pg_class where relnamespace='public'::regnamespace and ((relkind='r' and not relrowsecurity) or (relkind='v' and not coalesce(reloptions @> array['security_invoker=true'],false)))")).toEqual([]);
  });
  it("rejects cross-user role probes while preserving the caller's own role check", async () => {
    const minted = JSON.parse(readFileSync(`${homedir()}/.cache/lovable-auth/session.json`, "utf8"));
    // URL and publishable key are public configuration; token stays in memory only.
    const { url, key } = publicClient();
    const roles = query("select user_id,role from public.user_roles order by role");
    const own = roles.find((r) => r.user_id === minted.session.user.id);
    const other = roles.find((r) => r.user_id !== minted.session.user.id);
    if (!own || !other) throw new Error("Tests require the caller's role and a different role-bearing user");
    const call = async (name: string, body: unknown) => {
      const response = await fetch(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${minted.session.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return { status: response.status, data: await response.json() };
    };
    expect((await call("has_role", { _user_id: own.user_id, _role: own.role })).data).toBe(true);
    expect((await call("has_role", { _user_id: other.user_id, _role: other.role })).data).toBe(false);
    expect((await call("can_write", { _module: "unknown_module" })).data).toBe(false);
    expect((await call("can_read", { _module: "unknown_module" })).data).toBe(false);
  });
  it("requires module permission before every atomic save executes", () => {
    const rows = query("select proname,pg_get_functiondef(oid) as body from pg_proc where pronamespace='public'::regnamespace and proname like 'save_%'");
    expect(rows).toHaveLength(8);
    for (const row of rows) expect(String(row.body)).toMatch(/BEGIN IF NOT public.can_write\('[a-z]+'\) THEN RAISE EXCEPTION/i);
  });
  it("does not expose internal stock or cash assertion functions to users", () => {
    expect(query("select proname from pg_proc where pronamespace='public'::regnamespace and proname like 'assert_%' and has_function_privilege('authenticated',oid,'EXECUTE')")).toEqual([]);
  });
  it("denies actual anonymous reads, inserts, updates and deletes", async () => {
    const { url, key } = publicClient();
    for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
      const response = await fetch(`${url}/rest/v1/customers?id=eq.00000000-0000-0000-0000-000000000000`, {
        method, headers: { apikey: key, "Content-Type": "application/json" },
        ...(method === "POST" || method === "PATCH" ? { body: JSON.stringify({ name: "denied authorization probe" }) } : {}),
      });
      const data = await response.json();
      expect([401, 403]).toContain(response.status);
      expect(data.code).toBe("42501");
    }
  });
  it("denies anonymous atomic-save and role RPC requests", async () => {
    const { url, key } = publicClient();
    for (const [name, payload] of [["save_product_bom", { _product: "00000000-0000-0000-0000-000000000000", _lines: [] }], ["has_role", { _user_id: "00000000-0000-0000-0000-000000000000", _role: "admin" }]] as const) {
      const response = await fetch(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      expect([401, 403]).toContain(response.status);
      expect((await response.json()).code).toBe("42501");
    }
  });
});