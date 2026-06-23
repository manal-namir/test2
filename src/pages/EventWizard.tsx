import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { SEO } from "@/components/SEO";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Loader2, Save, Plus, Trash2, ChevronLeft, ChevronRight, Image as ImageIcon,
  Video, Calendar as CalIcon, MapPin, Users, Star, HelpCircle, Mic,
  Building2, Crown, FileText, Sparkles, Eye, Copy, Check, Globe2, X
} from "lucide-react";
import { EVENT_TEMPLATES, EventTemplate } from "@/lib/eventTemplates";

type EventState = {
  id?: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  image_url: string;
  gallery_urls: string[];
  video_urls: string[];
  trailer_url: string;
  starts_at: string;
  ends_at: string;
  timezone: string;
  venue: string;
  city: string;
  address: string;
  latitude: string;
  longitude: string;
  capacity: number | "";
  age_min: number | "";
  dress_code: string;
  rules: string;
  access_conditions: string;
  price_from: number;
  is_draft: boolean;
};

type Agenda = { id?: string; title: string; description: string; starts_at: string; ends_at: string; speaker: string; location: string };
type Faq = { id?: string; question: string; answer: string };
type Sponsor = { id?: string; kind: "sponsor" | "partner"; name: string; logo_url: string; website: string; tier: string };
type Speaker = { id?: string; kind: "speaker" | "guest"; name: string; role: string; bio: string; avatar_url: string };
type Vip = { id?: string; name: string; description: string; price: number; perks: string[] };

