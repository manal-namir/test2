import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Sparkles, Calendar, Briefcase, User as UserIcon, Star, MapPin, Ticket } from "lucide-react";
import nexvenhubIcon from "@/assets/nexvenhub-icon.jpeg";
import { supabase } from "@/integrations/supabase/client";

type ProviderMini = {
  id: string;
  name: string;
  category: string;
  city: string;
  rating: number;
  reviews_count: number;
  price_from: number;
  image_url: string | null;
};

type EventMini = {
  id: string;
  name: string;
  venue: string;
  city: string;
  starts_at: string;
  image_url: string | null;
  price_from: number;
};

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      day: "2-digit",
      month: "short",
    });
  } catch {
    return "";
  }
};

export const LiveSplash = () => {
  const { t } = useTranslation();
  const [providers, setProviders] = useState<ProviderMini[]>([]);
  const [events, setEvents] = useState<EventMini[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{ data: provs }, { data: evs }] = await Promise.all([
        supabase
          .from("providers")
          .select("id,name,category,city,rating,reviews_count,price_from,image_url")
          .eq("hidden", false)
          .order("rating", { ascending: false })
          .limit(3),
        supabase
          .from("party_events")
          .select("id,name,venue,city,starts_at,image_url,price_from")
          .eq("status", "approved")
          .eq("hidden", false)
          .order("starts_at", { ascending: true })
          .limit(3),
      ]);
      if (cancelled) return;
      setProviders((provs as ProviderMini[]) || []);
      setEvents((evs as EventMini[]) || []);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const provider = providers[0];
  const event = events[0];

  return (
    <aside className="relative hidden flex-col overflow-hidden bg-gradient-coral p-6 text-primary-foreground sm:p-10 lg:flex lg:p-12">
      {/* Glow background */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.25),transparent_55%),radial-gradient(circle_at_70%_80%,rgba(0,0,0,0.25),transparent_60%)]" />
      <div className="absolute -left-20 -top-20 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
      <div className="absolute -bottom-24 -right-16 h-96 w-96 rounded-full bg-black/20 blur-3xl" />

      {/* Subtle animated grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.9) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.9) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
          maskImage: "radial-gradient(ellipse at center, black 40%, transparent 80%)",
        }}
      />

      {/* Header logo */}
      <Link to="/" className="relative z-10 flex items-center gap-3">
        <span className="inline-flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl shadow-glow ring-1 ring-white/30 backdrop-blur-xl">
          <img src={nexvenhubIcon} alt="NexvenHub" className="h-full w-full object-cover animate-[pulse_3s_ease-in-out_infinite]" />
        </span>
        <span className="font-display text-2xl font-extrabold tracking-tight">NexvenHub</span>
      </Link>

      {/* Tagline — placée plus haut */}
      <div className="relative z-10 mt-6 max-w-md">
        <h1 className="font-display text-3xl font-extrabold leading-[1.05] tracking-tight sm:text-4xl lg:text-5xl">
          {t("auth.tagline1")} <br /> {t("auth.tagline2")}
        </h1>
        <p className="mt-3 max-w-sm text-sm text-primary-foreground/90 sm:text-base">
          {t("auth.ecosystem")}
        </p>
      </div>

      {/* Live cards stack */}
      <div className="relative z-10 mt-8 h-[320px] w-full max-w-md">
        {/* Provider card — style marketplace, top-left */}
        {provider && (
          <div
            className="absolute left-0 top-0 w-[260px] -rotate-3 animate-float overflow-hidden rounded-2xl border border-white/30 bg-card text-foreground shadow-2xl transition-transform hover:-rotate-1 hover:scale-[1.02]"
            style={{ animationDelay: "0s" }}
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-secondary">
              {provider.image_url ? (
                <img
                  src={provider.image_url}
                  alt={provider.name}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-coral">
                  <Briefcase className="h-8 w-8 text-white/80" />
                </div>
              )}
              <div className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-background/95 px-2 py-0.5 text-[10px] font-semibold shadow">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {Number(provider.rating || 0).toFixed(1)}
                <span className="text-muted-foreground">({provider.reviews_count || 0})</span>
              </div>
              <div className="absolute right-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground shadow">
                {provider.category}
              </div>
            </div>
            <div className="p-3">
              <p className="truncate text-sm font-semibold">{provider.name}</p>
              {provider.city && (
                <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                  <MapPin className="h-3 w-3" /> {provider.city}
                </p>
              )}
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">à partir de</span>
                <span className="text-sm font-bold text-primary">
                  {provider.price_from > 0 ? `${provider.price_from} MAD` : "—"}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Event card — bottom-right */}
        {event && (
          <div
            className="absolute bottom-0 right-0 w-[260px] rotate-2 animate-float overflow-hidden rounded-2xl border border-white/30 bg-card text-foreground shadow-2xl transition-transform hover:rotate-0 hover:scale-[1.02]"
            style={{ animationDelay: "1.5s" }}
          >
            <div className="relative h-24 w-full overflow-hidden bg-secondary">
              {event.image_url ? (
                <img
                  src={event.image_url}
                  alt={event.name}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-coral">
                  <Calendar className="h-8 w-8 text-white/80" />
                </div>
              )}
              <div className="absolute right-2 top-2 rounded-full bg-background/95 px-2 py-0.5 text-[10px] font-bold shadow">
                {formatDate(event.starts_at)}
              </div>
            </div>
            <div className="p-3">
              <p className="truncate text-sm font-semibold">{event.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {event.venue} · {event.city}
              </p>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                  <Ticket className="h-3 w-3" />
                  {event.price_from > 0 ? `dès ${event.price_from} MAD` : "Gratuit"}
                </span>
                <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  Live
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Notification pill — top-right */}
        <div
          className="absolute right-0 top-6 flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 py-1.5 text-[11px] font-medium text-white shadow-lg backdrop-blur-xl animate-float"
          style={{ animationDelay: "0.7s" }}
        >
          <span className="inline-flex h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
          +{Math.max(providers.length + events.length, 12)} nouveaux ce mois
        </div>
      </div>

      {/* Feature chips */}
      <div className="relative z-10 mt-auto flex flex-wrap gap-2 pt-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xl">
          <Calendar className="h-3 w-3" /> {t("auth.feat1")}
        </span>
        <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xl">
          <Briefcase className="h-3 w-3" /> {t("auth.feat2")}
        </span>
        <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xl">
          <UserIcon className="h-3 w-3" /> {t("auth.feat3")}
        </span>
      </div>

      <p className="relative z-10 mt-4 text-xs text-primary-foreground/70">
        © {new Date().getFullYear()} NexvenHub. {t("footer.rights")}
      </p>
    </aside>
  );
};
