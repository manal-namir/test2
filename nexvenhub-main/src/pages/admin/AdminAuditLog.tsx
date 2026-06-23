import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Shield, ShieldAlert, ShieldCheck, Download, Activity } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { StatCard, ChartCard, BarSeriesChart } from "@/components/admin/AdminCharts";

type AuditEntry = {
  id: string;
  admin_id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  metadata: Record<string, unknown>;
  success: boolean;
  error_message: string | null;
  ip_address: string | null;
  created_at: string;
};

export default function AdminAuditLog() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [adminNames, setAdminNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [adminFilter, setAdminFilter] = useState("all");

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("admin_audit_log")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        console.error(error);
        setLoading(false);
        return;
      }
      const list = (data ?? []) as AuditEntry[];
      setEntries(list);

      const ids = Array.from(new Set(list.map((e) => e.admin_id)));
      if (ids.length) {
        const { data: profiles } = await supabase.rpc("get_public_profiles", { _user_ids: ids });
        const map: Record<string, string> = {};
        (profiles ?? []).forEach((p: { user_id: string; display_name: string | null }) => {
          map[p.user_id] = p.display_name || p.user_id.slice(0, 8);
        });
        setAdminNames(map);
      }
      setLoading(false);
    })();
  }, []);

  const actionList = useMemo(() => Array.from(new Set(entries.map((e) => e.action))).sort(), [entries]);
  const adminList = useMemo(() => Array.from(new Set(entries.map((e) => e.admin_id))), [entries]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return entries.filter((e) => {
      if (actionFilter !== "all" && e.action !== actionFilter) return false;
      if (adminFilter !== "all" && e.admin_id !== adminFilter) return false;
      if (q) {
        const hay = `${e.action} ${e.target_type ?? ""} ${e.target_id ?? ""} ${JSON.stringify(
          e.metadata || {},
        )}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, actionFilter, adminFilter, search]);

  const stats = useMemo(() => {
    const byAdmin = new Map<string, number>();
    const byAction = new Map<string, number>();
    let failed = 0;
    entries.forEach((e) => {
      byAdmin.set(e.admin_id, (byAdmin.get(e.admin_id) || 0) + 1);
      byAction.set(e.action, (byAction.get(e.action) || 0) + 1);
      if (!e.success) failed++;
    });
    const topAdmin = [...byAdmin.entries()].sort((a, b) => b[1] - a[1])[0];
    return {
      total: entries.length,
      failed,
      topAdmin: topAdmin ? adminNames[topAdmin[0]] || topAdmin[0].slice(0, 8) : "—",
      uniqueActions: byAction.size,
    };
  }, [entries, adminNames]);

  const dailyChart = useMemo(() => {
    const buckets = new Map<string, number>();
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      buckets.set(d.toISOString().slice(0, 10), 0);
    }
    entries.forEach((e) => {
      const k = e.created_at.slice(0, 10);
      if (buckets.has(k)) buckets.set(k, (buckets.get(k) || 0) + 1);
    });
    return Array.from(buckets.entries()).map(([k, v]) => ({
      day: new Date(k).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }),
      actions: v,
    }));
  }, [entries]);

  const actionTypeChart = useMemo(() => {
    const m = new Map<string, number>();
    entries.forEach((e) => m.set(e.action, (m.get(e.action) || 0) + 1));
    return Array.from(m.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, count]) => ({ name, count }));
  }, [entries]);

  const exportCsv = () => {
    const header = "date,admin,action,target_type,target_id,success,error\n";
    const rows = filtered
      .map((e) =>
        [
          e.created_at,
          adminNames[e.admin_id] || e.admin_id,
          e.action,
          e.target_type || "",
          e.target_id || "",
          e.success,
          (e.error_message || "").replace(/[",\n]/g, " "),
        ].join(","),
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-primary" />
        <h2 className="text-2xl font-bold">Journal d'audit</h2>
      </div>
      <p className="text-sm text-muted-foreground">
        Trace immuable de toutes les actions administratives sensibles.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Actions total" value={stats.total} icon={Activity} accent="primary" />
        <StatCard label="Échecs" value={stats.failed} icon={ShieldAlert} accent={stats.failed ? "destructive" : "default"} />
        <StatCard label="Top admin" value={stats.topAdmin} icon={ShieldCheck} />
        <StatCard label="Types d'actions" value={stats.uniqueActions} icon={Shield} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Volume quotidien" subtitle="30 derniers jours">
          <BarSeriesChart data={dailyChart} xKey="day" series={[{ key: "actions", label: "Actions" }]} />
        </ChartCard>
        <ChartCard title="Top types d'actions">
          <BarSeriesChart data={actionTypeChart} xKey="name" series={[{ key: "count", label: "Occurrences" }]} layout="vertical" />
        </ChartCard>
      </div>

      <Card>
        <CardHeader className="flex flex-wrap items-center gap-2 sm:flex-row">
          <CardTitle className="text-base">Activité ({filtered.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <Input
              placeholder="Rechercher…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-48"
            />
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes actions</SelectItem>
                {actionList.map((a) => (
                  <SelectItem key={a} value={a}>
                    {a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={adminFilter} onValueChange={setAdminFilter}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Admin" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous admins</SelectItem>
                {adminList.map((a) => (
                  <SelectItem key={a} value={a}>
                    {adminNames[a] || a.slice(0, 8)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" onClick={exportCsv}>
              <Download className="mr-1 h-4 w-4" /> CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {filtered.length === 0 && (
              <div className="p-6 text-center text-sm text-muted-foreground">Aucune action.</div>
            )}
            {filtered.slice(0, 300).map((e) => (
              <div key={e.id} className="flex items-start gap-3 p-4">
                <div className="mt-0.5">
                  {e.success ? (
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 text-destructive" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">{e.action}</code>
                    <span className="text-sm font-medium">
                      {adminNames[e.admin_id] || e.admin_id.slice(0, 8)}
                    </span>
                    {e.target_type && (
                      <Badge variant="outline" className="text-xs">
                        {e.target_type}
                        {e.target_id ? `: ${e.target_id.slice(0, 8)}` : ""}
                      </Badge>
                    )}
                  </div>
                  {Object.keys(e.metadata || {}).length > 0 && (
                    <pre className="mt-1 overflow-x-auto rounded bg-muted/50 p-2 text-xs text-muted-foreground">
                      {JSON.stringify(e.metadata, null, 2)}
                    </pre>
                  )}
                  {e.error_message && <div className="mt-1 text-xs text-destructive">{e.error_message}</div>}
                  <div className="mt-1 text-xs text-muted-foreground">
                    {new Date(e.created_at).toLocaleString("fr-FR")}
                    {e.ip_address ? ` • ${e.ip_address}` : ""}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
