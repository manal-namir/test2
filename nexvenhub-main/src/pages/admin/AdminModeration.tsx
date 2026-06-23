import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Loader2, Eye, EyeOff, Check, X, ShieldAlert, ShieldCheck, Clock, Flag } from "lucide-react";
import { toast } from "sonner";
import { StatCard, ChartCard, DonutChart, BarSeriesChart, groupByMonth } from "@/components/admin/AdminCharts";

export default function AdminModeration() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Modération</h2>
        <p className="text-sm text-muted-foreground">Signalements, prestataires à valider et contenus masqués.</p>
      </div>
      <ReportsOverview />
      <Tabs defaultValue="reports">
        <TabsList>
          <TabsTrigger value="reports">Signalements</TabsTrigger>
          <TabsTrigger value="providers">Prestataires</TabsTrigger>
          <TabsTrigger value="content">Contenus cachés</TabsTrigger>
        </TabsList>
        <TabsContent value="reports" className="mt-4">
          <ReportsQueue />
        </TabsContent>
        <TabsContent value="providers" className="mt-4">
          <ProviderQueue />
        </TabsContent>
        <TabsContent value="content" className="mt-4">
          <HiddenContent />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ReportsOverview() {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("reports").select("*");
      setReports(data ?? []);
      setLoading(false);
    })();
  }, []);

  const stats = useMemo(() => {
    const open = reports.filter((r) => r.status === "open").length;
    const resolved = reports.filter((r) => r.status === "reviewed" || r.status === "actioned" || r.status === "dismissed").length;
    const resolvedWithTime = reports.filter((r) => r.resolved_at);
    const avgTime = resolvedWithTime.length
      ? resolvedWithTime.reduce(
          (s, r) => s + (new Date(r.resolved_at).getTime() - new Date(r.created_at).getTime()),
          0,
        ) / resolvedWithTime.length
      : 0;
    const hours = Math.round(avgTime / 3600000);
    return { total: reports.length, open, resolved, avgHours: hours };
  }, [reports]);

  const reasonChart = useMemo(() => {
    const m = new Map<string, number>();
    reports.forEach((r) => m.set(r.reason || "Autre", (m.get(r.reason || "Autre") || 0) + 1));
    return Array.from(m.entries()).map(([name, value]) => ({ name, value }));
  }, [reports]);

  const volumeChart = useMemo(
    () => groupByMonth(reports, (r) => r.created_at, { reports: () => 1 }),
    [reports],
  );

  if (loading) return null;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Signalements total" value={stats.total} icon={Flag} accent="primary" />
        <StatCard label="Ouverts" value={stats.open} icon={ShieldAlert} accent={stats.open > 0 ? "destructive" : "default"} />
        <StatCard label="Résolus" value={stats.resolved} icon={ShieldCheck} accent="success" />
        <StatCard label="Temps moyen" value={stats.avgHours ? `${stats.avgHours} h` : "—"} icon={Clock} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Motifs de signalement">
          {reasonChart.length ? (
            <DonutChart data={reasonChart} />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Aucun signalement</div>
          )}
        </ChartCard>
        <ChartCard title="Volume par mois" subtitle="12 derniers mois">
          <BarSeriesChart data={volumeChart} xKey="month" series={[{ key: "reports", label: "Signalements" }]} />
        </ChartCard>
      </div>
    </>
  );
}

