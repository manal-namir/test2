import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { MapContainer, TileLayer, Marker } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Clock,
  Ticket,
  Music,
  Users,
  Star,
  Share2,
  ExternalLink,
  Flame,
  Info,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { SEO } from "@/components/SEO";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Separator } from "@/components/ui/separator";
import { TicketPurchaseDialog } from "@/components/TicketPurchaseDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useCurrency } from "@/contexts/CurrencyContext";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";

type PartyEvent = {
  id: string;
  name: string;
  description: string | null;
  venue: string;
  city: string;
  category: string;
  starts_at: string;
  ends_at: string | null;
  latitude: number;
  longitude: number;
  image_url: string | null;
  price_from: number;
  ticket_url: string | null;
  owner_id: string | null;
};

type EventProvider = {
  event_id: string;
  provider_id: string;
  position: number;
  providers: {
    id: string;
    name: string;
    category: string;
    image_url: string | null;
    rating: number;
  } | null;
};

const partyIcon = L.divIcon({
  className: "party-marker",
  html: `<div style="
    width:44px;height:44px;border-radius:50%;
    background:linear-gradient(135deg,#ff6b6b,#ee0979);
    box-shadow:0 8px 24px rgba(238,9,121,.5),0 0 0 4px rgba(255,255,255,.9);
    display:flex;align-items:center;justify-content:center;color:white;font-size:20px;
  ">🎉</div>`,
  iconSize: [44, 44],
  iconAnchor: [22, 22],
});

const EventDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { format: formatPrice } = useCurrency();
  const [event, setEvent] = useState<PartyEvent | null>(null);
  const [providers, setProviders] = useState<EventProvider[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const [{ data: ev }, { data: eps }] = await Promise.all([
        supabase.from("party_events").select("*").eq("id", id).single(),
        supabase
          .from("event_providers")
          .select("event_id, provider_id, position, providers(id, name, category, image_url, rating)")
          .eq("event_id", id)
          .order("position", { ascending: true }),
      ]);
      if (!ev) {
        toast.error("Événement introuvable");
        navigate("/soirees");
        return;
      }
      setEvent(ev as PartyEvent);
      setProviders((eps as EventProvider[]) || []);
      setLoading(false);
    })();
  }, [id, navigate]);

  const share = async () => {
    if (!event) return;
    const url = window.location.href;
    const shareData = { title: event.name, text: `Découvrez ${event.name} sur NexvenHub`, url };
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare(shareData))) {
        await navigator.share(shareData);
        return;
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Lien copié dans le presse-papiers");
    } catch {
      window.prompt("Copiez le lien :", url);
    }
  };
  const eventJsonLd = event
    ? {
        "@context": "https://schema.org",
        "@type": "Event",
        name: event.name,
        description:
          event.description ||
          `${event.name} — ${event.category} à ${event.city}.`,
        image: event.image_url || undefined,
        startDate: event.starts_at,
        endDate: event.ends_at || undefined,
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        eventStatus: "https://schema.org/EventScheduled",
        location: {
          "@type": "Place",
          name: event.venue,
          address: {
            "@type": "PostalAddress",
            addressLocality: event.city,
          },
        },
        offers: event.price_from
          ? {
              "@type": "Offer",
              price: String(event.price_from),
              priceCurrency: "MAD",
              availability: "https://schema.org/InStock",
              url: `https://id-preview--33c2fbef-6870-4958-9e58-481b3f42f863.lovable.app/soirees/${event.id}`,
            }
          : undefined,
        url: `https://id-preview--33c2fbef-6870-4958-9e58-481b3f42f863.lovable.app/soirees/${event.id}`,
      }
    : undefined;

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-24">
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="h-8 w-40 animate-pulse rounded-lg bg-secondary" />
            <div className="h-72 animate-pulse rounded-3xl bg-secondary" />
            <div className="h-8 w-2/3 animate-pulse rounded-lg bg-secondary" />
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!event) return null;

  const start = new Date(event.starts_at);
  const end = event.ends_at ? new Date(event.ends_at) : null;
  const isHot = providers.length >= 3;
  const isSoon = start.getTime() - Date.now() < 7 * 24 * 3600 * 1000 && start.getTime() > Date.now();

  return (
    <>
      <SEO
        title={event.name}
        description={
          event.description
            ? `${event.description.slice(0, 155)}${event.description.length > 155 ? "..." : ""}`
            : `${event.name} — ${event.category} à ${event.city} sur NexvenHub.`
        }
        pathname={`/soirees/${id || ""}`}
        image={event.image_url || undefined}
        type="event"
        jsonLd={eventJsonLd}
      />
      <div className="min-h-screen bg-background">
        <Header />
        <main>
          {/* Hero */}
          <div className="relative h-[50vh] min-h-[360px] w-full overflow-hidden sm:h-[55vh]">
            {event.image_url ? (
              <img
                src={event.image_url}
                alt={event.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-primary/40 via-fuchsia-500/30 to-orange-500/40" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-transparent" />

          {/* Back button */}
          <div className="absolute left-4 top-4 sm:left-8 sm:top-8">
            <Button
              variant="secondary"
              size="sm"
              className="rounded-full bg-background/80 backdrop-blur hover:bg-background"
              onClick={() => navigate(-1)}
            >
              <ArrowLeft className="mr-1 h-4 w-4" /> Retour
            </Button>
          </div>

          {/* Share + Favorite */}
          <div className="absolute right-4 top-4 sm:right-8 sm:top-8 flex gap-2">
            <FavoriteButton targetType="event" targetId={event.id} className="bg-background/80 backdrop-blur hover:bg-background" />
            <Button
              variant="secondary"
              size="sm"
              className="rounded-full bg-background/80 backdrop-blur hover:bg-background"
              onClick={share}
            >
              <Share2 className="mr-1 h-4 w-4" /> Partager
            </Button>
          </div>

          {/* Bottom info overlay */}
          <div className="absolute inset-x-0 bottom-0 container mx-auto px-4 pb-8">
            <div className="mx-auto max-w-4xl">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <Badge variant="secondary" className="bg-white/15 text-white backdrop-blur-sm border-0 capitalize">
                  <Music className="mr-1 h-3 w-3" /> {event.category}
                </Badge>
                {isHot && (
                  <Badge className="bg-gradient-to-r from-orange-500 to-pink-500 text-white shadow-md">
                    <Flame className="mr-1 h-3 w-3" /> Hot
                  </Badge>
                )}
                {isSoon && (
                  <Badge variant="secondary" className="bg-white/15 text-white backdrop-blur-sm border-0">
                    Bientôt
                  </Badge>
                )}
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-white drop-shadow sm:text-5xl">
                {event.name}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-white/90">
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-primary" />
                  {format(start, "EEEE d MMMM yyyy", { locale: fr })}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-primary" />
                  {format(start, "HH:mm", { locale: fr })}
                  {end && ` - ${format(end, "HH:mm", { locale: fr })}`}
                </span>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-white/80">
                <MapPin className="h-4 w-4 text-primary" />
                {event.venue}, {event.city}
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="container mx-auto px-4 py-10">
          <div className="mx-auto max-w-4xl">
            <div className="grid gap-10 lg:grid-cols-3">
              {/* Left column */}
              <div className="lg:col-span-2 space-y-10">
                {/* Description */}
                <section>
                  <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-bold">
                    <Info className="h-5 w-5 text-primary" /> À propos
                  </h2>
                  <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                    {event.description || "Aucune description disponible pour cet événement."}
                  </p>
                </section>

                {/* Prestataires */}
                <section>
                  <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-bold">
                    <Users className="h-5 w-5 text-primary" /> Prestataires
                  </h2>
                  {providers.length === 0 ? (
                    <p className="text-sm italic text-muted-foreground">Aucun prestataire annoncé pour le moment.</p>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {providers.map((ep) => {
                        const p = ep.providers;
                        if (!p) return null;
                        return (
                          <Link
                            key={ep.provider_id}
                            to={`/marketplace/${ep.provider_id}`}
                            className="group flex items-center gap-4 rounded-2xl border border-border/60 bg-card p-4 transition-all hover:shadow-elegant hover:-translate-y-0.5"
                          >
                            <Avatar className="h-14 w-14 border-2 border-background ring-2 ring-transparent transition-all group-hover:ring-primary">
                              <AvatarImage src={p.image_url || undefined} alt={p.name} />
                              <AvatarFallback className="bg-gradient-to-br from-primary/30 to-pink-500/30 text-sm font-bold">
                                {p.name[0]?.toUpperCase() || "?"}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold text-foreground">{p.name}</p>
                              <p className="capitalize text-xs text-muted-foreground">{p.category}</p>
                              <div className="mt-1 flex items-center gap-1 text-xs text-amber-500">
                                <Star className="h-3 w-3 fill-current" />
                                <span className="font-medium">{Number(p.rating).toFixed(1)}</span>
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Mini carte */}
                <section>
                  <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-bold">
                    <MapPin className="h-5 w-5 text-primary" /> Localisation
                  </h2>
                  <div className="h-[220px] overflow-hidden rounded-3xl border border-border/60 shadow-elegant">
                    <MapContainer
                      center={[event.latitude, event.longitude]}
                      zoom={14}
                      scrollWheelZoom={false}
                      className="h-full w-full"
                      style={{ background: "hsl(var(--secondary))" }}
                    >
                      <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
                      />
                      <Marker
                        position={[event.latitude, event.longitude]}
                        icon={partyIcon}
                      />
                    </MapContainer>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {event.venue} — {event.city}
                  </p>
                </section>
              </div>

              {/* Right column sticky */}
              <div className="lg:col-span-1">
                <div className="sticky top-24 space-y-6 rounded-3xl border border-border/60 bg-card p-6 shadow-elegant">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">Prix d'entrée</p>
                    <p className="mt-1 font-display text-3xl font-bold text-primary">
                      {formatPrice(event.price_from, { freeLabel: "Gratuit" })}
                    </p>
                  </div>

                  <Separator />

                  <div className="space-y-3 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4 text-primary" />
                      {format(start, "EEEE d MMMM yyyy", { locale: fr })}
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="h-4 w-4 text-primary" />
                      {format(start, "HH:mm", { locale: fr })}
                      {end && ` - ${format(end, "HH:mm", { locale: fr })}`}
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <MapPin className="h-4 w-4 text-primary" />
                      {event.venue}, {event.city}
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Users className="h-4 w-4 text-primary" />
                      {providers.length} prestataire{providers.length > 1 ? "s" : ""}
                    </div>
                  </div>

                  <Separator />

                  <TicketPurchaseDialog
                    eventId={event.id}
                    eventName={event.name}
                    unitPrice={event.price_from}
                  />

                  {event.ticket_url && (
                    <a
                      href={event.ticket_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-border/60 bg-secondary/50 px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
                    >
                      <ExternalLink className="h-4 w-4" /> Billetterie externe
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  </>
  );
};

export default EventDetail;
