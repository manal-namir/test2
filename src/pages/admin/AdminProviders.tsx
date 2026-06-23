import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Trash2, Briefcase, CheckCircle2, Clock, EyeOff, Star } from "lucide-react";
import { toast } from "sonner";
import { StatCard, ChartCard, BarSeriesChart, groupByMonth } from "@/components/admin/AdminCharts";

export default function AdminProviders() {
  const [rows, setRows] = useState<any[]>([]);
  const [bookingMap, setBookingMap] = useState<Map<string, { count: number; revenue: number }>>(new Map());
  const [moduleMap, setModuleMap] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    const [provRes, bookRes, modRes] = await Promise.all([
      supabase
        .from("providers")
        .select("id,name,category,city,rating,reviews_count,price_from,status,hidden,created_at")
        .order("created_at", { ascending: false }),
      supabase.from("bookings").select("provider_id, status, total_price"),
      supabase.from("provider_active_modules").select("provider_id, enabled").eq("enabled", true),
    ]);
    const bMap = new Map<string, { count: number; revenue: number }>();
    (bookRes.data ?? []).forEach((b: any) => {
      const cur = bMap.get(b.provider_id) || { count: 0, revenue: 0 };
      cur.count++;
      if (b.status === "accepted" || b.status === "completed") cur.revenue += b.total_price || 0;
      bMap.set(b.provider_id, cur);
    });
    const mMap = new Map<string, number>();
    (modRes.data ?? []).forEach((m: any) => mMap.set(m.provider_id, (mMap.get(m.provider_id) || 0) + 1));
    setBookingMap(bMap);
    setModuleMap(mMap);
    setRows(provRes.data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async (id: string) => {
    if (!confirm("Supprimer ce prestataire ?")) return;
    const { error } = await supabase.from("providers").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Supprimé");
      load();
    }
  };

  const stats = useMemo(() => {
    const approved = rows.filter((r) => r.status === "approved").length;
    const pending = rows.filter((r) => r.status === "pending").length;
    const hidden = rows.filter((r) => r.hidden).length;
    const withReviews = rows.filter((r) => (r.reviews_count || 0) > 0);
    const avgRating = withReviews.length
      ? withReviews.reduce((s, r) => s + Number(r.rating || 0), 0) / withReviews.length
      : 0;
    return { total: rows.length, approved, pending, hidden, avgRating };
  }, [rows]);

  const categoryChart = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach((r) => m.set(r.category || "Autre", (m.get(r.category || "Autre") || 0) + 1));
    return Array.from(m.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, count]) => ({ name, count }));
  }, [rows]);

  const monthChart = useMemo(
    () => groupByMonth(rows, (r) => r.created_at, { created: () => 1 }),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name?.toLowerCase().includes(q) ||
        r.category?.toLowerCase().includes(q) ||
        r.city?.toLowerCase().includes(q),
    );
  }, [rows, search]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Prestataires</h2>
        <p className="text-sm text-muted-foreground">Statistiques et gestion des fiches.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total" value={stats.total} icon={Briefcase} accent="primary" />
        <StatCard label="Approuvés" value={stats.approved} icon={CheckCircle2} accent="success" />
        <StatCard label="En attente" value={stats.pending} icon={Clock} />
        <StatCard label="Cachés" value={stats.hidden} icon={EyeOff} />
        <StatCard label="Note moyenne" value={stats.avgRating.toFixed(2)} icon={Star} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Top catégories">
          <BarSeriesChart data={categoryChart} xKey="name" series={[{ key: "count", label: "Prestataires" }]} layout="vertical" />
        </ChartCard>
        <ChartCard title="Créations par mois" subtitle="12 derniers mois">
          <BarSeriesChart data={monthChart} xKey="month" series={[{ key: "created", label: "Nouveaux" }]} />
        </ChartCard>
      </div>

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Input
            placeholder="Rechercher (nom, catégorie, ville)…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-sm"
          />
          <span className="ml-auto text-sm text-muted-foreground">{filtered.length} résultat(s)</span>
        </div>
        {loading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Ville</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead className="text-right">Réservations</TableHead>
                  <TableHead className="text-right">CA (MAD)</TableHead>
                  <TableHead className="text-right">Modules</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.slice(0, 200).map((r) => {
                  const b = bookingMap.get(r.id) || { count: 0, revenue: 0 };
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.name}</TableCell>
                      <TableCell>{r.category}</TableCell>
                      <TableCell>{r.city}</TableCell>
                      <TableCell>
                        <Badge variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}>
                          {r.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {Number(r.rating || 0).toFixed(1)} <span className="text-xs text-muted-foreground">({r.reviews_count})</span>
                      </TableCell>
                      <TableCell className="text-right">{b.count}</TableCell>
                      <TableCell className="text-right">{(b.revenue / 100).toFixed(0)}</TableCell>
                      <TableCell className="text-right">{moduleMap.get(r.id) || 0}</TableCell>
                      <TableCell>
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
