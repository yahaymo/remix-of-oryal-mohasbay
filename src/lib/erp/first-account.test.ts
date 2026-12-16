import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { describe, expect, it } from "vitest";

// Run with a temporary, signed-in, role-less account; never log its credentials.
const live = process.env["ERP_STARTUP_TESTS"] === "1";
function query(sql: string): Record<string, unknown>[] {
  const result = JSON.parse(execFileSync("lovable", ["supabase", "query", sql, "--json"], { encoding: "utf8" }));
  return result.rows;
}
function sessionClient() {
  const minted = JSON.parse(readFileSync(`${homedir()}/.cache/lovable-auth/session.json`, "utf8"));
  const env = readFileSync(".env", "utf8");
  const value = (name: string) => env.match(new RegExp(`^${name}=["']?([^"'\\n]+)`, "m"))?.[1];
  const url = value("VITE_SUPABASE_URL");
  const key = value("VITE_SUPABASE_PUBLISHABLE_KEY");
  if (!url || !key) throw new Error("Missing public configuration");
  return { url, key, token: String(minted.session.access_token), userId: String(minted.session.user.id) };
}

describe.runIf(live)("first account restoration and approval", () => {
  it("restores the earliest account's profile and exactly one administrator role", () => {
    const [row] = query("SELECT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=u.id) AS profile, (SELECT count(*)::int FROM public.user_roles r WHERE r.user_id=u.id AND role='admin') AS admin_roles FROM auth.users u ORDER BY created_at,id LIMIT 1");
    expect(row?.["profile"]).toBe(true);
    expect(row?.["admin_roles"]).toBe(1);
  });
  it("automatically creates a later signup's profile without promoting it", async () => {
    const client = sessionClient();
    const response = await fetch(`${client.url}/rest/v1/profiles?id=eq.${client.userId}&select=id`, { headers: { apikey: client.key, Authorization: `Bearer ${client.token}` } });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{ id: client.userId }]);
    const roles = await fetch(`${client.url}/rest/v1/user_roles?select=user_id,role`, { headers: { apikey: client.key, Authorization: `Bearer ${client.token}` } });
    expect(await roles.json()).toEqual([]);
  });
  it("prevents an unapproved account from granting itself administrator access", async () => {
    const client = sessionClient();
    const response = await fetch(`${client.url}/rest/v1/user_roles`, { method: "POST", headers: { apikey: client.key, Authorization: `Bearer ${client.token}`, "Content-Type": "application/json" }, body: JSON.stringify({ user_id: client.userId, role: "admin" }) });
    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe("42501");
  });
  it("keeps business records hidden until approval and refuses unknown modules", async () => {
    const client = sessionClient();
    const headers = { apikey: client.key, Authorization: `Bearer ${client.token}`, "Content-Type": "application/json" };
    const response = await fetch(`${client.url}/rest/v1/customers?select=id`, { headers });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
    for (const fn of ["can_read", "can_write", "can_delete"]) {
      for (const section of ["sales", "finance", "unknown_module"]) {
        const result = await fetch(`${client.url}/rest/v1/rpc/${fn}`, { method: "POST", headers, body: JSON.stringify({ _section: section }) });
        expect(result.status).toBe(200);
        expect(await result.json()).toBe(false);
      }
    }
  });
});