import { useEffect, useMemo, useState } from "react";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { SEO } from "@/components/SEO";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Ticket, CheckCircle2, XCircle, Clock, TrendingUp, Settings2, Save, BarChart3, QrCode } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

type EventRow = { id: string; name: string; starts_at: string; city: string; price_from: number };
type TicketRow = {
  id: string; ticket_code: string; status: string; quantity: number;
  total_price: number; currency: string; buyer_name: string | null;
  buyer_email: string | null; created_at: string; event_id: string; ticket_type: string;
};

type EventSettings = {
  capacity: number;
  earlyBirdPct: number;
  earlyBirdEndsAt: string;
  promoCode: string;
  promoPct: number;
  soldOut: boolean;
  waitlistOpen: boolean;
  maxPerOrder: number;
  refundAllowed: boolean;
};

const DEFAULTS: EventSettings = {
  capacity: 100,
  earlyBirdPct: 0,
  earlyBirdEndsAt: "",
  promoCode: "",
  promoPct: 0,
  soldOut: false,
  waitlistOpen: true,
  maxPerOrder: 10,
  refundAllowed: true,
};

const storageKey = (eventId: string) => `nexven_event_ticket_settings_${eventId}`;

export default function TicketingDashboard() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>("");
  const [settings, setSettings] = useState<EventSettings>(DEFAULTS);

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, user, navigate]);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data: ev } = await supabase
      .from("party_events")
      .select("id,name,starts_at,city,price_from")
      .eq("owner_id", user.id)
      .order("starts_at", { ascending: false });
    setEvents(ev ?? []);
    const ids = (ev ?? []).map((e) => e.id);
    if (ids.length) {
      const { data: tk } = await supabase
        .from("tickets")
        .select("id,ticket_code,status,quantity,total_price,currency,buyer_name,buyer_email,created_at,event_id,ticket_type")
        .in("event_id", ids)
        .order("created_at", { ascending: false });
      setTickets(tk ?? []);
    } else {
      setTickets([]);
    }
    if (!selectedId && ev && ev.length) setSelectedId(ev[0].id);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!selectedId) return;
    try {
      const raw = localStorage.getItem(storageKey(selectedId));
      setSettings(raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS);
    } catch {
      setSettings(DEFAULTS);
    }
  }, [selectedId]);

  const saveSettings = () => {
    if (!selectedId) return;
    localStorage.setItem(storageKey(selectedId), JSON.stringify(settings));
    toast.success("Paramètres enregistrés");
  };

  const updateStatus = async (id: string, status: "used" | "cancelled") => {
    const { error } = await supabase.from("tickets").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Billet mis à jour");
      load();
    }
  };

  const globalStats = useMemo(() => {
    const paid = tickets.filter((t) => t.status === "paid");
    const used = tickets.filter((t) => t.status === "used");
    const cancelled = tickets.filter((t) => t.status === "cancelled");
    const revenue = [...paid, ...used].reduce((s, t) => s + (t.total_price || 0), 0) / 100;
    return { total: tickets.length, paid: paid.length, used: used.length, cancelled: cancelled.length, revenue };
  }, [tickets]);

  const eventStats = useMemo(() => {
    const list = tickets.filter((t) => t.event_id === selectedId);
    const paid = list.filter((t) => t.status === "paid").length;
    const used = list.filter((t) => t.status === "used").length;
    const sold = paid + used;
    const revenue = list.filter((t) => t.status !== "cancelled").reduce((s, t) => s + (t.total_price || 0), 0) / 100;
    const fillRate = settings.capacity > 0 ? Math.min(100, Math.round((sold / settings.capacity) * 100)) : 0;
    return { list, sold, paid, used, revenue, fillRate, remaining: Math.max(0, settings.capacity - sold) };
  }, [tickets, selectedId, settings.capacity]);

  const variant = (s: string): any =>
    s === "paid" ? "default" : s === "cancelled" ? "destructive" : s === "used" ? "secondary" : "outline";

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex h-96 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Billetterie organisateur" description="Statistiques et paramètres de billetterie pour vos événements." pathname="/billetterie" noindex />
      <Header />
      <main className="container mx-auto max-w-6xl px-4 py-10">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-extrabold md:text-4xl flex items-center gap-3">
            <Ticket className="h-8 w-8 text-primary" />
            Billetterie
          </h1>
          <p className="mt-2 text-muted-foreground">
            Suivez vos ventes, configurez vos billets et gérez vos validations.
          </p>
        </div>

        {events.length === 0 ? (
          <Card className="p-12 text-center">
            <Ticket className="mx-auto h-12 w-12 text-muted-foreground/40" />
            <p className="mt-4 text-muted-foreground">Vous n'avez pas encore d'événement.</p>
            <Button className="mt-4" onClick={() => navigate("/soirees/wizard")}>Créer un événement</Button>
          </Card>
        ) : (
          <>
            <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <StatTile icon={Ticket} label="Total billets" value={globalStats.total} />
              <StatTile icon={CheckCircle2} label="Payés" value={globalStats.paid} />
              <StatTile icon={QrCode} label="Validés" value={globalStats.used} />
              <StatTile icon={XCircle} label="Annulés" value={globalStats.cancelled} />
              <StatTile icon={TrendingUp} label="Revenus" value={`${globalStats.revenue.toFixed(0)} MAD`} accent />
            </div>

            <Card className="p-6">
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <BarChart3 className="h-5 w-5 text-primary" />
                <h2 className="text-base font-semibold">Sélectionnez un événement</h2>
                <div className="ml-auto w-full sm:w-80">
                  <Select value={selectedId} onValueChange={setSelectedId}>
                    <SelectTrigger><SelectValue placeholder="Choisir…" /></SelectTrigger>
                    <SelectContent>
                      {events.map((e) => (
                        <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {selectedId && (
                <Tabs defaultValue="stats" className="mt-4">
                  <TabsList>
                    <TabsTrigger value="stats">Statistiques</TabsTrigger>
                    <TabsTrigger value="settings">Paramètres</TabsTrigger>
                    <TabsTrigger value="tickets">Billets</TabsTrigger>
                  </TabsList>

                  <TabsContent value="stats" className="mt-6 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <StatTile icon={Ticket} label="Vendus" value={`${eventStats.sold}/${settings.capacity}`} />
                      <StatTile icon={Clock} label="Restants" value={eventStats.remaining} />
                      <StatTile icon={QrCode} label="Validés à l'entrée" value={eventStats.used} />
                      <StatTile icon={TrendingUp} label="Revenu événement" value={`${eventStats.revenue.toFixed(0)} MAD`} accent />
                    </div>
                    <Card className="p-4">
                      <div className="mb-2 flex items-center justify-between text-sm">
                        <span className="font-medium">Taux de remplissage</span>
                        <span className="text-muted-foreground">{eventStats.fillRate}%</span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                        <div className="h-full bg-primary transition-all" style={{ width: `${eventStats.fillRate}%` }} />
                      </div>
                      {settings.soldOut && (
                        <Badge variant="destructive" className="mt-3">SOLD OUT — file d'attente {settings.waitlistOpen ? "ouverte" : "fermée"}</Badge>
                      )}
                    </Card>
                  </TabsContent>

                  <TabsContent value="settings" className="mt-6">
                    <div className="grid gap-6 md:grid-cols-2">
                      <div className="space-y-4">
                        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                          <Settings2 className="h-4 w-4" /> Capacité & quotas
                        </div>
                        <div>
                          <Label>Capacité totale</Label>
                          <Input type="number" value={settings.capacity}
                            onChange={(e) => setSettings({ ...settings, capacity: Number(e.target.value) })} />
                        </div>
                        <div>
                          <Label>Quantité max par commande</Label>
                          <Input type="number" value={settings.maxPerOrder}
                            onChange={(e) => setSettings({ ...settings, maxPerOrder: Number(e.target.value) })} />
                        </div>
                        <Separator />
                        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">Early bird</div>
                        <div>
                          <Label>Réduction early bird (%)</Label>
                          <Input type="number" value={settings.earlyBirdPct}
                            onChange={(e) => setSettings({ ...settings, earlyBirdPct: Number(e.target.value) })} />
                        </div>
                        <div>
                          <Label>Fin de l'early bird</Label>
                          <Input type="datetime-local" value={settings.earlyBirdEndsAt}
                            onChange={(e) => setSettings({ ...settings, earlyBirdEndsAt: e.target.value })} />
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">Code promo</div>
                        <div>
                          <Label>Code promo</Label>
                          <Input value={settings.promoCode} placeholder="VIP10"
                            onChange={(e) => setSettings({ ...settings, promoCode: e.target.value.toUpperCase() })} />
                        </div>
                        <div>
                          <Label>Réduction promo (%)</Label>
                          <Input type="number" value={settings.promoPct}
                            onChange={(e) => setSettings({ ...settings, promoPct: Number(e.target.value) })} />
                        </div>
                        <Separator />
                        <div className="flex items-center justify-between rounded-lg border p-3">
                          <div>
                            <Label className="text-sm font-medium">Marquer sold-out</Label>
                            <p className="text-xs text-muted-foreground">Affiche le badge et bloque les ventes</p>
                          </div>
                          <Switch checked={settings.soldOut}
                            onCheckedChange={(v) => setSettings({ ...settings, soldOut: v })} />
                        </div>
                        <div className="flex items-center justify-between rounded-lg border p-3">
                          <div>
                            <Label className="text-sm font-medium">Liste d'attente</Label>
                            <p className="text-xs text-muted-foreground">Ouvrir une file en cas de sold-out</p>
                          </div>
                          <Switch checked={settings.waitlistOpen}
                            onCheckedChange={(v) => setSettings({ ...settings, waitlistOpen: v })} />
                        </div>
                        <div className="flex items-center justify-between rounded-lg border p-3">
                          <div>
                            <Label className="text-sm font-medium">Remboursements autorisés</Label>
                            <p className="text-xs text-muted-foreground">Vos clients peuvent annuler eux-mêmes</p>
                          </div>
                          <Switch checked={settings.refundAllowed}
                            onCheckedChange={(v) => setSettings({ ...settings, refundAllowed: v })} />
                        </div>
                        <Button onClick={saveSettings} className="w-full">
                          <Save className="mr-2 h-4 w-4" /> Enregistrer
                        </Button>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="tickets" className="mt-6">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Code</TableHead>
                            <TableHead>Acheteur</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead className="text-right">Qté</TableHead>
                            <TableHead className="text-right">Total</TableHead>
                            <TableHead>Statut</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {eventStats.list.map((r) => (
                            <TableRow key={r.id}>
                              <TableCell className="font-mono text-xs">{r.ticket_code}</TableCell>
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
                                    <Button size="sm" variant="outline" onClick={() => updateStatus(r.id, "used")}>Valider</Button>
                                  )}
                                  {r.status !== "cancelled" && (
                                    <Button size="sm" variant="ghost" onClick={() => updateStatus(r.id, "cancelled")}>Annuler</Button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                          {eventStats.list.length === 0 && (
                            <TableRow><TableCell colSpan={7} className="text-center text-sm text-muted-foreground py-8">Aucun billet pour cet événement</TableCell></TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </TabsContent>
                </Tabs>
              )}
            </Card>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

function StatTile({ icon: Icon, label, value, accent }: { icon: any; label: string; value: any; accent?: boolean }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <div className={`rounded-lg p-2 ${accent ? "bg-primary/10 text-primary" : "bg-muted text-foreground"}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground truncate">{label}</div>
          <div className="text-lg font-bold truncate">{value}</div>
        </div>
      </div>
    </Card>
  );
}
