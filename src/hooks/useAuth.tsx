import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * Sessionen ska leva tills man loggar ut manuellt.
 * - Vi nollar bara sessionen vid ett riktigt SIGNED_OUT-event.
 * - När appen kommer tillbaka i förgrunden (fliksbyte, iOS-appväxling)
 *   startar vi auto-uppdateringen av token igen och hämtar sessionen på nytt.
 */
export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (!active) return;
      if (event === "SIGNED_OUT") {
        setSession(null);
      } else if (next) {
        setSession(next);
      }
      setLoading(false);
    });

    const sync = async () => {
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (data.session) setSession(data.session);
      setLoading(false);
    };

    void sync();

    const onVisible = () => {
      if (document.visibilityState !== "visible") {
        void supabase.auth.stopAutoRefresh();
        return;
      }
      void supabase.auth.startAutoRefresh();
      void sync();
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("online", onVisible);

    return () => {
      active = false;
      sub.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, []);

  const user: User | null = session?.user ?? null;
  return { session, user, loading };
}
