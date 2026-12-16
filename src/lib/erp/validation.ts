// Pure form validation shared by every generic form; returns one Arabic message per invalid field.
export type ValidatableField = {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  min?: number;
  max?: number;
  show?: (values: Record<string, any>) => boolean;
};

export function fieldErrors(fields: ValidatableField[], values: Record<string, any>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fields) {
    if (f.show && !f.show(values)) continue;
    const v = values[f.name];
    const empty = v === null || v === undefined || String(v).trim() === "";
    if (f.required && empty) {
      out[f.name] = `الحقل «${f.label}» مطلوب`;
      continue;
    }
    if (f.type === "number" && !empty) {
      const n = Number(v);
      if (!Number.isFinite(n)) out[f.name] = `قيمة «${f.label}» يجب أن تكون رقماً`;
      else if (f.min !== undefined && n < f.min) out[f.name] = `قيمة «${f.label}» يجب ألا تقل عن ${f.min}`;
      else if (f.max !== undefined && n > f.max) out[f.name] = `قيمة «${f.label}» يجب ألا تزيد عن ${f.max}`;
    }
    if (f.type === "tel" && !empty && !/^[+\d][\d\s-]{5,}$/.test(String(v).trim())) {
      out[f.name] = `رقم «${f.label}» غير صحيح`;
    }
  }
  return out;
}
