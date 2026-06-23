import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { z } from "zod";
import { Star, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type Review = {
  id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  profile?: { display_name: string | null; avatar_url: string | null } | null;
};

const reviewSchema = z.object({
  rating: z.number().int().min(1, "Choisissez une note").max(5),
  comment: z.string().trim().max(2000, "Commentaire trop long (2000 max)").optional(),
});

const StarRating = ({
  value,
  onChange,
  size = "md",
  readOnly,
}: {
  value: number;
  onChange?: (n: number) => void;
  size?: "sm" | "md" | "lg";
  readOnly?: boolean;
}) => {
  const [hover, setHover] = useState<number | null>(null);
  const dim = size === "lg" ? "h-7 w-7" : size === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => {
        const active = (hover ?? value) >= n;
        return (
          <button
            key={n}
            type="button"
            disabled={readOnly}
            onMouseEnter={() => !readOnly && setHover(n)}
            onMouseLeave={() => !readOnly && setHover(null)}
            onClick={() => !readOnly && onChange?.(n)}
            className={cn(
              "transition-transform",
              !readOnly && "hover:scale-110 cursor-pointer",
              readOnly && "cursor-default",
            )}
            aria-label={`${n} étoile${n > 1 ? "s" : ""}`}
          >
            <Star
              className={cn(
                dim,
                active ? "fill-primary text-primary" : "text-muted-foreground/60",
              )}
            />
          </button>
        );
      })}
    </div>
  );
};

export const Reviews = ({ providerId }: { providerId: string }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const myReview = user ? reviews.find((r) => r.user_id === user.id) : null;

  const load = async () => {
    setLoading(true);
    const { data: rs } = await supabase
      .from("reviews")
      .select("id, user_id, rating, comment, created_at")
      .eq("provider_id", providerId)
      .order("created_at", { ascending: false });

    const list = (rs ?? []) as Review[];
    if (list.length) {
      const ids = Array.from(new Set(list.map((r) => r.user_id)));
      const { data: profiles } = await supabase
        .from("public_profiles")
        .select("user_id, display_name, avatar_url")
        .in("user_id", ids);
      const map = new Map((profiles ?? []).map((p) => [p.user_id, p]));
      list.forEach((r) => (r.profile = map.get(r.user_id) ?? null));
    }
    setReviews(list);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [providerId]);

  useEffect(() => {
    if (myReview && editingId === myReview.id) {
      setRating(myReview.rating);
      setComment(myReview.comment ?? "");
    }
  }, [editingId, myReview]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const parsed = reviewSchema.safeParse({ rating, comment });
    if (!parsed.success) {
      toast({
        title: "Vérifiez votre avis",
        description: parsed.error.errors[0]?.message,
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    const payload = {
      provider_id: providerId,
      user_id: user.id,
      rating: parsed.data.rating,
      comment: parsed.data.comment || null,
    };

    const { error } = editingId
      ? await supabase
          .from("reviews")
          .update({ rating: payload.rating, comment: payload.comment })
          .eq("id", editingId)
      : await supabase.from("reviews").upsert(payload, { onConflict: "provider_id,user_id" });

    setSubmitting(false);

    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }

    toast({ title: editingId ? "Avis mis à jour" : "Merci pour votre avis !" });
    setEditingId(null);
    setRating(0);
    setComment("");
    load();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("reviews").delete().eq("id", id);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Avis supprimé" });
    load();
  };

  return (
    <section className="mt-12">
      <div className="flex items-end justify-between">
        <h2 className="font-display text-2xl font-bold">Avis ({reviews.length})</h2>
      </div>

      {/* Submission form */}
      <div className="mt-5 rounded-2xl border border-border/60 bg-card p-6">
        {!user ? (
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Connectez-vous pour laisser un avis.
            </p>
            <Button asChild variant="hero">
              <Link to="/auth">Se connecter</Link>
            </Button>
          </div>
        ) : myReview && !editingId ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">Vous avez déjà laissé un avis</p>
              <div className="mt-1"><StarRating value={myReview.rating} readOnly size="sm" /></div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditingId(myReview.id)}>
                Modifier
              </Button>
              <Button variant="ghost" size="sm" onClick={() => handleDelete(myReview.id)}>
                Supprimer
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-medium">Votre note</p>
              <StarRating value={rating} onChange={setRating} size="lg" />
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Votre commentaire (optionnel)</p>
              <Textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Partagez votre expérience…"
                maxLength={2000}
                rows={4}
              />
              <p className="mt-1 text-right text-xs text-muted-foreground">{comment.length}/2000</p>
            </div>
            <div className="flex gap-2">
              <Button type="submit" variant="hero" disabled={submitting || rating === 0}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingId ? "Mettre à jour" : "Publier l'avis"}
              </Button>
              {editingId && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setEditingId(null);
                    setRating(0);
                    setComment("");
                  }}
                >
                  Annuler
                </Button>
              )}
            </div>
          </form>
        )}
      </div>

      {/* Reviews list */}
      <div className="mt-6 space-y-4">
        {loading ? (
          <>
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </>
        ) : reviews.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">
            Aucun avis pour le moment. Soyez le premier !
          </p>
        ) : (
          reviews.map((r) => (
            <article key={r.id} className="rounded-2xl border border-border/60 bg-card p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary font-semibold text-foreground">
                    {(r.profile?.display_name ?? "?").charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{r.profile?.display_name ?? "Utilisateur"}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(r.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                    </p>
                  </div>
                </div>
                <StarRating value={r.rating} readOnly size="sm" />
              </div>
              {r.comment && <p className="mt-3 leading-relaxed text-muted-foreground">{r.comment}</p>}
            </article>
          ))
        )}
      </div>
    </section>
  );
};
