import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Sparkles, ArrowLeft, Lock, Eye, EyeOff } from "lucide-react";
import nexvenhubIcon from "@/assets/nexvenhub-icon.jpeg";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

const ResetPassword = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      navigate("/", { replace: true });
      return;
    }

    // Check if we're in a recovery flow
    const hash = window.location.hash;
    if (hash.includes("type=recovery") || hash.includes("access_token")) {
      setRecoveryMode(true);
      // Supabase automatically handles the token in the hash
      // We just need to call updateUser with the new password
    } else {
      // Not in recovery mode, redirect to auth
      navigate("/auth", { replace: true });
    }
  }, [user, loading, navigate]);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast({
        title: t("auth.toasts.checkInfo"),
        description: t("auth.passwordHint"),
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSubmitting(false);

    if (error) {
      toast({
        title: t("auth.toasts.signupFail"),
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    toast({
      title: t("auth.passwordUpdated"),
      description: t("auth.passwordUpdatedDesc"),
    });

    // Clear hash and redirect to auth after a short delay
    setTimeout(() => {
      window.location.hash = "";
      navigate("/auth", { replace: true });
    }, 1500);
  };

  if (!recoveryMode) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground">{t("common.loading")}</p>
      </div>
    );
  }

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
      {/* Left side - same branding as Auth */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-coral p-6 text-primary-foreground sm:p-10 lg:flex lg:p-12">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.25),transparent_55%),radial-gradient(circle_at_70%_80%,rgba(0,0,0,0.25),transparent_60%)]" />
        <div className="absolute -left-20 -top-20 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-24 -right-16 h-96 w-96 rounded-full bg-black/20 blur-3xl" />

        <Link to="/" className="relative z-10 flex items-center gap-3">
          <span className="inline-flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl shadow-glow ring-1 ring-white/30 backdrop-blur-xl">
            <img src={nexvenhubIcon} alt="NexvenHub" className="h-full w-full object-cover animate-[pulse_3s_ease-in-out_infinite]" />
          </span>
          <span className="font-display text-2xl font-extrabold tracking-tight">NexvenHub</span>
        </Link>

        <div className="relative z-10 max-w-md">
          <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            {t("auth.tagline1")} <br /> {t("auth.tagline2")}
          </h1>
          <p className="mt-3 text-sm text-primary-foreground/90 sm:mt-6 sm:text-base lg:text-lg">
            {t("auth.ecosystem")}
          </p>
        </div>

        <p className="relative z-10 text-xs text-primary-foreground/70">
          © {new Date().getFullYear()} NexvenHub. {t("footer.rights")}
        </p>
      </aside>

      {/* Right side - reset password form */}
      <div className="flex min-h-screen items-center justify-center bg-background p-3 sm:p-8">
        <div className="w-full max-w-md">
          <Link to="/auth" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            {t("common.back")}
          </Link>

          <Card className="border-border/60 shadow-lg">
            <CardHeader className="space-y-1 px-5 pt-6 pb-4 text-center sm:px-6 sm:pt-8">
              <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <Lock className="h-6 w-6 text-primary" />
              </div>
              <CardTitle className="font-display text-2xl sm:text-3xl">{t("auth.resetPasswordTitle")}</CardTitle>
              <CardDescription className="text-sm">{t("auth.newPassword")}</CardDescription>
            </CardHeader>
            <CardContent className="px-5 pb-6 sm:px-6 sm:pb-8">
              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="new-password">{t("auth.newPassword")}</Label>
                  <div className="relative">
                    <Input
                      id="new-password"
                      className="h-12 text-base sm:h-10 sm:text-sm pr-10"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("auth.newPasswordPlaceholder")}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">{t("auth.passwordHint")}</p>
                </div>

                <Button type="submit" variant="hero" size="lg" className="h-12 w-full sm:h-13" disabled={submitting}>
                  {submitting ? t("auth.updating") : t("auth.updatePassword")}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
