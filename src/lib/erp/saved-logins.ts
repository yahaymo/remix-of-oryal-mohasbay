/** Accounts that signed in on this device, shown as quick-pick tiles (name + PIN). Only names/logins are stored, never passwords. */
export type SavedLogin = { login: string; name: string };
const KEY = "erp.savedLogins";

export function mergeLogin(list: SavedLogin[], item: SavedLogin): SavedLogin[] {
  return [item, ...list.filter((x) => x.login !== item.login)].slice(0, 8);
}
export function loadSavedLogins(): SavedLogin[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
export function rememberLogin(item: SavedLogin) {
  if (!item.login) return;
  try { localStorage.setItem(KEY, JSON.stringify(mergeLogin(loadSavedLogins(), item))); } catch { /* ignore */ }
}
export function forgetLogin(login: string) {
  try { localStorage.setItem(KEY, JSON.stringify(loadSavedLogins().filter((x) => x.login !== login))); } catch { /* ignore */ }
}
