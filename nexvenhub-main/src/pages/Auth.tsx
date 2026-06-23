import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { Sparkles, Eye, EyeOff } from "lucide-react";
import nexvenhubIcon from "@/assets/nexvenhub-icon.jpeg";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { validateEmailForSignup } from "@/lib/disposableEmails";
import { LiveSplash } from "@/components/auth/LiveSplash";
import { SEO } from "@/components/SEO";


const signUpSchema = z
  .object({
    displayName: z.string().trim().min(2, "Au moins 2 caractères").max(80),
    email: z.string().trim().email("Email invalide").max(255),
    password: z.string().min(8, "Au moins 8 caractères").max(72),
    confirmPassword: z.string().min(1, "Confirmez votre mot de passe"),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Les mots de passe ne correspondent pas",
    path: ["confirmPassword"],
  });

const signInSchema = z.object({
  email: z.string().trim().email("Email invalide").max(255),
  password: z.string().min(1, "Mot de passe requis").max(72),
});

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
    <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1S8.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
  </svg>
);

const Auth = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();

  
  const [lastName, setLastName] = useState("");
  const [firstName, setFirstName] = useState("");
  const displayName = `${lastName.trim()} ${firstName.trim()}`.trim();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showSigninPassword, setShowSigninPassword] = useState(false);
  const [showForgotDialog, setShowForgotDialog] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSending, setForgotSending] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate("/", { replace: true });
  }, [user, loading, navigate]);

  const handleGoogle = async () => {
    setGoogleLoading(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
      extraParams: {
        prompt: "select_account",
      },
    });
    if (result.error) {
      setGoogleLoading(false);
      toast({
        title: t("auth.toasts.googleFail"),
        description: result.error.message ?? t("auth.toasts.googleFailDesc"),
        variant: "destructive",
      });
      return;
    }
    if (result.redirected) return;
    navigate("/", { replace: true });
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = signUpSchema.safeParse({ displayName, email, password, confirmPassword });
    if (!parsed.success) {
      toast({ title: t("auth.toasts.checkInfo"), description: parsed.error.errors[0].message, variant: "destructive" });
      return;
    }
    const emailCheck = validateEmailForSignup(parsed.data.email);
    if (emailCheck.ok === false) {
      toast({
        title: "Adresse e-mail invalide",
        description: emailCheck.reason === "disposable"
          ? "Les adresses e-mail temporaires/jetables ne sont pas autorisées."
          : "Veuillez saisir une adresse e-mail valide.",
        variant: "destructive",
      });
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: `https://www.nexvenhub.com/choisir-role`,
        data: { display_name: parsed.data.displayName },
      },
    });
    setSubmitting(false);
    if (error) {
      toast({
        title: t("auth.toasts.signupFail"),
        description: error.message.includes("registered") ? t("auth.toasts.emailUsed") : error.message,
        variant: "destructive",
      });
      return;
    }
    toast({
      title: "Compte créé 🎉",
      description: "Vérifiez votre boîte mail pour activer votre compte.",
    });
    navigate(`/verifier-email?email=${encodeURIComponent(parsed.data.email)}`, { replace: true });
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      toast({ title: t("auth.toasts.checkInfo"), description: parsed.error.errors[0].message, variant: "destructive" });
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    setSubmitting(false);
    if (error) {
      const isUnconfirmed =
        error.message.toLowerCase().includes("not confirmed") ||
        error.message.toLowerCase().includes("email not confirmed");
      if (isUnconfirmed) {
        toast({
          title: "E-mail non vérifié",
          description: "Veuillez vérifier votre adresse e-mail avant de continuer.",
          variant: "destructive",
        });
        navigate(`/verifier-email?email=${encodeURIComponent(parsed.data.email)}`);
        return;
      }
      toast({
        title: t("auth.toasts.signinFail"),
        description: error.message.includes("Invalid") ? t("auth.toasts.invalidCreds") : error.message,
        variant: "destructive",
      });
      return;
    }
    toast({ title: t("auth.toasts.welcome"), description: t("auth.toasts.welcomeDesc") });
    navigate("/", { replace: true });
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim() || !z.string().email().safeParse(forgotEmail).success) {
      toast({ title: t("auth.toasts.checkInfo"), description: t("auth.emailPlaceholder"), variant: "destructive" });
      return;
    }
    setForgotSending(true);
    const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
      redirectTo: `${window.location.origin}/parametres#security`,
    });
    setForgotSending(false);
    if (error) {
      toast({ title: t("auth.toasts.signupFail"), description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: t("auth.resetSent"), description: t("auth.resetSentDesc") });
    setShowForgotDialog(false);
    setForgotEmail("");
  };

  const GoogleButton = ({ label }: { label: string }) => (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="h-12 w-full sm:h-13"
      onClick={handleGoogle}
      disabled={googleLoading}
    >
      <GoogleIcon />
      {googleLoading ? t("auth.redirecting") : label}
    </Button>
  );

  const Divider = () => (
    <div className="relative my-5">
      <div className="absolute inset-0 flex items-center">
        <span className="w-full border-t border-border" />
      </div>
      <div className="relative flex justify-center text-xs uppercase">
        <span className="bg-card px-2 text-muted-foreground">{t("common.or")}</span>
      </div>
    </div>
  );

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
      <SEO
        title="Connexion & Inscription"
        description="Connectez-vous ou créez votre compte NexvenHub pour organiser, monétiser et découvrir des événements inoubliables."
        pathname="/auth"
        noindex
      />
      {/* Splash gauche : logo + branding + cards live (caché sur mobile) */}
      <LiveSplash />

      {/* Partie droite : connexion / inscription */}
      <div className="flex min-h-screen items-center justify-center bg-background p-3 sm:p-8">
        <div className="w-full max-w-md">
          {/* Logo mobile (le splash gauche est masqué < lg) */}
          <Link to="/" className="mb-4 flex items-center justify-center gap-2 lg:hidden">
            <span className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl shadow-glow ring-1 ring-primary/30">
              <img src={nexvenhubIcon} alt="NexvenHub" className="h-full w-full object-cover animate-[pulse_3s_ease-in-out_infinite]" />
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight">NexvenHub</span>
          </Link>

          <Card className="border-border/60 shadow-lg">
            <CardHeader className="space-y-1 px-5 pt-6 pb-4 text-center sm:px-6 sm:pt-8">
              <CardTitle className="font-display text-2xl sm:text-3xl">{t("auth.welcome")}</CardTitle>
              <CardDescription className="text-sm">{t("auth.subtitle")}</CardDescription>
            </CardHeader>
            <CardContent className="px-5 pb-6 sm:px-6 sm:pb-8">
              <Tabs defaultValue="signup" className="w-full">
                <TabsList className="grid h-11 w-full grid-cols-2">
                  <TabsTrigger value="signup" className="text-sm">{t("auth.signupTab")}</TabsTrigger>
                  <TabsTrigger value="signin" className="text-sm">{t("auth.signinTab")}</TabsTrigger>
                </TabsList>

                <TabsContent value="signup" className="mt-5">
                  <GoogleButton label={t("auth.signupGoogle")} />
                  <Divider />

                  <form onSubmit={handleSignUp} className="space-y-4">


                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-lastname">Nom</Label>
                        <Input id="signup-lastname" className="h-12 text-base sm:h-10 sm:text-sm" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Nom" required />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-firstname">Prénom</Label>
                        <Input id="signup-firstname" className="h-12 text-base sm:h-10 sm:text-sm" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Prénom" required />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-email">{t("auth.email")}</Label>
                      <Input id="signup-email" className="h-12 text-base sm:h-10 sm:text-sm" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("auth.emailPlaceholder")} required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-password">{t("auth.password")}</Label>
                      <div className="relative">
                        <Input id="signup-password" className="h-12 text-base sm:h-10 sm:text-sm pr-10" type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("auth.passwordHint")} required />
                        <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" tabIndex={-1} aria-label={showPassword ? "Masquer" : "Afficher"}>
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-confirm">{t("auth.confirmPassword")}</Label>
                      <div className="relative">
                        <Input
                          id="signup-confirm"
                          className="h-12 text-base sm:h-10 sm:text-sm pr-10"
                          type={showConfirmPassword ? "text" : "password"}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder={t("auth.confirmPasswordPlaceholder")}
                          required
                        />
                        <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" tabIndex={-1} aria-label={showConfirmPassword ? "Masquer" : "Afficher"}>
                          {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {confirmPassword.length > 0 && confirmPassword !== password && (
                        <p className="text-xs text-destructive">{t("auth.passwordsMismatch")}</p>
                      )}
                    </div>

                    <Button type="submit" variant="hero" size="lg" className="h-12 w-full sm:h-13" disabled={submitting}>
                      {submitting ? t("auth.creating") : t("auth.createAccount")}
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="signin" className="mt-5">
                  <GoogleButton label={t("auth.signinGoogle")} />
                  <Divider />

                  <form onSubmit={handleSignIn} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="signin-email">{t("auth.email")}</Label>
                      <Input id="signin-email" className="h-12 text-base sm:h-10 sm:text-sm" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("auth.emailPlaceholder")} required />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="signin-password">{t("auth.password")}</Label>
                        <button
                          type="button"
                          onClick={() => setShowForgotDialog(true)}
                          className="text-xs text-primary hover:underline"
                        >
                          {t("auth.forgotPassword")}
                        </button>
                      </div>
                      <div className="relative">
                        <Input id="signin-password" className="h-12 text-base sm:h-10 sm:text-sm pr-10" type={showSigninPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                        <button type="button" onClick={() => setShowSigninPassword(!showSigninPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" tabIndex={-1} aria-label={showSigninPassword ? "Masquer" : "Afficher"}>
                          {showSigninPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <Button type="submit" variant="hero" size="lg" className="h-12 w-full sm:h-13" disabled={submitting}>
                      {submitting ? t("auth.signingIn") : t("auth.signin")}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={showForgotDialog} onOpenChange={setShowForgotDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("auth.resetPasswordTitle")}</DialogTitle>
            <DialogDescription>{t("auth.resetPasswordDesc")}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleForgotPassword} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="forgot-email">{t("auth.email")}</Label>
              <Input
                id="forgot-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder={t("auth.emailPlaceholder")}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={forgotSending}>
              {forgotSending ? t("auth.sending") : t("auth.sendResetLink")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Auth;
