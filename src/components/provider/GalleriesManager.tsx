import { useEffect, useState } from "react";
import {
  Images,
  Plus,
  Trash2,
  Edit3,
  Upload,
  Loader2,
  X,
  Calendar as CalendarIcon,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export interface ProviderGallery {
  id: string;
  provider_id: string;
  title: string;
  description: string | null;
  event_type: string | null;
  event_date: string | null;
  location: string | null;
  cover_url: string | null;
  photo_urls: string[];
  video_urls: string[];
  tags: string[];
  sort_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

const EVENT_TYPES = [
  "Mariage",
  "Anniversaire",
  "Soirée privée",
  "Soirée d'entreprise",
  "Festival",
  "Club / Boîte de nuit",
  "Concert",
  "Lancement de marque",
  "Gala",
  "Baptême",
  "Bar / Restaurant",
  "Autre",
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const galleryTable = () => (supabase as any).from("provider_galleries");

const uploadToBucket = async (file: File, providerId: string) => {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) throw new Error("Vous devez être connecté pour téléverser.");
  const ext = file.name.split(".").pop() || "jpg";
  const path = `${uid}/galleries/${providerId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("provider-media")
    .upload(path, file, { cacheControl: "3600", upsert: false });
  if (error) throw error;
  return supabase.storage.from("provider-media").getPublicUrl(path).data.publicUrl;
};

/* ----------------------------- OWNER MANAGER ----------------------------- */

export const GalleriesManager = ({ providerId }: { providerId: string }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<ProviderGallery[]>([]);
  const [editor, setEditor] = useState<ProviderGallery | null>(null);
  const [isNew, setIsNew] = useState(false);

  const reload = async () => {
    setLoading(true);
    const { data, error } = await galleryTable()
      .select("*")
      .eq("provider_id", providerId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    }
    setItems(((data as unknown as ProviderGallery[]) ?? []));
    setLoading(false);
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providerId]);

  const openNew = () => {
    setIsNew(true);
    setEditor({
      id: "",
      provider_id: providerId,
      title: "",
      description: "",
      event_type: "",
      event_date: null,
      location: "",
      cover_url: null,
      photo_urls: [],
      video_urls: [],
      tags: [],
      sort_order: items.length,
      is_published: true,
      created_at: "",
      updated_at: "",
    });
  };

  const openEdit = (g: ProviderGallery) => {
    setIsNew(false);
    setEditor(g);
  };

  const removeGallery = async (g: ProviderGallery) => {
    if (!confirm(`Supprimer la galerie « ${g.title} » ?`)) return;
    const { error } = await galleryTable().delete().eq("id", g.id);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Galerie supprimée" });
    reload();
  };

  return (
    <Card className="border-border/60">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="font-display text-2xl flex items-center gap-2">
              <Images className="h-5 w-5 text-primary" />
              Mes galeries par événement
            </CardTitle>
            <CardDescription className="mt-1">
              Créez une galerie dédiée pour chaque événement ou type d'événement — mariages, festivals, clubs, lancements…
            </CardDescription>
          </div>
          <Button onClick={openNew} variant="hero" size="sm" className="shrink-0">
            <Plus className="h-4 w-4" />
            Nouvelle galerie
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-48 rounded-2xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/60 bg-muted/20 p-10 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-primary" />
            <p className="mt-3 font-medium">Aucune galerie pour le moment</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Présentez votre travail en regroupant vos photos par événement.
            </p>
            <Button onClick={openNew} className="mt-4" variant="hero">
              <Plus className="h-4 w-4" />
              Créer ma première galerie
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((g) => (
              <article
                key={g.id}
                className="group relative overflow-hidden rounded-2xl border border-border/60 bg-card transition hover:shadow-elegant"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                  {g.cover_url || g.photo_urls?.[0] ? (
                    <img
                      src={g.cover_url ?? g.photo_urls[0]}
                      alt={g.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-foreground">
                      <Images className="h-10 w-10 opacity-40" />
                    </div>
                  )}
                  {!g.is_published && (
                    <Badge variant="secondary" className="absolute left-2 top-2">
                      Brouillon
                    </Badge>
                  )}
                  <Badge className="absolute right-2 top-2 bg-background/80 text-foreground backdrop-blur">
                    {g.photo_urls?.length ?? 0} photo{(g.photo_urls?.length ?? 0) > 1 ? "s" : ""}
                  </Badge>
                </div>
                <div className="p-4">
                  <h3 className="truncate font-semibold">{g.title}</h3>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                    {g.event_type && (
                      <span className="rounded-full bg-muted px-2 py-0.5">{g.event_type}</span>
                    )}
                    {g.event_date && (
                      <span className="inline-flex items-center gap-1">
                        <CalendarIcon className="h-3 w-3" />
                        {new Date(g.event_date).toLocaleDateString()}
                      </span>
                    )}
                    {g.location && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="h-3 w-3" />
                        {g.location}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(g)}>
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => removeGallery(g)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </CardContent>

      {editor && (
        <GalleryEditorDialog
          gallery={editor}
          isNew={isNew}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            reload();
          }}
        />
      )}
    </Card>
  );
};

/* -------------------------- EDITOR DIALOG -------------------------- */

const GalleryEditorDialog = ({
  gallery,
  isNew,
  onClose,
  onSaved,
}: {
  gallery: ProviderGallery;
  isNew: boolean;
  onClose: () => void;
  onSaved: () => void;
}) => {
  const { toast } = useToast();
  const [draft, setDraft] = useState<ProviderGallery>(gallery);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [tagInput, setTagInput] = useState("");

  const update = <K extends keyof ProviderGallery>(k: K, v: ProviderGallery[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const onPhotosSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const f of Array.from(files)) {
        const url = await uploadToBucket(f, draft.provider_id);
        uploaded.push(url);
      }
      const next = [...draft.photo_urls, ...uploaded];
      update("photo_urls", next);
      if (!draft.cover_url && next[0]) update("cover_url", next[0]);
    } catch (e) {
      toast({
        title: "Téléversement échoué",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = (url: string) => {
    const next = draft.photo_urls.filter((u) => u !== url);
    update("photo_urls", next);
    if (draft.cover_url === url) update("cover_url", next[0] ?? null);
  };

  const addTag = () => {
    const t = tagInput.trim();
    if (!t) return;
    if (!draft.tags.includes(t)) update("tags", [...draft.tags, t]);
    setTagInput("");
  };

  const save = async () => {
    if (!draft.title.trim()) {
      toast({ title: "Titre requis", variant: "destructive" });
      return;
    }
    setSaving(true);
    const payload = {
      provider_id: draft.provider_id,
      title: draft.title.trim(),
      description: draft.description?.trim() || null,
      event_type: draft.event_type || null,
      event_date: draft.event_date || null,
      location: draft.location?.trim() || null,
      cover_url: draft.cover_url || draft.photo_urls[0] || null,
      photo_urls: draft.photo_urls,
      video_urls: draft.video_urls,
      tags: draft.tags,
      sort_order: draft.sort_order ?? 0,
      is_published: draft.is_published,
    };
    const q = isNew
      ? galleryTable().insert(payload as never)
      : galleryTable().update(payload as never).eq("id", draft.id);
    const { error } = await q;
    setSaving(false);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: isNew ? "Galerie créée" : "Galerie mise à jour" });
    onSaved();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            {isNew ? "Nouvelle galerie" : "Modifier la galerie"}
          </DialogTitle>
          <DialogDescription>
            Regroupez vos photos par événement pour mettre en valeur votre savoir-faire.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Titre *</Label>
              <Input
                value={draft.title}
                onChange={(e) => update("title", e.target.value)}
                placeholder="Mariage de Sarah & Tom — Château de Vaux"
              />
            </div>
            <div className="space-y-2">
              <Label>Type d'événement</Label>
              <select
                value={draft.event_type ?? ""}
                onChange={(e) => update("event_type", e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">— Choisir —</option>
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={draft.event_date ?? ""}
                onChange={(e) => update("event_date", e.target.value || null)}
              />
            </div>
            <div className="space-y-2">
              <Label>Lieu</Label>
              <Input
                value={draft.location ?? ""}
                onChange={(e) => update("location", e.target.value)}
                placeholder="Paris, France"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              rows={3}
              value={draft.description ?? ""}
              onChange={(e) => update("description", e.target.value)}
              placeholder="Racontez l'événement, l'ambiance, ce que vous avez livré…"
            />
          </div>

          <div className="space-y-2">
            <Label>Tags</Label>
            <div className="flex flex-wrap gap-2">
              {draft.tags.map((t) => (
                <Badge key={t} variant="secondary" className="gap-1">
                  {t}
                  <button
                    type="button"
                    onClick={() => update("tags", draft.tags.filter((x) => x !== t))}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTag();
                  }
                }}
                placeholder="Ajouter un tag (ex: outdoor, VIP, néon)…"
              />
              <Button type="button" variant="outline" onClick={addTag}>
                Ajouter
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Photos</Label>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium hover:bg-accent">
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                Ajouter des photos
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    onPhotosSelected(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            {draft.photo_urls.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/60 bg-muted/20 p-8 text-center text-sm text-muted-foreground">
                Aucune photo. Ajoutez des images pour donner vie à votre galerie.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {draft.photo_urls.map((url) => {
                  const isCover = draft.cover_url === url;
                  return (
                    <div
                      key={url}
                      className={cn(
                        "group relative aspect-square overflow-hidden rounded-lg border bg-muted",
                        isCover ? "ring-2 ring-primary" : "border-border/60",
                      )}
                    >
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-b from-black/0 via-black/0 to-black/60 p-1.5 opacity-0 transition group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => removePhoto(url)}
                          className="ml-auto rounded bg-background/90 p-1 text-destructive"
                          title="Supprimer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => update("cover_url", url)}
                          className="rounded bg-background/90 px-2 py-0.5 text-[10px] font-semibold"
                        >
                          {isCover ? "Couverture" : "Définir couverture"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border/60 p-3">
            <div>
              <p className="text-sm font-medium">Publier la galerie</p>
              <p className="text-xs text-muted-foreground">
                Visible sur votre fiche publique.
              </p>
            </div>
            <Switch
              checked={draft.is_published}
              onCheckedChange={(v) => update("is_published", v)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Annuler
          </Button>
          <Button variant="hero" onClick={save} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Enregistrer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/* --------------------------- PUBLIC DISPLAY --------------------------- */

export const ProviderGalleriesDisplay = ({ providerId }: { providerId: string }) => {
  const [galleries, setGalleries] = useState<ProviderGallery[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeType, setActiveType] = useState<string>("all");
  const [viewer, setViewer] = useState<{ gallery: ProviderGallery; index: number } | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data } = await galleryTable()
        .select("*")
        .eq("provider_id", providerId)
        .eq("is_published", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });
      if (!mounted) return;
      setGalleries((data as unknown as ProviderGallery[]) ?? []);
      setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [providerId]);

  if (loading) {
    return <Skeleton className="mt-10 h-64 rounded-2xl" />;
  }
  if (galleries.length === 0) return null;

  const types = Array.from(
    new Set(galleries.map((g) => g.event_type).filter((t): t is string => !!t)),
  );
  const filtered =
    activeType === "all" ? galleries : galleries.filter((g) => g.event_type === activeType);

  const mediaOf = (g: ProviderGallery) => [
    ...(g.photo_urls || []).map((url) => ({ url, type: "image" as const })),
    ...(g.video_urls || []).map((url) => ({ url, type: "video" as const })),
  ];
  const openViewer = (gallery: ProviderGallery, index = 0) =>
    setViewer({ gallery, index });
  const closeViewer = () => setViewer(null);
  const next = () =>
    setViewer((v) => {
      if (!v) return v;
      const len = mediaOf(v.gallery).length;
      return len ? { ...v, index: (v.index + 1) % len } : v;
    });
  const prev = () =>
    setViewer((v) => {
      if (!v) return v;
      const len = mediaOf(v.gallery).length;
      return len ? { ...v, index: (v.index - 1 + len) % len } : v;
    });

  return (
    <section className="mt-10 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Galeries d'événements</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Explorez les réalisations par type d'événement.
          </p>
        </div>
      </div>

      {types.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveType("all")}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition",
              activeType === "all"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border/60 bg-card hover:bg-accent",
            )}
          >
            Tous ({galleries.length})
          </button>
          {types.map((t) => {
            const count = galleries.filter((g) => g.event_type === t).length;
            return (
              <button
                key={t}
                onClick={() => setActiveType(t)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition",
                  activeType === t
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border/60 bg-card hover:bg-accent",
                )}
              >
                {t} ({count})
              </button>
            );
          })}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((g) => (
          <button
            key={g.id}
            onClick={() => g.photo_urls.length > 0 && openViewer(g, 0)}
            className="group relative overflow-hidden rounded-2xl border border-border/60 bg-card text-left transition hover:shadow-elegant"
          >
            <div className="relative aspect-[4/3] overflow-hidden bg-muted">
              {g.cover_url || g.photo_urls[0] ? (
                <img
                  src={g.cover_url ?? g.photo_urls[0]}
                  alt={g.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 via-fuchsia-500/15 to-orange-500/20">
                  <Images className="h-10 w-10 text-muted-foreground/60" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-black/0" />
              <Badge className="absolute right-2 top-2 bg-background/85 text-foreground backdrop-blur">
                {g.photo_urls.length} photo{g.photo_urls.length > 1 ? "s" : ""}
              </Badge>
              <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                <h3 className="font-display text-lg font-semibold drop-shadow">{g.title}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs opacity-90">
                  {g.event_type && <span>{g.event_type}</span>}
                  {g.event_date && (
                    <span className="inline-flex items-center gap-1">
                      <CalendarIcon className="h-3 w-3" />
                      {new Date(g.event_date).toLocaleDateString()}
                    </span>
                  )}
                  {g.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {g.location}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>

      {viewer && (() => {
        const media = mediaOf(viewer.gallery);
        const current = media[viewer.index];
        if (!current) return null;
        return (
        <Dialog open onOpenChange={(o) => !o && closeViewer()}>
          <DialogContent className="max-w-6xl border-0 bg-background/95 p-0 backdrop-blur">
            <div className="relative flex items-center justify-center bg-black" style={{ height: "80vh" }}>
              {current.type === "image" ? (
                <img
                  src={current.url}
                  alt=""
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <video
                  key={current.url}
                  src={current.url}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-full max-w-full object-contain"
                />
              )}
              {media.length > 1 && (
                <>
                  <button
                    onClick={prev}
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2 backdrop-blur hover:bg-background"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    onClick={next}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2 backdrop-blur hover:bg-background"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <Badge className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-background/80 text-foreground backdrop-blur">
                    {viewer.index + 1} / {media.length}
                  </Badge>
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>
        );
      })()}
    </section>
  );
};
