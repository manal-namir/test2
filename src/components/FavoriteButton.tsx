import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

type Props = {
  targetType: "provider" | "event";
  targetId: string;
  variant?: "icon" | "default";
  className?: string;
};

export const FavoriteButton = ({ targetType, targetId, variant = "icon", className }: Props) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isFav, setIsFav] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) { setIsFav(false); return; }
    supabase
      .from("favorites")
      .select("id")
      .eq("user_id", user.id)
      .eq("target_type", targetType)
      .eq("target_id", targetId)
      .maybeSingle()
      .then(({ data }) => setIsFav(!!data));
  }, [user, targetType, targetId]);

  const toggle = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!user) {
      toast.error("Connectez-vous pour ajouter aux favoris");
      navigate("/auth");
      return;
    }
    setLoading(true);
    if (isFav) {
      const { error } = await supabase
        .from("favorites")
        .delete()
        .eq("user_id", user.id)
        .eq("target_type", targetType)
        .eq("target_id", targetId);
      if (error) toast.error("Erreur"); else { setIsFav(false); toast.success("Retiré des favoris"); }
    } else {
      const { error } = await supabase
        .from("favorites")
        .insert({ user_id: user.id, target_type: targetType, target_id: targetId });
      if (error) toast.error("Erreur"); else { setIsFav(true); toast.success("Ajouté aux favoris ❤️"); }
    }
    setLoading(false);
  };

  if (variant === "icon") {
    return (
      <Button
        type="button"
        size="icon"
        variant="secondary"
        onClick={toggle}
        disabled={loading}
        aria-label={isFav ? "Retirer des favoris" : "Ajouter aux favoris"}
        className={cn("rounded-full", className)}
      >
        <Heart className={cn("h-4 w-4", isFav && "fill-primary text-primary")} />
      </Button>
    );
  }

  return (
    <Button type="button" variant={isFav ? "default" : "outline"} onClick={toggle} disabled={loading} className={className}>
      <Heart className={cn("h-4 w-4", isFav && "fill-current")} />
      {isFav ? "Favori" : "Ajouter aux favoris"}
    </Button>
  );
};
