import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Ad = {
  id: string;
  title: string;
  image_url: string;
  link_url: string | null;
};

export const AdBanner = () => {
  const [ads, setAds] = useState<Ad[]>([]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("ads")
        .select("id, title, image_url, link_url")
        .eq("active", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false })
        .limit(10);
      setAds((data as Ad[]) || []);
    })();
  }, []);

  useEffect(() => {
    if (ads.length < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % ads.length), 6000);
    return () => clearInterval(t);
  }, [ads.length]);

  if (ads.length === 0) {
    return (
      <div
        aria-label="Espace publicitaire"
        className="relative flex h-28 w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-border/60 bg-gradient-to-r from-secondary/40 via-card/40 to-secondary/40 backdrop-blur sm:h-32 md:h-40"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.08),transparent_70%)]" />
        <div className="relative flex flex-col items-center gap-1 text-center">
          <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-primary">
            Sponsorisé
          </span>
          <span className="text-sm font-medium text-muted-foreground md:text-base">
            Votre bannière publicitaire ici
          </span>
        </div>
      </div>
    );
  }

  const ad = ads[index];
  const content = (
    <div className="relative h-28 w-full overflow-hidden rounded-2xl shadow-soft sm:h-32 md:h-40">
      <img
        src={ad.image_url}
        alt={ad.title}
        className="h-full w-full object-cover"
        loading="lazy"
      />
      <span className="absolute left-3 top-3 rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary backdrop-blur">
        Sponsorisé
      </span>
    </div>
  );

  return ad.link_url ? (
    <a
      href={ad.link_url}
      target="_blank"
      rel="noopener noreferrer sponsored"
      aria-label={ad.title}
      className="block transition-transform hover:scale-[1.01]"
    >
      {content}
    </a>
  ) : (
    <div aria-label={ad.title}>{content}</div>
  );
};
