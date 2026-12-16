export function displayPage<T>(rows: T[], page: number, size = 20) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(0, page), pages - 1);
  return { rows: rows.slice(current * size, (current + 1) * size), current, pages };
}

export function sortDisplayRows<T extends Record<string, any>>(rows: T[], key: string, numeric: boolean, ascending: boolean) {
  if (!key) return rows;
  return [...rows].sort((a, b) => {
    const result = numeric
      ? Number(a[key] ?? 0) - Number(b[key] ?? 0)
      : String(a[key] ?? "").localeCompare(String(b[key] ?? ""), "ar", { numeric: true });
    return ascending ? result : -result;
  });
}