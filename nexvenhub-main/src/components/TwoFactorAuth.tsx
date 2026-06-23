import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, ShieldOff, Smartphone, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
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

type Factor = {
  id: string;
  friendly_name?: string | null;
  factor_type: string;
  status: string;
};

type Enrollment = {
  factorId: string;
  qr: string;
  secret: string;
  uri: string;
};

export const TwoFactorAuth = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [factors, setFactors] = useState<Factor[]>([]);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [friendlyName, setFriendlyName] = useState("");
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);

  const verified = factors.filter((f) => f.status === "verified" && f.factor_type === "totp");

  const refresh = async () => {
    setLoading(true);
    const { data, error } = await supabase.auth.mfa.listFactors();
    setLoading(false);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    setFactors([...(data?.totp ?? [])] as Factor[]);
  };

  useEffect(() => {
    refresh();
  }, []);

  const startEnroll = async () => {
    setEnrolling(true);
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: friendlyName.trim() || `Authenticator ${new Date().toLocaleDateString("fr-FR")}`,
    });
    setEnrolling(false);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    setEnrollment({
      factorId: data.id,
      qr: data.totp.qr_code,
      secret: data.totp.secret,
      uri: data.totp.uri,
    });
  };

  const cancelEnroll = async () => {
    if (enrollment) {
      await supabase.auth.mfa.unenroll({ factorId: enrollment.factorId });
    }
    setEnrollment(null);
    setCode("");
    setFriendlyName("");
    refresh();
  };

  const verifyEnroll = async () => {
    if (!enrollment) return;
    if (!/^\d{6}$/.test(code)) {
      toast({ title: "Code invalide", description: "Saisissez les 6 chiffres.", variant: "destructive" });
      return;
    }
    setVerifying(true);
    const challenge = await supabase.auth.mfa.challenge({ factorId: enrollment.factorId });
    if (challenge.error) {
      setVerifying(false);
      toast({ title: "Erreur", description: challenge.error.message, variant: "destructive" });
      return;
    }
    const { error } = await supabase.auth.mfa.verify({
      factorId: enrollment.factorId,
      challengeId: challenge.data.id,
      code,
    });
    setVerifying(false);
    if (error) {
      toast({ title: "Vérification échouée", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "2FA activée 🎉", description: "Votre compte est désormais protégé." });
    setEnrollment(null);
    setCode("");
    setFriendlyName("");
    refresh();
  };

  const removeFactor = async (factorId: string) => {
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Méthode 2FA supprimée" });
    refresh();
  };

  return (
    <div className="space-y-4 rounded-lg border border-border/60 bg-muted/20 p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="rounded-md bg-primary/10 p-2 text-primary">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <p className="font-medium">Authentification à deux facteurs (2FA)</p>
            <p className="text-sm text-muted-foreground">
              Ajoutez une étape de vérification via une app (Google Authenticator, 1Password, Authy…).
            </p>
          </div>
        </div>
        {verified.length > 0 ? (
          <Badge className="gap-1 bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/20">
            <ShieldCheck className="h-3.5 w-3.5" /> Active
          </Badge>
        ) : (
          <Badge variant="outline" className="gap-1">
            <ShieldOff className="h-3.5 w-3.5" /> Inactive
          </Badge>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Chargement…
        </div>
      ) : (
        <>
          {verified.length > 0 && (
            <div className="space-y-2">
              <Separator />
              <p className="text-xs font-medium uppercase text-muted-foreground">Méthodes actives</p>
              {verified.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between rounded-md border border-border/60 bg-background p-3"
                >
                  <div>
                    <p className="text-sm font-medium">{f.friendly_name || "Application TOTP"}</p>
                    <p className="text-xs text-muted-foreground">Application d'authentification</p>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm" className="text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Désactiver cette méthode ?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Vous ne serez plus protégé par cette application TOTP. Vous pourrez en
                          réenregistrer une à tout moment.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Annuler</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          onClick={() => removeFactor(f.id)}
                        >
                          Désactiver
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              ))}
            </div>
          )}

          {!enrollment && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-2">
                <Label htmlFor="2fa-name">Nom de l'appareil (optionnel)</Label>
                <Input
                  id="2fa-name"
                  placeholder="iPhone perso, Authenticator…"
                  value={friendlyName}
                  onChange={(e) => setFriendlyName(e.target.value)}
                />
              </div>
              <Button onClick={startEnroll} disabled={enrolling}>
                {enrolling && <Loader2 className="h-4 w-4 animate-spin" />}
                {verified.length > 0 ? "Ajouter une méthode" : "Activer la 2FA"}
              </Button>
            </div>
          )}

          {enrollment && (
            <div className="space-y-4 rounded-lg border border-primary/30 bg-primary/5 p-4">
              <div>
                <p className="font-medium">1. Scannez le QR code</p>
                <p className="text-sm text-muted-foreground">
                  Ouvrez votre application d'authentification et ajoutez un nouveau compte.
                </p>
              </div>
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                <div
                  className="rounded-md border border-border bg-white p-2"
                  dangerouslySetInnerHTML={{ __html: enrollment.qr }}
                />
                <div className="flex-1 space-y-2 text-sm">
                  <p className="text-muted-foreground">
                    Ou saisissez cette clé manuellement :
                  </p>
                  <code className="block break-all rounded bg-background p-2 text-xs">
                    {enrollment.secret}
                  </code>
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="2fa-code">2. Code à 6 chiffres généré par l'app</Label>
                <Input
                  id="2fa-code"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  className="max-w-[160px] tracking-[0.4em] text-center text-lg"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={cancelEnroll}>
                  Annuler
                </Button>
                <Button onClick={verifyEnroll} disabled={verifying || code.length !== 6}>
                  {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
                  Vérifier et activer
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default TwoFactorAuth;
