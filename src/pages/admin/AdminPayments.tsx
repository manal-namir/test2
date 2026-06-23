import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, TrendingUp, Ticket, CreditCard, Receipt } from "lucide-react";
import { toast } from "sonner";
import { StatCard, ChartCard, AreaSeriesChart, BarSeriesChart, groupByMonth } from "@/components/admin/AdminCharts";

export default function AdminPayments() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [eventNames, setEventNames] = useState<Map<string, string>>(new Map());
  const [providerNames, setProviderNames] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    const [tk, bk, ev, pv] = await Promise.all([
      supabase
        .from("tickets")
        .select("id,ticket_code,status,quantity,total_price,currency,buyer_name,buyer_email,created_at,event_id"),
      supabase
        .from("bookings")
        .select("id, status, total_price, currency, created_at, provider_id, client_name, service_name"),
      supabase.from("party_events").select("id, name"),
      supabase.from("providers").select("id, name"),
    ]);
    setTickets(tk.data ?? []);
    setBookings(bk.data ?? []);
    setEventNames(new Map((ev.data ?? []).map((e: any) => [e.id, e.name])));
    setProviderNames(new Map((pv.data ?? []).map((p: any) => [p.id, p.name])));
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const cancel = async (id: string) => {
    if (!confirm("Annuler ce billet ?")) return;
    const { error } = await supabase.from("tickets").update({ status: "cancelled" }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Billet annulé");
      load();
    }
  };

  const stats = useMemo(() => {
    const paidTickets = tickets.filter((t) => t.status === "paid");
    const acceptedBookings = bookings.filter((b) => b.status === "accepted" || b.status === "completed");
    const ticketsRevenue = paidTickets.reduce((s, t) => s + (t.total_price || 0), 0);
    const bookingsRevenue = acceptedBookings.reduce((s, b) => s + (b.total_price || 0), 0);
    const total = ticketsRevenue + bookingsRevenue;
    const avgTicket = paidTickets.length ? ticketsRevenue / paidTickets.length : 0;
    return {
      total: total / 100,
      ticketsRevenue: ticketsRevenue / 100,
      bookingsRevenue: bookingsRevenue / 100,
      paidTicketsCount: paidTickets.length,
      acceptedBookingsCount: acceptedBookings.length,
      avgTicket: avgTicket / 100,
    };
  }, [tickets, bookings]);

  const revenueChart = useMemo(() => {
    const all = [
      ...tickets.filter((t) => t.status === "paid").map((t) => ({ ...t, _type: "t" })),
      ...bookings
        .filter((b) => b.status === "accepted" || b.status === "completed")
        .map((b) => ({ ...b, _type: "b" })),
    ];
    return groupByMonth(all, (x: any) => x.created_at, {
      tickets: (x: any) => (x._type === "t" ? (x.total_price || 0) / 100 : 0),
      bookings: (x: any) => (x._type === "b" ? (x.total_price || 0) / 100 : 0),
    });
  }, [tickets, bookings]);

  const topProviders = useMemo(() => {
    const m = new Map<string, number>();
    bookings
      .filter((b) => b.status === "accepted" || b.status === "completed")
      .forEach((b) => m.set(b.provider_id, (m.get(b.provider_id) || 0) + (b.total_price || 0)));
    return Array.from(m.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([id, v]) => ({
        name: (providerNames.get(id) || id.slice(0, 8)).slice(0, 22),
        revenue: v / 100,
      }));
  }, [bookings, providerNames]);

  const topEvents = useMemo(() => {
    const m = new Map<string, number>();
    tickets
      .filter((t) => t.status === "paid")
      .forEach((t) => m.set(t.event_id, (m.get(t.event_id) || 0) + (t.total_price || 0)));
    return Array.from(m.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([id, v]) => ({
        name: (eventNames.get(id) || id.slice(0, 8)).slice(0, 22),
        revenue: v / 100,
      }));
  }, [tickets, eventNames]);

  const filteredTickets = useMemo(() => {
    const q = search.toLowerCase().trim();
    return tickets
      .filter((t) => statusFilter === "all" || t.status === statusFilter)
      .filter(
        (t) =>
          !q ||
          t.ticket_code?.toLowerCase().includes(q) ||
          t.buyer_email?.toLowerCase().includes(q) ||
          t.buyer_name?.toLowerCase().includes(q),
      )
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 200);
  }, [tickets, statusFilter, search]);

  const variant = (s: string): any =>
    s === "paid" ? "default" : s === "cancelled" ? "destructive" : s === "used" ? "secondary" : "outline";

  const eur = (n: number) =>
    n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

  if (loading)
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Paiements & revenus</h2>
        <p className="text-sm text-muted-foreground">Chiffre d'affaires global, par canal et top performers.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="CA total" value={eur(stats.total)} icon={TrendingUp} accent="success" />
        <StatCard label="CA tickets" value={eur(stats.ticketsRevenue)} hint={`${stats.paidTicketsCount} ventes`} icon={Ticket} />
        <StatCard
          label="CA réservations"
          value={eur(stats.bookingsRevenue)}
          hint={`${stats.acceptedBookingsCount} acceptées`}
          icon={CreditCard}
        />
        <StatCard label="Ticket moyen" value={eur(stats.avgTicket)} icon={Receipt} />
      </div>

      <ChartCard title="Revenus par mois" subtitle="Bookings + tickets cumulés (MAD)">
        <AreaSeriesChart
          data={revenueChart}
          xKey="month"
          stacked
          series={[
            { key: "tickets", label: "Tickets" },
            { key: "bookings", label: "Réservations" },
          ]}
        />
      </ChartCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Top 10 prestataires (CA MAD)">
          {topProviders.length ? (
            <BarSeriesChart data={topProviders} xKey="name" series={[{ key: "revenue", label: "CA" }]} layout="vertical" />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Aucune donnée</div>
          )}
        </ChartCard>
        <ChartCard title="Top 10 soirées (CA MAD)">
          {topEvents.length ? (
            <BarSeriesChart data={topEvents} xKey="name" series={[{ key: "revenue", label: "CA" }]} layout="vertical" />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Aucune donnée</div>
          )}
        </ChartCard>
      </div>

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold">Transactions tickets</h3>
          <div className="ml-auto flex items-center gap-2">
            <Input
              placeholder="Code, email, nom…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-56"
            />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous statuts</SelectItem>
                <SelectItem value="paid">Payés</SelectItem>
                <SelectItem value="pending">En attente</SelectItem>
                <SelectItem value="cancelled">Annulés</SelectItem>
                <SelectItem value="used">Utilisés</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Soirée</TableHead>
                <TableHead>Acheteur</TableHead>
                <TableHead className="text-right">Qté</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Date</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTickets.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.ticket_code}</TableCell>
                  <TableCell className="max-w-[200px] truncate">{eventNames.get(r.event_id) || "—"}</TableCell>
                  <TableCell>
                    {r.buyer_name ?? "—"}
                    <div className="text-xs text-muted-foreground">{r.buyer_email}</div>
                  </TableCell>
                  <TableCell className="text-right">{r.quantity}</TableCell>
                  <TableCell className="text-right">{(r.total_price / 100).toFixed(2)} MAD</TableCell>
                  <TableCell>
                    <Badge variant={variant(r.status)}>{r.status}</Badge>
                  </TableCell>
                  <TableCell>{new Date(r.created_at).toLocaleDateString("fr-FR")}</TableCell>
                  <TableCell>
                    {r.status !== "cancelled" && (
                      <Button size="sm" variant="outline" onClick={() => cancel(r.id)}>
                        Annuler
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
