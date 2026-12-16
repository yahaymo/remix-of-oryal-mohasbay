import { useState } from "react";
import { Download, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DataList } from "./kit";
import { useRows, useSaveRow, useRpc, errorMessage, type Row } from "@/lib/erp/db";
import { MATERIAL_COLUMNS, PRODUCT_COLUMNS, planMaterials, planProducts, readTable, type Cell, type PlanRow } from "@/lib/erp/import";
import { downloadExcel } from "@/lib/erp/excel";
import { isQueued } from "@/lib/erp/outbox";

function csvRows(text: string): Cell[][] {
  const delimiter = text.split(/\r?\n/)[0]?.includes(";") ? ";" : ",";
  const result: Cell[][] = [];
  let row: Cell[] = [], value = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && c === delimiter) { row.push(value); value = ""; }
    else if (!quoted && (c === "\n" || c === "\r")) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(value); result.push(row); row = []; value = "";
    } else value += c ?? "";
  }
  if (quoted) throw new Error("علامات الاقتباس في ملف CSV غير مكتملة");
  row.push(value); result.push(row);
  return result;
}

export function CatalogImport({ kind }: { kind: "materials" | "products" }) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<PlanRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const catalog = useRows(kind, { order: "name", enabled: open });
  const categories = useRows(kind === "materials" ? "material_categories" : "product_categories", { order: "name", enabled: open });
  const units = useRows("units", { order: "name", enabled: open });
  const branches = useRows("branches", { order: "name", enabled: open });
  const bom = useRows("bom_lines", { enabled: open && kind === "products" });
  const assembly = useRows("assembly_lines", { enabled: open && kind === "products" });
  const saveMaterial = useSaveRow("materials");
  const saveProduct = useRpc<{ p: Row }>("save_product_full");
  const columns = kind === "materials" ? MATERIAL_COLUMNS : PRODUCT_COLUMNS;
  const title = kind === "materials" ? "المواد الأولية" : "المنتجات الأساسية";
  const loading = catalog.isLoading || categories.isLoading || units.isLoading || branches.isLoading || (kind === "products" && (bom.isLoading || assembly.isLoading));
  async function read(file?: File) {
    if (!file) return;
    setBusy(true); setPreview([]); setProgress("");
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("حجم الملف يجب ألا يتجاوز 5 ميجابايت");
      let cells: Cell[][];
      if (/\.csv$/i.test(file.name)) cells = csvRows((await file.text()).replace(/^\uFEFF/, ""));
      else if (/\.xlsx$/i.test(file.name)) { const { default: readExcel } = await import("read-excel-file/browser"); const sheets = await readExcel(file); cells = (sheets[0]?.data ?? []) as Cell[][]; }
      else throw new Error("اختر ملف Excel بصيغة xlsx أو CSV");
      const table = readTable(cells, columns, ["name"]);
      if (!table) throw new Error(`عمود «${kind === "materials" ? "اسم المادة" : "اسم المنتج"}» مطلوب؛ استخدم النموذج الفارغ`);
      if (!table.rows.length || table.rows.length > 2000) throw new Error("يجب أن يحتوي الملف على 1 إلى 2000 سجل");
      const plan = kind === "materials" ? planMaterials(table, { materials: catalog.data ?? [], categories: categories.data ?? [], units: units.data ?? [] }) : planProducts(table, null, { products: catalog.data ?? [], categories: categories.data ?? [], branches: branches.data ?? [], materials: [], bomLines: bom.data ?? [] });
      setPreview(plan.rows.map((r) => ({ ...r, ...(Object.keys(r.pending).length ? { action: "error" as const, errors: [...r.errors, `أضف أولاً من البرنامج: ${Object.values(r.pending).join("، ")}`] } : {}) })));
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  }
  async function save() {
    if (busy || preview.some((r) => r.action === "error")) return;
    setBusy(true);
    let count = 0;
    const remaining = [...preview];
    try {
      for (const r of preview) {
        setProgress(`${count + 1} / ${preview.length}`);
        const result = kind === "materials" ? await saveMaterial.mutateAsync({ ...r.values, ...(r.id ? { id: r.id } : {}) }) : await saveProduct.mutateAsync({ p: { ...r.values, id: r.id ?? null, lines: r.lines ?? [], assembly_lines: r.id ? (assembly.data ?? []).filter((a) => a.product_id === r.id).map((a) => ({ component_id: a.component_id, qty: a.qty })) : [] } });
        count++; remaining.shift(); setPreview([...remaining]);
        if (isQueued(result)) setProgress("معلّق للمزامنة");
      }
      toast.success(`حُفظ ${count} سجل`);
    } catch (e) { toast.error(`حُفظ ${count} سجل؛ توقف الاستيراد: ${errorMessage(e)}`, { duration: 9000 }); }
    finally { setBusy(false); }
  }
  return <>
    <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Upload /> استيراد {title}</Button>
    <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}><DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>استيراد {title}</DialogTitle></DialogHeader>
      <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => void downloadExcel(`نموذج ${title}`, columns.map((c) => c.label), []).catch(() => toast.error("تعذّر تنزيل النموذج"))}><Download /> نموذج Excel فارغ</Button><Input aria-label="ملف الاستيراد" type="file" accept=".xlsx,.csv" disabled={busy || loading} onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} /></div>
      <DataList rows={preview.map((r) => ({ ...r, id: r.line, result: r.action === "error" ? r.errors.join("؛ ") : r.action === "update" ? "تعديل بالكود" : "إضافة جديدة" }))} columns={[{ key: "line", label: "السطر", type: "qty" }, { key: "name", label: "الاسم", primary: true }, { key: "result", label: "التحقق" }]} />
      {progress && <p role="status">{progress}</p>}<Button disabled={busy || !preview.length || preview.some((r) => r.action === "error")} onClick={() => void save()}>{busy ? <Loader2 className="animate-spin" /> : <Upload />} حفظ السجلات ({preview.length})</Button>
    </DialogContent></Dialog>
  </>;
}