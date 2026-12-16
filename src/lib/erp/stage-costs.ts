import { normalizeStage, stageDepartment } from "./stages";

export function splitStageCosts(lines: { stage?: string | null; cost?: unknown }[]) {
  const totals = { carpentry: 0, assembly: 0, sanding: 0, painting: 0, unassigned: 0 };
  for (const line of lines) {
    const stage = normalizeStage(line.stage);
    const cost = Number(line.cost) || 0;
    if (stage === "نجارة وتقطيع") totals.carpentry += cost;
    else if (stage === "تجميع") totals.assembly += cost;
    else if (stage === "صنفرة") totals.sanding += cost;
    else if (stageDepartment(stage) === "painting") totals.painting += cost;
    else totals.unassigned += cost;
  }
  return totals;
}