import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { LayoutDashboard, ArrowLeft } from "lucide-react";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { Button } from "@/components/ui/button";
import { SEO } from "@/components/SEO";
import { useIsProvider } from "@/hooks/useIsProvider";
import { ProviderStatsDashboard } from "@/components/provider/ProviderStatsDashboard";

export default function ProviderDashboard() {
  const { isProvider, providerId, loading } = useIsProvider();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !isProvider) {
      navigate("/profile", { replace: true });
    }
  }, [loading, isProvider, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto max-w-6xl px-4 py-10">
          <div className="space-y-4">
            <div className="h-8 w-48 animate-pulse rounded bg-muted" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-28 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!isProvider || !providerId) return null;

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Tableau de bord prestataire"
        description="Suivez vos performances, réservations et revenus sur NexvenHub."
        pathname="/provider-dashboard"
        noindex
      />
      <Header />
      <main className="container mx-auto max-w-6xl px-4 py-10">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-extrabold md:text-4xl flex items-center gap-3">
              <LayoutDashboard className="h-8 w-8 text-primary" />
              Tableau de bord
            </h1>
            <p className="mt-2 text-muted-foreground">
              Suivez vos performances, réservations et revenus en temps réel.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate("/profile")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour au profil
          </Button>
        </div>

        <ProviderStatsDashboard providerId={providerId} />
      </main>
      <Footer />
    </div>
  );
}
