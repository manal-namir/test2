import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { Modifier } from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Calendar as CalendarIcon,
  Compass,
  GripVertical,
  ImagePlus,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Star,
  Tag,
  Ticket,
  Trash2,
  Type,
  Upload,
  Users,
  Wand2,
  X,
} from "lucide-react";


import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { z } from "zod";
import { useCurrency } from "@/contexts/CurrencyContext";

const eventSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, { message: "Le nom doit contenir au moins 3 caractères" })
    .max(120, { message: "Le nom ne peut pas dépasser 120 caractères" }),
  venue: z
    .string()
    .trim()
    .min(2, { message: "Indique le lieu (ex : Le Rex Club)" })
    .max(120, { message: "Le lieu ne peut pas dépasser 120 caractères" }),
  city: z
    .string()
    .trim()
    .min(2, { message: "Indique la ville (ex : Casablanca)" })
    .max(80, { message: "La ville ne peut pas dépasser 80 caractères" }),
  startsAt: z
    .string()
    .min(1, { message: "Choisis une date et une heure" })
    .refine((v) => !Number.isNaN(new Date(v).getTime()), { message: "Date invalide" })
    .refine((v) => new Date(v).getTime() > Date.now(), { message: "La date doit être dans le futur" }),
});
type FieldKey = "name" | "venue" | "city" | "startsAt";

type Provider = {
  id: string;
  name: string;
  category: string;
  city: string;
  price_from: number;
  rating: number;
  image_url: string | null;
};

const ProviderCard = ({
  p,
  dragging = false,
  aiRecommended = false,
}: {
  p: Provider;
  dragging?: boolean;
  aiRecommended?: boolean;
}) => {
  const { format } = useCurrency();
  return (
    <div
      className={`relative flex min-w-0 items-center gap-3 overflow-hidden rounded-xl border bg-card p-3 transition ${
        dragging
          ? "shadow-glow ring-2 ring-primary"
          : aiRecommended
            ? "border-primary/60 bg-primary/5 ring-1 ring-primary/30 hover:border-primary"
            : "border-border/60 hover:border-primary/50"
      }`}
    >
      {aiRecommended && (
        <span className="pointer-events-none absolute -left-1.5 -top-1.5 inline-flex items-center gap-1 rounded-full bg-gradient-coral px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-primary-foreground shadow-glow">
          <Wand2 className="h-2.5 w-2.5" /> IA
        </span>
      )}
      <div
        className="h-10 w-10 shrink-0 rounded-lg bg-secondary bg-cover bg-center"
        style={p.image_url ? { backgroundImage: `url(${p.image_url})` } : undefined}
      />
      <div className="min-w-0 flex-1 overflow-hidden">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <p className="min-w-0 truncate text-sm font-semibold">{p.name}</p>
          <Badge variant="secondary" className="max-w-20 shrink-0 truncate text-[10px] capitalize">
            {p.category}
          </Badge>
        </div>
        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="flex min-w-0 max-w-full items-center gap-1">
            <MapPin className="h-3 w-3 shrink-0" /> <span className="truncate">{p.city}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <Star className="h-3 w-3 shrink-0 fill-yellow-400 text-yellow-400" /> {p.rating.toFixed(1)}
          </span>
          <span className="w-full min-w-0 font-bold text-primary">
            {p.price_from === 0 ? "Sur devis" : `dès ${format(p.price_from)}`}
          </span>
        </div>
      </div>
    </div>
  );
};

