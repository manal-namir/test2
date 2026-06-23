import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  Ticket,
  Calendar,
  MapPin,
  Download,
  Sparkles,
  Search,
  Share2,
  Clock,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import jsPDF from "jspdf";
import { toast } from "sonner";

type TicketRow = {
  id: string;
  ticket_code: string;
  ticket_type: string;
  quantity: number;
  total_price: number;
  currency: string;
  status: "pending" | "paid" | "cancelled" | "used";
  created_at: string;
  buyer_name: string | null;
  party_events: {
    name: string;
    venue: string;
    city: string;
    starts_at: string;
    image_url: string | null;
  } | null;
};

const statusBadge: Record<
  TicketRow["status"],
  { label: string; className: string }
> = {
  pending: {
    label: "En attente",
    className: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  },
  paid: {
    label: "Valide",
    className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
  cancelled: {
    label: "Annulé",
    className: "bg-muted text-muted-foreground",
  },
  used: {
    label: "Utilisé",
    className: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  },
};

const svgToPngDataUrl = (svg: SVGElement, size = 512): Promise<string> =>
  new Promise((resolve, reject) => {
    const xml = new XMLSerializer().serializeToString(svg);
    const url = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(xml)))}`;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas indisponible"));
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = reject;
    img.src = url;
  });

const downloadTicketPdf = async (t: TicketRow) => {
  try {
    const svg = document.querySelector<SVGElement>(`[data-qr="${t.id}"] svg`);
    if (!svg) throw new Error("QR introuvable");
    const qrPng = await svgToPngDataUrl(svg, 512);

    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const W = 210;
    const ev = t.party_events;

    doc.setFillColor(238, 9, 121);
    doc.rect(0, 0, W, 32, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("BILLET D'ENTRÉE", 14, 20);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("NexvenHub", W - 14, 20, { align: "right" });

    doc.setTextColor(20, 20, 20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text(ev?.name ?? "Événement", 14, 50, { maxWidth: 130 });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(80, 80, 80);
    let y = 64;
    if (ev) {
      doc.text(`Lieu : ${ev.venue}, ${ev.city}`, 14, y);
      y += 7;
      doc.text(
        `Date : ${format(new Date(ev.starts_at), "EEEE d MMMM yyyy 'à' HH:mm", { locale: fr })}`,
        14,
        y,
      );
      y += 7;
    }
    doc.text(`Acheteur : ${t.buyer_name ?? "—"}`, 14, y);
    y += 7;
    doc.text(`Quantité : ${t.quantity}`, 14, y);
    y += 7;
    doc.text(
      `Montant : ${t.total_price === 0 ? "Gratuit" : `${t.total_price} ${t.currency}`}`,
      14,
      y,
    );

    doc.addImage(qrPng, "PNG", W - 70, 45, 56, 56);
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.text("Scannez à l'entrée", W - 42, 106, { align: "center" });

    doc.setDrawColor(220, 220, 220);
    doc.setFillColor(248, 248, 250);
    doc.roundedRect(14, 120, W - 28, 26, 3, 3, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(120, 120, 120);
    doc.text("CODE BILLET", 20, 130);
    doc.setFont("courier", "bold");
    doc.setFontSize(20);
    doc.setTextColor(20, 20, 20);
    doc.text(t.ticket_code, 20, 141);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(16, 185, 129);
    doc.text(`STATUT : ${t.status.toUpperCase()}`, W - 20, 138, { align: "right" });

    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(160, 160, 160);
    doc.text(
      "Ce billet est strictement personnel. Présentez ce QR code à l'entrée. Toute reproduction est interdite.",
      W / 2,
      285,
      { align: "center", maxWidth: 180 },
    );

    doc.save(`billet-${t.ticket_code}.pdf`);
  } catch (e) {
    console.error(e);
    toast.error("Impossible de générer le PDF");
  }
};

const shareTicket = async (t: TicketRow) => {
  const ev = t.party_events;
  const text = `Mon billet pour ${ev?.name ?? "l'événement"} — Code ${t.ticket_code}`;
  const url = window.location.href;
  try {
    if (navigator.share && (!navigator.canShare || navigator.canShare({ url, text }))) {
      await navigator.share({ title: ev?.name ?? "NexvenHub", text, url });
      return;
    }
  } catch (err: unknown) {
    if ((err as { name?: string })?.name === "AbortError") return;
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast.success("Lien copié");
  } catch {
    window.prompt("Copiez votre billet :", `${text}\n${url}`);
  }
};

const MyTickets = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [filter, setFilter] = useState<"all" | "upcoming" | "past">("upcoming");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!loading && !user) navigate("/auth");
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("tickets")
      .select("*, party_events(name, venue, city, starts_at, image_url)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => setTickets((data as unknown as TicketRow[]) || []));
  }, [user]);

  const filtered = useMemo(() => {
    const now = Date.now();
    return tickets.filter((t) => {
      const startsAt = t.party_events?.starts_at
        ? new Date(t.party_events.starts_at).getTime()
        : 0;
      if (filter === "upcoming" && startsAt && startsAt < now) return false;
      if (filter === "past" && (!startsAt || startsAt >= now)) return false;
      if (query) {
        const q = query.toLowerCase();
        const name = (t.party_events?.name ?? "").toLowerCase();
        const code = t.ticket_code.toLowerCase();
        if (!name.includes(q) && !code.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, filter, query]);

  const stats = useMemo(() => {
    const now = Date.now();
    return {
      total: tickets.length,
      upcoming: tickets.filter(
        (t) =>
          t.party_events?.starts_at &&
          new Date(t.party_events.starts_at).getTime() >= now,
      ).length,
      paid: tickets.filter((t) => t.status === "paid").length,
    };
  }, [tickets]);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/50">
        <div
          aria-hidden
          className="absolute inset-0 opacity-70"
          style={{ background: "var(--gradient-mesh)" }}
        />
        <div className="container relative mx-auto px-4 py-12 md:py-16">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur">
                <Ticket className="h-3 w-3" /> Mon portefeuille
              </span>
              <h1 className="mt-3 font-display text-4xl font-bold tracking-tight md:text-5xl">
                Mes billets
              </h1>
              <p className="mt-2 max-w-xl text-muted-foreground">
                Tous vos accès en un coup d'œil. Le QR code suffit à l'entrée.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { v: stats.total, l: "Total" },
                { v: stats.upcoming, l: "À venir" },
                { v: stats.paid, l: "Validés" },
              ].map((s) => (
                <div
                  key={s.l}
                  className="min-w-[88px] rounded-2xl border border-border/60 bg-card/60 px-4 py-3 text-center shadow-soft backdrop-blur"
                >
                  <div className="font-display text-2xl font-bold text-primary">{s.v}</div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {s.l}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Toolbar */}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un événement ou un code…"
                className="h-11 rounded-full border-border/60 bg-card/60 pl-9 backdrop-blur"
              />
            </div>
            <div className="inline-flex rounded-full border border-border/60 bg-card/60 p-1 backdrop-blur">
              {(["upcoming", "all", "past"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setFilter(k)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                    filter === k
                      ? "bg-foreground text-background shadow-soft"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {k === "upcoming" ? "À venir" : k === "all" ? "Tous" : "Passés"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <main className="container mx-auto px-4 py-10">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border/60 bg-card/40 p-16 text-center">
            <Sparkles className="mx-auto mb-4 h-10 w-10 text-muted-foreground/70" />
            <p className="font-display text-xl font-bold">Aucun billet ici</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Découvrez les événements disponibles et réservez votre place.
            </p>
            <Button asChild variant="hero" className="mt-6">
              <Link to="/soirees">Explorer les événements</Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((t, i) => {
              const s = statusBadge[t.status];
              const ev = t.party_events;
              const startsAt = ev?.starts_at ? new Date(ev.starts_at) : null;
              const isUpcoming = startsAt ? startsAt.getTime() >= Date.now() : false;

              return (
                <article
                  key={t.id}
                  className="group relative animate-fade-up overflow-hidden rounded-[28px] border border-border/60 bg-card shadow-elegant transition-all duration-500 hover:-translate-y-1 hover:shadow-luxe"
                  style={{ animationDelay: `${i * 60}ms` }}
                >
                  {/* Glow accent */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full opacity-0 blur-3xl transition-opacity duration-700 group-hover:opacity-60"
                    style={{ background: "hsl(var(--primary) / 0.5)" }}
                  />

                  {/* Cover */}
                  <div
                    className="relative h-36 w-full overflow-hidden bg-cover bg-center"
                    style={{
                      backgroundImage: ev?.image_url
                        ? `url(${ev.image_url})`
                        : "var(--gradient-coral)",
                    }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-card via-card/30 to-transparent" />
                    <div className="absolute left-4 top-4 flex items-center gap-2">
                      <Badge className={`${s.className} border-0 backdrop-blur`}>{s.label}</Badge>
                      {isUpcoming && (
                        <Badge className="border-0 bg-white/80 text-foreground backdrop-blur">
                          <Clock className="mr-1 h-3 w-3" /> À venir
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    <h3 className="font-display text-xl font-bold leading-tight tracking-tight">
                      {ev?.name ?? "Événement"}
                    </h3>
                    {ev && (
                      <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3 w-3" /> {ev.venue}, {ev.city}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(ev.starts_at), "EEE d MMM • HH:mm", { locale: fr })}
                        </p>
                      </div>
                    )}

                    {/* Perforated separator */}
                    <div className="relative my-5">
                      <div className="border-t border-dashed border-border" />
                      <div className="absolute -left-7 -top-3 h-6 w-6 rounded-full bg-background" />
                      <div className="absolute -right-7 -top-3 h-6 w-6 rounded-full bg-background" />
                    </div>

                    {/* QR + details */}
                    <div className="grid grid-cols-[1fr_auto] items-end gap-4">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          Code billet
                        </p>
                        <p className="font-mono text-sm font-bold tracking-[0.15em]">
                          {t.ticket_code}
                        </p>
                        <p className="mt-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                          × {t.quantity}
                        </p>
                        <p className="font-display text-2xl font-bold text-primary">
                          {t.total_price === 0 ? "Gratuit" : `${t.total_price} ${t.currency}`}
                        </p>
                      </div>
                      <div
                        data-qr={t.id}
                        className="rounded-xl bg-white p-2 shadow-inner ring-1 ring-border"
                      >
                        <QRCodeSVG value={t.ticket_code} size={88} level="H" />
                      </div>
                    </div>

                    <div className="mt-5 flex gap-2">
                      <Button
                        variant="luxe"
                        size="sm"
                        className="flex-1"
                        onClick={() => downloadTicketPdf(t)}
                      >
                        <Download className="h-3.5 w-3.5" /> PDF
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => shareTicket(t)}
                      >
                        <Share2 className="h-3.5 w-3.5" /> Partager
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default MyTickets;
