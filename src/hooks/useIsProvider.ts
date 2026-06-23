import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

export function useIsProvider() {
  const { user } = useAuth();
  const [isProvider, setIsProvider] = useState(false);
  const [providerId, setProviderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setIsProvider(false);
      setProviderId(null);
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      const [{ data: roleRows }, { data: providerRow }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", user.id),
        supabase.from("providers").select("id").eq("owner_id", user.id).maybeSingle(),
      ]);
      if (!active) return;
      const roles = (roleRows ?? []).map((r) => r.role);
      setIsProvider(roles.includes("prestataire"));
      setProviderId(providerRow?.id ?? null);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [user]);

  return { isProvider, providerId, loading };
}
