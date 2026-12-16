import { CARPENTRY_STAGES, PAINT_STAGES, STAGES } from "./labels";

export type Department = "carpentry" | "painting";

export const STAGE_NAMES = STAGES.map((s) => s.value);

/** Stage names used before the carpentry/painting split, mapped to the new names. */
export const LEGACY_STAGE: Record<string, string> = {
  النجارة: "نجارة وتقطيع",
  التجميع: "تجميع",
  الصنفرة: "صنفرة",
  الدهان: "دهان وتلوين",
  التشطيب: "تشطيب نهائي",
};

export function normalizeStage(stage: string | null | undefined): string | null {
  const s = String(stage ?? "").trim();
  if (!s) return null;
  return LEGACY_STAGE[s] ?? s;
}

export function departmentStages(department: string | null | undefined): string[] {
  return department === "painting" ? PAINT_STAGES : CARPENTRY_STAGES;
}

/** Which department a stage belongs to (null = unknown / no stage). */
export function stageDepartment(stage: string | null | undefined): Department | null {
  const s = normalizeStage(stage);
  if (!s) return null;
  if (CARPENTRY_STAGES.includes(s)) return "carpentry";
  if (PAINT_STAGES.includes(s)) return "painting";
  return null;
}

/** Stage path for an order: painting has its own three stages; semi-finished parts end after cutting; assembly orders start at assembly. */
export function orderStages(department: string | null | undefined, path: string | null | undefined, kind: string | null | undefined): string[] {
  if (department === "painting") return PAINT_STAGES;
  if (kind === "semi") return CARPENTRY_STAGES.slice(0, 1);
  if (path === "assembly") return CARPENTRY_STAGES.slice(1);
  return CARPENTRY_STAGES;
}

export function nextOrderStage(current: string | null | undefined, department: string | null | undefined, path: string | null | undefined, kind: string | null | undefined): string | null {
  const list = orderStages(department, path, kind);
  if (!current) return list[0] ?? null;
  const i = list.indexOf(normalizeStage(current) ?? "");
  return i >= 0 && i < list.length - 1 ? list[i + 1]! : null;
}

export function prevOrderStage(current: string | null | undefined, department: string | null | undefined, path: string | null | undefined, kind: string | null | undefined): string | null {
  const list = orderStages(department, path, kind);
  const i = current ? list.indexOf(normalizeStage(current) ?? "") : -1;
  return i > 0 ? list[i - 1]! : null;
}
