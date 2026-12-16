import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useMe } from "@/hooks/use-me";
import { db, errorMessage, useDeleteRow, useRows, useSaveRow, type Row } from "@/lib/erp/db";
import { inRange } from "@/lib/erp/format";
import type { Module } from "@/lib/erp/permissions";
import { DataList, PageHeader, PeriodFilter, RefFilter, SearchBox, Toolbar, usePeriod, useUrlSearch, type Column } from "./kit";
import { FormFields, defaultValues, fieldErrors, toPayload, type FieldDef } from "./form";

export function ConfirmDelete({
  open,
  onOpenChange,
  onConfirm,
  label,
  busy,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onConfirm: () => void;
  label: string;
  busy?: boolean;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent dir="rtl">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-right">تأكيد الحذف</AlertDialogTitle>
          <AlertDialogDescription className="text-right">
            هل تريد حذف «{label}»؟ لا يمكن التراجع عن هذه العملية.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:justify-start">
          <AlertDialogAction
            disabled={busy}
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            حذف
          </AlertDialogAction>
          <AlertDialogCancel>إلغاء</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function useDeleteFlow(table: string) {
  const del = useDeleteRow(table);
  const [target, setTarget] = useState<Row | null>(null);
  const dialog = (
    <ConfirmDelete
      open={!!target}
      onOpenChange={(o) => !o && setTarget(null)}
      label={target?.code ?? target?.name ?? "السجل"}
      busy={del.isPending}
      onConfirm={() =>
        target &&
        del.mutate(target.id, {
          onSuccess: () => {
            toast.success("تم الحذف");
            setTarget(null);
          },
          onError: (e) => toast.error(errorMessage(e)),
        })
      }
    />
  );
  return { ask: setTarget, dialog };
}

export type CrudPageProps = {
  title: string;
  subtitle?: string;
  table: string;
  view?: string;
  module: Module;
  fields: FieldDef[];
  columns: Column<Row>[];
  searchKeys?: string[];
  dateKey?: string;
  branchFilter?: boolean;
  newLabel?: string;
  order?: string;
  ascending?: boolean;
  stats?: (rows: Row[]) => ReactNode;
  prepare?: (payload: Row, values: Row) => Row | string;
  rowActions?: (row: Row) => ReactNode;
  filterRows?: (rows: Row[]) => Row[];
  toolbarExtra?: ReactNode;
  initialValues?: () => Row;
  editable?: boolean;
  exportName?: string;
  onFieldChange?: (name: string, value: unknown, values: Row) => Row;
  formExtra?: (values: Row) => ReactNode;
  /** Replace the built-in form with a custom editor. */
  onNew?: () => void;
  onEdit?: (row: Row) => void;
};

export function CrudPage(p: CrudPageProps) {
  const { can, canDelete } = useMe();
  const writable = can(p.module);
  const list = useRows(p.view ?? p.table, { order: p.order ?? "created_at", ascending: p.ascending ?? false });
  const save = useSaveRow(p.table);
  const del = useDeleteFlow(p.table);
  const [search, setSearch] = useState("");
  const [branch, setBranch] = useState("");
  const period = usePeriod("all");
  const [editing, setEditing] = useState<Row | null>(null);
  const [values, setValues] = useState<Row>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  useUrlSearch(setSearch);
  useEffect(() => {
    if (!editing) setErrors({});
  }, [editing]);

  const rows = useMemo(() => {
    let r = list.data ?? [];
    if (p.filterRows) r = p.filterRows(r);
    const dateKey = p.dateKey;
    if (dateKey) r = r.filter((x) => inRange(x[dateKey], period.range));
    if (branch) r = r.filter((x) => x.branch_id === branch);
    const s = search.trim().toLowerCase();
    if (s) {
      const keys = p.searchKeys ?? ["code", "name"];
      r = r.filter((x) => keys.some((k) => String(x[k] ?? "").toLowerCase().includes(s)));
    }
    return r;
  }, [list.data, p, period.range, branch, search]);

  function openNew() {
    if (p.onNew) return p.onNew();
    setValues({ ...defaultValues(p.fields), ...(p.initialValues?.() ?? {}) });
    setEditing({});
  }
  async function openEdit(listRow: Row) {
    if (p.onEdit) return p.onEdit(listRow);
    // Always edit the fresh base-table row (list rows may come from a summary view).
    const { data, error } = await db.from(p.table).select("*").eq("id", listRow.id).maybeSingle();
    if (error || !data) return toast.error(error ? errorMessage(error) : "السجل غير موجود");
    const row = data as Row;
    const v: Row = {};
    for (const f of p.fields) v[f.name] = row[f.name] ?? (f.type === "switch" ? false : "");
    setValues(v);
    setEditing(row);
  }
  function setField(name: string, v: unknown) {
    if (errors[name]) setErrors(({ [name]: _gone, ...rest }) => rest);
    setValues((prev) => {
      const next = { ...prev, [name]: v };
      return p.onFieldChange ? p.onFieldChange(name, v, next) : next;
    });
  }
  function submit() {
    const errs = fieldErrors(p.fields, values);
    const names = Object.keys(errs);
    if (names.length) {
      setErrors(errs);
      document.getElementById(`f-${names[0]}`)?.focus();
      return toast.error(names.length > 1 ? `يوجد ${names.length} أخطاء في النموذج — صحّح الحقول المعلّمة بالأحمر` : errs[names[0]!]);
    }
    let payload = toPayload(p.fields, values);
    if (p.prepare) {
      const r = p.prepare(payload, values);
      if (typeof r === "string") return toast.error(r);
      payload = r;
    }
    if (editing?.id) payload.id = editing.id;
    save.mutate(payload, {
      onSuccess: (row) => {
        toast.success(editing?.id ? "تم حفظ التعديلات" : `تمت الإضافة${row?.code ? ` — ${row.code}` : ""}`);
        setEditing(null);
      },
      onError: (e) => toast.error(errorMessage(e)),
    });
  }

  const editableRows = p.editable !== false && writable;

  return (
    <div>
      <PageHeader
        title={p.title}
        subtitle={p.subtitle}
        actions={
          writable && p.editable !== false ? (
            <Button variant="gold" onClick={openNew}>
              <Plus /> {p.newLabel ?? "إضافة"}
            </Button>
          ) : undefined
        }
      />
      {p.stats?.(rows)}
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} />
        {p.dateKey && <PeriodFilter state={period.state} onChange={period.setState} />}
        {p.branchFilter && <RefFilter table="branches" value={branch} onChange={setBranch} allLabel="كل الفروع" />}
        {p.toolbarExtra}
      </Toolbar>
      <DataList
        columns={p.columns}
        rows={rows}
        loading={list.isLoading}
        exportName={p.exportName ?? p.title}
        actions={
          editableRows || p.rowActions
            ? (row) => (
                <>
                  {p.rowActions?.(row)}
                  {editableRows && (
                    <Button variant="ghost" size="icon" className="size-8" onClick={() => openEdit(row)} aria-label="تعديل">
                      <Pencil />
                    </Button>
                  )}
                  {editableRows && canDelete && (
                    <Button variant="ghost" size="icon" className="size-8 text-destructive" onClick={() => del.ask(row)} aria-label="حذف">
                      <Trash2 />
                    </Button>
                  )}
                </>
              )
            : undefined
        }
      />
      {list.error && <p className="mt-3 text-sm text-destructive">{errorMessage(list.error)}</p>}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent dir="rtl" className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-right">
              {editing?.id ? `تعديل ${editing.code ?? ""}` : p.newLabel ?? "إضافة"}
            </DialogTitle>
          </DialogHeader>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <FormFields fields={p.fields} values={values} onChange={setField} errors={errors} />
            {p.formExtra?.(values)}
            <DialogFooter className="mt-5 gap-2 sm:justify-start">
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? "جارٍ الحفظ…" : "حفظ"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                إلغاء
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {del.dialog}
    </div>
  );
}
