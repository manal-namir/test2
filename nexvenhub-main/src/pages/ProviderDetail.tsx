import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  ArrowLeft,
  MapPin,
  Star,
  MessageCircle,
  Calendar as CalendarIcon,
  Check,
  Clock,
  Euro,
  Users,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Instagram,
  Facebook,
  Linkedin,
  Twitter,
  Share2,
  Heart,
  Sparkles,
  Award,
  Zap,
  TrendingUp,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { formatPrice as formatPriceLib } from "@/lib/currency";
import { Reviews } from "@/components/Reviews";
import { ProviderModulesDisplay } from "@/components/provider/ModulesManager";
import { ProviderGalleriesDisplay } from "@/components/provider/GalleriesManager";
import { cn } from "@/lib/utils";

type Service = {
  name: string;
  description?: string;
  duration_minutes?: number;
  duration?: number;
  price?: number;
};

type Provider = {
  id: string;
  name: string;
  category: string;
  city: string;
  description: string | null;
  price_from: number;
  rating: number;
  reviews_count: number;
  image_url: string | null;
  tags: string[] | null;
  gallery_urls: string[] | null;
  services: Service[] | null;
  available_days: number[] | null;
  included: string[] | null;
  custom_fields: unknown;
  social_links: Record<string, string> | null;
  owner_id: string | null;
};

type OwnerProfile = {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
};

const DURATION_OPTIONS = [30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480];

const TIME_SLOTS = [
  "09:00", "10:00", "11:00", "12:00",
  "14:00", "15:00", "16:00", "17:00",
  "18:00", "19:00", "20:00", "21:00",
];

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};

type BookedSlot = { start: string; duration: number };

// Buffer (in minutes) appliqué entre deux réservations
const BOOKING_BUFFER_MIN = 10;

// Returns true if [start, start+duration[ overlaps any booked slot,
// en élargissant chaque réservation existante de BOOKING_BUFFER_MIN de chaque côté.
const isSlotConflicting = (
  start: string,
  duration: number,
  slots: BookedSlot[],
  buffer: number = BOOKING_BUFFER_MIN,
) => {
  const s = toMinutes(start);
  const e = s + (duration || 60);
  return slots.some((b) => {
    const bs = toMinutes(b.start) - buffer;
    const be = toMinutes(b.start) + (b.duration || 60) + buffer;
    return s < be && bs < e;
  });
};

const ProviderDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const formatPrice = (amount: number | null | undefined, opts?: { freeLabel?: string }) =>
    formatPriceLib(amount, "MAD", opts);

  const [provider, setProvider] = useState<Provider | null>(null);
  const [ownerProfile, setOwnerProfile] = useState<OwnerProfile | null>(null);
  const [unavailableDates, setUnavailableDates] = useState<Date[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);

  // Booking state
  const [bookingOpen, setBookingOpen] = useState(false);
  const [date, setDate] = useState<Date | undefined>();
  const [time, setTime] = useState<string>("");
  const [serviceName, setServiceName] = useState<string>("");
  const [duration, setDuration] = useState<number>(60);
  const [guests, setGuests] = useState<string>("");
  const [message, setMessage] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Booked slots for the selected date
  const [bookedSlots, setBookedSlots] = useState<Array<{ start: string; duration: number; service: string | null; status: string }>>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      const [{ data: p }, { data: unavail }] = await Promise.all([
        supabase.from("providers").select("*").eq("id", id).maybeSingle(),
        (supabase as any).from("provider_unavailabilities_public").select("date").eq("provider_id", id),
      ]);
      const prov = p as unknown as Provider | null;
      setProvider(prov);
      setUnavailableDates((unavail || []).map((u: { date: string }) => new Date(u.date)));
      if (prov?.owner_id) {
        const { data: profs } = await supabase.rpc("get_public_profiles", { _user_ids: [prov.owner_id] });
        setOwnerProfile((profs && profs[0]) ? (profs[0] as OwnerProfile) : null);
      }
      setLoading(false);
    };
    load();
  }, [id]);

  // Load booked slots when date changes (+ realtime updates)
  useEffect(() => {
    if (!id || !date) {
      setBookedSlots([]);
      return;
    }
    const dateStr = format(date, "yyyy-MM-dd");

    const load = async () => {
      setLoadingSlots(true);
      // Statuts qui bloquent un créneau : en attente + acceptées.
      // Les statuts 'declined', 'cancelled' et 'completed' libèrent le créneau.
      const { data } = await supabase
        .from("bookings")
        .select("start_time, duration_minutes, status, service_name")
        .eq("provider_id", id)
        .eq("event_date", dateStr)
        .in("status", ["pending", "accepted"]);
      const slots = (data ?? [])
        .filter((b: any) => b.start_time)
        .map((b: any) => ({
          start: String(b.start_time).slice(0, 5),
          duration: Number(b.duration_minutes ?? 60),
          service: b.service_name ?? null,
          status: String(b.status),
        }));
      setBookedSlots(slots);
      // Reset chosen time if it's no longer available
      setTime((prev) => (prev && isSlotConflicting(prev, duration, slots) ? "" : prev));
      setLoadingSlots(false);
    };
    load();

    // Realtime : recharge les créneaux dès qu'une réservation arrive ou change
    const channel = supabase
      .channel(`bookings-${id}-${dateStr}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "bookings",
          filter: `provider_id=eq.${id}`,
        },
        (payload) => {
          const row: any = (payload.new as any) ?? (payload.old as any);
          if (row?.event_date === dateStr) load();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, date, duration]);

  useEffect(() => {
    if (user) {
      setClientEmail(user.email || "");
    }
  }, [user]);

  const allImages = useMemo(() => {
    if (!provider) return [];
    const list = [provider.image_url, ...(provider.gallery_urls || [])].filter(
      (u): u is string => !!u,
    );
    return list.length > 0 ? list : [];
  }, [provider]);

  const availableDays = provider?.available_days ?? [0, 1, 2, 3, 4, 5, 6];

  const isDateDisabled = (d: Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (d < today) return true;
    if (!availableDays.includes(d.getDay())) return true;
    return unavailableDates.some(
      (u) =>
        u.getFullYear() === d.getFullYear() &&
        u.getMonth() === d.getMonth() &&
        u.getDate() === d.getDate(),
    );
  };

  const selectedService = useMemo(
    () => provider?.services?.find((s) => s.name === serviceName),
    [provider, serviceName],
  );

  const computedPrice = selectedService?.price ?? provider?.price_from ?? 0;

  const openBooking = () => {
    if (!user) {
      toast({
        title: "Connexion requise",
        description: "Connectez-vous pour réserver ce prestataire.",
      });
      navigate("/auth");
      return;
    }
    setBookingOpen(true);
  };

  const submitBooking = async () => {
    if (!provider || !user || !date) return;
    if (time && isSlotConflicting(time, duration, bookedSlots)) {
      toast({
        title: "Créneau indisponible",
        description: "Ce créneau vient d'être réservé. Choisissez-en un autre.",
        variant: "destructive",
      });
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("bookings").insert({
      provider_id: provider.id,
      client_id: user.id,
      service_name: serviceName || null,
      event_date: format(date, "yyyy-MM-dd"),
      start_time: time || null,
      duration_minutes: duration,
      guest_count: guests ? Number(guests) : null,
      message: message || null,
      client_name: clientName || null,
      client_email: clientEmail || null,
      client_phone: clientPhone || null,
      total_price: 0,
    });
    setSubmitting(false);
    if (error) {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
      return;
    }
    toast({
      title: "Demande envoyée 🎉",
      description: `${provider.name} vous répondra sous 24h.`,
    });
    setBookingOpen(false);
    setDate(undefined);
    setTime("");
    setMessage("");
  };

  const providerJsonLd = provider
    ? {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        name: provider.name,
        description:
          provider.description ||
          `${provider.name} — prestataire ${provider.category} à ${provider.city} sur NexvenHub.`,
        image: provider.image_url || undefined,
        address: {
          "@type": "PostalAddress",
          addressLocality: provider.city,
        },
        aggregateRating: provider.reviews_count
          ? {
              "@type": "AggregateRating",
              ratingValue: Number(provider.rating).toFixed(1),
              reviewCount: provider.reviews_count,
            }
          : undefined,
        url: `https://id-preview--33c2fbef-6870-4958-9e58-481b3f42f863.lovable.app/marketplace/${provider.id}`,
      }
    : undefined;

  return (
    <>
      <SEO
        title={provider?.name}
        description={
          provider?.description
            ? `${provider.description.slice(0, 155)}${provider.description.length > 155 ? "..." : ""}`
            : `${provider?.name || "Prestataire"} — ${provider?.category || "Services événementiels"} à ${provider?.city || ""} sur NexvenHub.`
        }
        pathname={`/marketplace/${id || ""}`}
        image={provider?.image_url || undefined}
        type="business.business"
        jsonLd={providerJsonLd}
      />
      <div className="min-h-screen bg-background">
      <Header />

      {loading ? (
        <main className="container mx-auto px-4 py-8 md:py-10">
          <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
            <Skeleton className="aspect-[16/10] rounded-3xl" />
            <Skeleton className="h-96 rounded-3xl" />
          </div>
        </main>
      ) : !provider ? (
        <main className="container mx-auto px-4 py-16">
          <div className="rounded-3xl border border-dashed p-16 text-center">
            <p className="font-display text-xl font-semibold">Prestataire introuvable</p>
            <Button asChild variant="outline" className="mt-6">
              <Link to="/marketplace">Retour à la marketplace</Link>
            </Button>
          </div>
        </main>
      ) : (
        <>
        {/* ============ CINEMATIC HERO ============ */}
        <section className="relative">
          <div className="relative h-[58vh] min-h-[420px] w-full overflow-hidden md:h-[68vh]">
            {allImages[0] ? (
              /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(allImages[0]) ? (
                <video
                  src={allImages[0]}
                  autoPlay muted loop playsInline
                  className="absolute inset-0 h-full w-full object-cover scale-105 animate-fade-in"
                />
              ) : (
                <img
                  src={allImages[0]}
                  alt={provider.name}
                  className="absolute inset-0 h-full w-full object-cover scale-105 animate-fade-in"
                />
              )
            ) : (
              <div className="absolute inset-0 bg-gradient-coral" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/10" />
            <div className="absolute inset-0 bg-gradient-to-r from-background/50 via-transparent to-transparent" />

            <div className="absolute inset-x-0 top-0 z-10">
              <div className="container mx-auto flex items-center justify-between px-4 py-5">
                <Button asChild variant="secondary" size="sm" className="backdrop-blur bg-card/70 hover:bg-card border border-border/40">
                  <Link to="/marketplace">
                    <ArrowLeft className="h-4 w-4" /> Marketplace
                  </Link>
                </Button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const url = window.location.href;
                      const shareData = { title: provider.name, text: `Découvrez ${provider.name} sur NexvenHub`, url };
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
                        toast({ title: "Lien copié dans le presse-papiers" });
                      } catch {
                        window.prompt("Copiez le lien :", url);
                      }
                    }}
                    className="grid h-10 w-10 place-items-center rounded-full border border-border/40 bg-card/70 backdrop-blur transition hover:bg-card hover:scale-105"
                    aria-label="Partager"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                  <FavoriteButton targetType="provider" targetId={provider.id} className="h-10 w-10 border border-border/40 bg-card/70 backdrop-blur hover:bg-card" />
                </div>
              </div>
            </div>

            <div className="absolute inset-x-0 bottom-0 z-10 pb-10 md:pb-16">
              <div className="container mx-auto px-4">
                <div className="max-w-3xl animate-fade-in">
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    <Badge className="bg-primary/90 backdrop-blur">{provider.category}</Badge>
                    <Badge variant="secondary" className="backdrop-blur bg-card/80 border border-border/40">
                      <ShieldCheck className="h-3 w-3 text-primary" /> Vérifié
                    </Badge>
                    {Number(provider.rating) >= 4.7 && (
                      <Badge variant="secondary" className="backdrop-blur bg-card/80 border border-border/40">
                        <Award className="h-3 w-3 text-primary" /> Top-noté
                      </Badge>
                    )}
                  </div>
                  <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl lg:text-7xl">
                    {provider.name}
                  </h1>
                  {ownerProfile && (
                    <div className="mt-5 flex items-center gap-3">
                      <Dialog>
                        <DialogTrigger asChild>
                          <button
                            type="button"
                            aria-label="Voir la photo de profil en grand"
                            className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-background ring-2 ring-primary/40 shadow-elegant transition-transform hover:scale-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary"
                          >
                            {ownerProfile.avatar_url ? (
                              <img
                                src={ownerProfile.avatar_url}
                                alt={ownerProfile.display_name || provider.name}
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <div className="grid h-full w-full place-items-center bg-gradient-coral text-base font-bold text-white">
                                {(ownerProfile.display_name || provider.name)[0]?.toUpperCase()}
                              </div>
                            )}
                          </button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl border-0 bg-transparent p-0 shadow-none">
                          <DialogHeader className="sr-only">
                            <DialogTitle>{ownerProfile.display_name || provider.name}</DialogTitle>
                            <DialogDescription>Photo de profil en taille réelle</DialogDescription>
                          </DialogHeader>
                          {ownerProfile.avatar_url ? (
                            <img
                              src={ownerProfile.avatar_url}
                              alt={ownerProfile.display_name || provider.name}
                              className="mx-auto max-h-[85vh] w-auto max-w-full rounded-2xl object-contain shadow-elegant"
                            />
                          ) : (
                            <div className="mx-auto grid aspect-square w-full max-w-md place-items-center rounded-2xl bg-gradient-coral text-8xl font-bold text-white shadow-elegant">
                              {(ownerProfile.display_name || provider.name)[0]?.toUpperCase()}
                            </div>
                          )}
                        </DialogContent>
                      </Dialog>
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Organisé par</p>
                        <p className="truncate text-sm font-semibold">{ownerProfile.display_name || "Prestataire"}</p>
                      </div>
                    </div>
                  )}
                  <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-primary" /> {provider.city}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Star className="h-4 w-4 fill-primary text-primary" />
                      <strong className="tabular-nums">{Number(provider.rating).toFixed(1)}</strong>
                      <span className="text-muted-foreground">({provider.reviews_count} avis)</span>
                    </span>
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <Zap className="h-4 w-4 text-primary" /> Réponse &lt; 2h
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </section>

        {/* MOBILE STICKY BOOKING BAR (above section nav) */}
        <div className="sticky top-16 z-40 border-y border-border/60 bg-background/95 px-4 py-2.5 backdrop-blur-md shadow-elevated md:hidden">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">À partir de</p>
              <p className="font-display text-lg font-extrabold leading-none tabular-nums">
                {formatPrice(provider.price_from)}
              </p>
            </div>
            <Button onClick={openBooking} variant="hero" size="lg" className="shrink-0">
              <CalendarIcon className="h-4 w-4" /> Réserver
            </Button>
          </div>
        </div>

        {/* ============ STICKY SECTION NAV ============ */}
        <nav className="sticky top-[6.75rem] z-30 border-y border-border/60 bg-background/85 backdrop-blur-md lg:top-16 lg:mt-8">
          <div className="container mx-auto flex items-center gap-1 overflow-x-auto px-4 py-2">
            {[
              { href: "#about", label: "À propos" },
              { href: "#galleries", label: "Galeries" },
              { href: "#services", label: "Services" },
              { href: "#availability", label: "Disponibilités" },
              { href: "#reviews", label: "Avis" },
            ].map((s) => (
              <a
                key={s.href}
                href={s.href}
                className="whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                {s.label}
              </a>
            ))}
            <div className="ml-auto hidden md:flex">
              <Button onClick={openBooking} variant="hero" size="sm">
                <CalendarIcon className="h-4 w-4" /> Réserver — {formatPrice(provider.price_from)}
              </Button>
            </div>
          </div>
        </nav>


        <main className="container mx-auto px-4 py-10">

          <div className="grid gap-10 lg:grid-cols-[2fr_1fr]">
            <div className="space-y-12">
              {provider.description && (
                <section id="about" className="scroll-mt-32">
                  <h2 className="font-display text-3xl font-bold tracking-tight">À propos</h2>
                  <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
                    {provider.description}
                  </p>

                  {provider.tags && provider.tags.length > 0 && (
                    <div className="mt-6 flex flex-wrap gap-2">
                      {provider.tags.map((t) => (
                        <Badge key={t} variant="secondary" className="px-3 py-1">
                          {t}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {provider.social_links && Object.keys(provider.social_links).length > 0 && (
                    <div className="mt-6 flex flex-wrap gap-2">
                      {([
                        { key: "instagram", Icon: Instagram, label: "Instagram" },
                        { key: "facebook", Icon: Facebook, label: "Facebook" },
                        { key: "linkedin", Icon: Linkedin, label: "LinkedIn" },
                        { key: "x", Icon: Twitter, label: "X" },
                        { key: "twitter", Icon: Twitter, label: "X" },
                      ] as const).map(({ key, Icon, label }) => {
                        const url = provider.social_links?.[key];
                        if (!url) return null;
                        return (
                          <a
                            key={key}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={label}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border/60 text-muted-foreground transition-all hover:scale-110 hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                          >
                            <Icon className="h-4 w-4" />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              <section id="galleries" className="scroll-mt-32">
                <ProviderGalleriesDisplay providerId={provider.id} />
              </section>

              {provider.services && provider.services.length > 0 && (
                <section id="services" className="scroll-mt-32">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <h2 className="font-display text-3xl font-bold tracking-tight">Services proposés</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Cliquez sur un service pour réserver instantanément.
                      </p>
                    </div>
                    <Badge variant="secondary">{provider.services.length} offres</Badge>
                  </div>
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    {provider.services.map((s, idx) => (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => {
                          setServiceName(s.name);
                          const dur = s.duration_minutes ?? s.duration;
                          if (dur) setDuration(dur);
                          openBooking();
                        }}
                        className="group relative overflow-hidden rounded-2xl border border-border/60 bg-card p-6 text-left transition-all hover:-translate-y-1 hover:border-primary/50 hover:shadow-glow"
                      >
                        <div className="absolute right-0 top-0 h-24 w-24 -translate-y-12 translate-x-12 rounded-full bg-gradient-coral opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-30" />
                        <div className="relative">
                          <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            <span className="grid h-6 w-6 place-items-center rounded-md bg-primary/10 text-primary">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            Service
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="font-display text-lg font-bold leading-tight">{s.name}</h3>
                            {s.price !== undefined && (
                              <span className="shrink-0 font-display text-xl font-extrabold tabular-nums text-primary">
                                {formatPrice(s.price)}
                              </span>
                            )}
                          </div>
                          {s.description && (
                            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground line-clamp-3">
                              {s.description}
                            </p>
                          )}
                          <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs">
                            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                              {(s.duration_minutes ?? s.duration) ? (
                                <>
                                  <Clock className="h-3.5 w-3.5" />
                                  {s.duration_minutes ?? s.duration} min
                                </>
                              ) : "Sur devis"}
                            </span>
                            <span className="font-semibold text-primary transition-transform group-hover:translate-x-1">
                              Réserver →
                            </span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}


              <ProviderModulesDisplay
                providerId={provider.id}
                customFields={provider.custom_fields}
              />

              <section id="availability" className="scroll-mt-32">
                <h2 className="font-display text-3xl font-bold tracking-tight">Disponibilités</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Sélectionnez une date pour vérifier la disponibilité.
                </p>
                <div className="mt-6 inline-block rounded-2xl border border-border/60 bg-card p-2 shadow-soft">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={(d) => {
                      setDate(d);
                      if (d) openBooking();
                    }}
                    disabled={isDateDisabled}
                    locale={fr}
                    className={cn("p-3 pointer-events-auto")}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-primary" /> Disponible
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-muted" /> Indisponible
                  </span>
                </div>
              </section>

              {(() => {
                const items =
                  provider.included && provider.included.length > 0
                    ? provider.included
                    : [
                        "Devis personnalisé sous 24h",
                        "Réponse garantie",
                        "Paiement sécurisé via NexvenHub",
                        "Annulation gratuite jusqu'à 30 jours",
                      ];
                return (
                  <section>
                    <h2 className="font-display text-3xl font-bold tracking-tight">Ce qui est inclus</h2>
                    <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                      {items.map((item) => (
                        <li
                          key={item}
                          className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-4 text-sm transition-colors hover:border-primary/30"
                        >
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                            <Check className="h-4 w-4" />
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })()}

              <section id="reviews" className="scroll-mt-32">
                <Reviews providerId={provider.id} />
              </section>
            </div>

            <aside className="hidden lg:block">
              <div className="sticky top-32 space-y-4">
                <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-elevated">
                  <div className="relative h-2 bg-gradient-coral" />
                  <div className="p-6">
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
                          À partir de
                        </p>
                        <p className="mt-1 font-display text-4xl font-extrabold tabular-nums">
                          {formatPrice(provider.price_from)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                        <Star className="h-3 w-3 fill-current" />
                        {Number(provider.rating).toFixed(1)}
                      </div>
                    </div>

                    <Button onClick={openBooking} variant="hero" size="lg" className="mt-5 w-full">
                      <CalendarIcon className="h-4 w-4" /> Réserver maintenant
                    </Button>
                    <Button
                      variant="outline"
                      size="lg"
                      className="mt-2 w-full"
                      onClick={async () => {
                        if (!user) {
                          navigate("/auth");
                          return;
                        }
                        // Vérifie qu'une réservation a été acceptée par le prestataire
                        const { data: accepted } = await supabase
                          .from("bookings")
                          .select("id")
                          .eq("provider_id", provider.id)
                          .eq("client_id", user.id)
                          .in("status", ["accepted", "completed"])
                          .limit(1)
                          .maybeSingle();
                        if (!accepted) {
                          toast({
                            title: "Contact verrouillé",
                            description:
                              "Vous pourrez échanger avec ce prestataire dès qu'il aura accepté votre demande de réservation.",
                          });
                          openBooking();
                          return;
                        }
                        const { data: existing } = await supabase
                          .from("conversations")
                          .select("id")
                          .eq("provider_id", provider.id)
                          .eq("client_id", user.id)
                          .maybeSingle();
                        let convId = existing?.id;
                        if (!convId) {
                          const { data: created, error } = await supabase
                            .from("conversations")
                            .insert({ provider_id: provider.id, client_id: user.id })
                            .select("id")
                            .single();
                          if (error) {
                            toast({ title: "Erreur", description: error.message, variant: "destructive" });
                            return;
                          }
                          convId = created.id;
                        }
                        navigate(`/messages?conversation=${convId}`);
                      }}
                    >
                      <MessageCircle className="h-4 w-4" /> Contacter
                    </Button>

                    <div className="mt-5 flex items-center gap-2 rounded-xl bg-primary/5 px-3 py-2.5 text-xs">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                      </span>
                      <span className="text-muted-foreground">
                        <strong className="text-foreground">{2 + (provider.reviews_count % 7)} personnes</strong> consultent cette fiche
                      </span>
                    </div>

                    <div className="mt-5 space-y-2.5 border-t border-border/60 pt-5 text-sm">
                      {[
                        { Icon: ShieldCheck, text: "Aucun frais jusqu'à la réservation" },
                        { Icon: Clock, text: "Réponse moyenne < 2h" },
                        { Icon: Euro, text: "Paiement 100% sécurisé" },
                        { Icon: Sparkles, text: "Annulation gratuite 30j" },
                      ].map(({ Icon, text }) => (
                        <div key={text} className="flex items-center gap-2 text-muted-foreground">
                          <Icon className="h-4 w-4 shrink-0 text-primary" />
                          <span>{text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </main>

        </>
      )}


      {/* Booking dialog */}
      <Dialog open={bookingOpen} onOpenChange={setBookingOpen}>
        <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Réserver {provider?.name}</DialogTitle>
            <DialogDescription>
              Envoyez votre demande, le prestataire vous répondra rapidement.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {provider?.services && provider.services.length > 0 && (
              <div className="space-y-1.5">
                <Label>Service</Label>
                <Select value={serviceName} onValueChange={setServiceName}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choisir un service" />
                  </SelectTrigger>
                  <SelectContent>
                    {provider.services.map((s) => (
                      <SelectItem key={s.name} value={s.name}>
                        {s.name}
                        {s.price !== undefined ? ` — ${formatPrice(s.price)}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !date && "text-muted-foreground",
                      )}
                    >
                      <CalendarIcon className="h-4 w-4" />
                      {date ? format(date, "PPP", { locale: fr }) : "Choisir"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={date}
                      onSelect={setDate}
                      disabled={isDateDisabled}
                      locale={fr}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-1.5">
                <Label className="flex items-center justify-between">
                  <span>Horaire</span>
                  {date && (
                    <span className="text-[11px] font-normal text-muted-foreground">
                      {loadingSlots
                        ? "Chargement…"
                        : `${TIME_SLOTS.filter((t) => !isSlotConflicting(t, duration, bookedSlots)).length}/${TIME_SLOTS.length} libres`}
                    </span>
                  )}
                </Label>
                <Select value={time} onValueChange={setTime} disabled={!date}>
                  <SelectTrigger>
                    <SelectValue placeholder={date ? "Heure" : "Choisir une date"} />
                  </SelectTrigger>
                  <SelectContent>
                    {TIME_SLOTS.map((t) => {
                      const taken = isSlotConflicting(t, duration, bookedSlots);
                      return (
                        <SelectItem key={t} value={t} disabled={taken}>
                          <span className="flex items-center justify-between gap-3 w-full">
                            <span className={cn(taken && "line-through text-muted-foreground")}>{t}</span>
                            {taken && (
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                                Réservé
                              </span>
                            )}
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Réservations du jour */}
            {date && (
              <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-1.5 text-sm font-semibold">
                    <CalendarIcon className="h-3.5 w-3.5" />
                    Réservations du {format(date, "d MMMM", { locale: fr })}
                  </Label>
                  <span className="text-[11px] text-muted-foreground">
                    {bookedSlots.length} créneau{bookedSlots.length > 1 ? "x" : ""} bloqué{bookedSlots.length > 1 ? "s" : ""} · buffer {BOOKING_BUFFER_MIN} min
                  </span>
                </div>
                {loadingSlots ? (
                  <p className="mt-3 text-xs text-muted-foreground">Chargement…</p>
                ) : bookedSlots.length === 0 ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Aucune réservation : tous les créneaux sont libres ✨
                  </p>
                ) : (
                  <ul className="mt-3 space-y-1.5">
                    {[...bookedSlots]
                      .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))
                      .map((b, i) => {
                        const endMin = toMinutes(b.start) + b.duration;
                        const end = `${String(Math.floor(endMin / 60)).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;
                        const conflicts = !!time && isSlotConflicting(time, duration, [b]);
                        return (
                          <li
                            key={i}
                            className={cn(
                              "flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-xs",
                              conflicts ? "border-destructive/50" : "border-border/50",
                            )}
                          >
                            <span className="flex items-center gap-2 font-medium tabular-nums">
                              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                              {b.start} – {end}
                              <span className="font-normal text-muted-foreground">
                                ({b.duration} min)
                              </span>
                            </span>
                            <span className="flex items-center gap-1.5">
                              {b.service && (
                                <span className="hidden max-w-[140px] truncate text-muted-foreground sm:inline">
                                  {b.service}
                                </span>
                              )}
                              <Badge
                                variant={b.status === "accepted" ? "default" : "secondary"}
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {b.status === "accepted" ? "Confirmé" : "En attente"}
                              </Badge>
                            </span>
                          </li>
                        );
                      })}
                  </ul>
                )}
                {time && isSlotConflicting(time, duration, bookedSlots) && (
                  <p className="mt-3 text-xs font-medium text-destructive">
                    ⚠️ Votre créneau ({time}, {duration} min) chevauche une réservation existante.
                  </p>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> Durée du service
                  </span>
                  {date && (
                    <span className="text-[11px] font-normal text-muted-foreground">
                      {TIME_SLOTS.filter((t) => !isSlotConflicting(t, duration, bookedSlots)).length}/{TIME_SLOTS.length} libres
                    </span>
                  )}
                </Label>
                <Select
                  value={String(duration)}
                  onValueChange={(v) => setDuration(Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DURATION_OPTIONS.map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {d < 60
                          ? `${d} min`
                          : d % 60 === 0
                          ? `${d / 60} h`
                          : `${Math.floor(d / 60)} h ${d % 60}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> Nb invités
                </Label>
                <Input
                  type="number"
                  min={1}
                  value={guests}
                  onChange={(e) => setGuests(e.target.value)}
                  placeholder="Ex. 50"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Message au prestataire</Label>
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Décrivez votre événement, vos attentes…"
                rows={3}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Votre nom</Label>
                <Input
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Nom complet"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Téléphone</Label>
                <Input
                  type="tel"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="06 12 34 56 78"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="vous@email.com"
              />
            </div>

            {(() => {
              const includedItems =
                provider?.included && provider.included.length > 0
                  ? provider.included
                  : [
                      "Devis personnalisé sous 24h",
                      "Réponse garantie",
                      "Paiement sécurisé via NexvenHub",
                      "Annulation gratuite jusqu'à 30 jours",
                    ];
              return (
                <div className="rounded-xl border border-border/60 bg-muted/20 p-4">
                  <p className="text-sm font-semibold">Ce qui est inclus</p>
                  <ul className="mt-2 space-y-1.5">
                    {includedItems.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-muted-foreground">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}

            <div className="rounded-xl border border-border/60 bg-secondary/40 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Total estimé</span>
                <span className="font-display text-xl font-bold tabular-nums">
                  {formatPrice(computedPrice)}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Confirmé après acceptation par le prestataire.
              </p>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setBookingOpen(false)}>
              Annuler
            </Button>
            <Button
              variant="hero"
              onClick={submitBooking}
              disabled={!date || submitting}
            >
              {submitting ? "Envoi…" : "Envoyer ma demande"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  </>
  );
};

const Gallery = ({
  images,
  active,
  setActive,
  providerName,
}: {
  images: string[];
  active: number;
  setActive: (n: number) => void;
  providerName: string;
}) => {
  if (images.length === 0) {
    return (
      <div className="flex aspect-[16/10] items-center justify-center overflow-hidden rounded-2xl border border-border/60 bg-gradient-warm">
        <span className="font-display text-6xl font-bold text-muted-foreground/60">
          {providerName.charAt(0)}
        </span>
      </div>
    );
  }

  const prev = () => setActive((active - 1 + images.length) % images.length);
  const next = () => setActive((active + 1) % images.length);

  const isVideo = (u: string) => /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(u);
  const current = images[active];

  return (
    <div>
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-border/60 bg-secondary">
        {isVideo(current) ? (
          <video
            key={current}
            src={current}
            className="h-full w-full object-cover"
            controls
            playsInline
            preload="metadata"
          />
        ) : (
          <img
            src={current}
            alt={`${providerName} - photo ${active + 1}`}
            className="h-full w-full object-cover transition-opacity duration-300"
          />
        )}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Média précédent"
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-card/90 p-2 shadow-soft backdrop-blur transition-all hover:scale-110"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Média suivant"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-card/90 p-2 shadow-soft backdrop-blur transition-all hover:scale-110"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <div className="absolute bottom-3 right-3 rounded-full bg-card/90 px-2.5 py-1 text-xs font-semibold backdrop-blur">
              {active + 1} / {images.length}
            </div>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => setActive(i)}
              className={cn(
                "relative aspect-square overflow-hidden rounded-lg border-2 transition-all",
                i === active
                  ? "border-primary shadow-glow"
                  : "border-transparent opacity-70 hover:opacity-100",
              )}
            >
              {isVideo(src) ? (
                <>
                  <video src={src} className="h-full w-full object-cover" muted playsInline preload="metadata" />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30 text-white text-xs font-bold">
                    ▶
                  </div>
                </>
              ) : (
                <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ProviderDetail;