const TZ = ["Europe/Paris", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles", "Africa/Abidjan", "Africa/Dakar", "Asia/Dubai", "Asia/Tokyo"];
const CATEGORIES = [
  ["club", "Club"], ["concert", "Concert"], ["festival", "Festival"], ["conference", "Conférence"],
  ["workshop", "Workshop"], ["masterclass", "Masterclass"], ["mariage", "Mariage"], ["corporate", "Corporate"],
  ["networking", "Networking"], ["salon", "Salon pro"], ["prive", "Soirée privée"], ["virtuel", "Virtuel"], ["hybride", "Hybride"],
];

const DEFAULT_STATE: EventState = {
  name: "", description: "", category: "club", tags: [], image_url: "", gallery_urls: [], video_urls: [],
  trailer_url: "", starts_at: "", ends_at: "", timezone: "Europe/Paris", venue: "", city: "", address: "",
  latitude: "48.8566", longitude: "2.3522", capacity: "", age_min: "", dress_code: "", rules: "",
  access_conditions: "", price_from: 0, is_draft: true,
};

const STEPS = [
  { id: 1, label: "Essentiels", icon: Sparkles },
  { id: 2, label: "Date & lieu", icon: MapPin },
  { id: 3, label: "Médias", icon: ImageIcon },
  { id: 4, label: "Programme & FAQ", icon: CalIcon },
  { id: 5, label: "Équipe & VIP", icon: Users },
  { id: 6, label: "Capacité & règles", icon: FileText },
];

const draftKey = (uid: string, id?: string) => `nexven_event_draft_${uid}_${id || "new"}`;

export default function EventWizard() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { id: routeId } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const cloneFrom = params.get("clone");

  const [step, setStep] = useState(1);
  const [ev, setEv] = useState<EventState>(DEFAULT_STATE);
  const [agenda, setAgenda] = useState<Agenda[]>([]);
  const [faq, setFaq] = useState<Faq[]>([]);
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [speakers, setSpeakers] = useState<Speaker[]>([]);
  const [vips, setVips] = useState<Vip[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [autoSavedAt, setAutoSavedAt] = useState<Date | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const skipAutosaveRef = useRef(true);

  // Auth gate
  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, user, navigate]);

  // Load existing or draft or clone
  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const sourceId = routeId || cloneFrom;
      if (sourceId) {
        const [{ data: e }, { data: ag }, { data: fq }, { data: sp }, { data: sk }, { data: vp }] = await Promise.all([
          supabase.from("party_events").select("*").eq("id", sourceId).maybeSingle(),
          supabase.from("event_agenda").select("*").eq("event_id", sourceId).order("sort_order"),
          supabase.from("event_faq").select("*").eq("event_id", sourceId).order("sort_order"),
          supabase.from("event_sponsors").select("*").eq("event_id", sourceId).order("sort_order"),
          supabase.from("event_speakers").select("*").eq("event_id", sourceId).order("sort_order"),
          supabase.from("event_vip_options").select("*").eq("event_id", sourceId).order("sort_order"),
        ]);
        if (e) {
          setEv({
            id: cloneFrom ? undefined : e.id,
            name: cloneFrom ? `${e.name} (copie)` : e.name,
            description: e.description ?? "",
            category: e.category ?? "club",
            tags: e.tags ?? [],
            image_url: e.image_url ?? "",
            gallery_urls: e.gallery_urls ?? [],
            video_urls: e.video_urls ?? [],
            trailer_url: e.trailer_url ?? "",
            starts_at: e.starts_at ? toLocalInput(e.starts_at) : "",
            ends_at: e.ends_at ? toLocalInput(e.ends_at) : "",
            timezone: e.timezone ?? "Europe/Paris",
            venue: e.venue ?? "",
            city: e.city ?? "",
            address: e.address ?? "",
            latitude: String(e.latitude ?? "48.8566"),
            longitude: String(e.longitude ?? "2.3522"),
            capacity: e.capacity ?? "",
            age_min: e.age_min ?? "",
            dress_code: e.dress_code ?? "",
            rules: e.rules ?? "",
            access_conditions: e.access_conditions ?? "",
            price_from: e.price_from ?? 0,
            is_draft: cloneFrom ? true : (e.is_draft ?? false),
          });
          setAgenda((ag ?? []).map((x: any) => ({ ...(cloneFrom ? { id: undefined } : { id: x.id }), title: x.title, description: x.description ?? "", starts_at: x.starts_at ? toLocalInput(x.starts_at) : "", ends_at: x.ends_at ? toLocalInput(x.ends_at) : "", speaker: x.speaker ?? "", location: x.location ?? "" })));
          setFaq((fq ?? []).map((x: any) => ({ ...(cloneFrom ? {} : { id: x.id }), question: x.question, answer: x.answer })));
          setSponsors((sp ?? []).map((x: any) => ({ ...(cloneFrom ? {} : { id: x.id }), kind: x.kind, name: x.name, logo_url: x.logo_url ?? "", website: x.website ?? "", tier: x.tier ?? "" })));
          setSpeakers((sk ?? []).map((x: any) => ({ ...(cloneFrom ? {} : { id: x.id }), kind: x.kind, name: x.name, role: x.role ?? "", bio: x.bio ?? "", avatar_url: x.avatar_url ?? "" })));
          setVips((vp ?? []).map((x: any) => ({ ...(cloneFrom ? {} : { id: x.id }), name: x.name, description: x.description ?? "", price: x.price, perks: x.perks ?? [] })));
        }
      } else {
        // Try local draft
        try {
          const raw = localStorage.getItem(draftKey(user.id));
          if (raw) {
            const d = JSON.parse(raw);
            setEv({ ...DEFAULT_STATE, ...d.ev });
            setAgenda(d.agenda ?? []);
            setFaq(d.faq ?? []);
            setSponsors(d.sponsors ?? []);
            setSpeakers(d.speakers ?? []);
            setVips(d.vips ?? []);
          }
        } catch {}
      }
      setLoading(false);
      setTimeout(() => (skipAutosaveRef.current = false), 500);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, routeId, cloneFrom]);

  // Autosave to localStorage
  useEffect(() => {
    if (skipAutosaveRef.current || !user) return;
    const t = setTimeout(() => {
      localStorage.setItem(draftKey(user.id, ev.id), JSON.stringify({ ev, agenda, faq, sponsors, speakers, vips }));
      setAutoSavedAt(new Date());
    }, 800);
    return () => clearTimeout(t);
  }, [ev, agenda, faq, sponsors, speakers, vips, user]);

  const applyTemplate = (tpl: EventTemplate) => {
    setEv((s) => ({
      ...s,
      category: tpl.values.category,
      tags: tpl.values.tags,
      description: s.description || tpl.values.description,
      dress_code: tpl.values.dress_code ?? s.dress_code,
      age_min: tpl.values.age_min ?? s.age_min,
      capacity: tpl.values.capacity ?? s.capacity,
      rules: tpl.values.rules ?? s.rules,
      access_conditions: tpl.values.access_conditions ?? s.access_conditions,
    }));
    if (tpl.agenda?.length && agenda.length === 0) {
      setAgenda(tpl.agenda.map((a) => ({ title: a.title, description: a.description ?? "", starts_at: "", ends_at: "", speaker: "", location: "" })));
    }
    if (tpl.faq?.length && faq.length === 0) {
      setFaq(tpl.faq.map((f) => ({ question: f.question, answer: f.answer })));
    }
    toast.success(`Template "${tpl.label}" appliqué`);
    setShowTemplates(false);
  };

  const uploadFile = async (file: File, folder: string) => {
    if (!user) throw new Error("auth");
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${user.id}/events/${folder}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("provider-media").upload(path, file, { cacheControl: "3600" });
    if (error) throw error;
    return supabase.storage.from("provider-media").getPublicUrl(path).data.publicUrl;
  };

  const handleCover = async (file: File) => {
    try {
      toast.loading("Upload en cours…", { id: "up" });
      const url = await uploadFile(file, "cover");
      setEv((s) => ({ ...s, image_url: url }));
      toast.success("Image de couverture ajoutée", { id: "up" });
    } catch (e: any) { toast.error(e.message || "Upload impossible", { id: "up" }); }
  };

  const handleGallery = async (files: FileList) => {
    try {
      toast.loading("Upload galerie…", { id: "gal" });
      const urls = await Promise.all(Array.from(files).map((f) => uploadFile(f, "gallery")));
      setEv((s) => ({ ...s, gallery_urls: [...s.gallery_urls, ...urls] }));
      toast.success(`${urls.length} photo(s) ajoutée(s)`, { id: "gal" });
    } catch (e: any) { toast.error(e.message || "Upload impossible", { id: "gal" }); }
  };

  const addTag = () => {
    const t = tagInput.trim();
    if (!t) return;
    if (!ev.tags.includes(t)) setEv({ ...ev, tags: [...ev.tags, t] });
    setTagInput("");
  };

  const valid = useMemo(() => ev.name.trim() && ev.venue.trim() && ev.city.trim() && ev.starts_at, [ev]);

  const save = async (publish = false) => {
    if (!user) return;
    if (!valid) {
      toast.error("Nom, lieu, ville et date de début sont obligatoires.");
      setStep(ev.name.trim() ? 2 : 1);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        owner_id: user.id,
        name: ev.name,
        description: ev.description || null,
        category: ev.category,
        tags: ev.tags,
        image_url: ev.image_url || null,
        gallery_urls: ev.gallery_urls,
        video_urls: ev.video_urls,
        trailer_url: ev.trailer_url || null,
        starts_at: new Date(ev.starts_at).toISOString(),
        ends_at: ev.ends_at ? new Date(ev.ends_at).toISOString() : null,
        timezone: ev.timezone,
        venue: ev.venue,
        city: ev.city,
        address: ev.address || null,
        latitude: parseFloat(ev.latitude) || 0,
        longitude: parseFloat(ev.longitude) || 0,
        capacity: ev.capacity === "" ? null : Number(ev.capacity),
        age_min: ev.age_min === "" ? null : Number(ev.age_min),
        dress_code: ev.dress_code || null,
        rules: ev.rules || null,
        access_conditions: ev.access_conditions || null,
        price_from: ev.price_from,
        is_draft: !publish,
      };

      let eventId = ev.id;
      if (eventId) {
        const { error } = await supabase.from("party_events").update(payload).eq("id", eventId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("party_events").insert(payload).select("id").single();
        if (error) throw error;
        eventId = data.id;
        setEv((s) => ({ ...s, id: eventId }));
      }

      // Replace child rows (simple strategy)
      await Promise.all([
        supabase.from("event_agenda").delete().eq("event_id", eventId),
        supabase.from("event_faq").delete().eq("event_id", eventId),
        supabase.from("event_sponsors").delete().eq("event_id", eventId),
        supabase.from("event_speakers").delete().eq("event_id", eventId),
        supabase.from("event_vip_options").delete().eq("event_id", eventId),
      ]);

      if (agenda.length) await supabase.from("event_agenda").insert(agenda.map((a, i) => ({
        event_id: eventId, title: a.title, description: a.description || null,
        starts_at: a.starts_at ? new Date(a.starts_at).toISOString() : null,
        ends_at: a.ends_at ? new Date(a.ends_at).toISOString() : null,
        speaker: a.speaker || null, location: a.location || null, sort_order: i,
      })));
      if (faq.length) await supabase.from("event_faq").insert(faq.map((f, i) => ({
        event_id: eventId, question: f.question, answer: f.answer, sort_order: i,
      })));
      if (sponsors.length) await supabase.from("event_sponsors").insert(sponsors.map((s, i) => ({
        event_id: eventId, kind: s.kind, name: s.name, logo_url: s.logo_url || null,
        website: s.website || null, tier: s.tier || null, sort_order: i,
      })));
      if (speakers.length) await supabase.from("event_speakers").insert(speakers.map((s, i) => ({
        event_id: eventId, kind: s.kind, name: s.name, role: s.role || null,
        bio: s.bio || null, avatar_url: s.avatar_url || null, sort_order: i,
      })));
      if (vips.length) await supabase.from("event_vip_options").insert(vips.map((v, i) => ({
        event_id: eventId, name: v.name, description: v.description || null,
        price: v.price, perks: v.perks, sort_order: i,
      })));

      localStorage.removeItem(draftKey(user.id));
      localStorage.removeItem(draftKey(user.id, eventId));
      toast.success(publish ? "Événement publié !" : "Brouillon sauvegardé");
      if (publish) navigate(`/soirees/${eventId}`);
    } catch (e: any) {
      toast.error(e.message || "Erreur de sauvegarde");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex h-96 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        <Footer />
      </div>
    );
  }

  const progress = Math.round((step / STEPS.length) * 100);

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Création d'événement" description="Créez votre événement étape par étape" pathname="/soirees/wizard" noindex />
      <Header />

      <main className="container mx-auto max-w-7xl px-4 py-6">
        {/* Top bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-2xl md:text-3xl font-extrabold">
              {ev.id ? "Édition d'événement" : "Nouvel événement"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {autoSavedAt
                ? <>Auto-sauvegardé à {autoSavedAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</>
                : "Brouillon local automatique"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowTemplates((v) => !v)}>
              <Copy className="h-4 w-4 mr-1" /> Templates
            </Button>
            <Button variant="outline" size="sm" onClick={() => save(false)} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
              Brouillon
            </Button>
            <Button size="sm" onClick={() => save(true)} disabled={saving || !valid}>
              <Check className="h-4 w-4 mr-1" /> Publier
            </Button>
          </div>
        </div>

        {showTemplates && (
          <Card className="mb-6 p-4">
            <p className="mb-3 text-sm font-semibold">Démarrez avec un template</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {EVENT_TEMPLATES.map((t) => (
                <button key={t.id} onClick={() => applyTemplate(t)}
                  className="rounded-lg border p-3 text-left transition hover:border-primary hover:bg-primary/5">
                  <div className="text-2xl">{t.emoji}</div>
                  <div className="mt-1 text-sm font-medium">{t.label}</div>
                </button>
              ))}
            </div>
          </Card>
        )}

        {/* Stepper */}
        <Card className="mb-6 p-4">
          <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const active = s.id === step;
              const done = s.id < step;
              return (
                <button key={s.id} onClick={() => setStep(s.id)}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    active ? "bg-primary text-primary-foreground" :
                    done ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground hover:bg-muted/70"
                  }`}>
                  <Icon className="h-3.5 w-3.5" /> {s.id}. {s.label}
                </button>
              );
            })}
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          {/* Steps */}
          <div className="space-y-4">
            {step === 1 && <StepEssentials ev={ev} setEv={setEv} tagInput={tagInput} setTagInput={setTagInput} addTag={addTag} />}
            {step === 2 && <StepDateLocation ev={ev} setEv={setEv} />}
            {step === 3 && <StepMedia ev={ev} setEv={setEv} onCover={handleCover} onGallery={handleGallery} />}
            {step === 4 && <StepProgramFaq agenda={agenda} setAgenda={setAgenda} faq={faq} setFaq={setFaq} />}
            {step === 5 && <StepTeamVip sponsors={sponsors} setSponsors={setSponsors} speakers={speakers} setSpeakers={setSpeakers} vips={vips} setVips={setVips} upload={uploadFile} />}
            {step === 6 && <StepRules ev={ev} setEv={setEv} />}

            <div className="flex items-center justify-between pt-2">
              <Button variant="outline" disabled={step === 1} onClick={() => setStep((s) => s - 1)}>
                <ChevronLeft className="h-4 w-4 mr-1" /> Précédent
              </Button>
              {step < STEPS.length ? (
                <Button onClick={() => setStep((s) => s + 1)}>
                  Suivant <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              ) : (
                <Button onClick={() => save(true)} disabled={!valid || saving}>
                  <Check className="h-4 w-4 mr-1" /> Publier l'événement
                </Button>
              )}
            </div>
          </div>

          {/* Live preview */}
          <aside className="lg:sticky lg:top-20 h-fit">
            <Card className="overflow-hidden">
              <div className="border-b bg-muted/30 px-4 py-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Eye className="h-3.5 w-3.5" /> Aperçu en direct
              </div>
              <LivePreview ev={ev} agenda={agenda} faq={faq} sponsors={sponsors} speakers={speakers} vips={vips} />
            </Card>
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  );
}

/* ----------------- STEPS ----------------- */

function StepEssentials({ ev, setEv, tagInput, setTagInput, addTag }: any) {
  return (
    <Card className="p-6 space-y-4">
      <h2 className="text-lg font-semibold flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" /> Informations essentielles</h2>
      <div>
        <Label>Titre de l'événement *</Label>
        <Input value={ev.name} onChange={(e) => setEv({ ...ev, name: e.target.value })} placeholder="Ex: Summer Beach Festival 2026" />
      </div>
      <div>
        <Label>Description</Label>
        <Textarea rows={5} value={ev.description} onChange={(e) => setEv({ ...ev, description: e.target.value })} placeholder="Décrivez votre événement…" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Catégorie</Label>
          <Select value={ev.category} onValueChange={(v) => setEv({ ...ev, category: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{CATEGORIES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>Prix de base (centimes)</Label>
          <Input type="number" value={ev.price_from} onChange={(e) => setEv({ ...ev, price_from: Number(e.target.value) })} />
        </div>
      </div>
      <div>
        <Label>Tags</Label>
        <div className="flex gap-2">
          <Input value={tagInput} onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }}
            placeholder="ex: live, electro, vip…" />
          <Button type="button" variant="outline" onClick={addTag}><Plus className="h-4 w-4" /></Button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {ev.tags.map((t: string) => (
            <Badge key={t} variant="secondary" className="cursor-pointer" onClick={() => setEv({ ...ev, tags: ev.tags.filter((x: string) => x !== t) })}>
              {t} <X className="h-3 w-3 ml-1" />
            </Badge>
          ))}
        </div>
      </div>
    </Card>
  );
}

function StepDateLocation({ ev, setEv }: any) {
  return (
    <Card className="p-6 space-y-4">
      <h2 className="text-lg font-semibold flex items-center gap-2"><MapPin className="h-5 w-5 text-primary" /> Date & lieu</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Début *</Label><Input type="datetime-local" value={ev.starts_at} onChange={(e) => setEv({ ...ev, starts_at: e.target.value })} /></div>
        <div><Label>Fin</Label><Input type="datetime-local" value={ev.ends_at} onChange={(e) => setEv({ ...ev, ends_at: e.target.value })} /></div>
      </div>
      <div>
        <Label className="flex items-center gap-1"><Globe2 className="h-3.5 w-3.5" /> Fuseau horaire</Label>
        <Select value={ev.timezone} onValueChange={(v) => setEv({ ...ev, timezone: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{TZ.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <Separator />
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Salle / lieu *</Label><Input value={ev.venue} onChange={(e) => setEv({ ...ev, venue: e.target.value })} placeholder="Ex: Zénith de Paris" /></div>
        <div><Label>Ville *</Label><Input value={ev.city} onChange={(e) => setEv({ ...ev, city: e.target.value })} /></div>
      </div>
      <div><Label>Adresse complète</Label><Input value={ev.address} onChange={(e) => setEv({ ...ev, address: e.target.value })} placeholder="211 Av. Jean Jaurès…" /></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Latitude</Label><Input value={ev.latitude} onChange={(e) => setEv({ ...ev, latitude: e.target.value })} /></div>
        <div><Label>Longitude</Label><Input value={ev.longitude} onChange={(e) => setEv({ ...ev, longitude: e.target.value })} /></div>
      </div>
      <p className="text-xs text-muted-foreground">Astuce : récupérez les coordonnées GPS depuis Google Maps (clic droit → "Quoi y a-t-il ici ?").</p>
    </Card>
  );
}

function StepMedia({ ev, setEv, onCover, onGallery }: any) {
  return (
    <Card className="p-6 space-y-5">
      <h2 className="text-lg font-semibold flex items-center gap-2"><ImageIcon className="h-5 w-5 text-primary" /> Médias</h2>

      <div>
        <Label>Image de couverture</Label>
        <div className="mt-2 flex items-center gap-3">
          {ev.image_url && <img src={ev.image_url} alt="cover" className="h-20 w-32 rounded-lg object-cover border" />}
          <label className="cursor-pointer">
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onCover(e.target.files[0])} />
            <Button type="button" variant="outline" asChild><span><ImageIcon className="h-4 w-4 mr-1" />{ev.image_url ? "Remplacer" : "Téléverser"}</span></Button>
          </label>
        </div>
      </div>

      <div>
        <Label>Galerie photos</Label>
        <div className="mt-2">
          <label className="cursor-pointer">
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files?.length && onGallery(e.target.files)} />
            <Button type="button" variant="outline" asChild><span><Plus className="h-4 w-4 mr-1" /> Ajouter des photos</span></Button>
          </label>
        </div>
        {ev.gallery_urls.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {ev.gallery_urls.map((u: string) => (
              <div key={u} className="relative group">
                <img src={u} alt="" className="aspect-square w-full rounded-lg object-cover border" />
                <button onClick={() => setEv({ ...ev, gallery_urls: ev.gallery_urls.filter((x: string) => x !== u) })}
                  className="absolute top-1 right-1 rounded-full bg-background/90 p-1 opacity-0 group-hover:opacity-100"><Trash2 className="h-3 w-3" /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Separator />
      <div>
        <Label>URL Trailer (YouTube, Vimeo…)</Label>
        <Input value={ev.trailer_url} onChange={(e) => setEv({ ...ev, trailer_url: e.target.value })} placeholder="https://youtube.com/watch?v=…" />
      </div>
      <div>
        <Label>Vidéos additionnelles (1 URL par ligne)</Label>
        <Textarea rows={3} value={ev.video_urls.join("\n")} onChange={(e) => setEv({ ...ev, video_urls: e.target.value.split("\n").map(s => s.trim()).filter(Boolean) })} />
      </div>
    </Card>
  );
}

function StepProgramFaq({ agenda, setAgenda, faq, setFaq }: any) {
  return (
    <Tabs defaultValue="agenda" className="space-y-4">
      <TabsList><TabsTrigger value="agenda"><CalIcon className="h-4 w-4 mr-1" /> Programme</TabsTrigger><TabsTrigger value="faq"><HelpCircle className="h-4 w-4 mr-1" /> FAQ</TabsTrigger></TabsList>

      <TabsContent value="agenda">
        <Card className="p-6 space-y-3">
          {agenda.map((a: Agenda, i: number) => (
            <div key={i} className="rounded-lg border p-3 space-y-2">
              <div className="flex gap-2">
                <Input className="flex-1" placeholder="Titre" value={a.title} onChange={(e) => updateAt(agenda, setAgenda, i, { title: e.target.value })} />
                <Button size="icon" variant="ghost" onClick={() => removeAt(agenda, setAgenda, i)}><Trash2 className="h-4 w-4" /></Button>
              </div>
              <Textarea rows={2} placeholder="Description" value={a.description} onChange={(e) => updateAt(agenda, setAgenda, i, { description: e.target.value })} />
              <div className="grid gap-2 sm:grid-cols-2">
                <Input type="datetime-local" value={a.starts_at} onChange={(e) => updateAt(agenda, setAgenda, i, { starts_at: e.target.value })} />
                <Input type="datetime-local" value={a.ends_at} onChange={(e) => updateAt(agenda, setAgenda, i, { ends_at: e.target.value })} />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input placeholder="Intervenant" value={a.speaker} onChange={(e) => updateAt(agenda, setAgenda, i, { speaker: e.target.value })} />
                <Input placeholder="Lieu / salle" value={a.location} onChange={(e) => updateAt(agenda, setAgenda, i, { location: e.target.value })} />
              </div>
            </div>
          ))}
          <Button variant="outline" onClick={() => setAgenda([...agenda, { title: "", description: "", starts_at: "", ends_at: "", speaker: "", location: "" }])}>
            <Plus className="h-4 w-4 mr-1" /> Ajouter une étape
          </Button>
        </Card>
      </TabsContent>

      <TabsContent value="faq">
        <Card className="p-6 space-y-3">
          {faq.map((f: Faq, i: number) => (
            <div key={i} className="rounded-lg border p-3 space-y-2">
              <div className="flex gap-2">
                <Input className="flex-1" placeholder="Question" value={f.question} onChange={(e) => updateAt(faq, setFaq, i, { question: e.target.value })} />
                <Button size="icon" variant="ghost" onClick={() => removeAt(faq, setFaq, i)}><Trash2 className="h-4 w-4" /></Button>
              </div>
              <Textarea rows={2} placeholder="Réponse" value={f.answer} onChange={(e) => updateAt(faq, setFaq, i, { answer: e.target.value })} />
            </div>
          ))}
          <Button variant="outline" onClick={() => setFaq([...faq, { question: "", answer: "" }])}>
            <Plus className="h-4 w-4 mr-1" /> Ajouter une question
          </Button>
        </Card>
      </TabsContent>
    </Tabs>
  );
}

function StepTeamVip({ sponsors, setSponsors, speakers, setSpeakers, vips, setVips, upload }: any) {
  return (
    <Tabs defaultValue="sponsors" className="space-y-4">
      <TabsList>
        <TabsTrigger value="sponsors"><Building2 className="h-4 w-4 mr-1" /> Sponsors</TabsTrigger>
        <TabsTrigger value="speakers"><Mic className="h-4 w-4 mr-1" /> Intervenants</TabsTrigger>
        <TabsTrigger value="vip"><Crown className="h-4 w-4 mr-1" /> VIP</TabsTrigger>
      </TabsList>

      <TabsContent value="sponsors">
        <Card className="p-6 space-y-3">
          {sponsors.map((s: Sponsor, i: number) => (
            <div key={i} className="rounded-lg border p-3 space-y-2">
              <div className="flex gap-2 items-center">
                <Select value={s.kind} onValueChange={(v) => updateAt(sponsors, setSponsors, i, { kind: v as any })}>
                  <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="sponsor">Sponsor</SelectItem><SelectItem value="partner">Partenaire</SelectItem></SelectContent>
                </Select>
                <Input className="flex-1" placeholder="Nom" value={s.name} onChange={(e) => updateAt(sponsors, setSponsors, i, { name: e.target.value })} />
                <Button size="icon" variant="ghost" onClick={() => removeAt(sponsors, setSponsors, i)}><Trash2 className="h-4 w-4" /></Button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input placeholder="Tier (Gold, Silver…)" value={s.tier} onChange={(e) => updateAt(sponsors, setSponsors, i, { tier: e.target.value })} />
                <Input placeholder="Site web" value={s.website} onChange={(e) => updateAt(sponsors, setSponsors, i, { website: e.target.value })} />
              </div>
              <div className="flex items-center gap-2">
                {s.logo_url && <img src={s.logo_url} alt="" className="h-10 w-10 rounded object-cover border" />}
                <label className="cursor-pointer">
                  <input type="file" accept="image/*" className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0]; if (!f) return;
                      const url = await upload(f, "sponsors");
                      updateAt(sponsors, setSponsors, i, { logo_url: url });
                    }} />
                  <Button type="button" size="sm" variant="outline" asChild><span>Logo</span></Button>
                </label>
              </div>
            </div>
          ))}
          <Button variant="outline" onClick={() => setSponsors([...sponsors, { kind: "sponsor", name: "", logo_url: "", website: "", tier: "" }])}>
            <Plus className="h-4 w-4 mr-1" /> Ajouter
          </Button>
        </Card>
      </TabsContent>

      <TabsContent value="speakers">
        <Card className="p-6 space-y-3">
          {speakers.map((s: Speaker, i: number) => (
            <div key={i} className="rounded-lg border p-3 space-y-2">
              <div className="flex gap-2 items-center">
                <Select value={s.kind} onValueChange={(v) => updateAt(speakers, setSpeakers, i, { kind: v as any })}>
                  <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="speaker">Intervenant</SelectItem><SelectItem value="guest">Invité spécial</SelectItem></SelectContent>
                </Select>
                <Input className="flex-1" placeholder="Nom" value={s.name} onChange={(e) => updateAt(speakers, setSpeakers, i, { name: e.target.value })} />
                <Button size="icon" variant="ghost" onClick={() => removeAt(speakers, setSpeakers, i)}><Trash2 className="h-4 w-4" /></Button>
              </div>
              <Input placeholder="Rôle / titre" value={s.role} onChange={(e) => updateAt(speakers, setSpeakers, i, { role: e.target.value })} />
              <Textarea rows={2} placeholder="Bio" value={s.bio} onChange={(e) => updateAt(speakers, setSpeakers, i, { bio: e.target.value })} />
              <div className="flex items-center gap-2">
                {s.avatar_url && <img src={s.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover border" />}
                <label className="cursor-pointer">
                  <input type="file" accept="image/*" className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0]; if (!f) return;
                      const url = await upload(f, "speakers");
                      updateAt(speakers, setSpeakers, i, { avatar_url: url });
                    }} />
                  <Button type="button" size="sm" variant="outline" asChild><span>Photo</span></Button>
                </label>
              </div>
            </div>
          ))}
          <Button variant="outline" onClick={() => setSpeakers([...speakers, { kind: "speaker", name: "", role: "", bio: "", avatar_url: "" }])}>
            <Plus className="h-4 w-4 mr-1" /> Ajouter
          </Button>
        </Card>
      </TabsContent>

      <TabsContent value="vip">
        <Card className="p-6 space-y-3">
          {vips.map((v: Vip, i: number) => (
            <div key={i} className="rounded-lg border p-3 space-y-2">
              <div className="flex gap-2">
                <Input className="flex-1" placeholder="Nom de l'option" value={v.name} onChange={(e) => updateAt(vips, setVips, i, { name: e.target.value })} />
                <Input type="number" className="w-32" placeholder="Prix (cts)" value={v.price} onChange={(e) => updateAt(vips, setVips, i, { price: Number(e.target.value) })} />
                <Button size="icon" variant="ghost" onClick={() => removeAt(vips, setVips, i)}><Trash2 className="h-4 w-4" /></Button>
              </div>
              <Textarea rows={2} placeholder="Description" value={v.description} onChange={(e) => updateAt(vips, setVips, i, { description: e.target.value })} />
              <Input placeholder="Avantages (séparés par des virgules)" value={v.perks.join(", ")}
                onChange={(e) => updateAt(vips, setVips, i, { perks: e.target.value.split(",").map(x => x.trim()).filter(Boolean) })} />
            </div>
          ))}
          <Button variant="outline" onClick={() => setVips([...vips, { name: "", description: "", price: 0, perks: [] }])}>
            <Plus className="h-4 w-4 mr-1" /> Ajouter une offre VIP
          </Button>
        </Card>
      </TabsContent>
    </Tabs>
  );
}

function StepRules({ ev, setEv }: any) {
  return (
    <Card className="p-6 space-y-4">
      <h2 className="text-lg font-semibold flex items-center gap-2"><FileText className="h-5 w-5 text-primary" /> Capacité, accès & règlement</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Capacité maximale</Label><Input type="number" value={ev.capacity} onChange={(e) => setEv({ ...ev, capacity: e.target.value === "" ? "" : Number(e.target.value) })} /></div>
        <div><Label>Âge minimum</Label><Input type="number" value={ev.age_min} onChange={(e) => setEv({ ...ev, age_min: e.target.value === "" ? "" : Number(e.target.value) })} /></div>
      </div>
      <div><Label>Dress code</Label><Input value={ev.dress_code} onChange={(e) => setEv({ ...ev, dress_code: e.target.value })} placeholder="Ex: Tenue chic, all-white…" /></div>
      <div><Label>Conditions d'accès</Label><Textarea rows={3} value={ev.access_conditions} onChange={(e) => setEv({ ...ev, access_conditions: e.target.value })} placeholder="Pièce d'identité, accréditation…" /></div>
      <div><Label>Règlement intérieur</Label><Textarea rows={5} value={ev.rules} onChange={(e) => setEv({ ...ev, rules: e.target.value })} placeholder="Règles à respecter durant l'événement…" /></div>
      <Separator />
      <div className="flex items-center justify-between rounded-lg border p-3">
        <div>
          <Label className="text-sm font-medium">Mode brouillon</Label>
          <p className="text-xs text-muted-foreground">Les brouillons ne sont pas visibles publiquement.</p>
        </div>
        <Switch checked={ev.is_draft} onCheckedChange={(v) => setEv({ ...ev, is_draft: v })} />
      </div>
    </Card>
  );
}

/* ----------------- PREVIEW ----------------- */

function LivePreview({ ev, agenda, faq, sponsors, speakers, vips }: any) {
  return (
    <div className="max-h-[75vh] overflow-y-auto">
      <div className="relative aspect-video bg-gradient-to-br from-primary/20 to-secondary">
        {ev.image_url ? <img src={ev.image_url} alt="" className="absolute inset-0 h-full w-full object-cover" /> : (
          <div className="flex h-full items-center justify-center text-muted-foreground text-xs">
            <ImageIcon className="h-8 w-8 opacity-30" />
          </div>
        )}
        {ev.is_draft && <Badge variant="destructive" className="absolute top-2 left-2 text-[10px]">BROUILLON</Badge>}
      </div>
      <div className="p-4 space-y-3">
        <div className="flex flex-wrap gap-1">
          <Badge variant="secondary" className="text-[10px] capitalize">{ev.category}</Badge>
          {ev.tags.slice(0, 4).map((t: string) => <Badge key={t} variant="outline" className="text-[10px]">{t}</Badge>)}
        </div>
        <h3 className="font-display text-lg font-bold leading-tight">{ev.name || "Titre de l'événement"}</h3>
        {ev.description && <p className="text-xs text-muted-foreground line-clamp-3">{ev.description}</p>}
        <div className="space-y-1 text-xs">
          {ev.starts_at && <div className="flex items-center gap-1.5"><CalIcon className="h-3 w-3 text-primary" /> {new Date(ev.starts_at).toLocaleString("fr-FR")}</div>}
          {(ev.venue || ev.city) && <div className="flex items-center gap-1.5"><MapPin className="h-3 w-3 text-primary" /> {ev.venue}{ev.venue && ev.city && " · "}{ev.city}</div>}
          {ev.capacity && <div className="flex items-center gap-1.5"><Users className="h-3 w-3 text-primary" /> {ev.capacity} places</div>}
          {ev.age_min && <div className="flex items-center gap-1.5"><Crown className="h-3 w-3 text-primary" /> {ev.age_min}+ ans</div>}
        </div>
        {ev.price_from > 0 && <div className="text-primary font-bold">À partir de {(ev.price_from / 100).toFixed(0)} MAD</div>}

        {agenda.length > 0 && (
          <div>
            <p className="text-xs font-semibold mb-1">Programme</p>
            <ul className="space-y-1 text-xs">
              {agenda.slice(0, 4).map((a: Agenda, i: number) => <li key={i} className="border-l-2 border-primary/40 pl-2">{a.title || "(sans titre)"}</li>)}
            </ul>
          </div>
        )}
        {speakers.length > 0 && (
          <div>
            <p className="text-xs font-semibold mb-1">Intervenants</p>
            <div className="flex flex-wrap gap-1">
              {speakers.slice(0, 6).map((s: Speaker, i: number) => (
                <div key={i} className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]">
                  {s.avatar_url && <img src={s.avatar_url} alt="" className="h-4 w-4 rounded-full" />}{s.name}
                </div>
              ))}
            </div>
          </div>
        )}
        {sponsors.length > 0 && (
          <div>
            <p className="text-xs font-semibold mb-1">Sponsors & partenaires</p>
            <div className="flex flex-wrap gap-1">
              {sponsors.slice(0, 8).map((s: Sponsor, i: number) => (
                <Badge key={i} variant="outline" className="text-[10px]">{s.name}</Badge>
              ))}
            </div>
          </div>
        )}
        {vips.length > 0 && (
          <div>
            <p className="text-xs font-semibold mb-1 flex items-center gap-1"><Crown className="h-3 w-3" /> Options VIP</p>
            {vips.map((v: Vip, i: number) => (
              <div key={i} className="text-xs text-muted-foreground">{v.name} — {(v.price/100).toFixed(0)} MAD</div>
            ))}
          </div>
        )}
        {faq.length > 0 && (
          <div>
            <p className="text-xs font-semibold mb-1">FAQ</p>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {faq.slice(0, 3).map((f: Faq, i: number) => <li key={i}>• {f.question}</li>)}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

/* ----------------- UTILS ----------------- */

function updateAt<T>(arr: T[], setter: (v: T[]) => void, i: number, patch: Partial<T>) {
  setter(arr.map((x, idx) => idx === i ? { ...x, ...patch } : x));
}
function removeAt<T>(arr: T[], setter: (v: T[]) => void, i: number) {
  setter(arr.filter((_, idx) => idx !== i));
}
function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
