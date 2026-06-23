import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Ticket, CheckCircle2, XCircle, Clock, Settings2, QrCode, Percent, Save } from "lucide-react";
import { toast } from "sonner";
import { StatCard } from "@/components/admin/AdminCharts";

type TicketSettings = {
  serviceFeePct: number;
  serviceFeeFixed: number;
  currency: string;
  refundWindowHours: number;
  allowWaitlist: boolean;
  enableQrScan: boolean;
  enablePromoCodes: boolean;
  enableReferral: boolean;
  maxPerOrder: number;
  termsUrl: string;
};

const DEFAULTS: TicketSettings = {
  serviceFeePct: 5,
  serviceFeeFixed: 50,
  currency: "EUR",
  refundWindowHours: 48,
  allowWaitlist: true,
  enableQrScan: true,
  enablePromoCodes: true,
  enableReferral: true,
  maxPerOrder: 10,
  termsUrl: "",
};

const STORAGE_KEY = "nexven_ticket_settings";

export default function AdminTickets() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [eventNames, setEventNames] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [eventFilter, setEventFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [settings, setSettings] = useState<TicketSettings>(DEFAULTS);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setSettings({ ...DEFAULTS, ...JSON.parse(raw) });
    } catch {}
  }, []);

  const load = async () => {
    setLoading(true);
    const [tk, ev] = await Promise.all([
      supabase
        .from("tickets")
        .select("id,ticket_code,status,quantity,total_price,currency,buyer_name,buyer_email,created_at,event_id,ticket_type")
        .order("created_at", { ascending: false }),
      supabase.from("party_events").select("id,name"),
    ]);
    setTickets(tk.data ?? []);
    setEventNames(new Map((ev.data ?? []).map((e: any) => [e.id, e.name])));
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const saveSettings = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    toast.success("Réglages enregistrés");
  };

  const updateStatus = async (id: string, status: "used" | "cancelled" | "paid") => {
    const { error } = await supabase.from("tickets").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Billet mis à jour");
      load();
    }
  };

  const stats = useMemo(() => {
    const paid = tickets.filter((t) => t.status === "paid").length;
    const used = tickets.filter((t) => t.status === "used").length;
    const pending = tickets.filter((t) => t.status === "pending").length;
    const cancelled = tickets.filter((t) => t.status === "cancelled").length;
    return { total: tickets.length, paid, used, pending, cancelled };
  }, [tickets]);

  const events = useMemo(
    () => Array.from(eventNames.entries()).map(([id, name]) => ({ id, name })),
    [eventNames],
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return tickets
      .filter((t) => statusFilter === "all" || t.status === statusFilter)
      .filter((t) => eventFilter === "all" || t.event_id === eventFilter)
      .filter(
        (t) =>
          !q ||
          t.ticket_code?.toLowerCase().includes(q) ||
          t.buyer_email?.toLowerCase().includes(q) ||
          t.buyer_name?.toLowerCase().includes(q),
      )
      .slice(0, 300);
  }, [tickets, statusFilter, eventFilter, search]);

  const variant = (s: string): any =>
    s === "paid" ? "default" : s === "cancelled" ? "destructive" : s === "used" ? "secondary" : "outline";

  if (loading)
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Billetterie</h2>
        <p className="text-sm text-muted-foreground">
          Réglages globaux, statistiques et gestion de tous les billets de la plateforme.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total billets" value={stats.total} icon={Ticket} />
        <StatCard label="Payés" value={stats.paid} icon={CheckCircle2} accent="success" />
        <StatCard label="Validés" value={stats.used} icon={QrCode} />
        <StatCard label="En attente" value={stats.pending} icon={Clock} />
        <StatCard label="Annulés" value={stats.cancelled} icon={XCircle} accent="destructive" />
      </div>

      <Card className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <Settings2 className="h-5 w-5 text-primary" />
          <h3 className="text-base font-semibold">Réglages globaux billetterie</h3>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <Label>Frais de service (%)</Label>
              <Input
                type="number"
                value={settings.serviceFeePct}
                onChange={(e) => setSettings({ ...settings, serviceFeePct: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Frais fixes (centimes)</Label>
              <Input
                type="number"
                value={settings.serviceFeeFixed}
                onChange={(e) => setSettings({ ...settings, serviceFeeFixed: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Devise par défaut</Label>
              <Select value={settings.currency} onValueChange={(v) => setSettings({ ...settings, currency: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="EUR">EUR (€)</SelectItem>
                  <SelectItem value="USD">USD ($)</SelectItem>
                  <SelectItem value="GBP">GBP (£)</SelectItem>
                  <SelectItem value="XOF">XOF (CFA)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Fenêtre de remboursement (heures)</Label>
              <Input
                type="number"
                value={settings.refundWindowHours}
                onChange={(e) => setSettings({ ...settings, refundWindowHours: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Quantité max par commande</Label>
              <Input
                type="number"
                value={settings.maxPerOrder}
                onChange={(e) => setSettings({ ...settings, maxPerOrder: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>URL des conditions générales</Label>
              <Input
                value={settings.termsUrl}
                placeholder="https://..."
                onChange={(e) => setSettings({ ...settings, termsUrl: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label className="text-sm font-medium">Liste d'attente</Label>
                <p className="text-xs text-muted-foreground">Active la file en cas de sold-out</p>
              </div>
              <Switch
                checked={settings.allowWaitlist}
                onCheckedChange={(v) => setSettings({ ...settings, allowWaitlist: v })}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label className="text-sm font-medium">Scan QR à l'entrée</Label>
                <p className="text-xs text-muted-foreground">Validation des billets via QR code</p>
              </div>
              <Switch
                checked={settings.enableQrScan}
                onCheckedChange={(v) => setSettings({ ...settings, enableQrScan: v })}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label className="text-sm font-medium">Codes promo</Label>
                <p className="text-xs text-muted-foreground">Autoriser les remises promo</p>
              </div>
              <Switch
                checked={settings.enablePromoCodes}
                onCheckedChange={(v) => setSettings({ ...settings, enablePromoCodes: v })}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label className="text-sm font-medium">Programme de parrainage</Label>
                <p className="text-xs text-muted-foreground">Récompenses pour invitations</p>
              </div>
              <Switch
                checked={settings.enableReferral}
                onCheckedChange={(v) => setSettings({ ...settings, enableReferral: v })}
              />
            </div>

            <Separator />
            <div className="flex items-center gap-2 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
              <Percent className="h-4 w-4 shrink-0" />
              Ces réglages s'appliquent globalement à toutes les nouvelles ventes de billets.
            </div>
            <Button onClick={saveSettings} className="w-full">
              <Save className="mr-2 h-4 w-4" /> Enregistrer les réglages
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold">Tous les billets</h3>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Input
              placeholder="Code, email, nom…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-56"
            />
            <Select value={eventFilter} onValueChange={setEventFilter}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous événements</SelectItem>
                {events.map((e) => (
                  <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous statuts</SelectItem>
                <SelectItem value="paid">Payés</SelectItem>
                <SelectItem value="pending">En attente</SelectItem>
                <SelectItem value="used">Validés</SelectItem>
                <SelectItem value="cancelled">Annulés</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Événement</TableHead>
                <TableHead>Acheteur</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Qté</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.ticket_code}</TableCell>
                  <TableCell className="max-w-[180px] truncate">{eventNames.get(r.event_id) || "—"}</TableCell>
                  <TableCell>
                    {r.buyer_name ?? "—"}
                    <div className="text-xs text-muted-foreground">{r.buyer_email}</div>
                  </TableCell>
                  <TableCell className="text-xs capitalize">{r.ticket_type}</TableCell>
                  <TableCell className="text-right">{r.quantity}</TableCell>
                  <TableCell className="text-right">{(r.total_price / 100).toFixed(2)} {r.currency}</TableCell>
                  <TableCell><Badge variant={variant(r.status)}>{r.status}</Badge></TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {r.status === "paid" && (
                        <Button size="sm" variant="outline" onClick={() => updateStatus(r.id, "used")}>
                          Valider
                        </Button>
                      )}
                      {r.status !== "cancelled" && (
                        <Button size="sm" variant="ghost" onClick={() => updateStatus(r.id, "cancelled")}>
                          Annuler
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={8} className="text-center text-sm text-muted-foreground py-8">Aucun billet</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
