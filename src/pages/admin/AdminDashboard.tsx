import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Users, Calendar, Briefcase, CreditCard, TrendingUp, AlertCircle, Star, Ticket } from "lucide-react";
import {
  StatCard,
  ChartCard,
  LineSeriesChart,
  BarSeriesChart,
  AreaSeriesChart,
  DonutChart,
  groupByMonth,
} from "@/components/admin/AdminCharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const [profiles, providers, events, bookings, tickets, reports] = await Promise.all([
        supabase.from("profiles").select("user_id, created_at"),
        supabase.from("providers").select("id, name, category, status, hidden, rating, reviews_count, created_at"),
        supabase.from("party_events").select("id, name, status, hidden, starts_at, created_at"),
        supabase.from("bookings").select("id, status, total_price, currency, created_at, provider_id"),
        supabase.from("tickets").select("id, status, total_price, quantity, currency, created_at, event_id"),
        supabase.from("reports").select("id, status"),
      ]);

      const paidTickets = (tickets.data ?? []).filter((t: any) => t.status === "paid");
      const acceptedBookings = (bookings.data ?? []).filter(
        (b: any) => b.status === "accepted" || b.status === "completed",
      );
      const ticketsRevenue = paidTickets.reduce((s: number, t: any) => s + (t.total_price || 0), 0);
      const bookingsRevenue = acceptedBookings.reduce((s: number, b: any) => s + (b.total_price || 0), 0);

      const ticketsByEvent = new Map<string, { count: number; revenue: number }>();
      paidTickets.forEach((t: any) => {
        const cur = ticketsByEvent.get(t.event_id) || { count: 0, revenue: 0 };
        cur.count += t.quantity || 1;
        cur.revenue += t.total_price || 0;
        ticketsByEvent.set(t.event_id, cur);
      });
      const topEvents = (events.data ?? [])
        .map((e: any) => ({ ...e, ...(ticketsByEvent.get(e.id) || { count: 0, revenue: 0 }) }))
        .filter((e: any) => e.count > 0)
        .sort((a: any, b: any) => b.revenue - a.revenue)
        .slice(0, 5);

      const topProviders = [...(providers.data ?? [])]
        .filter((p: any) => p.status === "approved" && (p.reviews_count || 0) > 0)
        .sort((a: any, b: any) => (b.rating || 0) * (b.reviews_count || 0) - (a.rating || 0) * (a.reviews_count || 0))
        .slice(0, 5);

      const catMap = new Map<string, number>();
      (providers.data ?? []).forEach((p: any) => {
        const k = p.category || "Autre";
        catMap.set(k, (catMap.get(k) || 0) + 1);
      });
      const categoryData = Array.from(catMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([name, value]) => ({ name, value }));

      const signups = groupByMonth(profiles.data ?? [], (p: any) => p.created_at, {
        signups: () => 1,
      });
      const activity = groupByMonth(
        [
          ...(bookings.data ?? []).map((b: any) => ({ ...b, _type: "b" })),
          ...(tickets.data ?? []).map((t: any) => ({ ...t, _type: "t" })),
        ],
        (x: any) => x.created_at,
        {
          bookings: (x: any) => (x._type === "b" ? 1 : 0),
          tickets: (x: any) => (x._type === "t" ? x.quantity || 1 : 0),
        },
      );
      const revenue = groupByMonth(
        [
          ...acceptedBookings.map((b: any) => ({ ...b, _type: "b" })),
          ...paidTickets.map((t: any) => ({ ...t, _type: "t" })),
        ],
        (x: any) => x.created_at,
        {
          bookings: (x: any) => (x._type === "b" ? (x.total_price || 0) / 100 : 0),
          tickets: (x: any) => (x._type === "t" ? (x.total_price || 0) / 100 : 0),
        },
      );

      setData({
        counts: {
          users: profiles.data?.length ?? 0,
          providers: providers.data?.length ?? 0,
          providersApproved: (providers.data ?? []).filter((p: any) => p.status === "approved").length,
          providersPending: (providers.data ?? []).filter((p: any) => p.status === "pending").length,
          events: events.data?.length ?? 0,
          eventsApproved: (events.data ?? []).filter((e: any) => e.status === "approved").length,
          eventsPending: (events.data ?? []).filter((e: any) => e.status === "pending").length,
          bookings: bookings.data?.length ?? 0,
          bookingsAccepted: acceptedBookings.length,
          ticketsSold: paidTickets.reduce((s: number, t: any) => s + (t.quantity || 1), 0),
          reportsOpen: (reports.data ?? []).filter((r: any) => r.status === "open").length,
        },
        revenueTotal: (bookingsRevenue + ticketsRevenue) / 100,
        ticketsRevenue: ticketsRevenue / 100,
        bookingsRevenue: bookingsRevenue / 100,
        signups,
        activity,
        revenue,
        categoryData,
        topEvents,
        topProviders,
      });
      setLoading(false);
    })();
  }, []);

  if (loading || !data) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const { counts } = data;
  const fmt = (n: number) => n.toLocaleString("fr-FR");
  const eur = (n: number) =>
    n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Vue d'ensemble</h2>
        <p className="text-sm text-muted-foreground">Statistiques sur tout l'historique de la plateforme.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Utilisateurs" value={fmt(counts.users)} icon={Users} accent="primary" />
        <StatCard
          label="Prestataires"
          value={fmt(counts.providers)}
          hint={`${counts.providersApproved} approuvés · ${counts.providersPending} en attente`}
          icon={Briefcase}
        />
        <StatCard
          label="Soirées"
          value={fmt(counts.events)}
          hint={`${counts.eventsApproved} approuvées · ${counts.eventsPending} en attente`}
          icon={Calendar}
        />
        <StatCard
          label="Revenus totaux"
          value={eur(data.revenueTotal)}
          hint={`Bookings ${eur(data.bookingsRevenue)} · Tickets ${eur(data.ticketsRevenue)}`}
          icon={TrendingUp}
          accent="success"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Réservations" value={fmt(counts.bookings)} hint={`${counts.bookingsAccepted} acceptées`} icon={CreditCard} />
        <StatCard label="Tickets vendus" value={fmt(counts.ticketsSold)} icon={Ticket} />
        <StatCard
          label="Signalements ouverts"
          value={fmt(counts.reportsOpen)}
          icon={AlertCircle}
          accent={counts.reportsOpen > 0 ? "destructive" : "default"}
        />
        <StatCard
          label="Note moyenne plateforme"
          value={
            data.topProviders.length
              ? (
                  data.topProviders.reduce((s: number, p: any) => s + (p.rating || 0), 0) /
                  data.topProviders.length
                ).toFixed(2)
              : "—"
          }
          hint="Top 5 prestataires"
          icon={Star}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Inscriptions par mois" subtitle="12 derniers mois">
          <LineSeriesChart data={data.signups} xKey="month" series={[{ key: "signups", label: "Nouveaux utilisateurs" }]} />
        </ChartCard>
        <ChartCard title="Activité par mois" subtitle="Réservations & tickets">
          <BarSeriesChart
            data={data.activity}
            xKey="month"
            series={[
              { key: "bookings", label: "Réservations" },
              { key: "tickets", label: "Tickets" },
            ]}
          />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartCard title="Revenus par mois" subtitle="Cumul bookings + tickets (MAD)">
            <AreaSeriesChart
              data={data.revenue}
              xKey="month"
              stacked
              series={[
                { key: "bookings", label: "Bookings" },
                { key: "tickets", label: "Tickets" },
              ]}
            />
          </ChartCard>
        </div>
        <ChartCard title="Prestataires par catégorie">
          <DonutChart data={data.categoryData} />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top 5 prestataires</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.topProviders.length === 0 && (
              <p className="text-sm text-muted-foreground">Aucun prestataire noté.</p>
            )}
            {data.topProviders.map((p: any, i: number) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-md border p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-medium">{p.name}</div>
                    <div className="text-xs text-muted-foreground">{p.category}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-sm">
                  <Star className="h-3.5 w-3.5 fill-current text-amber-500" />
                  <span className="font-semibold">{Number(p.rating || 0).toFixed(1)}</span>
                  <span className="text-xs text-muted-foreground">({p.reviews_count})</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top 5 soirées (revenus)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.topEvents.length === 0 && <p className="text-sm text-muted-foreground">Aucun ticket vendu.</p>}
            {data.topEvents.map((e: any, i: number) => (
              <div key={e.id} className="flex items-center justify-between gap-2 rounded-md border p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-medium">{e.name}</div>
                    <Badge variant="secondary" className="mt-0.5 text-xs">
                      {e.count} tickets
                    </Badge>
                  </div>
                </div>
                <div className="text-sm font-semibold">{eur(e.revenue / 100)}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
