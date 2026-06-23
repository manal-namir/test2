import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Download, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "nexvenhub-install-fab-dismissed";

export const InstallFab = () => {
  const location = useLocation();
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(true);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // @ts-expect-error iOS Safari
      window.navigator.standalone === true;
    setIsInstalled(standalone);

    setDismissed(sessionStorage.getItem(STORAGE_KEY) === "1");
  }, []);

  // Cacher sur la page d'installation elle-même, en standalone, sur /auth, ou si fermé
  if (
    isInstalled ||
    dismissed ||
    location.pathname === "/installer" ||
    location.pathname === "/auth"
  ) {
    return null;
  }

  return (
    <div
      className={cn(
        "fixed z-40 flex items-center gap-2",
        "bottom-[max(1rem,env(safe-area-inset-bottom))] right-4",
      )}
    >
      <Link
        to="/installer"
        className="inline-flex items-center gap-2 rounded-full bg-gradient-coral px-4 py-3 text-sm font-semibold text-primary-foreground shadow-glow transition-transform hover:-translate-y-0.5"
      >
        <Download className="h-4 w-4" />
        <span className="hidden sm:inline">{t("nav.installApp")}</span>
        <span className="sm:hidden">{t("nav.install")}</span>
      </Link>
      <button
        type="button"
        onClick={() => {
          sessionStorage.setItem(STORAGE_KEY, "1");
          setDismissed(true);
        }}
        aria-label={t("common.cancel")}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-background/90 text-muted-foreground shadow-soft backdrop-blur transition-colors hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