const SortableItem = ({
  p,
  onRemove,
  aiRecommended = false,
}: {
  p: Provider;
  onRemove?: () => void;
  aiRecommended?: boolean;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: p.id,
  });
  const style = {
    transform: isDragging ? undefined : CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };
  return (
    <div ref={setNodeRef} style={style} className="group relative min-w-0 overflow-hidden">
      <div className="flex min-w-0 items-stretch gap-2">
        <button
          {...attributes}
          {...listeners}
          className="flex w-7 shrink-0 touch-none cursor-grab items-center justify-center rounded-lg border border-border/60 text-muted-foreground hover:bg-secondary active:cursor-grabbing"
          aria-label="Réorganiser"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1 overflow-hidden">
          <ProviderCard p={p} aiRecommended={aiRecommended} />
        </div>
        {onRemove && (
          <button
            onClick={onRemove}
            className="flex w-7 shrink-0 items-center justify-center rounded-lg border border-border/60 text-muted-foreground transition hover:border-destructive hover:text-destructive"
            aria-label="Retirer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

const DraggablePool = ({ p, aiRecommended = false }: { p: Provider; aiRecommended?: boolean }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useSortable({ id: p.id });
  const style = {
    transform: isDragging ? undefined : CSS.Transform.toString(transform),
    opacity: isDragging ? 0.4 : 1,
  };
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} className="min-w-0 touch-none cursor-grab active:cursor-grabbing">
      <ProviderCard p={p} aiRecommended={aiRecommended} />
    </div>
  );
};

const DropZone = ({ id, children, empty }: { id: string; children: React.ReactNode; empty: boolean }) => {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`min-h-[200px] w-full min-w-0 overflow-hidden rounded-2xl border-2 border-dashed p-3 transition ${
        isOver ? "border-primary bg-primary/5" : "border-border/60 bg-secondary/30"
      } ${empty ? "flex items-center justify-center" : ""}`}
    >
      {empty ? (
        <p className="px-6 text-center text-sm text-muted-foreground">
          Glissez des prestataires depuis la gauche pour les ajouter à votre événement
        </p>
      ) : (
        <div className="min-w-0 space-y-2">{children}</div>
      )}
    </div>
  );
};

