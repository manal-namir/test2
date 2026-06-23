import { useEffect, useMemo, useState } from "react";
import { Loader2, Puzzle, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  useActiveModules,
  useProviderModulesCatalog,
} from "@/hooks/useProviderModules";
import {
  formatFieldValue,
  getModuleValues,
  setModuleValues,
  type CustomFieldsByModule,
  type ProviderModule,
} from "@/lib/providerModules";
import { DynamicFieldRenderer } from "./DynamicFieldRenderer";

interface Props {
  providerId: string;
}

/**
 * Owner-side manager: enable/disable modules and fill their custom fields.
 * Values are persisted to providers.custom_fields[moduleSlug].
 */
export const ModulesManager = ({ providerId }: Props) => {
  const { toast } = useToast();
  const { modules, loading: catLoading } = useProviderModulesCatalog();
  const { active, loading: actLoading, reload } = useActiveModules(providerId);
  const [customFields, setCustomFields] = useState<CustomFieldsByModule>({});
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("providers")
        .select("custom_fields")
        .eq("id", providerId)
        .maybeSingle();
      const cf = (data?.custom_fields as CustomFieldsByModule | null) ?? {};
      setCustomFields(cf || {});
    })();
  }, [providerId]);

  const activeSlugs = useMemo(
    () => new Set(active.filter((a) => a.enabled).map((a) => a.module_slug)),
    [active],
  );

  const toggleModule = async (mod: ProviderModule, enable: boolean) => {
    if (enable) {
      const { error } = await supabase
        .from("provider_active_modules")
        .upsert(
          { provider_id: providerId, module_slug: mod.slug, enabled: true },
          { onConflict: "provider_id,module_slug" },
        );
      if (error) {
        toast({ title: "Erreur", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: `Module « ${mod.name} » activé` });
    } else {
      const { error } = await supabase
        .from("provider_active_modules")
        .delete()
        .eq("provider_id", providerId)
        .eq("module_slug", mod.slug);
      if (error) {
        toast({ title: "Erreur", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: `Module « ${mod.name} » désactivé` });
    }
    reload();
  };

  const updateField = (slug: string, key: string, val: unknown) => {
    setCustomFields((prev) => {
      const mod = { ...(prev[slug] ?? {}) };
      mod[key] = val;
      return { ...prev, [slug]: mod };
    });
    setDirty((d) => ({ ...d, [slug]: true }));
  };

  const saveModule = async (slug: string) => {
    setSaving((s) => ({ ...s, [slug]: true }));
    const next = setModuleValues(customFields, slug, customFields[slug] ?? {});
    const { error } = await supabase
      .from("providers")
      .update({ custom_fields: next as never })
      .eq("id", providerId);
    setSaving((s) => ({ ...s, [slug]: false }));
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    setDirty((d) => ({ ...d, [slug]: false }));
    toast({ title: "Modifications enregistrées" });
  };

  if (catLoading || actLoading) {
    return <Skeleton className="h-64 rounded-2xl" />;
  }

  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="font-display text-2xl flex items-center gap-2">
          <Puzzle className="h-5 w-5 text-primary" />
          Modules de votre fiche
        </CardTitle>
        <CardDescription>
          Activez les modules qui correspondent à votre activité. Vous pouvez en activer plusieurs (ex : lieu + traiteur).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {modules.map((mod) => {
          const enabled = activeSlugs.has(mod.slug);
          const values = getModuleValues(customFields, mod.slug);
          return (
            <div key={mod.slug} className="rounded-2xl border border-border/60 bg-card/40 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{mod.name}</h3>
                    {enabled && <Badge variant="secondary">Actif</Badge>}
                  </div>
                  {mod.description && (
                    <p className="mt-1 text-sm text-muted-foreground">{mod.description}</p>
                  )}
                </div>
                <Switch
                  checked={enabled}
                  onCheckedChange={(v) => toggleModule(mod, v)}
                />
              </div>

              {enabled && mod.schema?.fields?.length > 0 && (
                <>
                  <Separator className="my-4" />
                  <div className="grid gap-4 sm:grid-cols-2">
                    {mod.schema.fields.map((field) => (
                      <DynamicFieldRenderer
                        key={field.key}
                        field={field}
                        value={values[field.key]}
                        onChange={(v) => updateField(mod.slug, field.key, v)}
                      />
                    ))}
                  </div>
                  <div className="mt-4 flex justify-end">
                    <Button
                      size="sm"
                      variant={dirty[mod.slug] ? "hero" : "outline"}
                      disabled={!dirty[mod.slug] || saving[mod.slug]}
                      onClick={() => saveModule(mod.slug)}
                    >
                      {saving[mod.slug] && <Loader2 className="h-4 w-4 animate-spin" />}
                      Enregistrer
                    </Button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};

/**
 * Public-facing read-only display of activated modules and their custom field values.
 */
export const ProviderModulesDisplay = ({
  providerId,
  customFields,
}: {
  providerId: string;
  customFields: unknown;
}) => {
  const { modules } = useProviderModulesCatalog();
  const { active } = useActiveModules(providerId);

  const activeMods = useMemo(() => {
    const slugs = new Set(active.filter((a) => a.enabled).map((a) => a.module_slug));
    return modules.filter((m) => slugs.has(m.slug));
  }, [modules, active]);

  if (activeMods.length === 0) return null;

  return (
    <section className="mt-10 space-y-6">
      <h2 className="font-display text-2xl font-bold">Détails du prestataire</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {activeMods.map((mod) => {
          const values = getModuleValues(customFields, mod.slug);
          const filled = mod.schema.fields.filter((f) => {
            const v = values[f.key];
            if (v === null || v === undefined || v === "") return false;
            if (Array.isArray(v) && v.length === 0) return false;
            return true;
          });
          if (filled.length === 0) return null;
          return (
            <Card key={mod.slug} className="border-border/60">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Puzzle className="h-4 w-4 text-primary" />
                  {mod.name}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-2 text-sm">
                  {filled.map((f) => (
                    <div key={f.key} className="flex items-start justify-between gap-3 border-b border-border/40 pb-2 last:border-0">
                      <dt className="text-muted-foreground">{f.label}</dt>
                      <dd className="text-right font-medium">{formatFieldValue(f, values[f.key])}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
};
