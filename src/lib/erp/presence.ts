/** "Online now" when the app reported activity in the last few minutes. */
export const ONLINE_WINDOW_MS = 3 * 60_000;

export function presenceLabel(lastSeen: string | null | undefined, now: Date = new Date()): { online: boolean; label: string } {
  if (!lastSeen) return { online: false, label: "لم يدخل بعد" };
  const diff = now.getTime() - new Date(lastSeen).getTime();
  if (diff < ONLINE_WINDOW_MS) return { online: true, label: "متصل الآن" };
  const min = Math.floor(diff / 60_000);
  if (min < 60) return { online: false, label: `آخر ظهور قبل ${min} دقيقة` };
  const h = Math.floor(min / 60);
  if (h < 24) return { online: false, label: `آخر ظهور قبل ${h} ساعة` };
  const d = Math.floor(h / 24);
  return { online: false, label: `آخر ظهور قبل ${d} يوم` };
}
