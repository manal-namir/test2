import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Briefcase, User as UserIcon, Loader2, Sparkles } from "lucide-react";
import nexvenhubIcon from "@/assets/nexvenhub-icon.jpeg";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Role = "client" | "prestataire";

const ChooseRole = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const [role, setRole] = useState<Role>("client");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate("/auth", { replace: true });
  }, [user, loading, navigate]);

  const handleSubmit = async () => {
    if (!user) return;
    setSubmitting(true);
    // Remove any existing client/prestataire role then set the new one
    await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", user.id)
      .in("role", ["client", "prestataire"]);

    const { error: insertError } = await supabase
      .from("user_roles")
      .insert({ user_id: user.id, role });

    if (insertError) {
      setSubmitting(false);
      toast({ title: "Erreur", description: insertError.message, variant: "destructive" });
      return;
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .update({ role_selected: true })
      .eq("user_id", user.id);

    setSubmitting(false);
    if (profileError) {
      toast({ title: "Erreur", description: profileError.message, variant: "destructive" });
      return;
    }
    toast({ title: "Bienvenue !", description: "Votre profil est prêt." });
    navigate(role === "prestataire" ? "/profile" : "/marketplace", { replace: true });
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const options: { value: Role; label: string; desc: string; icon: typeof UserIcon }[] = [
    {
      value: "client",
      label: "Client",
      desc: "Je cherche et réserve des prestataires pour mes événements.",
      icon: UserIcon,
    },
    {
      value: "prestataire",
      label: "Prestataire",
      desc: "Je propose mes services et reçois des demandes de réservation.",
      icon: Briefcase,
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-background">
      <div className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-5 py-12">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-4 inline-flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl shadow-glow ring-1 ring-primary/30">
            <img src={nexvenhubIcon} alt="NexvenHub" className="h-full w-full object-cover animate-[pulse_3s_ease-in-out_infinite]" />
          </span>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Bienvenue sur NexvenHub
          </h1>
          <p className="mt-2 max-w-md text-sm text-muted-foreground sm:text-base">
            Pour finaliser votre inscription, dites-nous comment vous souhaitez utiliser la plateforme.
          </p>
        </div>

        <div className="grid w-full gap-4 sm:grid-cols-2">
          {options.map((opt) => {
            const Icon = opt.icon;
            const active = role === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRole(opt.value)}
                className={cn(
                  "flex flex-col items-start gap-3 rounded-2xl border-2 bg-card p-6 text-left transition-all",
                  active
                    ? "border-primary shadow-glow ring-2 ring-primary/30"
                    : "border-border hover:border-primary/40 hover:shadow-soft",
                )}
              >
                <span
                  className={cn(
                    "inline-flex h-12 w-12 items-center justify-center rounded-xl",
                    active ? "bg-gradient-coral text-primary-foreground" : "bg-secondary text-foreground",
                  )}
                >
                  <Icon className="h-6 w-6" />
                </span>
                <span className="font-display text-lg font-bold">{opt.label}</span>
                <span className="text-sm text-muted-foreground">{opt.desc}</span>
              </button>
            );
          })}
        </div>

        <Button
          onClick={handleSubmit}
          disabled={submitting}
          size="lg"
          className="mt-8 h-12 w-full max-w-xs"
        >
          {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Continuer
        </Button>
      </div>
    </div>
  );
};

export default ChooseRole;
