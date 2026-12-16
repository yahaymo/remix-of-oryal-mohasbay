import { describe, expect, it } from "vitest";
import { backupFilename, isBusinessBackup } from "./backup";

describe("business backups", () => {
  it("accepts the downloadable business backup but rejects partial error responses", () => {
    expect(isBusinessBackup({ format: "erp-business-backup", version: 1, tables: { products: [], assembly_lines: [], settings: [] } })).toBe(true);
    expect(isBusinessBackup({ error: "no access" })).toBe(false);
    expect(isBusinessBackup({ format: "erp-business-backup", version: 1, tables: { products: null } })).toBe(false);
  });
  it("names the downloaded copy with the program and export date", () => {
    expect(backupFilename("بن هائل", new Date("2026-11-12T13:34:00Z"))).toBe("بن هائل-backup-2026-11-12.json");
  });
});