const EventCreate = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { format: formatPrice, currency } = useCurrency();

  const [providers, setProviders] = useState<Provider[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);

  const handleCoverUpload = async (file: File) => {
    if (!user) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Le fichier doit être une image");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image trop lourde (max 5 Mo)");
      return;
    }
    setUploadingCover(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${user.id}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("event-covers")
      .upload(path, file, { upsert: false, contentType: file.type });
    if (upErr) {
      setUploadingCover(false);
      toast.error("Échec du téléversement");
      return;
    }
    const { data } = supabase.storage.from("event-covers").getPublicUrl(path);
    setCoverUrl(data.publicUrl);
    setUploadingCover(false);
    toast.success("Couverture ajoutée");
  };


  // Champs évènement
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [venue, setVenue] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("club");
  const [startsAt, setStartsAt] = useState("");
  const [priceFrom, setPriceFrom] = useState(0);
  const [latitude, setLatitude] = useState("48.8566");
  const [longitude, setLongitude] = useState("2.3522");

  // Validation temps réel
  const [touched, setTouched] = useState<Record<FieldKey, boolean>>({
    name: false,
    venue: false,
    city: false,
    startsAt: false,
  });
  const markTouched = (k: FieldKey) => setTouched((t) => (t[k] ? t : { ...t, [k]: true }));

  const validation = useMemo(() => {
    const result = eventSchema.safeParse({ name, venue, city, startsAt });
    const errors: Partial<Record<FieldKey, string>> = {};
    if (!result.success) {
      for (const issue of result.error.issues) {
        const k = issue.path[0] as FieldKey;
        if (k && !errors[k]) errors[k] = issue.message;
      }
    }
    return { errors, isValid: result.success };
  }, [name, venue, city, startsAt]);

  const showError = (k: FieldKey) => (touched[k] ? validation.errors[k] : undefined);

  // IA
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiBudget, setAiBudget] = useState<number | null>(null);
  const [aiRationale, setAiRationale] = useState<string | null>(null);
  const [aiRecommendedIds, setAiRecommendedIds] = useState<Set<string>>(new Set());

  // Suggestion en attente de confirmation
  type AiSuggestion = {
    name: string;
    category: string;
    description: string;
    estimated_budget_eur: number;
    recommended_provider_ids: string[];
    rationale: string;
  };
  const [pendingSuggestion, setPendingSuggestion] = useState<AiSuggestion | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [overwriteName, setOverwriteName] = useState(true);
  const [overwriteDesc, setOverwriteDesc] = useState(true);
  const [overwriteCategory, setOverwriteCategory] = useState(true);
  const [replaceProviders, setReplaceProviders] = useState(true);

  const generateWithAi = async () => {
    if (aiPrompt.trim().length < 5) {
      toast.error("Décrivez votre événement en quelques mots");
      return;
    }
    setAiLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("event-ai-suggest", {
        body: {
          prompt: aiPrompt,
          providers: providers.map((p) => ({
            id: p.id,
            name: p.name,
            category: p.category,
            city: p.city,
            price_from: p.price_from,
            rating: p.rating,
          })),
        },
      });
      if (error) throw error;
      if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);

      const suggestion = data as AiSuggestion;
      setPendingSuggestion(suggestion);
      setOverwriteName(true);
      setOverwriteDesc(true);
      setOverwriteCategory(true);
      setReplaceProviders(true);
      setAiOpen(false);
      setConfirmOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur IA");
    } finally {
      setAiLoading(false);
    }
  };

  const togglePendingProvider = (id: string) => {
    if (!pendingSuggestion) return;
    const has = pendingSuggestion.recommended_provider_ids.includes(id);
    setPendingSuggestion({
      ...pendingSuggestion,
      recommended_provider_ids: has
        ? pendingSuggestion.recommended_provider_ids.filter((x) => x !== id)
        : [...pendingSuggestion.recommended_provider_ids, id],
    });
  };

  const applySuggestion = () => {
    if (!pendingSuggestion) return;
    const s = pendingSuggestion;
    if (overwriteName) setName(s.name);
    if (overwriteDesc) setDescription(s.description);
    if (overwriteCategory && ["club", "rooftop", "festival", "rave", "prive"].includes(s.category)) {
      setCategory(s.category);
    }
    if (replaceProviders) {
      setSelectedIds(s.recommended_provider_ids);
    } else {
      setSelectedIds((curr) => {
        const merged = [...curr];
        s.recommended_provider_ids.forEach((id) => {
          if (!merged.includes(id)) merged.push(id);
        });
        return merged;
      });
    }
    setAiBudget(s.estimated_budget_eur);
    setAiRationale(s.rationale);
    setAiRecommendedIds(new Set(s.recommended_provider_ids));
    toast.success("Suggestions IA appliquées !");
    setConfirmOpen(false);
    setPendingSuggestion(null);
  };

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    supabase
      .from("providers")
      .select("id,name,category,city,price_from,rating,image_url")
      .order("rating", { ascending: false })
      .then(({ data }) => {
        setProviders((data as Provider[]) || []);
        setLoadingProviders(false);
      });
  }, [user, authLoading, navigate]);

  const available = useMemo(() => {
    const q = search.toLowerCase().trim();
    return providers
      .filter((p) => !selectedIds.includes(p.id))
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q),
      );
  }, [providers, selectedIds, search]);

  const selected = useMemo(
    () => selectedIds.map((id) => providers.find((p) => p.id === id)).filter(Boolean) as Provider[],
    [selectedIds, providers],
  );

  const handleDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));

  const handleDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    const isInSelected = selectedIds.includes(activeId);

    // Drop dans la zone "selected"
    if (overId === "selected-zone" && !isInSelected) {
      setSelectedIds((s) => [...s, activeId]);
      return;
    }
    // Drop sur un item déjà sélectionné depuis le pool → ajouter
    if (!isInSelected && selectedIds.includes(overId)) {
      const idx = selectedIds.indexOf(overId);
      setSelectedIds((s) => [...s.slice(0, idx + 1), activeId, ...s.slice(idx + 1)]);
      return;
    }
    // Réordonnancement à l'intérieur de la liste sélectionnée
    if (isInSelected && selectedIds.includes(overId) && activeId !== overId) {
      setSelectedIds((s) => arrayMove(s, s.indexOf(activeId), s.indexOf(overId)));
    }
  };

  const removeSelected = (id: string) => setSelectedIds((s) => s.filter((x) => x !== id));

  const submit = async () => {
    if (!user) return;
    setTouched({ name: true, venue: true, city: true, startsAt: true });
    if (!validation.isValid) {
      const firstError = Object.values(validation.errors)[0];
      toast.error(firstError ?? "Corrige les erreurs du formulaire");
      return;
    }
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      toast.error("Coordonnées GPS invalides");
      return;
    }


    setSubmitting(true);
    const { data: ev, error } = await supabase
      .from("party_events")
      .insert({
        owner_id: user.id,
        name,
        description: description || null,
        venue,
        city,
        category,
        starts_at: new Date(startsAt).toISOString(),
        price_from: priceFrom,
        latitude: lat,
        longitude: lng,
        image_url: coverUrl,

      })
      .select("id")
      .single();

    if (error || !ev) {
      setSubmitting(false);
      toast.error("Impossible de créer la événement");
      return;
    }

    if (selectedIds.length > 0) {
      const rows = selectedIds.map((pid, idx) => ({
        event_id: ev.id,
        provider_id: pid,
        position: idx,
      }));
      const { error: linkErr } = await supabase.from("event_providers").insert(rows);
      if (linkErr) {
        toast.error("Événement créée, mais erreur en liant les prestataires");
      } else {
        // Notifier les prestataires sélectionnés (in-app)
        const { data: notifyData, error: notifyErr } = await supabase.functions.invoke(
          "notify-event-providers",
          { body: { eventId: ev.id } },
        );
        if (notifyErr) {
          toast.warning("Événement publiée, mais notifications non envoyées");
        } else if (notifyData?.notified) {
          toast.success(`${notifyData.notified} prestataire(s) notifié(s)`);
        }
      }
    }

    setSubmitting(false);
    toast.success("Événement envoyée pour validation !", {
      description: "Elle sera publiée après approbation par un administrateur.",
    });
    navigate("/soirees");
  };

  const activeProvider = activeId ? providers.find((p) => p.id === activeId) : null;
  const dragModifiers = useMemo<Modifier[]>(
    () => [
      ({ active, transform }) => {
        if (active && selectedIds.includes(String(active.id))) {
          return { ...transform, x: 0 };
        }
        return transform;
      },
    ],
    [selectedIds],
  );

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-border/60 bg-secondary/40 px-3 py-1 text-xs font-medium text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" /> Nouvelle événement
            </div>
            <h1 className="font-display text-4xl font-bold tracking-tight">Créer un événement</h1>
            <p className="mt-2 text-muted-foreground">
              Renseignez les détails et glissez vos prestataires — ou laissez l'IA composer pour vous.
            </p>
          </div>
          <Button variant="luxe" size="lg" onClick={() => setAiOpen(true)}>
            <Wand2 className="h-4 w-4" /> Générer avec IA
          </Button>
        </div>

        {(aiBudget !== null || aiRationale) && (
          <Card className="mb-6 border-primary/40 bg-primary/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-gradient-coral text-primary-foreground">
                  <Wand2 className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-primary">Suggestion IA</p>
                  {aiRationale && <p className="text-sm text-foreground">{aiRationale}</p>}
                </div>
              </div>
              {aiBudget !== null && (
                <div className="rounded-xl bg-background px-4 py-2 text-right">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Budget estimé</p>
                  <p className="font-display text-xl font-bold text-primary">
                    ≈ {formatPrice(aiBudget)}
                  </p>
                </div>
              )}
            </div>
          </Card>
        )}

        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          {/* Formulaire évènement */}
          <Card className="relative min-w-0 overflow-hidden border-border/40 bg-gradient-to-b from-card via-card to-card/60 p-0 shadow-xl">
            {/* Decorative aura */}
            <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />

            {/* Header */}
            <div className="relative border-b border-border/40 bg-gradient-to-b from-white/[0.03] to-transparent px-6 pb-5 pt-6">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-primary">
                <Sparkles className="h-3 w-3" /> Détails
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight">
                Détails de <span className="italic text-primary">l'événement</span>
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Crée une expérience mémorable. Les champs marqués d'un * sont requis.
              </p>
            </div>

            <div className="relative space-y-8 p-6">
              {/* SECTION — Couverture */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-1 rounded-full bg-primary" />
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    Couverture
                  </h3>
                  <div className="h-px flex-1 bg-gradient-to-r from-border/60 to-transparent" />
                </div>

                <label
                  htmlFor="ev-cover"
                  className={`group relative flex h-44 w-full cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition-all ${
                    coverUrl
                      ? "border-transparent"
                      : "border-border/60 bg-background/40 hover:border-primary/60 hover:bg-primary/5"
                  }`}
                >
                  {coverUrl ? (
                    <>
                      <img
                        src={coverUrl}
                        alt="Couverture événement"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-3 opacity-0 transition-opacity group-hover:opacity-100">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
                          <Upload className="h-3 w-3" /> Changer
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setCoverUrl(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-destructive/90 px-3 py-1 text-xs font-semibold text-destructive-foreground backdrop-blur-md hover:bg-destructive"
                        >
                          <X className="h-3 w-3" /> Retirer
                        </button>
                      </div>
                    </>
                  ) : uploadingCover ? (
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                      <span className="text-sm">Téléversement…</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform group-hover:scale-110">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Ajouter une photo de couverture
                        </p>
                        <p className="text-xs text-muted-foreground">
                          PNG, JPG ou WEBP · max 5 Mo · 1600×900 recommandé
                        </p>
                      </div>
                    </div>
                  )}
                  <input
                    id="ev-cover"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    disabled={uploadingCover}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleCoverUpload(f);
                      e.target.value = "";
                    }}
                  />
                </label>
              </section>

              {/* SECTION — L'Essentiel */}

              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-1 rounded-full bg-primary" />
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    L'Essentiel
                  </h3>
                  <div className="h-px flex-1 bg-gradient-to-r from-border/60 to-transparent" />
                </div>

                <div>
                  <Label htmlFor="ev-name" className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary/80">
                    <Type className="h-3 w-3" /> Nom de l'événement *
                  </Label>
                  <Input
                    id="ev-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onBlur={() => markTouched("name")}
                    aria-invalid={!!showError("name")}
                    aria-describedby={showError("name") ? "ev-name-err" : undefined}
                    placeholder="Événement Techno Rooftop"
                    className={`mt-1.5 h-12 bg-background/50 text-base font-medium transition-all focus-visible:ring-4 ${
                      showError("name")
                        ? "border-destructive/70 focus-visible:border-destructive focus-visible:ring-destructive/15"
                        : "border-border/50 focus-visible:border-primary/60 focus-visible:ring-primary/10"
                    }`}
                  />
                  {showError("name") && (
                    <p id="ev-name-err" className="mt-1.5 text-xs font-medium text-destructive">
                      {showError("name")}
                    </p>
                  )}
                </div>


                <div>
                  <Label htmlFor="ev-desc" className="text-[10px] font-bold uppercase tracking-wider text-primary/80">
                    Description
                  </Label>
                  <Textarea
                    id="ev-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    maxLength={500}
                    placeholder="Décris l'ambiance, la programmation, ce qui rendra cette soirée unique…"
                    className="mt-1.5 resize-none border-border/50 bg-background/50 transition-all focus-visible:border-primary/60 focus-visible:ring-4 focus-visible:ring-primary/10"
                  />
                  <div className="mt-1 flex justify-end text-[10px] text-muted-foreground">
                    {description.length} / 500
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="ev-cat" className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary/80">
                      <Tag className="h-3 w-3" /> Catégorie
                    </Label>
                    <div className="relative mt-1.5">
                      <select
                        id="ev-cat"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="flex h-11 w-full appearance-none rounded-md border border-border/50 bg-background/50 px-3 pr-9 text-sm capitalize transition-all focus:border-primary/60 focus:outline-none focus:ring-4 focus:ring-primary/10"
                      >
                        <option value="club">Club</option>
                        <option value="rooftop">Rooftop</option>
                        <option value="festival">Festival</option>
                        <option value="rave">Rave</option>
                        <option value="prive">Événement privée</option>
                      </select>
                      <svg className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="ev-price" className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary/80">
                      <Ticket className="h-3 w-3" /> Prix d'entrée
                    </Label>
                    <div className="relative mt-1.5">
                      <Input
                        id="ev-price"
                        type="number"
                        min={0}
                        value={priceFrom}
                        onChange={(e) => setPriceFrom(Number(e.target.value))}
                        className="h-11 border-border/50 bg-background/50 pr-14 font-mono text-base font-semibold transition-all focus-visible:border-primary/60 focus-visible:ring-4 focus-visible:ring-primary/10"
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                        MAD
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* SECTION — Planification */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-1 rounded-full bg-primary" />
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    Planification
                  </h3>
                  <div className="h-px flex-1 bg-gradient-to-r from-border/60 to-transparent" />
                </div>
                <div>
                  <Label htmlFor="ev-date" className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary/80">
                    <CalendarIcon className="h-3 w-3" /> Date & heure *
                  </Label>
                  <Input
                    id="ev-date"
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    onBlur={() => markTouched("startsAt")}
                    aria-invalid={!!showError("startsAt")}
                    aria-describedby={showError("startsAt") ? "ev-date-err" : undefined}
                    className={`mt-1.5 h-11 bg-background/50 transition-all focus-visible:ring-4 ${
                      showError("startsAt")
                        ? "border-destructive/70 focus-visible:border-destructive focus-visible:ring-destructive/15"
                        : "border-border/50 focus-visible:border-primary/60 focus-visible:ring-primary/10"
                    }`}
                  />
                  {showError("startsAt") && (
                    <p id="ev-date-err" className="mt-1.5 text-xs font-medium text-destructive">
                      {showError("startsAt")}
                    </p>
                  )}
                </div>

              </section>

              {/* SECTION — Localisation */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-1 rounded-full bg-primary" />
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    Localisation
                  </h3>
                  <div className="h-px flex-1 bg-gradient-to-r from-border/60 to-transparent" />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="ev-venue" className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary/80">
                      <MapPin className="h-3 w-3" /> Lieu *
                    </Label>
                    <Input
                      id="ev-venue"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                      onBlur={() => markTouched("venue")}
                      aria-invalid={!!showError("venue")}
                      aria-describedby={showError("venue") ? "ev-venue-err" : undefined}
                      placeholder="Le Rex Club"
                      className={`mt-1.5 h-11 bg-background/50 transition-all focus-visible:ring-4 ${
                        showError("venue")
                          ? "border-destructive/70 focus-visible:border-destructive focus-visible:ring-destructive/15"
                          : "border-border/50 focus-visible:border-primary/60 focus-visible:ring-primary/10"
                      }`}
                    />
                    {showError("venue") && (
                      <p id="ev-venue-err" className="mt-1.5 text-xs font-medium text-destructive">
                        {showError("venue")}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="ev-city" className="text-[10px] font-bold uppercase tracking-wider text-primary/80">
                      Ville *
                    </Label>
                    <Input
                      id="ev-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      onBlur={() => markTouched("city")}
                      aria-invalid={!!showError("city")}
                      aria-describedby={showError("city") ? "ev-city-err" : undefined}
                      placeholder="Casablanca"
                      className={`mt-1.5 h-11 bg-background/50 transition-all focus-visible:ring-4 ${
                        showError("city")
                          ? "border-destructive/70 focus-visible:border-destructive focus-visible:ring-destructive/15"
                          : "border-border/50 focus-visible:border-primary/60 focus-visible:ring-primary/10"
                      }`}
                    />
                    {showError("city") && (
                      <p id="ev-city-err" className="mt-1.5 text-xs font-medium text-destructive">
                        {showError("city")}
                      </p>
                    )}
                  </div>
                </div>


                {/* Coordonnées + mini-map preview */}
                <div className="overflow-hidden rounded-2xl border border-border/50 bg-background/40">
                  <div className="flex items-center justify-between border-b border-border/50 px-3 py-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      <Compass className="h-3 w-3 text-primary" /> Coordonnées GPS
                    </div>
                    <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                      • Validé
                    </span>
                  </div>
                  <div className="grid gap-3 p-3 sm:grid-cols-[1fr_auto]">
                    <div className="space-y-2">
                      <div>
                        <Label htmlFor="ev-lat" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Latitude
                        </Label>
                        <Input
                          id="ev-lat"
                          value={latitude}
                          onChange={(e) => setLatitude(e.target.value)}
                          className="mt-1 h-9 border-border/40 bg-background/60 font-mono text-sm transition-all focus-visible:border-primary/60"
                        />
                      </div>
                      <div>
                        <Label htmlFor="ev-lng" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Longitude
                        </Label>
                        <Input
                          id="ev-lng"
                          value={longitude}
                          onChange={(e) => setLongitude(e.target.value)}
                          className="mt-1 h-9 border-border/40 bg-background/60 font-mono text-sm transition-all focus-visible:border-primary/60"
                        />
                      </div>
                    </div>
                    {/* Mini map mockup */}
                    <div className="relative h-[124px] w-full overflow-hidden rounded-xl border border-border/50 bg-secondary/40 sm:w-36">
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,hsl(var(--primary)/0.15),transparent_70%)]" />
                      <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(hsl(var(--border))_1px,transparent_1px),linear-gradient(90deg,hsl(var(--border))_1px,transparent_1px)] [background-size:16px_16px]" />
                      <div className="absolute left-1/2 top-1/2">
                        <span className="absolute -left-2 -top-2 inline-flex h-4 w-4 animate-ping rounded-full bg-primary/60" />
                        <span className="relative -ml-1.5 -mt-1.5 inline-flex h-3 w-3 rounded-full bg-primary shadow-[0_0_12px_hsl(var(--primary))]" />
                      </div>
                      <div className="absolute inset-x-1 bottom-1 truncate rounded-md bg-background/80 px-1.5 py-0.5 text-center font-mono text-[9px] text-foreground backdrop-blur-sm">
                        {latitude}, {longitude}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Récap erreurs */}
              {Object.keys(validation.errors).length > 0 &&
                (touched.name || touched.venue || touched.city || touched.startsAt) && (
                  <div
                    role="alert"
                    className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive"
                  >
                    <p className="mb-1 font-bold uppercase tracking-wider">
                      {Object.keys(validation.errors).length} champ
                      {Object.keys(validation.errors).length > 1 ? "s" : ""} à corriger
                    </p>
                    <ul className="list-inside list-disc space-y-0.5">
                      {Object.entries(validation.errors).map(([k, msg]) => (
                        <li key={k}>{msg}</li>
                      ))}
                    </ul>
                  </div>
                )}

              {/* CTA */}
              <Button
                variant="luxe"
                size="lg"
                className="group relative h-12 w-full overflow-hidden text-sm font-bold tracking-wide transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60"
                onClick={submit}
                disabled={submitting || !validation.isValid}
                title={!validation.isValid ? "Complète les champs requis pour publier" : undefined}
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <Sparkles className="h-4 w-4 transition-transform group-hover:rotate-12" />
                Publier l'événement
                <span className="ml-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">
                  {selectedIds.length} prestataire{selectedIds.length > 1 ? "s" : ""}
                </span>
              </Button>

            </div>
          </Card>

          {/* Drag & Drop prestataires */}
          <DndContext sensors={sensors} modifiers={dragModifiers} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              {/* Pool des prestataires disponibles */}
              <Card className="flex max-h-[680px] min-w-0 flex-col overflow-hidden p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold">
                    <Users className="mr-1 inline h-4 w-4" /> Disponibles
                  </h3>
                  <Badge variant="secondary">{available.length}</Badge>
                </div>
                <div className="relative mb-3">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Rechercher..."
                    className="h-9 pl-9 text-sm"
                  />
                </div>
                <div className="flex-1 space-y-2 overflow-y-auto overflow-x-hidden">
                  {loadingProviders ? (
                    <div className="flex h-32 items-center justify-center">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    </div>
                  ) : available.length === 0 ? (
                    <p className="py-10 text-center text-sm text-muted-foreground">Aucun prestataire trouvé</p>
                  ) : (
                    <SortableContext items={available.map((p) => p.id)} strategy={verticalListSortingStrategy}>
                      {available.map((p) => (
                        <DraggablePool key={p.id} p={p} aiRecommended={aiRecommendedIds.has(p.id)} />
                      ))}
                    </SortableContext>
                  )}
                </div>
              </Card>

              {/* Sélectionnés */}
              <Card className="flex max-h-[680px] min-w-0 flex-col overflow-hidden p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold">
                    <Sparkles className="mr-1 inline h-4 w-4 text-primary" /> Mon équipe
                  </h3>
                  <Badge>{selected.length}</Badge>
                </div>
                <div className="flex-1 overflow-y-auto overflow-x-hidden">
                  <SortableContext items={selectedIds} strategy={verticalListSortingStrategy}>
                    <DropZone id="selected-zone" empty={selected.length === 0}>
                      {selected.map((p) => (
                        <SortableItem
                          key={p.id}
                          p={p}
                          aiRecommended={aiRecommendedIds.has(p.id)}
                          onRemove={() => removeSelected(p.id)}
                        />
                      ))}
                    </DropZone>
                  </SortableContext>
                </div>
              </Card>
            </div>

            <DragOverlay dropAnimation={null}>
              {activeProvider ? (
                <div className="w-[min(320px,calc(100vw-2rem))]">
                  <ProviderCard p={activeProvider} dragging />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>
      </main>
      <Footer />

      <Dialog open={aiOpen} onOpenChange={setAiOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-2xl">
              <Wand2 className="h-5 w-5 text-primary" /> Générer avec IA
            </DialogTitle>
            <DialogDescription>
              Décrivez votre événement en quelques mots — l'IA proposera un nom, une description, un budget et des prestataires.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="ai-prompt">Votre idée</Label>
            <Textarea
              id="ai-prompt"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ex : Événement techno underground à Paris pour 300 personnes, ambiance Berlin, vendredi soir avec DJ international, lumières et fumée."
              rows={5}
              disabled={aiLoading}
            />
            <p className="text-xs text-muted-foreground">
              Conseil : précisez la ville, l'ambiance, le nombre d'invités et le style musical pour de meilleures suggestions.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAiOpen(false)} disabled={aiLoading}>
              Annuler
            </Button>
            <Button variant="luxe" onClick={generateWithAi} disabled={aiLoading}>
              {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {aiLoading ? "Génération…" : "Générer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Étape de confirmation des suggestions IA */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-2xl">
              <Sparkles className="h-5 w-5 text-primary" /> Vérifier les suggestions
            </DialogTitle>
            <DialogDescription>
              Modifiez les propositions de l'IA puis choisissez ce que vous voulez appliquer.
            </DialogDescription>
          </DialogHeader>

          {pendingSuggestion && (
            <div className="space-y-5">
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">Justification IA</p>
                <p className="mt-1 text-foreground">{pendingSuggestion.rationale}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="sug-name">Nom proposé</Label>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={overwriteName}
                      onChange={(e) => setOverwriteName(e.target.checked)}
                      className="h-3.5 w-3.5 accent-primary"
                    />
                    Appliquer
                  </label>
                </div>
                <Input
                  id="sug-name"
                  value={pendingSuggestion.name}
                  onChange={(e) =>
                    setPendingSuggestion({ ...pendingSuggestion, name: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="sug-desc">Description proposée</Label>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={overwriteDesc}
                      onChange={(e) => setOverwriteDesc(e.target.checked)}
                      className="h-3.5 w-3.5 accent-primary"
                    />
                    Appliquer
                  </label>
                </div>
                <Textarea
                  id="sug-desc"
                  rows={4}
                  value={pendingSuggestion.description}
                  onChange={(e) =>
                    setPendingSuggestion({ ...pendingSuggestion, description: e.target.value })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="sug-cat">Catégorie</Label>
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={overwriteCategory}
                        onChange={(e) => setOverwriteCategory(e.target.checked)}
                        className="h-3.5 w-3.5 accent-primary"
                      />
                      Appliquer
                    </label>
                  </div>
                  <select
                    id="sug-cat"
                    value={pendingSuggestion.category}
                    onChange={(e) =>
                      setPendingSuggestion({ ...pendingSuggestion, category: e.target.value })
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="club">Club</option>
                    <option value="rooftop">Rooftop</option>
                    <option value="festival">Festival</option>
                    <option value="rave">Rave</option>
                    <option value="prive">Événement privée</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Budget estimé (MAD)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={pendingSuggestion.estimated_budget_eur}
                    onChange={(e) =>
                      setPendingSuggestion({
                        ...pendingSuggestion,
                        estimated_budget_eur: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>
                    Prestataires recommandés ({pendingSuggestion.recommended_provider_ids.length})
                  </Label>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={replaceProviders}
                      onChange={(e) => setReplaceProviders(e.target.checked)}
                      className="h-3.5 w-3.5 accent-primary"
                    />
                    Remplacer ma sélection (sinon : ajouter)
                  </label>
                </div>
                <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-border/60 bg-secondary/30 p-2">
                  {providers.length === 0 && (
                    <p className="p-3 text-center text-xs text-muted-foreground">Aucun prestataire</p>
                  )}
                  {providers.map((p) => {
                    const checked = pendingSuggestion.recommended_provider_ids.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex cursor-pointer items-center gap-3 rounded-lg border p-2 transition ${
                          checked
                            ? "border-primary/50 bg-primary/5"
                            : "border-transparent hover:bg-background"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePendingProvider(p.id)}
                          className="h-4 w-4 accent-primary"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-semibold">{p.name}</p>
                            <Badge variant="secondary" className="shrink-0 text-[10px] capitalize">
                              {p.category}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" /> {p.city}
                            </span>
                            <span className="flex items-center gap-1">
                              <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                              {p.rating.toFixed(1)}
                            </span>
                            <span className="ml-auto font-bold text-primary">
                              {p.price_from === 0 ? "Sur devis" : `dès ${formatPrice(p.price_from)}`}
                            </span>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirmOpen(false);
                setPendingSuggestion(null);
              }}
            >
              Rejeter
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirmOpen(false);
                setAiOpen(true);
              }}
            >
              Régénérer
            </Button>
            <Button variant="luxe" onClick={applySuggestion}>
              <Sparkles className="h-4 w-4" /> Appliquer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EventCreate;
