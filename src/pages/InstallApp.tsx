import { useEffect, useState } from "react";
import { Apple, Smartphone, Download, Share, Plus, MoreVertical, CheckCircle2, Sparkles } from "lucide-react";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const InstallApp = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    document.title = "Installer NexvenHub — App mobile";

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // @ts-expect-error iOS Safari
      window.navigator.standalone === true;
    setIsInstalled(standalone);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleAndroidInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-16 md:py-24">
        {/* Hero */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/70 px-4 py-1.5 text-xs font-medium tracking-wide shadow-soft">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            <span className="uppercase tracking-[0.12em]">App mobile · 100 % gratuit</span>
          </div>
          <h1 className="mt-6 font-display text-4xl font-medium leading-[1.05] tracking-tight md:text-6xl">
            Installer{" "}
            <em className="not-italic font-serif-display italic text-gradient">NexvenHub</em>{" "}
            sur votre téléphone
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-pretty text-base text-muted-foreground md:text-lg">
            Accédez à la plateforme en un seul tap, comme une vraie app — sans passer
            par l'App Store ou le Play Store.
          </p>

          {isInstalled && (
            <div className="mx-auto mt-8 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
              <CheckCircle2 className="h-4 w-4" />
              NexvenHub est déjà installé sur cet appareil.
            </div>
          )}
        </div>

        {/* Cartes iOS / Android */}
        <div className="mx-auto mt-16 grid max-w-5xl gap-6 md:grid-cols-2">
          {/* iOS */}
          <Card className="overflow-hidden p-8">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-foreground text-background">
                <Apple className="h-6 w-6" />
              </span>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                  iPhone · iPad
                </div>
                <h2 className="font-display text-2xl font-bold">Installer sur iOS</h2>
              </div>
            </div>

            <p className="mt-5 text-sm text-muted-foreground">
              Ouvrez ce site dans <strong className="text-foreground">Safari</strong>,
              puis suivez les étapes ci-dessous.
            </p>

            <ol className="mt-6 space-y-4">
              <Step
                n={1}
                icon={<Share className="h-4 w-4" />}
                title="Appuyez sur Partager"
                desc="Le bouton ⬆️ en bas de l'écran (ou en haut sur iPad)."
              />
              <Step
                n={2}
                icon={<Plus className="h-4 w-4" />}
                title="Sur l'écran d'accueil"
                desc="Faites défiler le menu et choisissez « Sur l'écran d'accueil »."
              />
              <Step
                n={3}
                icon={<CheckCircle2 className="h-4 w-4" />}
                title="Ajouter"
                desc="Validez en haut à droite. L'icône NexvenHub apparaît sur votre écran."
              />
            </ol>
          </Card>

          {/* Android */}
          <Card className="overflow-hidden p-8">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-coral text-primary-foreground shadow-glow">
                <Smartphone className="h-6 w-6" />
              </span>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                  Android
                </div>
                <h2 className="font-display text-2xl font-bold">Installer sur Android</h2>
              </div>
            </div>

            <p className="mt-5 text-sm text-muted-foreground">
              Ouvrez ce site dans <strong className="text-foreground">Chrome</strong> ou
              Edge, puis :
            </p>

            <ol className="mt-6 space-y-4">
              <Step
                n={1}
                icon={<MoreVertical className="h-4 w-4" />}
                title="Ouvrez le menu ⋮"
                desc="En haut à droite du navigateur."
              />
              <Step
                n={2}
                icon={<Download className="h-4 w-4" />}
                title="Installer l'application"
                desc="Ou « Ajouter à l'écran d'accueil » selon le navigateur."
              />
              <Step
                n={3}
                icon={<CheckCircle2 className="h-4 w-4" />}
                title="Confirmer"
                desc="NexvenHub s'ouvre désormais comme une app native."
              />
            </ol>

            {deferredPrompt && (
              <Button
                variant="hero"
                size="lg"
                onClick={handleAndroidInstall}
                className="mt-6 w-full"
              >
                <Download className="h-5 w-5" />
                Installer en un tap
              </Button>
            )}
          </Card>
        </div>

        {/* Avantages */}
        <div className="mx-auto mt-20 max-w-4xl">
          <h3 className="text-center font-display text-2xl font-bold md:text-3xl">
            Pourquoi installer l'app ?
          </h3>
          <div className="mt-10 grid gap-5 sm:grid-cols-3">
            {[
              { icon: "⚡️", title: "Ultra rapide", desc: "Lancement instantané depuis l'écran d'accueil." },
              { icon: "🔔", title: "Notifications", desc: "Recevez les alertes billets, événements et messages." },
              { icon: "📴", title: "Plein écran", desc: "Une expérience immersive, sans la barre du navigateur." },
            ].map((b) => (
              <Card key={b.title} className="p-6 text-center">
                <div className="text-3xl">{b.icon}</div>
                <div className="mt-3 font-display text-lg font-bold">{b.title}</div>
                <p className="mt-1 text-sm text-muted-foreground">{b.desc}</p>
              </Card>
            ))}
          </div>
        </div>

        {/* FAQ courte */}
        <div className="mx-auto mt-20 max-w-2xl">
          <h3 className="text-center font-display text-2xl font-bold">Questions fréquentes</h3>
          <div className="mt-8 space-y-4">
            <Faq
              q="Est-ce que ça consomme de l'espace ?"
              a="Quasiment rien : moins de 5 Mo. NexvenHub utilise les ressources du web."
            />
            <Faq
              q="Faut-il un compte App Store / Play Store ?"
              a="Non. L'installation se fait directement depuis votre navigateur, en quelques secondes."
            />
            <Faq
              q="L'option n'apparaît pas, que faire ?"
              a="Sur iOS, utilisez impérativement Safari. Sur Android, ouvrez le site dans Chrome (et non dans une webview Instagram/Facebook)."
            />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

const Step = ({
  n,
  icon,
  title,
  desc,
}: {
  n: number;
  icon: React.ReactNode;
  title: string;
  desc: string;
}) => (
  <li className="flex gap-4">
    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold">
      {n}
      <span className="absolute -bottom-1 -right-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
        {icon}
      </span>
    </span>
    <div>
      <div className="font-medium">{title}</div>
      <div className="text-sm text-muted-foreground">{desc}</div>
    </div>
  </li>
);

const Faq = ({ q, a }: { q: string; a: string }) => (
  <Card className="p-5">
    <div className="font-medium">{q}</div>
    <p className="mt-1.5 text-sm text-muted-foreground">{a}</p>
  </Card>
);

export default InstallApp;
