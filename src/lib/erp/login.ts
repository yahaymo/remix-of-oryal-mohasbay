/** Staff accounts created with a plain username get this internal email domain. */
export const STAFF_DOMAIN = "staff.local";

/** Turns "ahmed" into "ahmed@staff.local"; real emails pass through unchanged. */
export function loginToEmail(login: string): string {
  const v = login.trim().toLowerCase();
  return v.includes("@") ? v : `${v}@${STAFF_DOMAIN}`;
}

/** Shows "ahmed" for internal staff emails, otherwise the email itself. */
export function emailToLogin(email: string | null | undefined): string {
  const v = String(email ?? "");
  return v.endsWith(`@${STAFF_DOMAIN}`) ? v.slice(0, -STAFF_DOMAIN.length - 1) : v;
}

export function isValidUsername(login: string): boolean {
  const v = login.trim();
  return v.includes("@") ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) : /^[a-z0-9._-]{3,30}$/i.test(v);
}
