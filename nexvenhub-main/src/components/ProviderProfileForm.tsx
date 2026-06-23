import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import {
  Loader2,
  Briefcase,
  MapPin,
  Tag,
  Euro,
  Image as ImageIcon,
  Sparkles,
  Upload,
  Trash2,
  Plus,
  Clock,
  X,
  Play,
  Check,
  GripVertical,
  Instagram,
  Facebook,
  Linkedin,
  Twitter,
} from "lucide-react";
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const isVideoUrl = (url: string) => /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(url);
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { ModulesManager } from "@/components/provider/ModulesManager";
import { GalleriesManager } from "@/components/provider/GalleriesManager";

const CATEGORIES = ["DJ", "Traiteur", "Photographe", "Vidéaste", "Salle", "Fleuriste", "Pâtissier", "Animation", "Décoration", "Sécurité", "Bar", "Autre"];
const OTHER_CATEGORIES = [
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
  "Autre (préciser)",
];
const MAX_GALLERY = 10;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_VIDEO_SIZE = 50 * 1024 * 1024; // 50MB

const DEFAULT_INCLUDED = [
  "Devis personnalisé sous 24h",
  "Réponse garantie",
  "Paiement sécurisé via NexvenHub",
  "Annulation gratuite jusqu'à 30 jours",
];

const optionalUrl = z
  .string()
  .trim()
  .max(300, "300 caractères max")
  .url("URL invalide")
  .optional()
  .or(z.literal(""));

const providerSchema = z.object({
  name: z.string().trim().min(2, "Au moins 2 caractères").max(120, "120 caractères max"),
  category: z.string().trim().min(2, "Catégorie requise").max(60),
  city: z.string().trim().min(2, "Ville requise").max(80),
  description: z.string().trim().max(1000, "1000 caractères max").optional().or(z.literal("")),
  price_from: z.coerce.number().int().min(0, "Doit être positif").max(1_000_000),
  image_url: z.string().trim().url("URL invalide").max(500).optional().or(z.literal("")),
  tags: z.string().trim().max(300).optional().or(z.literal("")),
  instagram: optionalUrl,
  facebook: optionalUrl,
  linkedin: optionalUrl,
  x: optionalUrl,
});

const serviceSchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(80),
  price: z.coerce.number().int().min(0).max(1_000_000),
  duration: z.coerce.number().int().min(0).max(10_000),
});

type ServiceItem = { name: string; price: number; duration: number };

type ProviderRow = {
  id: string;
  name: string;
  category: string;
  city: string;
  description: string | null;
  price_from: number;
  image_url: string | null;
  tags: string[] | null;
  rating: number;
  reviews_count: number;
  gallery_urls: string[] | null;
  services: unknown;
  included: string[] | null;
  hidden: boolean;
};

const parseServices = (raw: unknown): ServiceItem[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((s: any) => ({
      name: String(s?.name ?? ""),
      price: Number(s?.price ?? 0),
      duration: Number(s?.duration ?? 0),
    }))
    .filter((s) => s.name);
};

type SortableIncludedItemProps = {
  id: string;
  value: string;
  onRemove: () => void;
};

const SortableIncludedItem = ({ id, value, onRemove }: SortableIncludedItemProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  return (
    <li
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/20 p-3"
    >
      <button
        type="button"
        className="cursor-grab touch-none rounded p-1 text-muted-foreground hover:bg-muted active:cursor-grabbing"
        aria-label="Réordonner"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <Check className="h-4 w-4 shrink-0 text-primary" />
      <span className="flex-1 min-w-0 truncate text-sm">{value}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onRemove}
        className="text-destructive hover:text-destructive"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </li>
  );
};

