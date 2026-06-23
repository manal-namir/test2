import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, Calendar, MessageSquare, ShieldCheck, CreditCard, Sparkles, Check, Trash2, CheckCheck, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

type NotificationType = "booking" | "message" | "kyc" | "payment" | "system";

type Notification = {
  id: string;
  type: NotificationType;
  title: string;
  message: string | null;
  link: string | null;
  read: boolean;
  created_at: string;
};

const typeConfig: Record<NotificationType, { icon: typeof Bell; label: string; color: string; cta: string }> = {
  booking: { icon: Calendar, label: "Réservation", color: "bg-coral/10 text-coral", cta: "Voir l'événement" },
  message: { icon: MessageSquare, label: "Message", color: "bg-blue-500/10 text-blue-500", cta: "Ouvrir la conversation" },
  kyc: { icon: ShieldCheck, label: "KYC", color: "bg-emerald-500/10 text-emerald-500", cta: "Voir la validation" },
  payment: { icon: CreditCard, label: "Paiement", color: "bg-violet-500/10 text-violet-500", cta: "Voir le paiement" },
  system: { icon: Sparkles, label: "Système", color: "bg-muted text-muted-foreground", cta: "Voir les détails" },
};

const Notifications = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<"all" | NotificationType>("all");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate("/auth");
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) toast.error("Impossible de charger les notifications");
      else setItems((data as Notification[]) || []);
    };
    load();

    const channel = supabase
      .channel("notifications-feed")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.eventType === "INSERT") setItems((prev) => [payload.new as Notification, ...prev]);
          if (payload.eventType === "UPDATE")
            setItems((prev) => prev.map((n) => (n.id === (payload.new as Notification).id ? (payload.new as Notification) : n)));
          if (payload.eventType === "DELETE")
            setItems((prev) => prev.filter((n) => n.id !== (payload.old as Notification).id));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const filtered = filter === "all" ? items : items.filter((n) => n.type === filter);
  const unreadCount = items.filter((n) => !n.read).length;

  const markRead = async (id: string, read = true) => {
    const { error } = await supabase.from("notifications").update({ read }).eq("id", id);
    if (error) toast.error("Action impossible");
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("notifications").delete().eq("id", id);
    if (error) toast.error("Suppression impossible");
  };

  const markAllRead = async () => {
    if (!user || unreadCount === 0) return;
    setBusy(true);
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", user.id)
      .eq("read", false);
    setBusy(false);
    if (error) toast.error("Action impossible");
    else toast.success("Tout est marqué comme lu");
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-12">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-border/60 bg-secondary/40 px-3 py-1 text-xs font-medium text-muted-foreground">
              <Bell className="h-3.5 w-3.5" /> Centre de notifications
            </div>
            <h1 className="font-display text-4xl font-bold tracking-tight">Notifications</h1>
            <p className="mt-2 text-muted-foreground">
              {unreadCount > 0 ? `${unreadCount} alerte${unreadCount > 1 ? "s" : ""} non lue${unreadCount > 1 ? "s" : ""}` : "Tout est à jour ✨"}
            </p>
          </div>
          <Button variant="outline" onClick={markAllRead} disabled={busy || unreadCount === 0}>
            <CheckCheck className="h-4 w-4" /> Tout marquer comme lu
          </Button>
        </div>

        <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <TabsList className="mb-6 flex h-auto w-full flex-wrap justify-start gap-1 bg-secondary/40 p-1">
            <TabsTrigger value="all">Tout ({items.length})</TabsTrigger>
            {(Object.keys(typeConfig) as NotificationType[]).map((t) => {
              const count = items.filter((n) => n.type === t).length;
              return (
                <TabsTrigger key={t} value={t}>
                  {typeConfig[t].label} ({count})
                </TabsTrigger>
              );
            })}
          </TabsList>

          <TabsContent value={filter} className="space-y-2">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/60 bg-card/40 p-16 text-center">
                <Bell className="mx-auto mb-4 h-10 w-10 text-muted-foreground/70" />
                <p className="font-medium">Aucune notification</p>
                <p className="mt-1 text-sm text-muted-foreground">Vos alertes apparaîtront ici en temps réel.</p>
              </div>
            ) : (
              filtered.map((n) => {
                const cfg = typeConfig[n.type];
                const Icon = cfg.icon;
                const body = (
                  <div
                    className={`group flex items-start gap-4 rounded-2xl border p-4 transition-all hover:shadow-elegant ${
                      n.read ? "border-border/40 bg-card/40" : "border-primary/30 bg-card shadow-glow/10"
                    }`}
                  >
                    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${cfg.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold">{n.title}</p>
                        {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />}
                        <Badge variant="secondary" className="ml-auto shrink-0 text-[10px]">
                          {cfg.label}
                        </Badge>
                      </div>
                      {n.message && (
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground sm:line-clamp-none">
                          {n.message}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-muted-foreground/70">
                          {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: fr })}
                        </p>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100"
                            onClick={(e) => {
                              e.preventDefault();
                              markRead(n.id, !n.read);
                            }}
                            title={n.read ? "Marquer non lu" : "Marquer lu"}
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100"
                            onClick={(e) => {
                              e.preventDefault();
                              remove(n.id);
                            }}
                            title="Supprimer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                          {n.link && (
                            <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-transform group-hover:translate-x-0.5">
                              <span className="hidden xs:inline">{cfg.cta}</span>
                              <span className="xs:hidden">Voir</span>
                              <ArrowRight className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
                return n.link ? (
                  <Link key={n.id} to={n.link} onClick={() => !n.read && markRead(n.id, true)} className="block">
                    {body}
                  </Link>
                ) : (
                  <div key={n.id}>{body}</div>
                );
              })
            )}
          </TabsContent>
        </Tabs>
      </main>
      <Footer />
    </div>
  );
};

export default Notifications;
