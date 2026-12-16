import type { SheetData } from "write-excel-file/browser";

function themeColor(variable: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  ctx.fillRect(0, 0, 1, 1);
  return "#" + Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3).map((n) => n.toString(16).padStart(2, "0")).join("");
}

/** Explicit String cells never execute text as spreadsheet formulas. */
export async function downloadExcel(name: string, headers: string[], rows: (string | number)[][]) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const borderColor = themeColor("--border");
  const data: SheetData = [
    headers.map((value) => ({ value, type: String, fontWeight: "bold", backgroundColor: themeColor("--primary"), color: themeColor("--primary-foreground"), align: "center", borderStyle: "thin", borderColor })),
    ...rows.map((row, i) => row.map((value) => ({ value, type: typeof value === "number" ? Number : String, ...(typeof value === "number" ? { format: "#,##0.###" } : {}), backgroundColor: themeColor(i % 2 ? "--muted" : "--card"), color: themeColor("--foreground"), borderStyle: "thin" as const, borderColor, align: typeof value === "number" ? "left" as const : "right" as const, wrap: true, height: 24 }))),
  ];
  await writeXlsxFile(data, { sheet: name.slice(0, 31).replace(/[\[\]*?:/\\]/g, " "), rightToLeft: true, stickyRowsCount: 1, columns: headers.map((h, i) => ({ width: Math.min(45, Math.max(16, h.length + 3, ...rows.slice(0, 100).map((r) => String(r[i] ?? "").length + 2))) })) }).toFile(`${name.replace(/\.xlsx$/i, "")}.xlsx`);
}