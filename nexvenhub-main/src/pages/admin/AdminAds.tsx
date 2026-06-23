import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Trash2, Upload, Plus } from "lucide-react";
import { toast } from "sonner";

type Ad = {
  id: string;
  title: string;
  image_url: string;
  link_url: string | null;
  active: boolean;
  sort_order: number;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
};

export default function AdminAds() {
  const [ads, setAds] = useState<Ad[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    title: "",
    image_url: "",
    link_url: "",
    sort_order: 0,
  });

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("ads")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setAds((data as Ad[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("ads").upload(path, file, {
      cacheControl: "3600",
      upsert: false,
    });
    if (error) {
      toast.error(error.message);
      setUploading(false);
      return;
    }
    const { data } = supabase.storage.from("ads").getPublicUrl(path);
    setForm((f) => ({ ...f, image_url: data.publicUrl }));
    setUploading(false);
    toast.success("Image uploadée");
  };

  const create = async () => {
    if (!form.title || !form.image_url) {
      toast.error("Titre et image requis");
      return;
    }
    const { error } = await supabase.from("ads").insert({
      title: form.title,
      image_url: form.image_url,
      link_url: form.link_url || null,
      sort_order: form.sort_order,
      active: true,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Bannière créée");
    setForm({ title: "", image_url: "", link_url: "", sort_order: 0 });
    load();
  };

  const toggleActive = async (ad: Ad) => {
    const { error } = await supabase
      .from("ads")
      .update({ active: !ad.active })
      .eq("id", ad.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    load();
  };

  const remove = async (ad: Ad) => {
    if (!confirm(`Supprimer "${ad.title}" ?`)) return;
    const { error } = await supabase.from("ads").delete().eq("id", ad.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Bannière supprimée");
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Bannières publicitaires</h2>
        <p className="text-sm text-muted-foreground">
          Gérez les publicités affichées sur la page d'accueil.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" /> Nouvelle bannière
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="ad-title">Titre</Label>
            <Input
              id="ad-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Ex: Promo Été"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ad-image">Image</Label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                id="ad-image"
                type="file"
                accept="image/*"
                onChange={handleUpload}
                disabled={uploading}
              />
              {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
            </div>
            {form.image_url && (
              <img
                src={form.image_url}
                alt="aperçu"
                className="h-24 w-full rounded-md object-cover"
              />
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ad-link">Lien (optionnel)</Label>
            <Input
              id="ad-link"
              value={form.link_url}
              onChange={(e) => setForm({ ...form, link_url: e.target.value })}
              placeholder="https://..."
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ad-order">Ordre d'affichage</Label>
            <Input
              id="ad-order"
              type="number"
              value={form.sort_order}
              onChange={(e) =>
                setForm({ ...form, sort_order: parseInt(e.target.value) || 0 })
              }
            />
          </div>
          <Button onClick={create} disabled={uploading}>
            <Upload className="mr-2 h-4 w-4" /> Publier la bannière
          </Button>
        </CardContent>
      </Card>

      <div>
        <h3 className="mb-3 text-lg font-semibold">Bannières existantes</h3>
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        ) : ads.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune bannière pour le moment.</p>
        ) : (
          <div className="space-y-3">
            {ads.map((ad) => (
              <Card key={ad.id}>
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <img
                    src={ad.image_url}
                    alt={ad.title}
                    className="h-20 w-32 shrink-0 rounded-md object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{ad.title}</p>
                    {ad.link_url && (
                      <a
                        href={ad.link_url}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate text-xs text-primary hover:underline"
                      >
                        {ad.link_url}
                      </a>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Ordre : {ad.sort_order}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={ad.active}
                        onCheckedChange={() => toggleActive(ad)}
                      />
                      <span className="text-sm">{ad.active ? "Actif" : "Inactif"}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Supprimer"
                      onClick={() => remove(ad)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
