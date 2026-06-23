import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { ActiveModule, ProviderModule } from "@/lib/providerModules";

export const useProviderModulesCatalog = () => {
  const [modules, setModules] = useState<ProviderModule[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data } = await supabase
        .from("provider_modules")
        .select("*")
        .order("sort_order", { ascending: true });
      if (mounted) {
        setModules((data ?? []) as unknown as ProviderModule[]);
        setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  return { modules, loading };
};

export const useActiveModules = (providerId: string | null | undefined) => {
  const [active, setActive] = useState<ActiveModule[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = async () => {
    if (!providerId) {
      setActive([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from("provider_active_modules")
      .select("*")
      .eq("provider_id", providerId);
    setActive((data ?? []) as unknown as ActiveModule[]);
    setLoading(false);
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providerId]);

  return { active, loading, reload };
};
