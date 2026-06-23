import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Heart, MapPin, Star, Calendar, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

type ProviderFav = { id: string; name: string; city: string; category: string; image_url: string | null; rating: number; price_from: number };
type EventFav = { id: string; name: string; city: string; venue: string; starts_at: string; image_url: string | null; price_from: number };

const Favorites = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [providers, setProviders] = useState<ProviderFav[]>([]);
  const [events, setEvents] = useState<EventFav[]>([]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    (async () => {
      setLoading(true);
      const { data: favs } = await supabase
        .from("favorites")
        .select("target_type, target_id")
        .eq("user_id", user.id);

      const providerIds = (favs || []).filter(f => f.target_type === "provider").map(f => f.target_id);
      const eventIds = (favs || []).filter(f => f.target_type === "event").map(f => f.target_id);

      if (providerIds.length) {
        const { data } = await supabase.from("providers")
          .select("id,name,city,category,image_url,rating,price_from")
          .in("id", providerIds);
        setProviders(data || []);
      } else setProviders([]);

      if (eventIds.length) {
        const { data } = await supabase.from("party_events")
          .select("id,name,city,venue,starts_at,image_url,price_from")
          .in("id", eventIds);
        setEvents(data || []);
      } else setEvents([]);

      setLoading(false);
    })();
  }, [user, authLoading, navigate]);

  const remove = async (type: "provider" | "event", id: string) => {
    if (!user) return;
    const { error } = await supabase.from("favorites").delete()
      .eq("user_id", user.id).eq("target_type", type).eq("target_id", id);
    if (error) { toast.error("Erreur"); return; }
    if (type === "provider") setProviders(p => p.filter(x => x.id !== id));
    else setEvents(p => p.filter(x => x.id !== id));
    toast.success("Retiré des favoris");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SEO title="Mes favoris" description="Retrouvez vos prestataires et événements favoris." />
      <Header />
      <main className="container mx-auto flex-1 px-4 py-8">
        <div className="mb-8 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-coral shadow-glow">
            <Heart className="h-6 w-6 text-primary-foreground fill-primary-foreground" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold">Mes favoris</h1>
            <p className="text-sm text-muted-foreground">Vos prestataires et événements préférés en un coup d'œil.</p>
          </div>
        </div>

        <Tabs defaultValue="providers" className="w-full">
          <TabsList>
            <TabsTrigger value="providers">Prestataires ({providers.length})</TabsTrigger>
            <TabsTrigger value="events">Événements ({events.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="providers" className="mt-6">
            {loading ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[0,1,2].map(i => <Skeleton key={i} className="h-64 rounded-xl" />)}
              </div>
            ) : providers.length === 0 ? (
              <EmptyState label="Aucun prestataire en favoris" cta="Explorer la marketplace" to="/marketplace" />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {providers.map(p => (
                  <Card key={p.id} className="group overflow-hidden hover:shadow-glow transition">
                    <Link to={`/marketplace/${p.id}`} className="block">
                      <div className="aspect-[4/3] overflow-hidden bg-secondary">
                        {p.image_url && <img src={p.image_url} alt={p.name} className="h-full w-full object-cover transition group-hover:scale-105" />}
                      </div>
                    </Link>
                    <div className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <Link to={`/marketplace/${p.id}`} className="font-semibold hover:text-primary">{p.name}</Link>
                        <Button size="icon" variant="ghost" onClick={() => remove("provider", p.id)} aria-label="Retirer">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{p.city}</span>
                        <span className="inline-flex items-center gap-1"><Star className="h-3 w-3 fill-primary text-primary" />{p.rating}</span>
                      </div>
                      <p className="text-sm text-primary font-medium">À partir de {p.price_from} MAD</p>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="events" className="mt-6">
            {loading ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[0,1,2].map(i => <Skeleton key={i} className="h-64 rounded-xl" />)}
              </div>
            ) : events.length === 0 ? (
              <EmptyState label="Aucun événement en favoris" cta="Explorer les événements" to="/soirees" />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {events.map(e => (
                  <Card key={e.id} className="group overflow-hidden hover:shadow-glow transition">
                    <Link to={`/soirees/${e.id}`} className="block">
                      <div className="aspect-[4/3] overflow-hidden bg-secondary">
                        {e.image_url && <img src={e.image_url} alt={e.name} className="h-full w-full object-cover transition group-hover:scale-105" />}
                      </div>
                    </Link>
                    <div className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <Link to={`/soirees/${e.id}`} className="font-semibold hover:text-primary">{e.name}</Link>
                        <Button size="icon" variant="ghost" onClick={() => remove("event", e.id)} aria-label="Retirer">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{e.city}</span>
                        <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" />{new Date(e.starts_at).toLocaleDateString("fr-FR")}</span>
                      </div>
                      <p className="text-sm text-primary font-medium">{e.price_from === 0 ? "Gratuit" : `À partir de ${e.price_from} MAD`}</p>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
      <Footer />
    </div>
  );
};

const EmptyState = ({ label, cta, to }: { label: string; cta: string; to: string }) => (
  <div className="rounded-2xl border border-dashed border-border/60 bg-card/50 p-12 text-center">
    <Heart className="mx-auto h-10 w-10 text-muted-foreground/40" />
    <p className="mt-3 text-muted-foreground">{label}</p>
    <Button asChild className="mt-4"><Link to={to}>{cta}</Link></Button>
  </div>
);

export default Favorites;
