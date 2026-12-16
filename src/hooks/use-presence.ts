import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isOnline } from "@/lib/erp/connectivity";

const BEAT_MS = 2 * 60_000;

/** Reports "I'm using the app" every 2 minutes while the page is visible, for the admin's online list. */
export function usePresenceHeartbeat(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return;
    const beat = () => {
      if (document.visibilityState !== "visible" || !isOnline()) return;
      void supabase.from("user_presence").upsert({ user_id: userId, last_seen_at: new Date().toISOString() }, { onConflict: "user_id" });
    };
    beat();
    const t = window.setInterval(beat, BEAT_MS);
    document.addEventListener("visibilitychange", beat);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", beat);
    };
  }, [userId]);
}
