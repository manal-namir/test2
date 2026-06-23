import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

const EXEMPT_PATHS = ["/auth", "/choisir-role", "/reset-password", "/verifier-email"];

export const RoleGuard = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [checked, setChecked] = useState<string | null>(null);

  useEffect(() => {
    if (loading || !user) return;
    if (checked === user.id) return;
    if (EXEMPT_PATHS.includes(location.pathname)) return;

    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("role_selected")
        .eq("user_id", user.id)
        .maybeSingle();
      setChecked(user.id);
      if (data && data.role_selected === false) {
        navigate("/choisir-role", { replace: true });
      }
    })();
  }, [user, loading, location.pathname, navigate, checked]);

  return null;
};
