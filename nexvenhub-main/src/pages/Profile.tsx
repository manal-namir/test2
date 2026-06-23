import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Loader2, Shield, Mail, Calendar, Briefcase, User as UserIcon, Camera, Eye, Phone, Sparkles, BarChart3 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ProviderProfileForm } from "@/components/ProviderProfileForm";
import { BookingsManager } from "@/components/BookingsManager";
import { COUNTRIES } from "@/lib/countries";
import type { Database } from "@/integrations/supabase/types";
import { SEO } from "@/components/SEO";

type AppRole = Database["public"]["Enums"]["app_role"];

const roleLabels: Record<AppRole, { label: string; icon: typeof Calendar; color: string }> = {
  organisateur: { label: "Organisateur", icon: Calendar, color: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  prestataire: { label: "Prestataire", icon: Briefcase, color: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  client: { label: "Client", icon: UserIcon, color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  admin: { label: "Admin", icon: Shield, color: "bg-primary/10 text-primary" },
};

const profileSchema = z.object({
  display_name: z.string().trim().min(2, "Au moins 2 caractères").max(80, "80 caractères max"),
  phone: z
    .string()
    .trim()
    .max(30, "30 caractères max")
    .regex(/^[+\d\s().-]*$/, "Numéro invalide")
    .optional()
    .or(z.literal("")),
  bio: z.string().trim().max(500, "500 caractères max").optional().or(z.literal("")),
  avatar_url: z.string().trim().url("URL invalide").max(500).optional().or(z.literal("")),
  country: z.string().trim().max(80).optional().or(z.literal("")),
  city: z.string().trim().max(120).optional().or(z.literal("")),
});

const Profile = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [providerId, setProviderId] = useState<string | null>(null);
  const [form, setForm] = useState({ display_name: "", phone: "", bio: "", avatar_url: "", country: "", city: "" });
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const isProvider = roles.includes("prestataire");

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth", { replace: true });
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);
      const [{ data: profile }, { data: roleRows }, { data: providerRow }] = await Promise.all([
        supabase
          .from("profiles")
          .select("display_name, phone, bio, avatar_url, country, city")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id),
        supabase.from("providers").select("id").eq("owner_id", user.id).maybeSingle(),
      ]);

      setForm({
        display_name: profile?.display_name ?? "",
        phone: profile?.phone ?? "",
        bio: profile?.bio ?? "",
        avatar_url: profile?.avatar_url ?? "",
        country: (profile as any)?.country ?? "",
        city: (profile as any)?.city ?? "",
      });
      setRoles((roleRows ?? []).map((r) => r.role as AppRole));
      setProviderId(providerRow?.id ?? null);
      setLoading(false);
    };
    load();
  }, [user]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Fichier trop volumineux", description: "Maximum 5 Mo.", variant: "destructive" });
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast({ title: "Format invalide", description: "Veuillez choisir une image.", variant: "destructive" });
      return;
    }
    setUploadingAvatar(true);
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("provider-media")
      .upload(path, file, { cacheControl: "3600", upsert: false });
    if (upErr) {
      setUploadingAvatar(false);
      toast({ title: "Échec de l'upload", description: upErr.message, variant: "destructive" });
      return;
    }
    const { data: pub } = supabase.storage.from("provider-media").getPublicUrl(path);
    const url = pub.publicUrl;
    await supabase
      .from("profiles")
      .upsert({ user_id: user.id, avatar_url: url }, { onConflict: "user_id" });
    setForm((f) => ({ ...f, avatar_url: url }));
    setUploadingAvatar(false);
    toast({ title: "Photo de profil mise à jour" });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const parsed = profileSchema.safeParse(form);
    if (!parsed.success) {
      toast({
        title: "Vérifiez vos informations",
        description: parsed.error.errors[0].message,
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    const payload = {
      user_id: user.id,
      display_name: parsed.data.display_name,
      phone: parsed.data.phone || null,
      bio: parsed.data.bio || null,
      avatar_url: parsed.data.avatar_url || null,
      country: parsed.data.country || null,
      city: parsed.data.city || null,
    } as any;

    const { error } = await supabase
      .from("profiles")
      .upsert(payload, { onConflict: "user_id" });

    setSaving(false);

    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Profil mis à jour", description: "Vos modifications ont été enregistrées." });
  };

  const initials = (form.display_name || user?.email || "?")
    .split(" ")
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Mon profil"
        description="Gérez vos informations, rôles et préférences sur NexvenHub."
        pathname="/profile"
        noindex
      />
      <Header />
      <main className="container mx-auto max-w-4xl px-4 py-10">
        <div className="mb-8">
          <h1 className="font-display text-4xl font-extrabold md:text-5xl">Mon profil</h1>
          <p className="mt-2 text-muted-foreground">Gérez vos informations personnelles et votre identité publique.</p>
        </div>

        {loading || authLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-96 rounded-2xl" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Identity card */}
            <Card className="overflow-hidden border-border/60">
              {isProvider && (
                <div className="h-20 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent" />
              )}
              <CardContent
                className={`flex flex-col items-start gap-6 p-6 sm:flex-row sm:items-center ${
                  isProvider ? "-mt-12 sm:-mt-14" : ""
                }`}
              >
                <div className="relative">
                  <Avatar className="h-28 w-28 ring-4 ring-background shadow-lg">
                    <AvatarImage src={form.avatar_url || undefined} alt={form.display_name} />
                    <AvatarFallback className="bg-gradient-coral text-3xl font-bold text-primary-foreground">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarUpload}
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="absolute bottom-0 right-0 grid h-9 w-9 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-md transition hover:scale-105 disabled:opacity-60"
                    aria-label="Changer la photo de profil"
                  >
                    {uploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                  </button>
                </div>
                <div className="flex-1">
                  <h2 className="font-display text-2xl font-bold">{form.display_name || "Sans nom"}</h2>
                  <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                    <Mail className="h-4 w-4" /> {user?.email}
                  </p>
                  {form.phone && (
                    <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                      <Phone className="h-4 w-4" /> {form.phone}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {roles.length === 0 ? (
                      <Badge variant="secondary">Aucun rôle</Badge>
                    ) : (
                      roles.map((r) => {
                        const meta = roleLabels[r];
                        const Icon = meta.icon;
                        return (
                          <span
                            key={r}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${meta.color}`}
                          >
                            <Icon className="h-3.5 w-3.5" /> {meta.label}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
                {isProvider && (
                  <div className="flex flex-col gap-2 sm:items-end">
                    {providerId && (
                      <Button asChild variant="hero" size="sm">
                        <Link to={`/provider/${providerId}`}>
                          <Eye className="h-4 w-4" /> Aperçu public
                        </Link>
                      </Button>
                    )}
                    <Button asChild variant="outline" size="sm">
                      <Link to="/marketplace">Voir la marketplace</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Edit form */}
            <Card className="border-border/60">
              <CardHeader>
                <CardTitle className="font-display text-2xl">Informations personnelles</CardTitle>
                <CardDescription>
                  {isProvider
                    ? "Ces informations apparaissent sur votre fiche prestataire publique. Soignez-les pour inspirer confiance."
                    : "Ces informations apparaîtront sur votre profil public."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isProvider && (() => {
                  const checks = [
                    !!form.display_name,
                    !!form.avatar_url,
                    !!form.phone,
                    (form.bio?.length ?? 0) >= 40,
                  ];
                  const done = checks.filter(Boolean).length;
                  const pct = Math.round((done / checks.length) * 100);
                  return (
                    <div className="mb-6 rounded-xl border border-border/60 bg-muted/30 p-4">
                      <div className="mb-2 flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 font-medium">
                          <Sparkles className="h-4 w-4 text-primary" />
                          Profil complété à {pct}%
                        </span>
                        <span className="text-xs text-muted-foreground">{done}/4</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary to-primary/70 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {pct < 100 && (
                        <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                          {!form.display_name && <li>• Ajoutez votre nom complet</li>}
                          {!form.avatar_url && <li>• Ajoutez une photo de profil</li>}
                          {!form.phone && <li>• Renseignez un numéro de téléphone</li>}
                          {(form.bio?.length ?? 0) < 40 && <li>• Rédigez une bio d'au moins 40 caractères</li>}
                        </ul>
                      )}
                    </div>
                  );
                })()}
                <form onSubmit={handleSave} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="display_name">
                      {isProvider ? "Nom du contact / responsable" : "Nom complet"}
                    </Label>
                    <Input
                      id="display_name"
                      value={form.display_name}
                      onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                      placeholder="Jean Dupont"
                      maxLength={80}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone" className="flex items-center gap-2">
                      Téléphone
                      {isProvider && (
                        <span className="text-xs font-normal text-muted-foreground">
                          (visible par les clients pour vous contacter)
                        </span>
                      )}
                    </Label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="phone"
                        type="tel"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="+33 6 12 34 56 78"
                        className="pl-9"
                        maxLength={30}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="country">Pays</Label>
                    <Select
                      value={form.country || undefined}
                      onValueChange={(v) => setForm({ ...form, country: v })}
                    >
                      <SelectTrigger id="country">
                        <SelectValue placeholder="Sélectionnez votre pays" />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        {COUNTRIES.map((c) => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Permet d'afficher les villes de votre pays dans la marketplace.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="city">Ville</Label>
                    <Input
                      id="city"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      placeholder="Paris"
                      maxLength={120}
                    />
                    <p className="text-xs text-muted-foreground">
                      Utilisée pour préremplir le filtre Ville dans la marketplace.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="bio">
                      {isProvider ? "Présentation professionnelle" : "Bio"}
                    </Label>
                    <Textarea
                      id="bio"
                      value={form.bio}
                      onChange={(e) => setForm({ ...form, bio: e.target.value })}
                      placeholder={
                        isProvider
                          ? "Présentez votre activité, votre expérience et ce qui vous distingue…"
                          : "Parlez-nous de vous…"
                      }
                      maxLength={500}
                      rows={5}
                    />
                    <p className="text-right text-xs text-muted-foreground">{form.bio.length}/500</p>
                  </div>


                  <div className="flex justify-end">
                    <Button type="submit" variant="hero" size="lg" disabled={saving}>
                      {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                      {saving ? "Enregistrement…" : "Enregistrer les modifications"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            

            {isProvider && providerId && (
              <Card>
                <CardContent className="p-5">
                  <Link
                    to="/provider-dashboard"
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="rounded-md bg-primary/10 p-2 text-primary">
                        <BarChart3 className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-semibold">Tableau de bord</p>
                        <p className="text-sm text-muted-foreground">Vos stats et performances</p>
                      </div>
                    </div>
                    <span className="text-sm font-medium text-primary">Voir →</span>
                  </Link>
                </CardContent>
              </Card>
            )}

            {roles.includes("prestataire") && <ProviderProfileForm />}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default Profile;
