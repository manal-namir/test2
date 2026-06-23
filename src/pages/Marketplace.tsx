import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, MapPin, Star, SlidersHorizontal, Sparkles, ShieldCheck, Zap, X, Play, Pause, Check, ChevronsUpDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { AdBanner } from "@/components/AdBanner";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { SEO } from "@/components/SEO";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { createPortal } from "react-dom";
import { X as CloseIcon } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/contexts/CurrencyContext";

import { useAuth } from "@/hooks/useAuth";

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
  gallery_urls?: string[] | null;
  tags: string[] | null;
  created_at?: string;
  owner_id?: string | null;
  owner_avatar_url?: string | null;
  owner_display_name?: string | null;
  module_slugs?: string[];
};

type ModuleOption = { slug: string; name: string };

const CATEGORY_KEYS = ["DJ", "Traiteur", "Photographe", "Vidéaste", "Salle", "Fleuriste", "Pâtissier", "Animation"];
const OTHER_SUBCATEGORIES = [
  "Magicien",
  "Maquilleuse / MUA",
  "Coiffeur événementiel",
  "Wedding planner",
  "Officiant de cérémonie",
  "Photobooth",
  "Food truck",
  "Barman / Mixologue",
  "Mascotte / Personnage",
  "Clown / Animateur enfants",
  "Calligraphe",
  "Location de mobilier",
  "Location de jeux / Casino",
  "Feu d'artifice",
  "Effets spéciaux (fumée, confettis)",
  "Sonorisation / Éclairage",
  "Voiturier",
  "Chauffeur / Limousine",
  "Hôte / Hôtesse d'accueil",
  "Traducteur / Interprète",
  "Imprimeur / Papeterie",
  "Drone (captation aérienne)",
  "Live painter",
  "Groupe musical / Live band",
  "Chanteur / Chanteuse",
  "Danseurs / Troupe",
  "DJ Karaoké",
];
const SORT_KEYS = ["rating", "price_asc", "price_desc", "reviews"] as const;

