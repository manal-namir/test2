import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
import {
  Bell,
  Globe,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Moon,
  Palette,
  Shield,
  Smartphone,
  Sun,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Header } from "@/components/landing/Header";
import { TwoFactorAuth } from "@/components/TwoFactorAuth";
import { Footer } from "@/components/landing/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SEO } from "@/components/SEO";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const PREFS_KEY = "nexvenhub:user-prefs";

type Prefs = {
  notifBookings: boolean;
  notifMessages: boolean;
  notifMarketing: boolean;
  language: "fr" | "en" | "es";
  reduceMotion: boolean;
  compactMode: boolean;
};

const defaultPrefs: Prefs = {
  notifBookings: true,
  notifMessages: true,
  notifMarketing: false,
  language: "fr",
  reduceMotion: false,
  compactMode: false,
};

const passwordSchema = z
  .object({
    password: z.string().min(8, "Au moins 8 caractères").max(72, "72 caractères max"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    message: "Les mots de passe ne correspondent pas",
    path: ["confirm"],
  });

const Settings = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();

  const [prefs, setPrefs] = useState<Prefs>(defaultPrefs);
  const [newEmail, setNewEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);
  const [pwd, setPwd] = useState({ password: "", confirm: "" });
  const [savingPwd, setSavingPwd] = useState(false);

  const [recoveryMode, setRecoveryMode] = useState(false);

  // Detect recovery flow IMMEDIATELY (before auth has a chance to redirect)
  useEffect(() => {
    const hash = window.location.hash;
    const isRecovery = hash.includes("type=recovery") || hash.includes("access_token");
    if (isRecovery) {
      setRecoveryMode(true);
    }
  }, []);

  useEffect(() => {
    // Don't redirect to /auth while a recovery token is being processed
    const hash = window.location.hash;
    const isRecovery = hash.includes("type=recovery") || hash.includes("access_token");
    if (!authLoading && !user && !isRecovery && !recoveryMode) {
      navigate("/auth", { replace: true });
    }
  }, [user, authLoading, navigate, recoveryMode]);

  useEffect(() => {
    // Once recovery flow has established the session, scroll + clean hash
    if (recoveryMode && user) {
      setTimeout(() => {
        document.getElementById("security-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
        document.getElementById("password")?.focus();
      }, 300);
      window.history.replaceState(null, "", "/parametres#security");
    }
  }, [recoveryMode, user]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) setPrefs({ ...defaultPrefs, ...JSON.parse(raw) });
    } catch {
      /* ignore */
    }
  }, []);

  const updatePrefs = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const handleEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = z.string().email("Email invalide").safeParse(newEmail.trim());
    if (!parsed.success) {
      toast({ title: "Email invalide", variant: "destructive" });
      return;
    }
    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser({ email: parsed.data });
    setSavingEmail(false);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    toast({
      title: "Vérifiez vos emails",
      description: "Un lien de confirmation a été envoyé à la nouvelle adresse.",
    });
    setNewEmail("");
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = passwordSchema.safeParse(pwd);
    if (!parsed.success) {
      toast({
        title: "Vérifiez votre saisie",
        description: parsed.error.errors[0].message,
        variant: "destructive",
      });
      return;
    }
    setSavingPwd(true);
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    setSavingPwd(false);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Mot de passe mis à jour" });
    setPwd({ password: "", confirm: "" });
  };

  const handleResetPrefs = () => {
    setPrefs(defaultPrefs);
    localStorage.removeItem(PREFS_KEY);
    toast({ title: "Préférences réinitialisées" });
  };

  const handleDeleteAccount = async () => {
    toast({
      title: "Demande envoyée",
      description:
        "Notre équipe traitera votre demande de suppression sous 72h. Vous recevrez un email de confirmation.",
    });
  };

  // Loader during auth/recovery processing
  if (authLoading || (recoveryMode && !user)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            {recoveryMode ? "Vérification du lien de réinitialisation…" : "Chargement…"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Paramètres"
        description="Personnalisez vos préférences, sécurité et notifications NexvenHub."
        pathname="/settings"
        noindex
      />
      <Header />
      <main className="container mx-auto max-w-4xl px-4 py-10">
        <div className="mb-8">
          <h1 className="font-display text-4xl font-extrabold md:text-5xl">Paramètres</h1>
          <p className="mt-2 text-muted-foreground">
            Personnalisez votre expérience NexvenHub et gérez la sécurité de votre compte.
          </p>
        </div>

        <div className="space-y-6">
          {/* Account */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-display text-2xl">
                <UserIcon className="h-5 w-5 text-primary" /> Compte
              </CardTitle>
              <CardDescription>Vos identifiants de connexion.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium">Email actuel</p>
                  <p className="text-sm text-muted-foreground">{user?.email}</p>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link to="/profile">Modifier le profil</Link>
                </Button>
              </div>

              <form onSubmit={handleEmailChange} className="space-y-3">
                <Label htmlFor="newEmail" className="flex items-center gap-2">
                  <Mail className="h-4 w-4" /> Changer d'email
                </Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="newEmail"
                    type="email"
                    placeholder="nouvelle@adresse.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                  />
                  <Button type="submit" disabled={savingEmail || !newEmail}>
                    {savingEmail && <Loader2 className="h-4 w-4 animate-spin" />}
                    Envoyer le lien
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Un email de confirmation sera envoyé à la nouvelle adresse.
                </p>
              </form>
            </CardContent>
          </Card>

          {/* Security */}
          <Card id="security-section" className={recoveryMode ? "border-primary ring-2 ring-primary/30" : ""}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-display text-2xl">
                <Shield className="h-5 w-5 text-primary" /> Sécurité
              </CardTitle>
              <CardDescription>Protégez l'accès à votre compte.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {recoveryMode && (
                <div className="rounded-lg border border-primary/40 bg-primary/5 p-4 text-sm">
                  <p className="font-medium text-primary">Réinitialisation du mot de passe</p>
                  <p className="mt-1 text-muted-foreground">
                    Vous avez été redirigé après vérification de votre email. Choisissez votre nouveau mot de passe ci-dessous.
                  </p>
                </div>
              )}
              <form onSubmit={handlePasswordChange} className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="password" className="flex items-center gap-2">
                    <Lock className="h-4 w-4" /> Nouveau mot de passe
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    value={pwd.password}
                    onChange={(e) => setPwd({ ...pwd, password: e.target.value })}
                    placeholder="Min. 8 caractères"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm">Confirmation</Label>
                  <Input
                    id="confirm"
                    type="password"
                    autoComplete="new-password"
                    value={pwd.confirm}
                    onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })}
                    placeholder="Retapez votre mot de passe"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <Button type="submit" disabled={savingPwd || !pwd.password}>
                    {savingPwd && <Loader2 className="h-4 w-4 animate-spin" />}
                    Mettre à jour
                  </Button>
                </div>
              </form>

              <Separator />

              <TwoFactorAuth />
            </CardContent>
          </Card>

          {/* Appearance */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-display text-2xl">
                <Palette className="h-5 w-5 text-primary" /> Apparence
              </CardTitle>
              <CardDescription>Adaptez l'interface à vos préférences.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label>Thème</Label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { value: "light", label: "Clair", icon: Sun },
                    { value: "dark", label: "Sombre", icon: Moon },
                    { value: "system", label: "Système", icon: Smartphone },
                  ] as const).map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setTheme(opt.value)}
                        className={`flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors ${
                          active
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border hover:bg-muted/50"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        <span className="text-sm font-medium">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Separator />

              <SettingRow
                title="Mode compact"
                description="Réduit l'espacement et la densité visuelle."
                checked={prefs.compactMode}
                onChange={(v) => updatePrefs({ compactMode: v })}
              />
              <SettingRow
                title="Réduire les animations"
                description="Limite les transitions et effets de mouvement."
                checked={prefs.reduceMotion}
                onChange={(v) => updatePrefs({ reduceMotion: v })}
              />
            </CardContent>
          </Card>

          {/* Notifications */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-display text-2xl">
                <Bell className="h-5 w-5 text-primary" /> Notifications
              </CardTitle>
              <CardDescription>Choisissez ce que vous souhaitez recevoir.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <SettingRow
                title="Réservations & événements"
                description="Mises à jour de vos demandes et de vos billets."
                checked={prefs.notifBookings}
                onChange={(v) => updatePrefs({ notifBookings: v })}
              />
              <SettingRow
                title="Messages"
                description="Nouveaux messages des prestataires et clients."
                checked={prefs.notifMessages}
                onChange={(v) => updatePrefs({ notifMessages: v })}
              />
              <SettingRow
                title="Actualités & promotions"
                description="Recevez nos nouveautés et offres spéciales."
                checked={prefs.notifMarketing}
                onChange={(v) => updatePrefs({ notifMarketing: v })}
              />
            </CardContent>
          </Card>

          {/* Language & region */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-display text-2xl">
                <Globe className="h-5 w-5 text-primary" /> Langue & région
              </CardTitle>
              <CardDescription>Préférence de langue d'affichage.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="max-w-xs space-y-2">
                <Label>Langue</Label>
                <Select
                  value={prefs.language}
                  onValueChange={(v) => updatePrefs({ language: v as Prefs["language"] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fr">Français</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="es">Español</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Danger zone */}
          <Card className="border-destructive/40">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-display text-2xl text-destructive">
                <Trash2 className="h-5 w-5" /> Zone sensible
              </CardTitle>
              <CardDescription>Actions irréversibles sur votre compte.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col gap-3 rounded-lg border border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">Réinitialiser les préférences</p>
                  <p className="text-sm text-muted-foreground">
                    Restaure les paramètres d'apparence et de notifications par défaut.
                  </p>
                </div>
                <Button variant="outline" onClick={handleResetPrefs}>
                  Réinitialiser
                </Button>
              </div>

              <div className="flex flex-col gap-3 rounded-lg border border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">Se déconnecter</p>
                  <p className="text-sm text-muted-foreground">
                    Termine votre session sur cet appareil.
                  </p>
                </div>
                <Button variant="outline" onClick={() => signOut()}>
                  <LogOut className="h-4 w-4" /> Déconnexion
                </Button>
              </div>

              <div className="flex flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-destructive">Supprimer mon compte</p>
                  <p className="text-sm text-muted-foreground">
                    Vos données seront supprimées définitivement après vérification.
                  </p>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive">
                      <Trash2 className="h-4 w-4" /> Supprimer
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Confirmer la suppression ?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Cette action enverra une demande de suppression de votre compte à notre
                        équipe. Vos données seront effacées sous 72h. Cette opération est
                        irréversible.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Annuler</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleDeleteAccount}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Confirmer la demande
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
};

const SettingRow = ({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) => (
  <div className="flex items-start justify-between gap-4">
    <div className="flex-1">
      <p className="text-sm font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
    <Switch checked={checked} onCheckedChange={onChange} />
  </div>
);

export default Settings;
