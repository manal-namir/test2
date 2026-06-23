import { RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePWAUpdate } from "@/hooks/usePWAUpdate";

type Props = {
  variant?: "mobile" | "desktop";
  alwaysVisible?: boolean;
};

export const PWAUpdateBanner = ({ variant = "mobile", alwaysVisible = false }: Props) => {
  const { updateReady, reload } = usePWAUpdate();

  if (!alwaysVisible && !updateReady) return null;

  const title = updateReady ? "Nouvelle version disponible" : "Vérifier la mise à jour";
  const description = updateReady
    ? "Rechargez pour profiter des dernières améliorations."
    : "Rechargez l’app pour récupérer la dernière version.";
  const mobileDescription = updateReady ? "Rechargez pour mettre à jour" : "Rechargez la dernière version";
  const actionLabel = updateReady ? "Recharger" : "Mettre à jour";

  if (variant === "desktop") {
    return (
      <div className="hidden md:flex mt-8 items-center justify-between gap-4 rounded-2xl border border-primary/30 bg-primary/5 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <div className="font-medium text-foreground">{title}</div>
            <div className="text-sm text-muted-foreground">
              {description}
            </div>
          </div>
        </div>
        <Button variant="hero" size="sm" onClick={reload}>
          <RefreshCw className="h-4 w-4" />
          {actionLabel}
        </Button>
      </div>
    );
  }

  // Mobile : barre fixe en bas, masquée sur desktop
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[90] md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      role="status"
      aria-live="polite"
    >
      <div className="mx-3 mb-3 flex items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-background/95 px-4 py-3 shadow-lg backdrop-blur">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-foreground">
              {title}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {mobileDescription}
            </div>
          </div>
        </div>
        <Button variant="hero" size="sm" onClick={reload} className="shrink-0">
          <RefreshCw className="h-4 w-4" />
          {actionLabel}
        </Button>
      </div>
    </div>
  );
};
