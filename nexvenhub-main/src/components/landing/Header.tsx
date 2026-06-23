import { useEffect, useState } from "react";
import { Menu, LogOut, User as UserIcon, LayoutDashboard, Bell, Ticket, Sparkles, PartyPopper, Tag, Zap, MessageCircle, Settings as SettingsIcon, Shield, Heart, BarChart3 } from "lucide-react";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useIsProvider } from "@/hooks/useIsProvider";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { CurrencyToggle } from "@/components/CurrencyToggle";
import { NotificationBell } from "@/components/NotificationBell";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { NavLink } from "@/components/NavLink";
import { useTranslation } from "react-i18next";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import nexvenhubIcon from "@/assets/nexvenhub-icon.jpeg";

export const Header = () => {
  const { user, signOut } = useAuth();
  const { isAdmin } = useIsAdmin();
  const { isProvider } = useIsProvider();
  const { t, i18n } = useTranslation();
  const [profile, setProfile] = useState<{ display_name: string | null; avatar_url: string | null } | null>(null);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    supabase
      .from("profiles")
      .select("display_name, avatar_url")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => setProfile(data));
  }, [user]);

  const displayName = profile?.display_name || user?.email || "";
  const initials = displayName
    .split(" ")
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="sticky top-0 z-50 border-b border-border/40 bg-background/70 backdrop-blur-xl">
      <div className="container mx-auto flex h-18 items-center justify-between px-4 py-3">
        <Link to="/" className="group flex items-center gap-2.5">
          <span className="relative inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl shadow-glow ring-1 ring-primary/30 transition-transform duration-500 group-hover:rotate-[8deg] group-hover:scale-110">
            <img
              src={nexvenhubIcon}
              alt="NexvenHub"
              className="h-full w-full object-cover animate-[pulse_3s_ease-in-out_infinite]"
            />
            <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-1000 group-hover:translate-x-full" />
          </span>
          <span className="font-display text-xl font-bold tracking-tight">NexvenHub</span>
        </Link>

        {/* Navigation principale */}
        <nav className="hidden items-center gap-1 md:flex">
          <NavLink
            to="/marketplace"
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            activeClassName="bg-secondary text-foreground"
          >
            <LayoutDashboard className="h-4 w-4" /> {t("nav.marketplace")}
          </NavLink>
          <NavLink
            to="/soirees"
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            activeClassName="bg-secondary text-foreground"
          >
            <PartyPopper className="h-4 w-4" /> {t("nav.parties")}
          </NavLink>
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden md:inline-flex">
            <LanguageToggle />
          </div>
          <ThemeToggle />
          <div className="hidden md:inline-flex">
            <NotificationBell />
          </div>
          {user ? (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t("common.myAccount")}
                  className="flex min-h-11 items-center gap-2 rounded-full p-1 pr-2 transition-colors hover:bg-secondary sm:pr-3"
                >
                  <Avatar className="h-9 w-9 sm:h-8 sm:w-8">
                    <AvatarImage src={profile?.avatar_url || undefined} alt={displayName} />
                    <AvatarFallback className="bg-gradient-coral text-xs font-bold text-primary-foreground">
                      {initials || <UserIcon className="h-4 w-4" />}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-[120px] truncate text-sm font-medium sm:inline">
                    {profile?.display_name || t("common.myAccount")}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} collisionPadding={12} className="z-[60] w-[min(16rem,calc(100vw-1.5rem))]">
                <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profile" className="cursor-pointer">
                    <UserIcon className="h-4 w-4" /> {t("nav.profile")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/messages" className="cursor-pointer">
                    <MessageCircle className="h-4 w-4" /> {t("nav.messages")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/favoris" className="cursor-pointer">
                    <Heart className="h-4 w-4" /> Mes favoris
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/billets" className="cursor-pointer">
                    <Ticket className="h-4 w-4" /> Mes billets
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/notifications" className="cursor-pointer">
                    <Bell className="h-4 w-4" /> {t("nav.notifications")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/parametres" className="cursor-pointer">
                    <SettingsIcon className="h-4 w-4" /> {t("nav.settings")}
                  </Link>
                </DropdownMenuItem>
                {isProvider && (
                  <>
                    <DropdownMenuItem asChild>
                      <Link to="/provider-dashboard" className="cursor-pointer text-primary focus:text-primary">
                        <BarChart3 className="h-4 w-4" /> Tableau de bord
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/billetterie" className="cursor-pointer text-primary focus:text-primary">
                        <Ticket className="h-4 w-4" /> Billetterie
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}
                {isAdmin && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to="/admin" className="cursor-pointer text-primary focus:text-primary">
                        <Shield className="h-4 w-4" /> {t("nav.admin")}
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs text-muted-foreground">{t("nav.explore")}</DropdownMenuLabel>
                <DropdownMenuItem asChild>
                  <Link to="/marketplace" className="cursor-pointer">
                    <LayoutDashboard className="h-4 w-4" /> {t("nav.marketplace")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/soirees" className="cursor-pointer">
                    <PartyPopper className="h-4 w-4" /> {t("nav.parties")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="md:hidden" />
                <DropdownMenuLabel className="text-xs text-muted-foreground md:hidden">{t("common.language")}</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => { i18n.changeLanguage("fr"); document.documentElement.lang = "fr"; }} className="cursor-pointer md:hidden">
                  🇫🇷 Français
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => { i18n.changeLanguage("en"); document.documentElement.lang = "en"; }} className="cursor-pointer md:hidden">
                  🇬🇧 English
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => signOut()} className="cursor-pointer text-destructive focus:text-destructive">
                  <LogOut className="h-4 w-4" /> {t("common.logout")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button asChild variant="luxe" className="hidden md:inline-flex">
                <Link to="/auth">{t("common.login")}</Link>
              </Button>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild className="md:hidden">
                  <Button variant="ghost" size="icon" aria-label="Menu">
                    <Menu className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={8} collisionPadding={12} className="z-[60] w-[min(16rem,calc(100vw-1.5rem))]">
                  <DropdownMenuItem asChild>
                    <Link to="/auth" className="cursor-pointer font-semibold text-primary focus:text-primary">
                      <UserIcon className="h-4 w-4" /> {t("common.login")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs text-muted-foreground">{t("nav.explore")}</DropdownMenuLabel>
                  <DropdownMenuItem asChild>
                    <Link to="/marketplace" className="cursor-pointer">
                      <LayoutDashboard className="h-4 w-4" /> {t("nav.marketplace")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/soirees" className="cursor-pointer">
                      <PartyPopper className="h-4 w-4" /> {t("nav.parties")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs text-muted-foreground">{t("common.language")}</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => { i18n.changeLanguage("fr"); document.documentElement.lang = "fr"; }} className="cursor-pointer">
                    🇫🇷 Français
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => { i18n.changeLanguage("en"); document.documentElement.lang = "en"; }} className="cursor-pointer">
                    🇬🇧 English
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

