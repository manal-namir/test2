import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Trash2, Check, X, Eye, EyeOff, Plus, Calendar, Ticket, CheckCircle2, Clock } from "lucide-react";
import { toast } from "sonner";
import { StatCard, ChartCard, BarSeriesChart, groupByMonth } from "@/components/admin/AdminCharts";

type Row = {
  id: string;
  name: string;
  city: string;
  venue: string;
  starts_at: string;
  price_from: number;
  status: "pending" | "approved" | "rejected";
  hidden: boolean;
  created_at: string;
};

export default function AdminEvents() {
  const [allRows, setAllRows] = useState<Row[]>([]);
  const [ticketMap, setTicketMap] = useState<Map<string, { count: number; revenue: number }>>(new Map());
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"pending" | "approved" | "rejected" | "all">("all");

  const load = async () => {
    setLoading(true);
    const [evRes, tkRes] = await Promise.all([
      supabase
        .from("party_events")
        .select("id,name,city,venue,starts_at,price_from,status,hidden,created_at")
        .order("starts_at", { ascending: false }),
      supabase.from("tickets").select("event_id, quantity, total_price, status").eq("status", "paid"),
    ]);
    const m = new Map<string, { count: number; revenue: number }>();
    (tkRes.data ?? []).forEach((t: any) => {
      const cur = m.get(t.event_id) || { count: 0, revenue: 0 };
      cur.count += t.quantity || 1;
      cur.revenue += t.total_price || 0;
      m.set(t.event_id, cur);
    });
    setTicketMap(m);
    setAllRows((evRes.data as Row[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const update = async (id: string, patch: Partial<Row>) => {
    const { error } = await supabase.from("party_events").update(patch).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Mis à jour");
      load();
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Supprimer cet événement ?")) return;
    const { error } = await supabase.from("party_events").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Supprimé");
      load();
    }
  };

  const stats = useMemo(() => {
    const now = Date.now();
    let upcoming = 0,
      ticketsSold = 0,
      revenue = 0;
    allRows.forEach((e) => {
      if (new Date(e.starts_at).getTime() > now && e.status === "approved") upcoming++;
      const t = ticketMap.get(e.id);
      if (t) {
        ticketsSold += t.count;
        revenue += t.revenue;
      }
    });
    return {
      total: allRows.length,
      approved: allRows.filter((e) => e.status === "approved").length,
      pending: allRows.filter((e) => e.status === "pending").length,
      upcoming,
      ticketsSold,
      revenue: revenue / 100,
    };
  }, [allRows, ticketMap]);

  const ticketsChart = useMemo(() => {
    // Need creation date from tickets, but we already grouped by event. Approximate: use event starts_at
    const flat: any[] = [];
    allRows.forEach((e) => {
      const t = ticketMap.get(e.id);
      if (t) flat.push({ starts_at: e.starts_at, count: t.count, revenue: t.revenue / 100 });
    });
    return groupByMonth(flat, (x) => x.starts_at, {
      tickets: (x: any) => x.count,
      revenue: (x: any) => x.revenue,
    });
  }, [allRows, ticketMap]);

  const topEvents = useMemo(() => {
    return [...allRows]
      .map((e) => ({ ...e, ...(ticketMap.get(e.id) || { count: 0, revenue: 0 }) }))
      .filter((e) => e.count > 0)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10)
      .map((e) => ({ name: e.name.length > 24 ? e.name.slice(0, 22) + "…" : e.name, revenue: e.revenue / 100 }));
  }, [allRows, ticketMap]);

  const rows = useMemo(() => (tab === "all" ? allRows : allRows.filter((r) => r.status === tab)), [allRows, tab]);

  const statusBadge = (s: Row["status"]) => {
    const variant = s === "approved" ? "default" : s === "rejected" ? "destructive" : "secondary";
    const label = s === "approved" ? "Validée" : s === "rejected" ? "Refusée" : "En attente";
    return <Badge variant={variant as any}>{label}</Badge>;
  };

  const eur = (n: number) =>
    n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Soirées</h2>
          <p className="text-sm text-muted-foreground">Modération, ventes et statistiques événements.</p>
        </div>
        <Button asChild>
          <Link to="/soirees/nouveau">
            <Plus className="mr-1 h-4 w-4" /> Créer une soirée
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total" value={stats.total} icon={Calendar} accent="primary" />
        <StatCard label="Approuvées" value={stats.approved} icon={CheckCircle2} accent="success" />
        <StatCard label="En attente" value={stats.pending} icon={Clock} />
        <StatCard label="À venir" value={stats.upcoming} icon={Calendar} />
        <StatCard label="Tickets vendus" value={stats.ticketsSold} hint={eur(stats.revenue)} icon={Ticket} accent="success" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Tickets & revenus par mois" subtitle="Basé sur date d'événement">
          <BarSeriesChart
            data={ticketsChart}
            xKey="month"
            series={[
              { key: "tickets", label: "Tickets" },
              { key: "revenue", label: "Revenus (MAD)" },
            ]}
          />
        </ChartCard>
        <ChartCard title="Top 10 soirées (revenus MAD)">
          <BarSeriesChart data={topEvents} xKey="name" series={[{ key: "revenue", label: "Revenus" }]} layout="vertical" />
        </ChartCard>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList>
          <TabsTrigger value="all">Toutes</TabsTrigger>
          <TabsTrigger value="pending">En attente</TabsTrigger>
          <TabsTrigger value="approved">Validées</TabsTrigger>
          <TabsTrigger value="rejected">Refusées</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card>
        {loading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <p className="p-6 text-center text-muted-foreground">Aucune soirée.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Lieu</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Prix</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Tickets</TableHead>
                  <TableHead className="text-right">CA (MAD)</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const t = ticketMap.get(r.id) || { count: 0, revenue: 0 };
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">
                        <Link to={`/soirees/${r.id}`} className="hover:underline">
                          {r.name}
                        </Link>
                        {r.hidden && (
                          <Badge variant="outline" className="ml-2 text-xs">
                            caché
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {r.venue}, {r.city}
                      </TableCell>
                      <TableCell>{new Date(r.starts_at).toLocaleString("fr-FR")}</TableCell>
                      <TableCell>{(r.price_from / 100).toFixed(0)} MAD</TableCell>
                      <TableCell>{statusBadge(r.status)}</TableCell>
                      <TableCell className="text-right">{t.count}</TableCell>
                      <TableCell className="text-right">{(t.revenue / 100).toFixed(0)}</TableCell>
                      <TableCell className="flex flex-wrap gap-1">
                        {r.status !== "approved" && (
                          <Button size="sm" onClick={() => update(r.id, { status: "approved", hidden: false })}>
                            <Check className="h-3 w-3" />
                          </Button>
                        )}
                        {r.status !== "rejected" && (
                          <Button size="sm" variant="destructive" onClick={() => update(r.id, { status: "rejected" })}>
                            <X className="h-3 w-3" />
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => update(r.id, { hidden: !r.hidden })}>
                          {r.hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => remove(r.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
