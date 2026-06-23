import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Star,
  TrendingUp,
  Wallet,
  XCircle,
  MessageSquare,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
const formatMoney = (amount: number, currency: string) => {
  try {
    return new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${Math.round(amount)} ${currency}`;
  }
};

type Booking = {
  id: string;
  status: string;
  total_price: number;
  currency: string;
  event_date: string;
  created_at: string;
};

const tooltipStyle = {
  backgroundColor: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "0.5rem",
  color: "hsl(var(--popover-foreground))",
  fontSize: "12px",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "hsl(var(--muted-foreground))",
  accepted: "hsl(var(--primary))",
  completed: "hsl(142 71% 45%)",
  declined: "hsl(var(--destructive))",
  cancelled: "hsl(var(--destructive) / 0.6)",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "En attente",
  accepted: "Acceptées",
  completed: "Terminées",
  declined: "Refusées",
  cancelled: "Annulées",
};

export const ProviderStatsDashboard = ({ providerId }: { providerId: string }) => {
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [rating, setRating] = useState(0);
  const [reviewsCount, setReviewsCount] = useState(0);
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  const [currency, setCurrency] = useState("EUR");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const [bRes, pRes, convRes] = await Promise.all([
        supabase
          .from("bookings")
          .select("id,status,total_price,currency,event_date,created_at")
          .eq("provider_id", providerId)
          .order("created_at", { ascending: false }),
        supabase
          .from("providers")
          .select("rating,reviews_count,currency")
          .eq("id", providerId)
          .maybeSingle(),
        supabase.from("conversations").select("id").eq("provider_id", providerId),
      ]);

      if (!active) return;
      const bs = (bRes.data ?? []) as Booking[];
      setBookings(bs);
      setRating(Number(pRes.data?.rating ?? 0));
      setReviewsCount(pRes.data?.reviews_count ?? 0);
      setCurrency(pRes.data?.currency ?? "EUR");

      const convIds = (convRes.data ?? []).map((c: any) => c.id);
      if (convIds.length) {
        const { count } = await supabase
          .from("chat_messages")
          .select("id", { count: "exact", head: true })
          .in("conversation_id", convIds)
          .eq("read", false)
          .neq("sender_id", (await supabase.auth.getUser()).data.user?.id ?? "");
        if (active) setUnreadMsgs(count ?? 0);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [providerId]);

  const stats = useMemo(() => {
    const counters: Record<string, number> = {
      pending: 0,
      accepted: 0,
      completed: 0,
      declined: 0,
      cancelled: 0,
    };
    let revenue = 0;
    let upcoming = 0;
    const today = new Date().toISOString().slice(0, 10);
    for (const b of bookings) {
      counters[b.status] = (counters[b.status] ?? 0) + 1;
      if (b.status === "accepted" || b.status === "completed") revenue += b.total_price ?? 0;
      if ((b.status === "accepted" || b.status === "pending") && b.event_date >= today) upcoming += 1;
    }
    const total = bookings.length;
    const conversion = total ? Math.round(((counters.accepted + counters.completed) / total) * 100) : 0;
    return { counters, revenue, upcoming, total, conversion };
  }, [bookings]);

  const monthly = useMemo(() => {
    const map = new Map<string, { month: string; bookings: number; revenue: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      map.set(key, {
        month: d.toLocaleDateString("fr-FR", { month: "short" }),
        bookings: 0,
        revenue: 0,
      });
    }
    for (const b of bookings) {
      const key = b.created_at.slice(0, 7);
      const row = map.get(key);
      if (row) {
        row.bookings += 1;
        if (b.status === "accepted" || b.status === "completed") row.revenue += b.total_price ?? 0;
      }
    }
    return Array.from(map.values());
  }, [bookings]);

  const pieData = useMemo(
    () =>
      Object.entries(stats.counters)
        .filter(([, v]) => v > 0)
        .map(([k, v]) => ({ name: STATUS_LABEL[k], value: v, key: k })),
    [stats.counters],
  );

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-lg" />
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: "Revenus confirmés",
      value: formatMoney(stats.revenue, currency),
      icon: Wallet,
      hint: `${stats.counters.accepted + stats.counters.completed} prestations`,
    },
    {
      label: "Réservations totales",
      value: stats.total,
      icon: CalendarDays,
      hint: `${stats.upcoming} à venir`,
    },
    {
      label: "Taux d'acceptation",
      value: `${stats.conversion}%`,
      icon: TrendingUp,
      hint: `${stats.counters.pending} en attente`,
    },
    {
      label: "Note moyenne",
      value: rating ? rating.toFixed(1) : "—",
      icon: Star,
      hint: `${reviewsCount} avis`,
    },
  ];

  const miniCards = [
    { label: "En attente", value: stats.counters.pending, icon: Clock },
    { label: "Acceptées", value: stats.counters.accepted, icon: CheckCircle2 },
    { label: "Refusées", value: stats.counters.declined + stats.counters.cancelled, icon: XCircle },
    { label: "Messages non lus", value: unreadMsgs, icon: MessageSquare },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">{c.label}</p>
                  <p className="mt-2 text-2xl font-semibold">{c.value}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{c.hint}</p>
                </div>
                <div className="rounded-md bg-primary/10 p-2 text-primary">
                  <c.icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {miniCards.map((c) => (
          <Card key={c.label} className="bg-muted/30">
            <CardContent className="flex items-center gap-3 p-4">
              <c.icon className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">{c.label}</p>
                <p className="text-lg font-semibold">{c.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Activité des 6 derniers mois</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="bookings" name="Réservations" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="revenue" name="Revenus" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Répartition des statuts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              {pieData.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} paddingAngle={2}>
                      {pieData.map((d) => (
                        <Cell key={d.key} fill={STATUS_COLORS[d.key]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  Aucune réservation pour le moment
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
