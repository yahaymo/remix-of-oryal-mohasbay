/** Why the admin may not delete this account, or null when deletion is allowed. */
export function userRemovalBlock(actorId: string, targetId: string, targetIsAdmin: boolean, adminCount: number): string | null {
  if (actorId === targetId) return "لا يمكنك حذف حسابك أنت";
  if (targetIsAdmin && adminCount <= 1) return "لا يمكن حذف آخر مدير نظام";
  return null;
}

/** Why the admin may not take this role away, or null when allowed. */
export function roleRemovalBlock(actorId: string, targetId: string, role: string): string | null {
  if (actorId === targetId && role === "admin") return "لا يمكنك سحب صلاحية مدير النظام من نفسك";
  return null;
}
