import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FormFields, defaultValues, fieldErrors, toPayload, type FieldDef } from "./form";
import { errorMessage, useRpc, type Row } from "@/lib/erp/db";

/** Dialog form that saves through one RPC (atomic header + side effects). Save button locks while saving. */
export function RpcFormDialog({
  open, onClose, title, fields, initial, fn, argName = "p", extra, successText = "تم الحفظ",
}: {
  open: boolean; onClose: () => void; title: string; fields: FieldDef[]; initial: Row | null; fn: string;
  argName?: string; extra?: (values: Row) => Row; successText?: string;
}) {
  const rpc = useRpc(fn);
  const [values, setValues] = useState<Row>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (open) { setValues({ ...defaultValues(fields), ...(initial ?? {}) }); setErrors({}); }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  function submit() {
    if (rpc.isPending) return;
    const errs = fieldErrors(fields, values);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const payload = { ...toPayload(fields, values), ...(initial?.id ? { id: initial.id } : {}), ...(extra?.(values) ?? {}) };
    rpc.mutate({ [argName]: payload } as Row, {
      onSuccess: () => { toast.success(successText); onClose(); },
      onError: (e) => toast.error(errorMessage(e)),
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !rpc.isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <FormFields fields={fields} values={values} errors={errors} onChange={(n, v) => setValues((s) => ({ ...s, [n]: v }))} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={rpc.isPending}>إلغاء</Button>
          <Button onClick={submit} disabled={rpc.isPending}>
            {rpc.isPending && <Loader2 className="ml-1 h-4 w-4 animate-spin" />}حفظ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
