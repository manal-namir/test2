import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  CalendarDays,
  Clock,
  Euro,
  Inbox,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Send,
  Users,
  CheckCircle2,
  XCircle,
  Ban,
  Hourglass,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/contexts/CurrencyContext";
import { formatPrice as fmtPrice } from "@/lib/currency";
import type { Database } from "@/integrations/supabase/types";

type BookingStatus = Database["public"]["Enums"]["booking_status"];

type BookingRow = {
  id: string;
  status: BookingStatus;
  event_date: string;
  start_time: string | null;
  duration_minutes: number;
  service_name: string | null;
  total_price: number;
  currency: string;
  guest_count: number | null;
  message: string | null;
  client_id: string;
  client_name: string | null;
  client_email: string | null;
  client_phone: string | null;
  provider_id: string;
  created_at: string;
  provider?: { name: string; image_url: string | null; city: string } | null;
};

const STATUS_META: Record<
  BookingStatus,
  { label: string; icon: typeof Hourglass; className: string }
> = {
  pending: {
    label: "En attente",
    icon: Hourglass,
    className: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30",
  },
  accepted: {
    label: "Acceptée",
    icon: CheckCircle2,
    className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  },
  declined: {
    label: "Refusée",
    icon: XCircle,
    className: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30",
  },
  cancelled: {
    label: "Annulée",
    icon: Ban,
    className: "bg-muted text-muted-foreground border-border",
  },
  completed: {
    label: "Terminée",
    icon: Sparkles,
    className: "bg-primary/10 text-primary border-primary/30",
  },
};

const StatusBadge = ({ status }: { status: BookingStatus }) => {
  const meta = STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
        meta.className,
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {meta.label}
    </span>
  );
};

const formatSlot = (b: BookingRow) => {
  const d = format(new Date(b.event_date), "EEE d MMM yyyy", { locale: fr });
  return b.start_time ? `${d} · ${b.start_time.slice(0, 5)}` : d;
};

interface Props {
  isProvider: boolean;
}

