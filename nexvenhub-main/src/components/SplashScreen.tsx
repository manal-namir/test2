import { useEffect, useState } from "react";
import logo from "@/assets/nexvenhub-logo.svg";

const STORAGE_KEY = "nexvenhub-splash-shown";

export const SplashScreen = () => {
  const [visible, setVisible] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // @ts-expect-error iOS Safari
      window.navigator.standalone === true;

    const alreadyShown = sessionStorage.getItem(STORAGE_KEY) === "1";
    if (alreadyShown) return;

    setVisible(true);
    sessionStorage.setItem(STORAGE_KEY, "1");

    const duration = isStandalone ? 1600 : 900;
    const fadeTimer = setTimeout(() => setFadeOut(true), duration);
    const hideTimer = setTimeout(() => setVisible(false), duration + 450);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="Chargement d'NexvenHub"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background transition-opacity duration-500 ${
        fadeOut ? "opacity-0" : "opacity-100"
      }`}
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      {/* Halos de marque */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-primary/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -right-20 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />

      {/* Logo officiel */}
      <div className="relative flex flex-col items-center gap-6 animate-fade-up">
        <div className="relative">
          <span className="absolute inset-0 -m-3 animate-pulse rounded-[2rem] bg-primary/20 blur-xl" />
          <img
            src={logo}
            alt="NexvenHub"
            width={112}
            height={112}
            className="relative h-28 w-28 drop-shadow-[0_12px_40px_hsl(var(--primary)/0.45)]"
          />
        </div>

        <div className="text-center">
          <div className="font-display text-3xl font-bold tracking-tight text-foreground">
            NexvenHub
          </div>
        </div>
      </div>

      {/* Loader */}
      <div className="absolute bottom-12 flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
      </div>
    </div>
  );
};
