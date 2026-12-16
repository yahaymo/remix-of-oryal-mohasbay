import { supabase } from "@/integrations/supabase/client";
import { isNetworkError } from "./outbox";

type StoredUser = { id: string; email?: string };

/**
 * The signed-in user as saved on this device, without any network call.
 * Used only while offline, so the app keeps opening with the last session;
 * the backend still checks the real session for every request once online.
 */
export async function storedSessionUser(): Promise<StoredUser | null> {
  try {
    const auth = supabase.auth as unknown as { storage: { getItem(k: string): string | null | Promise<string | null> }; storageKey: string };
    const raw = await auth.storage.getItem(auth.storageKey);
    if (!raw) return null;
    const s = typeof raw === "string" ? JSON.parse(raw) : raw;
    const user = s?.user ?? s?.currentSession?.user;
    return user?.id ? { id: user.id, email: user.email } : null;
  } catch {
    return null;
  }
}

/** Current user id: live session when possible, the device's saved session when offline. */
export async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  if (data.session?.user.id) return data.session.user.id;
  return (await storedSessionUser())?.id ?? null;
}

/** Whether to treat the visitor as signed in; falls back to the saved session only on network failure. */
export async function resolveSignedIn(): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return !!(await storedSessionUser());
  const { data, error } = await supabase.auth.getUser();
  if (data.user) return true;
  if (error && isNetworkError(error)) return !!(await storedSessionUser());
  return false;
}
