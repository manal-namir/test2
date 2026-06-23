import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Mail, RefreshCw, CheckCircle2, AlertCircle, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { validateEmailForSignup } from "@/lib/disposableEmails";

const MAX_RESENDS = 3;
const COOLDOWN_SECONDS = 60;
const RESEND_KEY = "nv_verify_resends_v1";

type ResendState = { email: string; count: number; lastAt: number };

const loadState = (): ResendState | null => {
  try {
    const raw = localStorage.getItem(RESEND_KEY);
    return raw ? (JSON.parse(raw) as ResendState) : null;
  } catch {
    return null;
  }
};

const saveState = (s: ResendState) => localStorage.setItem(RESEND_KEY, JSON.stringify(s));

const VerifyEmail = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const [params] = useSearchParams();

  const initialEmail = params.get("email") || user?.email || loadState()?.email || "";
  const [email, setEmail] = useState(initialEmail);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resendCount, setResendCount] = useState(() => {
    const s = loadState();
    return s && s.email === initialEmail ? s.count : 0;
  });

  const redirectTarget = params.get("redirect") || "/";

  // Nettoie le hash/query laissés par Supabase après un lien de vérification
  const cleanUrl = () => {
    const url = new URL(window.location.href);
    url.hash = "";
    ["code", "token", "token_hash", "type", "access_token", "refresh_token", "expires_in", "expires_at", "error", "error_description"].forEach((k) =>
      url.searchParams.delete(k)
    );
    window.history.replaceState({}, "", url.pathname + (url.search || "") + (url.hash || ""));
  };

  const finishVerification = () => {
    cleanUrl();
    toast({ title: "E-mail vérifié ✅", description: "Bienvenue sur NexvenHub !" });
    navigate(redirectTarget, { replace: true });
  };

  // Détecte erreur dans le hash (lien expiré, etc.)
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes("error")) {
      const h = new URLSearchParams(hash.slice(1));
      const desc = h.get("error_description") || "Lien invalide ou expiré.";
      toast({ title: "Vérification échouée", description: decodeURIComponent(desc.replace(/\+/g, " ")), variant: "destructive" });
      cleanUrl();
    }
  }, []);

  // Si déjà vérifié au montage, redirection immédiate
  useEffect(() => {
    if (!loading && user?.email_confirmed_at) {
      finishVerification();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  // Initialise cooldown depuis localStorage
  useEffect(() => {
    const s = loadState();
    if (s && s.email === email) {
      const remaining = COOLDOWN_SECONDS - Math.floor((Date.now() - s.lastAt) / 1000);
      if (remaining > 0) setCooldown(remaining);
    }
  }, [email]);

  // Décompte cooldown
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Polling : vérifie périodiquement si l'email a été confirmé
  useEffect(() => {
    const interval = setInterval(async () => {
      const { data } = await supabase.auth.refreshSession();
      if (data.user?.email_confirmed_at) {
        clearInterval(interval);
        finishVerification();
      }
    }, 4000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleResend = async () => {
    const check = validateEmailForSignup(email);
    if (check.ok === false) {
      toast({
        title: "Adresse e-mail invalide",
        description: check.reason === "disposable"
          ? "Les adresses temporaires ne sont pas autorisées."
          : "Format d'adresse e-mail invalide.",
        variant: "destructive",
      });
      return;
    }

    if (resendCount >= MAX_RESENDS) {
      toast({
        title: "Limite atteinte",
        description: `Vous avez atteint la limite de ${MAX_RESENDS} renvois. Réessayez plus tard ou contactez le support.`,
        variant: "destructive",
      });
      return;
    }

    if (cooldown > 0) return;

    setSending(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: `https://www.nexvenhub.com/marketplace` },
    });
    setSending(false);

    if (error) {
      toast({ title: "Échec de l'envoi", description: error.message, variant: "destructive" });
      return;
    }

    const newCount = resendCount + 1;
    setResendCount(newCount);
    setCooldown(COOLDOWN_SECONDS);
    saveState({ email: email.trim(), count: newCount, lastAt: Date.now() });

    toast({
      title: "E-mail envoyé 📧",
      description: `Un nouveau lien de vérification a été envoyé à ${email}. Le lien expire dans 10 minutes.`,
    });
  };

  const remainingResends = MAX_RESENDS - resendCount;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-border/60 shadow-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-coral text-primary-foreground shadow-glow">
            <Mail className="h-7 w-7" />
          </div>
          <CardTitle className="font-display text-2xl">Vérifiez votre e-mail</CardTitle>
          <CardDescription>
            Veuillez vérifier votre adresse e-mail avant de continuer.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-lg border border-border bg-secondary/40 p-4 text-sm">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p className="text-muted-foreground">
                Nous avons envoyé un lien de vérification à votre adresse. Cliquez dessus pour activer votre compte.
                Le lien <strong>expire après 10 minutes</strong>.
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="verify-email">Votre adresse e-mail</Label>
            <Input
              id="verify-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@exemple.com"
            />
          </div>

          <Button
            onClick={handleResend}
            disabled={sending || cooldown > 0 || resendCount >= MAX_RESENDS || !email}
            className="w-full"
            size="lg"
          >
            <RefreshCw className={sending ? "animate-spin" : ""} />
            {sending
              ? "Envoi en cours..."
              : cooldown > 0
              ? `Renvoyer dans ${cooldown}s`
              : resendCount >= MAX_RESENDS
              ? "Limite de renvois atteinte"
              : "Renvoyer l'e-mail"}
          </Button>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Renvois restants :{" "}
              <strong className={remainingResends === 0 ? "text-destructive" : "text-foreground"}>
                {Math.max(0, remainingResends)} / {MAX_RESENDS}
              </strong>
            </span>
            {resendCount >= MAX_RESENDS && (
              <span className="flex items-center gap-1 text-destructive">
                <AlertCircle className="h-3 w-3" /> Limite atteinte
              </span>
            )}
          </div>

          <div className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
            <p>
              Pas reçu ? Vérifiez vos spams, ou{" "}
              <a href="mailto:support@nexvenhub.com" className="text-primary hover:underline">
                contactez le support
              </a>
              .
            </p>
          </div>

          <Button variant="ghost" asChild className="w-full">
            <Link to="/auth">
              <ArrowLeft className="h-4 w-4" />
              Retour à la connexion
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default VerifyEmail;
