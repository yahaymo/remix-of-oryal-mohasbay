export function backupFilename(name: string, date: Date) {
  return `${name.replace(/[\\/:*?"<>|]/g, "_")}-backup-${date.toISOString().slice(0, 10)}.json`;
}

export function isBusinessBackup(value: unknown): value is { format: string; version: number; tables: Record<string, unknown[]> } {
  if (!value || typeof value !== "object") return false;
  const backup = value as Record<string, unknown>;
  return backup.format === "erp-business-backup" && backup.version === 1 && !!backup.tables && typeof backup.tables === "object" && Object.values(backup.tables).every(Array.isArray);
}