const Marketplace = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const CATEGORIES = ["Tous", ...CATEGORY_KEYS, "Autre"];
  const localizedCategory = (c: string) =>
    c === "Tous"
      ? t("marketplace.categoriesAll")
      : c === "Autre"
        ? t("marketplace.categoryOther", "Autre")
        : t(`marketplace.categories.${c}`, c);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("Tous");
  const [otherSub, setOtherSub] = useState<string>("");
  const [sort, setSort] = useState("rating");
  const [moduleCatalog, setModuleCatalog] = useState<ModuleOption[]>([]);
  const [selectedModules, setSelectedModules] = useState<string[]>([]);
  const [cityQuery, setCityQuery] = useState("");
  const [autoplay, setAutoplay] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const v = window.localStorage.getItem("mk:carousel:autoplay");
    return v === null ? true : v === "1";
  });
  const [intervalMs, setIntervalMs] = useState<number>(() => {
    if (typeof window === "undefined") return 1800;
    const v = Number(window.localStorage.getItem("mk:carousel:interval"));
    return Number.isFinite(v) && v >= 800 && v <= 8000 ? v : 1800;
  });

  useEffect(() => {
    window.localStorage.setItem("mk:carousel:autoplay", autoplay ? "1" : "0");
  }, [autoplay]);
  useEffect(() => {
    window.localStorage.setItem("mk:carousel:interval", String(intervalMs));
  }, [intervalMs]);

  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase.from("providers").select("*").eq("hidden", false);
      if (!error && data) {
        const list = data as Provider[];
        const ownerIds = Array.from(
          new Set(list.map((p) => p.owner_id).filter(Boolean) as string[]),
        );
        if (ownerIds.length > 0) {
          const { data: profs } = await supabase.rpc("get_public_profiles", {
            _user_ids: ownerIds,
          });
          const map = new Map<string, { avatar_url: string | null; display_name: string | null }>();
          (profs ?? []).forEach((pr: any) =>
            map.set(pr.user_id, { avatar_url: pr.avatar_url, display_name: pr.display_name }),
          );
          list.forEach((p) => {
            if (p.owner_id && map.has(p.owner_id)) {
              const m = map.get(p.owner_id)!;
              p.owner_avatar_url = m.avatar_url;
              p.owner_display_name = m.display_name;
            }
          });
        }
        // Fetch active modules for all loaded providers (single request)
        const ids = list.map((p) => p.id);
        if (ids.length > 0) {
          const { data: pam } = await supabase
            .from("provider_active_modules")
            .select("provider_id, module_slug, enabled")
            .in("provider_id", ids)
            .eq("enabled", true);
          const modMap = new Map<string, string[]>();
          (pam ?? []).forEach((r: any) => {
            const arr = modMap.get(r.provider_id) ?? [];
            arr.push(r.module_slug);
            modMap.set(r.provider_id, arr);
          });
          list.forEach((p) => {
            p.module_slugs = modMap.get(p.id) ?? [];
          });
        }
        setProviders(list);
      }
      // Modules catalog for filter chips
      const { data: mods } = await supabase
        .from("provider_modules")
        .select("slug, name")
        .order("sort_order", { ascending: true });
      setModuleCatalog((mods ?? []) as ModuleOption[]);
      setLoading(false);
    };
    load();
  }, []);

  // Marketplace defaults to all cities; no prefill from profile.

  const cities = useMemo(() => {
    const merged = new Set<string>(providers.map((p) => p.city).filter(Boolean));
    if (city) merged.add(city);
    return Array.from(merged).sort((a, b) => a.localeCompare(b));
  }, [providers, city]);



  const stats = useMemo(() => {
    const total = providers.length;
    const avgRating = total
      ? (providers.reduce((s, p) => s + Number(p.rating || 0), 0) / total).toFixed(1)
      : "—";
    const minPrice = total ? Math.min(...providers.map((p) => p.price_from)) : 0;
    return { total, avgRating, minPrice, citiesCount: cities.length };
  }, [providers, cities]);

  const filtered = useMemo(() => {
    let list = [...providers];
    if (category === "Autre") {
      if (otherSub) list = list.filter((p) => p.category === otherSub);
      else list = list.filter((p) => !CATEGORY_KEYS.includes(p.category));
    } else if (category !== "Tous") list = list.filter((p) => p.category === category);
    if (city) list = list.filter((p) => p.city === city);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q) ||
          p.tags?.some((t) => t.toLowerCase().includes(q)),
      );
    }
    if (selectedModules.length > 0) {
      list = list.filter((p) =>
        selectedModules.every((m) => (p.module_slugs ?? []).includes(m)),
      );
    }
    switch (sort) {
      case "price_asc":
        list.sort((a, b) => a.price_from - b.price_from);
        break;
      case "price_desc":
        list.sort((a, b) => b.price_from - a.price_from);
        break;
      case "reviews":
        list.sort((a, b) => b.reviews_count - a.reviews_count);
        break;
      default:
        list.sort((a, b) => Number(b.rating) - Number(a.rating));
    }
    return list;
  }, [providers, category, otherSub, city, search, sort, selectedModules]);

  const activeFilters =
    (category !== "Tous" ? 1 : 0) +
    (otherSub ? 1 : 0) +
    (city ? 1 : 0) +
    (search.trim() ? 1 : 0) +
    selectedModules.length;

  const resetFilters = () => {
    setCategory("Tous");
    setOtherSub("");
    setCity("");
    setSearch("");
    setSelectedModules([]);
  };

  return (
    <>
      <SEO
        title={t("nav.marketplace")}
        description={t("marketplace.seoDescription")}
        pathname="/marketplace"
      />
      <div className="min-h-screen bg-background">
      <Header />
      <main>
        {/* Hero filters — compact & premium */}
        <section className="relative overflow-hidden border-b border-border/60 bg-gradient-warm">
          <div className="absolute inset-0 bg-gradient-mesh opacity-50" />
          <div className="container relative mx-auto px-4 py-10 md:py-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
                  <Sparkles className="h-3.5 w-3.5" /> {t("marketplace.kicker")}
                </span>
                <h1 className="mt-3 font-display text-3xl font-medium leading-[1.05] tracking-tight sm:text-4xl md:text-5xl">
                  {t("marketplace.titlePart1")}{" "}
                  <em className="not-italic font-serif-display italic text-primary">{t("marketplace.titlePart2")}</em>
                </h1>
                <p className="mt-2 max-w-xl text-pretty text-sm text-muted-foreground md:text-base">
                  {t("marketplace.subtitle")}
                </p>
              </div>

              {/* Mini stats */}
              <div className="flex flex-wrap gap-3 text-sm">
                <Stat label={t("marketplace.stats.providers")} value={loading ? "…" : `${stats.total}+`} />
                <Stat label={t("marketplace.stats.rating")} value={loading ? "…" : `${stats.avgRating} ★`} />
                <Stat label={t("marketplace.stats.cities")} value={loading ? "…" : `${stats.citiesCount}`} />
              </div>
            </div>

            {/* Search bar */}
            <div className="mt-8 rounded-3xl border border-border/60 bg-card/90 p-2 shadow-luxe backdrop-blur-xl md:rounded-full">
              <div className="grid grid-cols-1 gap-2 md:grid-cols-[1.5fr_1fr_1fr_auto]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t("marketplace.searchPlaceholder")}
                    className="h-12 border-0 bg-transparent pl-10 focus-visible:ring-0 md:rounded-full"
                  />
                </div>
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="flex h-12 w-full items-center justify-between gap-2 rounded-md border-0 bg-transparent px-3 text-sm md:rounded-full"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span className={cn("truncate", !city && "text-muted-foreground")}>
                          {city || t("marketplace.city")}
                        </span>
                      </span>
                      <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[260px] p-0" align="start" side="bottom" sideOffset={8} avoidCollisions={false}>
                    <Command shouldFilter={true}>
                      <CommandInput
                        placeholder={t("marketplace.city")}
                        value={cityQuery}
                        onValueChange={setCityQuery}
                      />
                      <CommandList>
                        <CommandEmpty>
                          {cityQuery.trim() ? (
                            <button
                              type="button"
                              className="w-full px-2 py-1.5 text-left text-sm hover:bg-accent rounded-sm"
                              onClick={() => {
                                setCity(cityQuery.trim());
                                setCityQuery("");
                              }}
                            >
                              {t("marketplace.useCity", { city: cityQuery.trim(), defaultValue: `Utiliser « ${cityQuery.trim()} »` })}
                            </button>
                          ) : (
                            "—"
                          )}
                        </CommandEmpty>
                        <CommandGroup>
                          <CommandItem
                            value="__all__"
                            onSelect={() => { setCity(""); setCityQuery(""); }}
                          >
                            <Check className={cn("mr-2 h-4 w-4", !city ? "opacity-100" : "opacity-0")} />
                            {t("marketplace.allCities")}
                          </CommandItem>
                          {cities.map((c) => (
                            <CommandItem
                              key={c}
                              value={c}
                              onSelect={() => { setCity(c); setCityQuery(""); }}
                            >
                              <Check className={cn("mr-2 h-4 w-4", city === c ? "opacity-100" : "opacity-0")} />
                              {c}
                            </CommandItem>
                          ))}
                          {cityQuery.trim() && !cities.some((c) => c.toLowerCase() === cityQuery.trim().toLowerCase()) && (
                            <CommandItem
                              value={`__use__${cityQuery.trim()}`}
                              onSelect={() => { setCity(cityQuery.trim()); setCityQuery(""); }}
                            >
                              <Check className="mr-2 h-4 w-4 opacity-0" />
                              {t("marketplace.useCity", { city: cityQuery.trim(), defaultValue: `Utiliser « ${cityQuery.trim()} »` })}
                            </CommandItem>
                          )}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                <Select value={sort} onValueChange={setSort}>
                  <SelectTrigger className="h-12 border-0 bg-transparent md:rounded-full">
                    <SlidersHorizontal className="mr-2 h-4 w-4 text-muted-foreground" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SORT_KEYS.map((s) => (
                      <SelectItem key={s} value={s}>{t(`marketplace.sorts.${s}`)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="p-1">
                  <Button variant="hero" size="lg" className="h-full w-full md:rounded-full md:px-7">
                    <Search className="h-5 w-5" /> {t("common.search")}
                  </Button>
                </div>
              </div>
            </div>

            {/* Catégories — scroll horizontal sur mobile */}
            <div className="-mx-4 mt-6 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex w-max gap-2">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      setCategory(c);
                      if (c !== "Autre") setOtherSub("");
                    }}
                    className={cn(
                      "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-all duration-300",
                      category === c
                        ? "border-foreground bg-foreground text-background shadow-soft"
                        : "border-border/60 bg-card/60 text-muted-foreground backdrop-blur hover:border-foreground/30 hover:text-foreground",
                    )}
                  >
                    {localizedCategory(c)}
                  </button>
                ))}
              </div>
            </div>

            {/* Sous-catégories "Autre" */}
            {category === "Autre" && (
              <div className="-mx-4 mt-3 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div className="flex w-max gap-2">
                  <button
                    onClick={() => setOtherSub("")}
                    className={cn(
                      "shrink-0 rounded-full border px-3.5 py-1 text-xs font-medium transition-all duration-300",
                      otherSub === ""
                        ? "border-primary bg-primary text-primary-foreground shadow-soft"
                        : "border-border/60 bg-card/60 text-muted-foreground backdrop-blur hover:border-primary/40 hover:text-foreground",
                    )}
                  >
                    {t("marketplace.allOther", "Tous les autres")}
                  </button>
                  {OTHER_SUBCATEGORIES.map((s) => (
                    <button
                      key={s}
                      onClick={() => setOtherSub(s)}
                      className={cn(
                        "shrink-0 rounded-full border px-3.5 py-1 text-xs font-medium transition-all duration-300",
                        otherSub === s
                          ? "border-primary bg-primary text-primary-foreground shadow-soft"
                          : "border-border/60 bg-card/60 text-muted-foreground backdrop-blur hover:border-primary/40 hover:text-foreground",
                      )}
                    >
                      {t(`marketplace.categories.${s}`, s)}
                    </button>
                  ))}
                </div>
              </div>
            )}




            {/* Trust strip + carousel controls */}
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" /> {t("marketplace.trust.secure")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5 text-primary" /> {t("marketplace.trust.verified")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-primary" /> {t("marketplace.trust.fast")}
              </span>
            </div>
          </div>
        </section>

        {/* Espace bannière publicitaire */}
        <section className="container mx-auto px-4 pt-8 md:pt-10">
          <AdBanner />
        </section>

        {/* Nouveaux prestataires */}
        {!loading && providers.length > 0 && activeFilters === 0 && (
          <section className="container mx-auto px-4 pt-10 md:pt-14">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
                  <Sparkles className="h-3.5 w-3.5" /> {t("marketplace.newProvidersKicker")}
                </span>
                <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight md:text-3xl">
                  {t("marketplace.newProvidersTitle")}
                </h2>
              </div>
            </div>
            <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex w-max gap-6 pb-2">
                {[...providers]
                  .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
                  .slice(0, 10)
                  .map((p, idx) => (
                    <div key={p.id} className="flex w-[calc(100vw-2rem)] max-w-[360px] shrink-0 sm:w-[340px] md:w-[360px]">
                      <ProviderCard provider={p} autoplay={autoplay} intervalMs={intervalMs} priority={idx === 0} />
                    </div>
                  ))}
              </div>
            </div>
          </section>
        )}

        {/* Results */}
        <section className="container mx-auto px-4 py-10 md:py-14">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {loading
                ? t("marketplace.loading")
                : `${t("marketplace.providersCount", { count: filtered.length })}${
                    activeFilters > 0 ? ` · ${t("marketplace.filtersActive", { count: activeFilters })}` : ""
                  }`}
            </p>
            {activeFilters > 0 && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                <X className="h-4 w-4" /> {t("common.reset")}
              </Button>
            )}
          </div>

          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-80 rounded-2xl" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card/40 p-12 text-center md:p-16">
              <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-secondary">
                <Search className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="mt-5 font-display text-xl font-semibold">{t("marketplace.noResultsTitle")}</p>
              <p className="mt-2 text-muted-foreground">{t("marketplace.noResultsHint")}</p>
              <Button variant="outline" className="mt-6" onClick={resetFilters}>
                {t("marketplace.resetFilters")}
              </Button>
            </div>
          ) : category === "Tous" ? (
            <div className="space-y-12">
              {CATEGORIES.filter((c) => c !== "Tous")
                .map((cat) => ({ cat, items: filtered.filter((p) => p.category === cat) }))
                .filter((g) => g.items.length > 0)
                .map(({ cat, items }) => (
                  <div key={cat}>
                    <div className="mb-4 flex items-end justify-between gap-3">
                      <h2 className="font-display text-2xl font-semibold tracking-tight">
                        {localizedCategory(cat)}
                        <span className="ml-2 text-sm font-normal text-muted-foreground">
                          ({items.length})
                        </span>
                      </h2>
                      <button
                        onClick={() => setCategory(cat)}
                        className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                      >
                        {t("common.viewAll")} →
                      </button>
                    </div>
                    <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      <div className="flex w-max gap-6 pb-2">
                        {items.map((p) => (
                          <div key={p.id} className="flex w-[calc(100vw-2rem)] max-w-[360px] shrink-0 sm:w-[340px] md:w-[360px]">
                            <ProviderCard provider={p} autoplay={autoplay} intervalMs={intervalMs} />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <div className="grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((p) => (
                <ProviderCard key={p.id} provider={p} autoplay={autoplay} intervalMs={intervalMs} variant="grid" />
              ))}
            </div>
          )}
        </section>

        {/* CTA bandeau bas */}
        <section className="container mx-auto px-4 pb-16">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-coral p-8 text-primary-foreground shadow-luxe md:p-12">
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
            <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight md:text-3xl">
                  {t("marketplace.ctaTitle")}
                </h2>
                <p className="mt-2 max-w-md text-sm text-primary-foreground/90 md:text-base">
                  {t("marketplace.ctaSubtitle")}
                </p>
              </div>
              <Button asChild size="lg" variant="luxe" className="bg-foreground text-background hover:bg-foreground/90">
                <Link to="/profile">{t("marketplace.ctaButton")}</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  </>
  );
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-2xl border border-border/60 bg-card/70 px-4 py-2 backdrop-blur">
    <div className="font-display text-base font-bold leading-none tabular-nums">{value}</div>
    <div className="mt-1 text-[10px] uppercase tracking-[0.15em] text-muted-foreground">{label}</div>
  </div>
);