function ProviderQueue() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("providers")
      .select("id,name,category,city,status,hidden,created_at")
      .order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const update = async (id: string, patch: any) => {
    const { error } = await supabase.from("providers").update(patch).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Mis à jour");
      load();
    }
  };

  if (loading)
    return (
      <Card className="flex items-center justify-center p-8">
        <Loader2 className="h-5 w-5 animate-spin" />
      </Card>
    );

  return (
    <Card>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nom</TableHead>
              <TableHead>Catégorie</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Visibilité</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell>
                  {r.category} · {r.city}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"
                    }
                  >
                    {r.status}
                  </Badge>
                </TableCell>
                <TableCell>{r.hidden ? <Badge variant="outline">caché</Badge> : "visible"}</TableCell>
                <TableCell className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => update(r.id, { status: "pending" })}>
                    En attente
                  </Button>
                  <Button size="sm" onClick={() => update(r.id, { status: "approved", hidden: false })}>
                    <Check className="mr-1 h-3 w-3" /> Valider
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => update(r.id, { status: "rejected" })}>
                    <X className="mr-1 h-3 w-3" /> Rejeter
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => update(r.id, { hidden: !r.hidden })}>
                    {r.hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

function ReportsQueue() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "open" | "resolved">("open");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("reports").select("*").order("created_at", { ascending: false });
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const setStatus = async (id: string, status: string) => {
    const { error } = await supabase
      .from("reports")
      .update({ status, resolved_at: new Date().toISOString() })
      .eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Mis à jour");
      load();
    }
  };

  const hideTarget = async (r: any) => {
    let table: string | null = null;
    if (r.target_type === "provider") table = "providers";
    else if (r.target_type === "event") table = "party_events";
    if (!table) {
      toast.error("Type non masquable directement");
      return;
    }
    const { error } = await supabase.from(table as any).update({ hidden: true }).eq("id", r.target_id);
    if (error) toast.error(error.message);
    else {
      await setStatus(r.id, "actioned");
      toast.success("Contenu masqué");
    }
  };

  const filtered = rows.filter((r) =>
    filter === "all" ? true : filter === "open" ? r.status === "open" : r.status !== "open",
  );

  if (loading)
    return (
      <Card className="flex items-center justify-center p-8">
        <Loader2 className="h-5 w-5 animate-spin" />
      </Card>
    );

  return (
    <Card className="p-4">
      <Tabs value={filter} onValueChange={(v) => setFilter(v as any)} className="mb-4">
        <TabsList>
          <TabsTrigger value="open">Ouverts</TabsTrigger>
          <TabsTrigger value="resolved">Résolus</TabsTrigger>
          <TabsTrigger value="all">Tous</TabsTrigger>
        </TabsList>
      </Tabs>
      {!filtered.length ? (
        <p className="p-6 text-center text-muted-foreground">Aucun signalement.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cible</TableHead>
                <TableHead>Raison</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <div className="font-medium">{r.target_type}</div>
                    <div className="text-xs text-muted-foreground font-mono">{r.target_id.slice(0, 8)}…</div>
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <div>{r.reason}</div>
                    {r.details && <div className="text-xs text-muted-foreground">{r.details}</div>}
                  </TableCell>
                  <TableCell>
                    <Badge variant={r.status === "open" ? "destructive" : "secondary"}>{r.status}</Badge>
                  </TableCell>
                  <TableCell>{new Date(r.created_at).toLocaleDateString("fr-FR")}</TableCell>
                  <TableCell className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => hideTarget(r)}>
                      <EyeOff className="mr-1 h-3 w-3" /> Masquer
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setStatus(r.id, "dismissed")}>
                      Rejeter
                    </Button>
                    <Button size="sm" onClick={() => setStatus(r.id, "reviewed")}>
                      Revu
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}

function HiddenContent() {
  const [providers, setProviders] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [p, e] = await Promise.all([
      supabase.from("providers").select("id,name,category").eq("hidden", true),
      supabase.from("party_events").select("id,name,city").eq("hidden", true),
    ]);
    setProviders(p.data ?? []);
    setEvents(e.data ?? []);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const unhide = async (table: "providers" | "party_events", id: string) => {
    const { error } = await supabase.from(table).update({ hidden: false }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Réaffiché");
      load();
    }
  };

  if (loading)
    return (
      <Card className="flex items-center justify-center p-8">
        <Loader2 className="h-5 w-5 animate-spin" />
      </Card>
    );

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <h3 className="mb-2 font-semibold">Prestataires cachés ({providers.length})</h3>
        {providers.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun</p>
        ) : (
          <ul className="space-y-2">
            {providers.map((p) => (
              <li key={p.id} className="flex items-center justify-between">
                <span>
                  {p.name} <span className="text-xs text-muted-foreground">· {p.category}</span>
                </span>
                <Button size="sm" variant="outline" onClick={() => unhide("providers", p.id)}>
                  <Eye className="mr-1 h-3 w-3" /> Réafficher
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="p-4">
        <h3 className="mb-2 font-semibold">Soirées cachées ({events.length})</h3>
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune</p>
        ) : (
          <ul className="space-y-2">
            {events.map((e) => (
              <li key={e.id} className="flex items-center justify-between">
                <span>
                  {e.name} <span className="text-xs text-muted-foreground">· {e.city}</span>
                </span>
                <Button size="sm" variant="outline" onClick={() => unhide("party_events", e.id)}>
                  <Eye className="mr-1 h-3 w-3" /> Réafficher
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
