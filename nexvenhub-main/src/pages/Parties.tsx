import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import { Calendar, MapPin, Ticket, Music, Sparkles, Search, Plus, Users, Clock, Flame } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { SEO } from "@/components/SEO";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { fr, enUS } from "date-fns/locale";
import { TicketPurchaseDialog } from "@/components/TicketPurchaseDialog";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useIsPrestataire } from "@/hooks/useIsPrestataire";

type PartyEvent = {
  id: string;
  name: string;
  description: string | null;
  venue: string;
  city: string;
  category: string;
  starts_at: string;
  latitude: number;
  longitude: number;
  image_url: string | null;
  price_from: number;
  ticket_url: string | null;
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
    width:36px;height:36px;border-radius:50%;
    background:linear-gradient(135deg,#ff6b6b,#ee0979);
    box-shadow:0 8px 24px rgba(238,9,121,.5),0 0 0 4px rgba(255,255,255,.9);
    display:flex;align-items:center;justify-content:center;color:white;font-size:18px;
  ">🎉</div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

const createClusterIcon = (cluster: { getChildCount: () => number }) => {
  const count = cluster.getChildCount();
  const size = count < 10 ? 44 : count < 50 ? 54 : 64;
  return L.divIcon({
    className: "party-cluster",
    html: `<div style="
      width:${size}px;height:${size}px;border-radius:50%;
      background:radial-gradient(circle at 30% 30%,#ff8a8a,#ee0979 70%);
      box-shadow:0 10px 30px rgba(238,9,121,.55),0 0 0 6px rgba(255,255,255,.85);
      display:flex;align-items:center;justify-content:center;
      color:white;font-weight:800;font-family:system-ui;font-size:${size > 50 ? 18 : 15}px;
      letter-spacing:-.5px;
    ">${count}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

const FlyTo = ({ lat, lng }: { lat: number | null; lng: number | null }) => {
  const map = useMap();
  useEffect(() => {
    if (lat !== null && lng !== null) map.flyTo([lat, lng], 13, { duration: 1.2 });
  }, [lat, lng, map]);
  return null;
};

const MapInteractivity = ({ active }: { active: boolean }) => {
  const map = useMap();
  useEffect(() => {
    if (active) {
      map.scrollWheelZoom.enable();
      map.dragging.enable();
      map.touchZoom.enable();
      map.doubleClickZoom.enable();
    } else {
      map.scrollWheelZoom.disable();
      map.dragging.disable();
      map.touchZoom.disable();
      map.doubleClickZoom.disable();
    }
  }, [active, map]);
  return null;
};

export const PartyMapSection = () => {
  const { t, i18n } = useTranslation();
  const { format: formatPrice } = useCurrency();
  const { isPrestataire } = useIsPrestataire();
  const dateLocale = i18n.language?.startsWith("en") ? enUS : fr;
  const [events, setEvents] = useState<PartyEvent[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [target, setTarget] = useState<{ lat: number; lng: number } | null>(null);
  const [mapActive, setMapActive] = useState(false);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const mapWrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mapActive) return;
    const onDocClick = (ev: MouseEvent) => {
      if (mapWrapperRef.current && !mapWrapperRef.current.contains(ev.target as Node)) {
        setMapActive(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [mapActive]);

  // Bloque la capture molette/trackpad par Leaflet tant que la carte n'est pas active.
  // On laisse l'événement remonter à la page pour scroller normalement.
  useEffect(() => {
    const el = mapWrapperRef.current;
    if (!el) return;
    const onWheel = (ev: WheelEvent) => {
      if (!mapActive) {
        ev.stopPropagation();
        // ne pas preventDefault : la page doit pouvoir scroller
      }
    };
    const onTouchMove = (ev: TouchEvent) => {
      if (!mapActive) ev.stopPropagation();
    };
    el.addEventListener("wheel", onWheel, { capture: true, passive: true });
    el.addEventListener("touchmove", onTouchMove, { capture: true, passive: true });
    return () => {
      el.removeEventListener("wheel", onWheel, { capture: true } as EventListenerOptions);
      el.removeEventListener("touchmove", onTouchMove, { capture: true } as EventListenerOptions);
    };
  }, [mapActive]);

  const [eventProviders, setEventProviders] = useState<Record<string, EventProvider[]>>({});

  useEffect(() => {
    supabase
      .from("party_events")
      .select("*")
      .eq("status", "approved")
      .eq("hidden", false)
      .order("starts_at", { ascending: true })
      .then(({ data }) => setEvents((data as PartyEvent[]) || []));

    supabase
      .from("event_providers")
      .select("event_id, provider_id, position, providers(id, name, category, image_url, rating)")
      .order("position", { ascending: true })
      .then(({ data }) => {
        const map: Record<string, EventProvider[]> = {};
        ((data as EventProvider[]) || []).forEach((ep) => {
          if (!ep.providers) return;
          (map[ep.event_id] ||= []).push(ep);
        });
        setEventProviders(map);
      });
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return events;
    return events.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.city.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q),
    );
  }, [events, search]);

  const focus = (e: PartyEvent) => {
    setSelectedId(e.id);
    setTarget({ lat: e.latitude, lng: e.longitude });
  };

  // Sync carrousel ↔ carte : centre la carte sélectionnée dans le scroller
  useEffect(() => {
    if (!selectedId) return;
    const card = cardRefs.current[selectedId];
    const scroller = carouselRef.current;
    if (!card || !scroller) return;
    const left =
      card.offsetLeft - scroller.clientWidth / 2 + card.clientWidth / 2;
    scroller.scrollTo({ left, behavior: "smooth" });
  }, [selectedId]);

  // Quand un marker est cliqué sur la carte, faire flyTo aussi
  const selectFromMarker = (e: PartyEvent) => {
    setSelectedId(e.id);
    setTarget({ lat: e.latitude, lng: e.longitude });
  };

  return (
    <section id="parties" className="relative overflow-hidden bg-background py-24">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.15),transparent_60%)]" />
      <div className="container mx-auto px-4">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-border/60 bg-secondary/40 px-4 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur-xl">
            <Sparkles className="h-3.5 w-3.5 text-primary" /> {t("parties.kicker")}
          </div>
          <h2 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
            {t("parties.titlePart1")}{" "}
            <span className="bg-gradient-coral bg-clip-text text-transparent">{t("parties.titleHighlight")}</span>{" "}
            {t("parties.titlePart2")}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            {t("parties.subtitle")}
          </p>
          {isPrestataire && (
            <div className="mt-6 flex justify-center">
              <Button asChild variant="luxe" size="lg">
                <Link to="/soirees/nouveau">
                  <Plus className="h-4 w-4" /> {t("parties.create")}
                </Link>
              </Button>
            </div>
          )}
        </div>


        <div className="mx-auto mb-6 flex max-w-xl items-center gap-2 rounded-full border border-border/60 bg-card/60 p-1.5 pl-4 backdrop-blur-xl">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("parties.searchPlaceholder")}
            className="border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
          <Badge variant="secondary" className="mr-1 shrink-0">
            {filtered.length}
          </Badge>
        </div>

        <div className="space-y-6">
          {/* Carrousel horizontal des événements */}
          <div ref={carouselRef} className="-mx-4 overflow-x-auto px-4 pb-2 [scrollbar-width:thin]">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/60 p-10 text-center text-sm text-muted-foreground">
                {t("parties.noResults")}
              </div>
            ) : (
              <div className="flex snap-x snap-mandatory gap-5">
                {filtered.map((e) => {
                  const providers = eventProviders[e.id] || [];
                  const date = new Date(e.starts_at);
                  const isHot = providers.length >= 3;
                  const isSoon =
                    date.getTime() - Date.now() < 7 * 24 * 3600 * 1000 &&
                    date.getTime() > Date.now();
                  return (
                    <article
                      key={e.id}
                      ref={(el) => (cardRefs.current[e.id] = el)}
                      className={`group relative w-[330px] shrink-0 snap-start overflow-hidden rounded-3xl border bg-card transition-all duration-300 hover:-translate-y-1 hover:shadow-glow ${
                        selectedId === e.id
                          ? "border-primary shadow-glow ring-2 ring-primary/40"
                          : "border-border/60"
                      }`}
                    >
                      <Link
                        to={`/soirees/${e.id}`}
                        className="relative block w-full text-left"
                      >
                        <div className="relative h-44 w-full overflow-hidden">
                          {e.image_url ? (
                            <div
                              className="h-full w-full bg-cover bg-center transition-transform duration-700 group-hover:scale-110"
                              style={{ backgroundImage: `url(${e.image_url})` }}
                            />
                          ) : (
                            <div className="h-full w-full bg-gradient-to-br from-primary/40 via-fuchsia-500/30 to-orange-500/40" />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

                          {/* Top-left date pill */}
                          <div className="absolute left-3 top-3 flex flex-col items-center rounded-2xl bg-background/95 px-3 py-1.5 text-foreground shadow-elegant backdrop-blur">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                              {format(date, "MMM", { locale: dateLocale })}
                            </span>
                            <span className="text-xl font-bold leading-none">
                              {format(date, "d", { locale: dateLocale })}
                            </span>
                          </div>

                          {/* Top-right badges */}
                          <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
                            {isHot && (
                              <Badge className="bg-gradient-to-r from-orange-500 to-pink-500 text-white shadow-md">
                                <Flame className="mr-1 h-3 w-3" /> {t("parties.hot")}
                              </Badge>
                            )}
                            {isSoon && (
                              <Badge variant="secondary" className="bg-background/95 text-foreground backdrop-blur">
                                {t("parties.soon")}
                              </Badge>
                            )}
                          </div>

                          {/* Bottom overlay info */}
                          <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                            <Badge variant="secondary" className="mb-2 bg-white/15 text-white backdrop-blur-sm border-0 capitalize">
                              <Music className="mr-1 h-3 w-3" /> {e.category}
                            </Badge>
                            <h3 className="line-clamp-2 font-display text-lg font-bold leading-tight drop-shadow">
                              {e.name}
                            </h3>
                          </div>
                        </div>

                        <div className="space-y-2 p-4">
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <MapPin className="h-3.5 w-3.5 text-primary" />
                            <span className="truncate font-medium text-foreground">{e.venue}</span>
                            <span>•</span> {e.city}
                          </p>
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Clock className="h-3.5 w-3.5 text-primary" />
                            {format(date, "EEEE d MMM • HH:mm", { locale: dateLocale })}
                          </p>
                          {e.description && (
                            <p className="line-clamp-2 pt-1 text-xs leading-relaxed text-muted-foreground">
                              {e.description}
                            </p>
                          )}
                        </div>
                      </Link>


                      {/* Prestataires de la plateforme */}
                      <div className="border-t border-border/60 px-4 py-3">
                        <div className="mb-2 flex items-center justify-between">
                          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            <Users className="h-3 w-3 text-primary" /> {t("parties.providers")}
                          </p>
                          {providers.length > 0 && (
                            <Badge variant="secondary" className="h-5 text-[10px]">
                              {providers.length}
                            </Badge>
                          )}
                        </div>
                        {providers.length === 0 ? (
                          <p className="text-[11px] italic text-muted-foreground">
                            {t("parties.noProviders")}
                          </p>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {providers.slice(0, 5).map((ep) => (
                              <Tooltip key={ep.provider_id}>
                                <TooltipTrigger asChild>
                                  <Link
                                    to={`/marketplace/${ep.provider_id}`}
                                    onClick={(ev) => ev.stopPropagation()}
                                    className="group/avatar relative"
                                  >
                                    <Avatar className="h-9 w-9 border-2 border-background ring-2 ring-transparent transition-all hover:ring-primary hover:scale-110">
                                      <AvatarImage src={ep.providers?.image_url || undefined} alt={ep.providers?.name} />
                                      <AvatarFallback className="bg-gradient-to-br from-primary/30 to-pink-500/30 text-[10px] font-bold">
                                        {ep.providers?.name?.[0]?.toUpperCase() || "?"}
                                      </AvatarFallback>
                                    </Avatar>
                                  </Link>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="text-xs">
                                  <p className="font-semibold">{ep.providers?.name}</p>
                                  <p className="capitalize text-muted-foreground">{ep.providers?.category}</p>
                                </TooltipContent>
                              </Tooltip>
                            ))}
                            {providers.length > 5 && (
                              <span className="ml-1 text-[11px] font-semibold text-muted-foreground">
                                +{providers.length - 5}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Footer prix + ticket */}
                      <div className="flex items-center justify-between gap-3 border-t border-border/60 bg-secondary/30 px-4 py-3">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">À partir de</p>
                          <p className="font-display text-lg font-bold text-primary">
                            {formatPrice(e.price_from, { freeLabel: t("common.free") })}
                          </p>
                        </div>
                        <div className="shrink-0">
                          <TicketPurchaseDialog eventId={e.id} eventName={e.name} unitPrice={e.price_from} buttonSize="sm" />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

const Parties = () => {
  const { t } = useTranslation();
  return (
  <>
    <SEO
      title={t("parties.seoTitle")}
      description={t("parties.seoDescription")}
      pathname="/soirees"
    />
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <PartyMapSection />
      </main>
      <Footer />
    </div>
  </>
  );
};

export default Parties;