export const ProviderProfileForm = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [existing, setExisting] = useState<ProviderRow | null>(null);
  const [form, setForm] = useState({
    name: "",
    category: "",
    city: "",
    description: "",
    price_from: "0",
    image_url: "",
    tags: "",
    instagram: "",
    facebook: "",
    linkedin: "",
    x: "",
  });

  // Gallery + services state
  const [gallery, setGallery] = useState<string[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [included, setIncluded] = useState<string[]>([]);
  const [newIncluded, setNewIncluded] = useState("");
  const [newService, setNewService] = useState({ name: "", price: "", duration: "60" });
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("providers")
        .select("*")
        .eq("owner_id", user.id)
        .maybeSingle();

      if (data) {
        setExisting(data as ProviderRow);
        const sl = ((data as any).social_links ?? {}) as Record<string, string>;
        setForm({
          name: data.name ?? "",
          category: data.category ?? "",
          city: data.city ?? "",
          description: data.description ?? "",
          price_from: String(data.price_from ?? 0),
          image_url: data.image_url ?? "",
          tags: (data.tags ?? []).join(", "),
          instagram: sl.instagram ?? "",
          facebook: sl.facebook ?? "",
          linkedin: sl.linkedin ?? "",
          x: sl.x ?? sl.twitter ?? "",
        });
        setGallery((data.gallery_urls as string[] | null) ?? []);
        setServices(parseServices(data.services));
        setIncluded(((data as any).included as string[] | null) ?? []);
      }
      setLoading(false);
    };
    load();
  }, [user]);

  const uploadFile = async (file: File): Promise<string | null> => {
    if (!user) return null;
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    if (!isVideo && !isImage) {
      toast({ title: "Format non supporté", description: "Veuillez choisir une image ou une vidéo.", variant: "destructive" });
      return null;
    }
    const maxSize = isVideo ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE;
    if (file.size > maxSize) {
      toast({
        title: "Fichier trop volumineux",
        description: isVideo ? "Maximum 50 Mo par vidéo." : "Maximum 5 Mo par image.",
        variant: "destructive",
      });
      return null;
    }
    const ext = file.name.split(".").pop()?.toLowerCase() ?? (isVideo ? "mp4" : "jpg");
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("provider-media").upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type,
    });
    if (error) {
      toast({ title: "Échec de l'upload", description: error.message, variant: "destructive" });
      return null;
    }
    const { data } = supabase.storage.from("provider-media").getPublicUrl(path);
    return data.publicUrl;
  };

  const persistMedia = async (patch: { image_url?: string | null; gallery_urls?: string[] }) => {
    if (!existing) return;
    const { error } = await supabase.from("providers").update(patch).eq("id", existing.id);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    }
  };

  const persistServices = async (next: ServiceItem[]) => {
    if (!existing) return;
    const { error } = await supabase
      .from("providers")
      .update({ services: next as any })
      .eq("id", existing.id);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingCover(true);
    const url = await uploadFile(file);
    setUploadingCover(false);
    if (!url) return;
    setForm((f) => ({ ...f, image_url: url }));
    if (existing) {
      await persistMedia({ image_url: url });
      toast({ title: "Photo de couverture mise à jour" });
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;
    if (gallery.length + files.length > MAX_GALLERY) {
      toast({
        title: "Limite atteinte",
        description: `Maximum ${MAX_GALLERY} images dans la galerie.`,
        variant: "destructive",
      });
      return;
    }
    setUploadingGallery(true);
    const uploaded: string[] = [];
    for (const f of files) {
      const url = await uploadFile(f);
      if (url) uploaded.push(url);
    }
    setUploadingGallery(false);
    if (!uploaded.length) return;
    const next = [...gallery, ...uploaded];
    setGallery(next);
    if (existing) {
      await persistMedia({ gallery_urls: next });
      toast({ title: `${uploaded.length} image(s) ajoutée(s)` });
    }
  };

  const removeGalleryItem = async (url: string) => {
    const next = gallery.filter((u) => u !== url);
    setGallery(next);
    if (existing) await persistMedia({ gallery_urls: next });
    // Best-effort delete in storage
    try {
      const marker = "/provider-media/";
      const idx = url.indexOf(marker);
      if (idx >= 0) {
        const path = url.slice(idx + marker.length);
        await supabase.storage.from("provider-media").remove([path]);
      }
    } catch {
      /* ignore */
    }
  };

  const addService = async () => {
    const parsed = serviceSchema.safeParse(newService);
    if (!parsed.success) {
      toast({ title: "Service invalide", description: parsed.error.errors[0].message, variant: "destructive" });
      return;
    }
    const normalized = parsed.data.name.trim().toLowerCase();
    const duplicate = services.some((s) => s.name.trim().toLowerCase() === normalized);
    if (duplicate) {
      toast({
        title: "Service en doublon",
        description: `Un service nommé « ${parsed.data.name} » existe déjà. Choisissez un nom différent.`,
        variant: "destructive",
      });
      return;
    }
    const next: ServiceItem[] = [...services, parsed.data as ServiceItem];
    setServices(next);
    setNewService({ name: "", price: "", duration: "60" });
    if (existing) {
      await persistServices(next);
      toast({ title: "Service ajouté" });
    }
  };

  const persistIncluded = async (next: string[]) => {
    if (!existing) return;
    const { error } = await supabase
      .from("providers")
      .update({ included: next } as any)
      .eq("id", existing.id);
    if (error) toast({ title: "Erreur", description: error.message, variant: "destructive" });
  };

  const addIncluded = async () => {
    const value = newIncluded.trim();
    if (!value) return;
    if (value.length > 120) {
      toast({ title: "Trop long", description: "120 caractères max.", variant: "destructive" });
      return;
    }
    if (included.length >= 20) {
      toast({ title: "Limite atteinte", description: "Maximum 20 éléments.", variant: "destructive" });
      return;
    }
    if (included.some((i) => i.toLowerCase() === value.toLowerCase())) {
      toast({ title: "Déjà ajouté", variant: "destructive" });
      return;
    }
    const next = [...included, value];
    setIncluded(next);
    setNewIncluded("");
    if (existing) await persistIncluded(next);
  };

  const removeIncluded = async (idx: number) => {
    const next = included.filter((_, i) => i !== idx);
    setIncluded(next);
    if (existing) await persistIncluded(next);
  };

  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleIncludedDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = included.findIndex((v) => v === active.id);
    const newIndex = included.findIndex((v) => v === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(included, oldIndex, newIndex);
    setIncluded(next);
    if (existing) await persistIncluded(next);
  };

  const resetIncluded = async () => {
    if (!window.confirm("Réinitialiser « Ce qui est inclus » aux valeurs par défaut ? Vos éléments personnalisés seront perdus.")) {
      return;
    }
    const next = [...DEFAULT_INCLUDED];
    setIncluded(next);
    if (existing) {
      await persistIncluded(next);
      toast({ title: "Liste réinitialisée" });
    }
  };

  const removeService = async (idx: number) => {
    const next = services.filter((_, i) => i !== idx);
    setServices(next);
    if (existing) await persistServices(next);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const parsed = providerSchema.safeParse(form);
    if (!parsed.success) {
      toast({
        title: "Vérifiez votre fiche",
        description: parsed.error.errors[0].message,
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    const tagsArray = parsed.data.tags
      ? parsed.data.tags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 12)
      : [];

    const payload = {
      owner_id: user.id,
      name: parsed.data.name,
      category: parsed.data.category,
      city: parsed.data.city,
      description: parsed.data.description || null,
      price_from: parsed.data.price_from,
      image_url: parsed.data.image_url || null,
      tags: tagsArray,
      gallery_urls: gallery,
      services: services as any,
      included: included,
      social_links: {
        ...(parsed.data.instagram ? { instagram: parsed.data.instagram } : {}),
        ...(parsed.data.facebook ? { facebook: parsed.data.facebook } : {}),
        ...(parsed.data.linkedin ? { linkedin: parsed.data.linkedin } : {}),
        ...(parsed.data.x ? { x: parsed.data.x } : {}),
      },
    } as any;

    let error;
    if (existing) {
      ({ error } = await supabase.from("providers").update(payload).eq("id", existing.id));
    } else {
      const { data, error: insertErr } = await supabase
        .from("providers")
        .insert(payload)
        .select()
        .single();
      error = insertErr;
      if (data) setExisting(data as ProviderRow);
    }

    setSaving(false);

    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    toast({
      title: existing ? "Fiche mise à jour" : "Fiche créée",
      description: "Votre profil prestataire est désormais visible sur la marketplace.",
    });
  };

  if (loading) return <Skeleton className="h-[500px] rounded-2xl" />;

  const tagsPreview = form.tags
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 12);

  return (
    <div className="space-y-6">
    <Card className="border-border/60">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="font-display text-2xl flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-primary" />
              Ma fiche prestataire
            </CardTitle>
            <CardDescription>
              Remplissez votre profil, ajoutez vos photos et services pour apparaître dans la marketplace.
            </CardDescription>
          </div>
          {existing && (
            <Badge variant="secondary" className="shrink-0">
              <Sparkles className="mr-1 h-3 w-3" /> Publiée
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="provider_name">Nom de l'activité / société</Label>
            <Input
              id="provider_name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="DJ Mike, Studio Lumière, Traiteur Saveurs…"
              maxLength={120}
              required
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="category">Catégorie</Label>
              {(() => {
                const MAIN = CATEGORIES.filter((c) => c !== "Autre");
                const isOther =
                  form.category === "Autre" ||
                  (form.category !== "" && !MAIN.includes(form.category));
                const mainValue = isOther ? "Autre" : form.category;
                const subIsCustom =
                  isOther &&
                  form.category !== "Autre" &&
                  form.category !== "" &&
                  !OTHER_CATEGORIES.includes(form.category);
                const subValue = isOther
                  ? subIsCustom
                    ? "Autre (préciser)"
                    : form.category === "Autre"
                      ? ""
                      : form.category
                  : "";

                return (
                  <>
                    <Select
                      value={mainValue}
                      onValueChange={(v) =>
                        setForm({ ...form, category: v === "Autre" ? "Autre" : v })
                      }
                    >
                      <SelectTrigger id="category">
                        <SelectValue placeholder="Sélectionnez une catégorie" />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {isOther && (
                      <div className="space-y-2 pt-1">
                        <Label htmlFor="category_other" className="text-xs text-muted-foreground">
                          Précisez votre type de prestation
                        </Label>
                        <Select
                          value={subValue}
                          onValueChange={(v) =>
                            setForm({
                              ...form,
                              category: v === "Autre (préciser)" ? "" : v,
                            })
                          }
                        >
                          <SelectTrigger id="category_other">
                            <SelectValue placeholder="Choisir un type…" />
                          </SelectTrigger>
                          <SelectContent className="max-h-72">
                            {OTHER_CATEGORIES.map((c) => (
                              <SelectItem key={c} value={c}>
                                {c}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        {(subValue === "Autre (préciser)" || subIsCustom) ? (
                          <Input
                            value={subIsCustom ? form.category : ""}
                            onChange={(e) =>
                              setForm({ ...form, category: e.target.value })
                            }
                            placeholder="Ex. Tatoueur éphémère, Sculpteur de ballons…"
                            maxLength={60}
                            autoFocus
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setForm({ ...form, category: "Autre (préciser)" })
                            }
                            className="text-xs font-medium text-primary underline-offset-2 hover:underline"
                          >
                            Mon métier n'est pas listé → écrire le mien
                          </button>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
            <div className="space-y-2">
              <Label htmlFor="city">Ville</Label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="city"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Paris"
                  className="pl-9"
                  maxLength={80}
                  required
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="price_from">Prix à partir de (MAD)</Label>
            <div className="relative">
              <Euro className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="price_from"
                type="number"
                min={0}
                step={10}
                value={form.price_from}
                onChange={(e) => setForm({ ...form, price_from: e.target.value })}
                className="pl-9"
                required
              />
            </div>
          </div>

          {/* Cover photo */}
          <div className="space-y-3">
            <Label>Photo de couverture</Label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="relative h-32 w-full overflow-hidden rounded-lg border border-border/60 bg-muted/30 sm:w-48">
                {form.image_url ? (
                  <img src={form.image_url} alt="Couverture" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                    <ImageIcon className="h-8 w-8" />
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-2">
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleCoverUpload}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => coverInputRef.current?.click()}
                  disabled={uploadingCover}
                >
                  {uploadingCover ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {uploadingCover ? "Upload…" : "Téléverser une image"}
                </Button>
                <Input
                  type="url"
                  value={form.image_url}
                  onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                  placeholder="ou collez une URL https://…"
                  maxLength={500}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="provider_description">Description de vos prestations</Label>
            <Textarea
              id="provider_description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Décrivez vos services, votre expérience, ce qui vous distingue…"
              maxLength={1000}
              rows={5}
            />
            <p className="text-right text-xs text-muted-foreground">{form.description.length}/1000</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="tags">Mots-clés (séparés par des virgules)</Label>
            <div className="relative">
              <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="tags"
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
                placeholder="mariage, techno, vegan, plein air…"
                className="pl-9"
                maxLength={300}
              />
            </div>
            {tagsPreview.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {tagsPreview.map((t) => (
                  <Badge key={t} variant="outline" className="text-xs">
                    {t}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Réseaux sociaux */}
          <div className="space-y-3">
            <div>
              <Label className="text-base">Réseaux sociaux</Label>
              <p className="text-xs text-muted-foreground">
                Ajoutez les liens complets (https://…) vers vos profils publics.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { key: "instagram", label: "Instagram", Icon: Instagram, placeholder: "https://instagram.com/votreprofil" },
                { key: "facebook", label: "Facebook", Icon: Facebook, placeholder: "https://facebook.com/votrepage" },
                { key: "linkedin", label: "LinkedIn", Icon: Linkedin, placeholder: "https://linkedin.com/in/votreprofil" },
                { key: "x", label: "X (Twitter)", Icon: Twitter, placeholder: "https://x.com/votreprofil" },
              ].map(({ key, label, Icon, placeholder }) => (
                <div key={key} className="space-y-1.5">
                  <Label htmlFor={`social_${key}`} className="text-xs">{label}</Label>
                  <div className="relative">
                    <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id={`social_${key}`}
                      type="url"
                      value={(form as any)[key]}
                      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                      placeholder={placeholder}
                      className="pl-9"
                      maxLength={300}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>


          <Separator />

          {/* Gallery */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-base">Galerie (images & vidéos)</Label>
                <p className="text-xs text-muted-foreground">
                  {gallery.length}/{MAX_GALLERY} médias · 5 Mo max/image · 50 Mo max/vidéo
                </p>
              </div>
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                className="hidden"
                onChange={handleGalleryUpload}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => galleryInputRef.current?.click()}
                disabled={uploadingGallery || gallery.length >= MAX_GALLERY || !existing}
                title={!existing ? "Publiez d'abord votre fiche" : ""}
              >
                {uploadingGallery ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Ajouter
              </Button>
            </div>

            {!existing && (
              <p className="rounded-md border border-dashed border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground">
                Publiez d'abord votre fiche pour pouvoir téléverser des images.
              </p>
            )}

            {gallery.length > 0 ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                {gallery.map((url) => (
                  <div
                    key={url}
                    className="group relative aspect-square overflow-hidden rounded-lg border border-border/60 bg-muted/20"
                  >
                    {isVideoUrl(url) ? (
                      <>
                        <video src={url} className="h-full w-full object-cover" muted playsInline preload="metadata" />
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
                          <Play className="h-8 w-8 text-white drop-shadow" />
                        </div>
                      </>
                    ) : (
                      <img src={url} alt="Galerie" className="h-full w-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => removeGalleryItem(url)}
                      className="absolute right-1.5 top-1.5 rounded-full bg-background/90 p-1 text-destructive opacity-0 shadow transition-opacity group-hover:opacity-100"
                      aria-label="Supprimer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              existing && (
                <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-border/60 text-sm text-muted-foreground">
                  Aucune image dans votre galerie
                </div>
              )
            )}
          </div>

          <Separator />

          {/* Services */}
          <div className="space-y-3">
            <div>
              <Label className="text-base">Services proposés</Label>
              <p className="text-xs text-muted-foreground">
                Définissez vos prestations avec prix et durée. Les clients pourront les sélectionner lors de la réservation.
              </p>
            </div>

            {services.length > 0 && (
              <div className="space-y-2">
                {services.map((s, i) => (
                  <div
                    key={`${s.name}-${i}`}
                    className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/20 p-3"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="truncate font-medium">{s.name}</p>
                      <p className="text-xs text-muted-foreground flex items-center gap-3">
                        <span className="flex items-center gap-1">
                          <Euro className="h-3 w-3" />
                          {s.price} MAD
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {s.duration} min
                        </span>
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeService(i)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-[1fr_110px_110px_auto] rounded-lg border border-dashed border-border/60 p-3">
              <Input
                placeholder="Nom du service"
                value={newService.name}
                onChange={(e) => setNewService({ ...newService, name: e.target.value })}
                maxLength={80}
              />
              <Input
                type="number"
                min={0}
                placeholder="Prix MAD"
                value={newService.price}
                onChange={(e) => setNewService({ ...newService, price: e.target.value })}
              />
              <Input
                type="number"
                min={0}
                placeholder="Durée min"
                value={newService.duration}
                onChange={(e) => setNewService({ ...newService, duration: e.target.value })}
              />
              <Button type="button" onClick={addService} variant="secondary">
                <Plus className="h-4 w-4" />
                Ajouter
              </Button>
            </div>
          </div>

          <Separator />

          {/* Ce qui est inclus */}
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Label className="text-base">Ce qui est inclus</Label>
                <p className="text-xs text-muted-foreground">
                  Listez ce que vos clients reçoivent (ex. devis sous 24h, déplacement inclus, matériel fourni…). 20 max.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetIncluded}
                className="shrink-0"
              >
                Réinitialiser
              </Button>
            </div>

            {included.length > 0 && (
              <DndContext
                sensors={dndSensors}
                collisionDetection={closestCenter}
                onDragEnd={handleIncludedDragEnd}
              >
                <SortableContext items={included} strategy={verticalListSortingStrategy}>
                  <ul className="space-y-2">
                    {included.map((item, i) => (
                      <SortableIncludedItem
                        key={item}
                        id={item}
                        value={item}
                        onRemove={() => removeIncluded(i)}
                      />
                    ))}
                  </ul>
                </SortableContext>
              </DndContext>
            )}

            <div className="grid gap-2 sm:grid-cols-[1fr_auto] rounded-lg border border-dashed border-border/60 p-3">
              <Input
                placeholder="Ex. Devis personnalisé sous 24h"
                value={newIncluded}
                onChange={(e) => setNewIncluded(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addIncluded();
                  }
                }}
                maxLength={120}
              />
              <Button type="button" onClick={addIncluded} variant="secondary">
                <Plus className="h-4 w-4" />
                Ajouter
              </Button>
            </div>
          </div>

          {existing && (
            <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 px-4 py-3 text-sm">
              <span className="text-muted-foreground">Note moyenne</span>
              <span className="font-semibold">
                ⭐ {Number(existing.rating).toFixed(2)} ({existing.reviews_count} avis)
              </span>
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" variant="hero" size="lg" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Enregistrement…" : existing ? "Mettre à jour ma fiche" : "Publier ma fiche"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
    {existing && <GalleriesManager providerId={existing.id} />}
    {existing && <ModulesManager providerId={existing.id} />}
    {existing && (
      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="text-lg">
            {existing.hidden ? "Fiche archivée" : "Archiver ma fiche"}
          </CardTitle>
          <CardDescription>
            {existing.hidden
              ? "Votre fiche n'apparaît plus dans la marketplace. Vous pouvez la republier à tout moment."
              : "Masquez temporairement votre fiche de la marketplace sans la supprimer. Vos données, avis et galeries sont conservés."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant={existing.hidden ? "hero" : "outline"}
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              const next = !existing.hidden;
              const { error } = await supabase
                .from("providers")
                .update({ hidden: next })
                .eq("id", existing.id);
              setSaving(false);
              if (error) {
                toast({ title: "Erreur", description: error.message, variant: "destructive" });
                return;
              }
              setExisting({ ...existing, hidden: next });
              toast({
                title: next ? "Fiche archivée" : "Fiche republiée",
                description: next
                  ? "Elle n'apparaît plus dans la marketplace."
                  : "Elle est de nouveau visible dans la marketplace.",
              });
            }}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {existing.hidden ? "Republier ma fiche" : "Archiver ma fiche"}
          </Button>
        </CardContent>
      </Card>
    )}
    </div>
  );
};
