import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export const InstallPWAButton = () => {
  const [isInstalled, setIsInstalled] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // @ts-expect-error iOS Safari
      window.navigator.standalone === true;
    setIsInstalled(standalone);
  }, []);

  if (isInstalled) return null;

  return (
    <>
      <Button asChild variant="outline" size="sm" className="hidden md:inline-flex">
        <Link to="/installer">
          <Download className="h-4 w-4" />
          {t("nav.installApp")}
        </Link>
      </Button>
      <Button asChild variant="ghost" size="icon" aria-label={t("nav.installApp")} className="md:hidden">
        <Link to="/installer">
          <Download className="h-5 w-5" />
        </Link>
      </Button>
    </>
  );
};