export const BookingsManager = ({ isProvider }: Props) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loadingClient, setLoadingClient] = useState(true);
  const [loadingProvider, setLoadingProvider] = useState(isProvider);
  const [updating, setUpdating] = useState<string | null>(null);
  const [clientBookings, setClientBookings] = useState<BookingRow[]>([]);
  const [providerBookings, setProviderBookings] = useState<BookingRow[]>([]);

  const loadClient = async (uid: string) => {
    setLoadingClient(true);
    const { data } = await supabase
      .from("bookings")
      .select(
        "id,status,event_date,start_time,duration_minutes,service_name,total_price,currency,guest_count,message,client_id,client_name,client_email,client_phone,provider_id,created_at,provider:providers(name,image_url,city)",
      )
      .eq("client_id", uid)
      .order("event_date", { ascending: false });
    setClientBookings((data ?? []) as unknown as BookingRow[]);
    setLoadingClient(false);
  };

  const loadProvider = async (uid: string) => {
    setLoadingProvider(true);
    const { data: providers } = await supabase
      .from("providers")
      .select("id")
      .eq("owner_id", uid);
    const ids = (providers ?? []).map((p) => p.id);
    if (!ids.length) {
      setProviderBookings([]);
      setLoadingProvider(false);
      return;
    }
    const { data } = await supabase
      .from("bookings")
      .select(
        "id,status,event_date,start_time,duration_minutes,service_name,total_price,currency,guest_count,message,client_id,client_name,client_email,client_phone,provider_id,created_at,provider:providers(name,image_url,city)",
      )
      .in("provider_id", ids)
      .order("event_date", { ascending: false });
    setProviderBookings((data ?? []) as unknown as BookingRow[]);
    setLoadingProvider(false);
  };

  useEffect(() => {
    if (!user) return;
    loadClient(user.id);
    if (isProvider) loadProvider(user.id);

    // Realtime updates
    const channel = supabase
      .channel(`bookings-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        () => {
          loadClient(user.id);
          if (isProvider) loadProvider(user.id);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isProvider]);

  const updateStatus = async (id: string, status: BookingStatus) => {
    setUpdating(id);
    const { error } = await supabase
      .from("bookings")
      .update({ status })
      .eq("id", id);
    setUpdating(null);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Statut mis à jour", description: STATUS_META[status].label });
  };

  const cancelOwn = async (id: string) => {
    setUpdating(id);
    const { error } = await supabase
      .from("bookings")
      .update({ status: "cancelled" as BookingStatus })
      .eq("id", id);
    setUpdating(null);
    if (error) {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Réservation annulée" });
  };

  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="font-display text-2xl flex items-center gap-2">
          <Inbox className="h-5 w-5 text-primary" />
          Mes réservations
        </CardTitle>
        <CardDescription>
          Suivez en temps réel le statut de vos demandes
          {isProvider && " et gérez celles que vous recevez"}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue={isProvider ? "received" : "sent"}>
          <TabsList className={cn("grid w-full", isProvider ? "grid-cols-2" : "grid-cols-1")}>
            <TabsTrigger value="sent" className="gap-2">
              <Send className="h-4 w-4" />
              Mes demandes
              {clientBookings.length > 0 && (
                <Badge variant="secondary" className="ml-1">{clientBookings.length}</Badge>
              )}
            </TabsTrigger>
            {isProvider && (
              <TabsTrigger value="received" className="gap-2">
                <Inbox className="h-4 w-4" />
                Reçues
                {providerBookings.length > 0 && (
                  <Badge variant="secondary" className="ml-1">{providerBookings.length}</Badge>
                )}
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="sent" className="mt-5 space-y-3">
            {loadingClient ? (
              <Skeleton className="h-32 rounded-xl" />
            ) : clientBookings.length === 0 ? (
              <EmptyState
                title="Aucune demande envoyée"
                description="Réservez un prestataire depuis la marketplace pour suivre votre demande ici."
              />
            ) : (
              clientBookings.map((b) => (
                <BookingCard
                  key={b.id}
                  booking={b}
                  perspective="client"
                  updating={updating === b.id}
                  onCancel={() => cancelOwn(b.id)}
                />
              ))
            )}
          </TabsContent>

          {isProvider && (
            <TabsContent value="received" className="mt-5 space-y-3">
              {loadingProvider ? (
                <Skeleton className="h-32 rounded-xl" />
              ) : providerBookings.length === 0 ? (
                <EmptyState
                  title="Aucune demande reçue"
                  description="Les demandes des clients apparaîtront ici dès qu'ils réserveront vos services."
                />
              ) : (
                providerBookings.map((b) => (
                  <BookingCard
                    key={b.id}
                    booking={b}
                    perspective="provider"
                    updating={updating === b.id}
                    onAccept={() => updateStatus(b.id, "accepted")}
                    onDecline={() => updateStatus(b.id, "declined")}
                    onComplete={() => updateStatus(b.id, "completed")}
                  />
                ))
              )}
            </TabsContent>
          )}
        </Tabs>
      </CardContent>
    </Card>
  );
};

const EmptyState = ({ title, description }: { title: string; description: string }) => (
  <div className="rounded-xl border border-dashed border-border/60 bg-muted/20 p-8 text-center">
    <Inbox className="mx-auto h-8 w-8 text-muted-foreground/60" />
    <p className="mt-3 font-semibold">{title}</p>
    <p className="mt-1 text-sm text-muted-foreground">{description}</p>
  </div>
);

interface CardProps {
  booking: BookingRow;
  perspective: "client" | "provider";
  updating: boolean;
  onAccept?: () => void;
  onDecline?: () => void;
  onComplete?: () => void;
  onCancel?: () => void;
}

const BookingCard = ({
  booking,
  perspective,
  updating,
  onAccept,
  onDecline,
  onComplete,
  onCancel,
}: CardProps) => {
  const { currency } = useCurrency();
  const isPast = useMemo(() => new Date(booking.event_date) < new Date(new Date().toDateString()), [booking.event_date]);
  const canClientCancel = perspective === "client" && (booking.status === "pending" || booking.status === "accepted");
  const showProviderActions = perspective === "provider" && booking.status === "pending";
  const canMarkComplete = perspective === "provider" && booking.status === "accepted" && isPast;

  return (
    <div className="rounded-xl border border-border/60 bg-card p-4 transition-colors hover:border-border">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-lg font-semibold">
              {perspective === "client"
                ? booking.provider?.name ?? "Prestataire"
                : booking.client_name || "Client"}
            </h3>
            <StatusBadge status={booking.status} />
          </div>
          {booking.service_name && (
            <p className="mt-0.5 text-sm text-muted-foreground">{booking.service_name}</p>
          )}
        </div>
        <div className="text-right">
          <p className="font-display text-xl font-bold tabular-nums">
            {fmtPrice(booking.total_price, currency)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Reçue le {format(new Date(booking.created_at), "dd/MM/yy")}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4" />
          {formatSlot(booking)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4" />
          {booking.duration_minutes} min
        </span>
        {booking.guest_count != null && (
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-4 w-4" />
            {booking.guest_count} invités
          </span>
        )}
      </div>

      {booking.message && (
        <div className="mt-3 flex gap-2 rounded-lg bg-muted/40 p-3 text-sm">
          <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="text-muted-foreground">{booking.message}</p>
        </div>
      )}

      {perspective === "provider" && (booking.client_email || booking.client_phone) && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {booking.client_email && (
            <a href={`mailto:${booking.client_email}`} className="inline-flex items-center gap-1.5 hover:text-foreground">
              <Mail className="h-3.5 w-3.5" /> {booking.client_email}
            </a>
          )}
          {booking.client_phone && (
            <a href={`tel:${booking.client_phone}`} className="inline-flex items-center gap-1.5 hover:text-foreground">
              <Phone className="h-3.5 w-3.5" /> {booking.client_phone}
            </a>
          )}
        </div>
      )}

      {(showProviderActions || canMarkComplete || canClientCancel) && (
        <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-border/60 pt-3">
          {showProviderActions && (
            <>
              <Button size="sm" variant="outline" onClick={onDecline} disabled={updating}>
                <XCircle className="h-4 w-4" /> Refuser
              </Button>
              <Button size="sm" variant="hero" onClick={onAccept} disabled={updating}>
                {updating ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Accepter
              </Button>
            </>
          )}
          {canMarkComplete && (
            <Button size="sm" variant="secondary" onClick={onComplete} disabled={updating}>
              <Sparkles className="h-4 w-4" /> Marquer terminée
            </Button>
          )}
          {canClientCancel && (
            <Button size="sm" variant="outline" onClick={onCancel} disabled={updating}>
              <Ban className="h-4 w-4" /> Annuler
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
