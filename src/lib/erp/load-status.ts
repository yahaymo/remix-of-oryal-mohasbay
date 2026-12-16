export type DataFailure = "missing" | "other" | null;

/** Missing schema is not an empty balance; never silently treat it as zero. */
export function dataFailure(error: unknown): DataFailure {
  if (!error) return null;
  if (typeof error === "object" && "code" in error) {
    const code = String(error.code);
    if (["PGRST205", "PGRST202", "42P01", "42883"].includes(code)) return "missing";
  }
  return "other";
}