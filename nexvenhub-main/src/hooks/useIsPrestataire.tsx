import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";

export const useIsPrestataire = () => {
  const { user, loading: authLoading } = useAuth();
  const [isPrestataire, setIsPrestataire] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setIsPrestataire(false);
      setLoading(false);
      return;
    }
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "prestataire")
      .maybeSingle()
      .then(({ data }) => {
        setIsPrestataire(!!data);
        setLoading(false);
      });
  }, [user, authLoading]);

  return { isPrestataire, loading: loading || authLoading };
};
