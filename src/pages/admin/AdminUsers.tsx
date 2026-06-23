import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Loader2, Users, UserCheck, UserPlus, UserX } from "lucide-react";
import { StatCard, ChartCard, BarSeriesChart, groupByMonth } from "@/components/admin/AdminCharts";

type Row = {
  user_id: string;
  display_name: string | null;
  created_at: string;
  role: string | null;
  bookings: number;
  tickets: number;
};

const ROLES = ["client", "organisateur", "prestataire", "admin"] as const;

export default function AdminUsers() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const load = async () => {
    setLoading(true);
    const [profilesRes, rolesRes, bookingsRes, ticketsRes] = await Promise.all([
      supabase.from("profiles").select("user_id, display_name, created_at").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("bookings").select("client_id"),
      supabase.from("tickets").select("user_id"),
    ]);
    const roleMap = new Map((rolesRes.data ?? []).map((r) => [r.user_id, r.role]));
    const bookingMap = new Map<string, number>();
    (bookingsRes.data ?? []).forEach((b: any) =>
      bookingMap.set(b.client_id, (bookingMap.get(b.client_id) || 0) + 1),
    );
    const ticketMap = new Map<string, number>();
    (ticketsRes.data ?? []).forEach((t: any) =>
      ticketMap.set(t.user_id, (ticketMap.get(t.user_id) || 0) + 1),
    );
    setRows(
      (profilesRes.data ?? []).map((p: any) => ({
        ...p,
        role: roleMap.get(p.user_id) ?? null,
        bookings: bookingMap.get(p.user_id) || 0,
        tickets: ticketMap.get(p.user_id) || 0,
      })),
    );
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const updateRole = async (userId: string, role: string) => {
    await supabase.from("user_roles").delete().eq("user_id", userId);
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role: role as any });
    if (error) toast.error(error.message);
    else {
      toast.success("Rôle mis à jour");
      load();
    }
  };

  const stats = useMemo(() => {
    const byRole: Record<string, number> = { client: 0, organisateur: 0, prestataire: 0, admin: 0, none: 0 };
    const now = Date.now();
    let newLast30 = 0;
    rows.forEach((r) => {
      const key = r.role || "none";
      byRole[key] = (byRole[key] || 0) + 1;
      if (now - new Date(r.created_at).getTime() < 30 * 86400000) newLast30++;
    });
    return { total: rows.length, byRole, newLast30 };
  }, [rows]);

  const signupChart = useMemo(
    () => groupByMonth(rows, (r) => r.created_at, { signups: () => 1 }),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return rows.filter((r) => {
      if (roleFilter !== "all" && (r.role || "none") !== roleFilter) return false;
      if (q && !(r.display_name || "").toLowerCase().includes(q) && !r.user_id.includes(q)) return false;
      return true;
    });
  }, [rows, roleFilter, search]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Utilisateurs</h2>
        <p className="text-sm text-muted-foreground">Comptes, rôles et activité.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total" value={stats.total.toLocaleString("fr-FR")} icon={Users} accent="primary" />
        <StatCard label="Nouveaux (30j)" value={stats.newLast30} icon={UserPlus} accent="success" />
        <StatCard label="Prestataires" value={stats.byRole.prestataire || 0} icon={UserCheck} />
        <StatCard label="Sans rôle" value={stats.byRole.none || 0} icon={UserX} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Inscriptions par mois" subtitle="12 derniers mois">
          <BarSeriesChart data={signupChart} xKey="month" series={[{ key: "signups", label: "Inscriptions" }]} />
        </ChartCard>
        <ChartCard title="Répartition par rôle">
          <BarSeriesChart
            data={[
              { name: "Client", count: stats.byRole.client || 0 },
              { name: "Organisateur", count: stats.byRole.organisateur || 0 },
              { name: "Prestataire", count: stats.byRole.prestataire || 0 },
              { name: "Admin", count: stats.byRole.admin || 0 },
              { name: "Sans rôle", count: stats.byRole.none || 0 },
            ]}
            xKey="name"
            series={[{ key: "count", label: "Utilisateurs" }]}
          />
        </ChartCard>
      </div>

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Input
            placeholder="Rechercher (nom, ID)…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-xs"
          />
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les rôles</SelectItem>
              {ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
              <SelectItem value="none">Sans rôle</SelectItem>
            </SelectContent>
          </Select>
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
                  <TableHead>Inscrit le</TableHead>
                  <TableHead>Rôle</TableHead>
                  <TableHead className="text-right">Réservations</TableHead>
                  <TableHead className="text-right">Tickets</TableHead>
                  <TableHead>Modifier</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.slice(0, 200).map((r) => (
                  <TableRow key={r.user_id}>
                    <TableCell>
                      <div className="font-medium">{r.display_name ?? "—"}</div>
                      <div className="text-xs text-muted-foreground font-mono">{r.user_id.slice(0, 8)}…</div>
                    </TableCell>
                    <TableCell>{new Date(r.created_at).toLocaleDateString("fr-FR")}</TableCell>
                    <TableCell>
                      <Badge variant={r.role === "admin" ? "default" : "secondary"}>{r.role ?? "—"}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{r.bookings}</TableCell>
                    <TableCell className="text-right">{r.tickets}</TableCell>
                    <TableCell>
                      <Select value={r.role ?? ""} onValueChange={(v) => updateRole(r.user_id, v)}>
                        <SelectTrigger className="w-40">
                          <SelectValue placeholder="—" />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLES.map((role) => (
                            <SelectItem key={role} value={role}>
                              {role}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