const ProviderCard = ({
  provider,
  autoplay = true,
  intervalMs = 1800,
  priority = false,
  variant = "carousel",
}: {
  provider: Provider;
  autoplay?: boolean;
  intervalMs?: number;
  priority?: boolean;
  variant?: "carousel" | "grid";
}) => {
  const { t } = useTranslation();
  const { format } = useCurrency();
  const navigate = useNavigate();
  const images = useMemo(() => {
    const arr = [
      ...(provider.image_url ? [provider.image_url] : []),
      ...((provider.gallery_urls ?? []).filter(Boolean) as string[]),
    ];
    return Array.from(new Set(arr));
  }, [provider.image_url, provider.gallery_urls]);

  const [index, setIndex] = useState(0);
  const [hover, setHover] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);

  useEffect(() => {
    if (!autoplay || !hover || images.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % images.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [autoplay, hover, intervalMs, images.length]);

  const go = (e: React.MouseEvent, dir: number) => {
    e.preventDefault();
    e.stopPropagation();
    setIndex((i) => (i + dir + images.length) % images.length);
  };

  return (
    <>
    <Link to={`/marketplace/${provider.id}`} className="group block h-full w-full min-w-0">
      <Card className={cn(
        "flex w-full min-w-0 flex-col overflow-hidden border-border/60 bg-card transition-all duration-500 hover:-translate-y-1.5 hover:shadow-elevated",
        variant === "carousel"
          ? "h-[460px] sm:h-[420px] md:h-[440px] landscape:max-[900px]:h-[340px]"
          : "h-full"
      )}>
        <div
          className={cn(
            "relative shrink-0 overflow-hidden bg-secondary",
            variant === "carousel"
              ? "h-[200px] sm:h-[195px] md:h-[210px] landscape:max-[900px]:h-[150px]"
              : "h-[200px] sm:h-[195px] md:h-[210px]"
          )}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
        >
          {images.length > 0 ? (
            <div
              className="flex h-full w-full transition-transform duration-700 ease-out"
              style={{ transform: `translateX(-${index * 100}%)` }}
            >
              {images.map((src, i) => (
                <img
                  key={`${src}-${i}`}
                  src={src}
                  alt={`${provider.name} ${i + 1}`}
                  loading={priority && i === 0 ? "eager" : "lazy"}
                  fetchPriority={priority && i === 0 ? "high" : "auto"}
                  width={640}
                  height={480}
                  className="h-full w-full shrink-0 object-cover"
                />
              ))}
            </div>
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-warm">
              <span className="font-display text-4xl font-bold text-muted-foreground/60">
                {provider.name.charAt(0)}
              </span>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
          <Badge className="absolute left-3 top-3 border-0 bg-card/95 text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground backdrop-blur">
            {t(`marketplace.categories.${provider.category}`, provider.category)}
          </Badge>
          <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-1 text-xs font-semibold backdrop-blur">
            <Star className="h-3.5 w-3.5 fill-primary text-primary" />
            {Number(provider.rating).toFixed(1)}
          </div>
          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => go(e, -1)}
                aria-label={t("marketplace.prevPhoto")}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-card/90 p-1.5 text-foreground opacity-0 shadow transition-opacity hover:bg-card group-hover:opacity-100"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
              </button>
              <button
                type="button"
                onClick={(e) => go(e, 1)}
                aria-label={t("marketplace.nextPhoto")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-card/90 p-1.5 text-foreground opacity-0 shadow transition-opacity hover:bg-card group-hover:opacity-100"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6"/></svg>
              </button>
              <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
                {images.map((_, i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-1.5 rounded-full bg-card/70 transition-all",
                      i === index ? "w-4 bg-card" : "w-1.5",
                    )}
                  />
                ))}
              </div>
            </>
          )}
        </div>
        <CardContent className={cn(
          "relative flex flex-1 flex-col p-5 pt-11 sm:p-6 sm:pt-12",
        )}>
          <div className="absolute -top-10 left-1/2 z-10 -translate-x-1/2">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setAvatarOpen(true);
              }}
              aria-label={provider.owner_display_name || provider.name}
              className="block h-20 w-20 shrink-0 overflow-hidden rounded-full border-4 border-card bg-card shadow-soft ring-1 ring-border/60 transition-transform hover:scale-105 hover:ring-primary/50 focus:outline-none focus:ring-2 focus:ring-primary landscape:max-[900px]:h-14 landscape:max-[900px]:w-14"
            >
              {provider.owner_avatar_url ? (
                <img
                  src={provider.owner_avatar_url}
                  alt={provider.owner_display_name || provider.name}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-warm font-display text-xl font-bold leading-none text-muted-foreground">
                  {(provider.owner_display_name || provider.name).charAt(0).toUpperCase()}
                </div>
              )}
            </button>
          </div>
          <h3 className={cn(
            "font-display text-xl font-semibold leading-tight tracking-tight line-clamp-2",
            variant === "carousel" ? "min-h-[3rem]" : ""
          )}>{provider.name}</h3>
          <p className="mt-1.5 flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="h-3.5 w-3.5" /> {provider.city}
            <span className="mx-1.5 h-1 w-1 rounded-full bg-border" />
            <span className="truncate">{t("marketplace.reviews", { count: provider.reviews_count })}</span>
          </p>
          <p className={cn(
            "mt-3 line-clamp-2 text-sm text-pretty text-muted-foreground landscape:max-[900px]:hidden",
            variant === "carousel" ? "min-h-[2.5em]" : "min-h-[2.5em]"
          )}>
            {provider.description || "\u00A0"}
          </p>
          <div className="mt-auto flex items-center justify-between border-t border-border/60 pt-4">

            <div>
              <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">{t("common.from")}</p>
              <p className="font-display text-xl font-bold tabular-nums">{provider.price_from} MAD</p>
            </div>
            <span className="text-sm font-medium text-foreground transition-colors group-hover:text-primary">
              {t("common.see")} →
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
    {avatarOpen && (
      <AvatarLightbox
        src={provider.owner_avatar_url}
        alt={provider.owner_display_name || provider.name}
        fallbackInitial={(provider.owner_display_name || provider.name).charAt(0).toUpperCase()}
        onClose={() => setAvatarOpen(false)}
      />
    )}
    </>
  );
};

const AvatarLightbox = ({
  src,
  alt,
  fallbackInitial,
  onClose,
}: {
  src: string | null;
  alt: string;
  fallbackInitial: string;
  onClose: () => void;
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 p-4 backdrop-blur-sm animate-in fade-in"
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-label="Fermer"
        className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
      >
        <CloseIcon className="h-5 w-5" />
      </button>
      {src ? (
        <img
          src={src}
          alt={alt}
          onClick={(e) => e.stopPropagation()}
          className="max-h-[92vh] max-w-[92vw] cursor-default rounded-lg object-contain shadow-2xl"
        />
      ) : (
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex h-72 w-72 cursor-default items-center justify-center rounded-2xl bg-gradient-warm font-display text-7xl font-bold text-muted-foreground shadow-2xl"
        >
          {fallbackInitial}
        </div>
      )}
    </div>,
    document.body,
  );
};

export default Marketplace;
