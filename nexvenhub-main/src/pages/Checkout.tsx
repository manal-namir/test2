import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ArrowLeft,
  CreditCard,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Calendar,
  MapPin,
  Ticket as TicketIcon,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

type TicketRow = {
  id: string;
  event_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  currency: string;
  status: string;
  buyer_name: string | null;
  buyer_email: string | null;
};

type EventRow = {
  name: string;
  venue: string;
  city: string;
  starts_at: string;
  image_url: string | null;
  category: string | null;
};

const formatCardNumber = (v: string) =>
  v.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
const formatExpiry = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length <= 2 ? d : `${d.slice(0, 2)}/${d.slice(2)}`;
};

const detectBrand = (digits: string) => {
  if (/^4/.test(digits)) return "VISA";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "MC";
  if (/^3[47]/.test(digits)) return "AMEX";
  return "CARD";
};

const Checkout = () => {
  const { ticketId } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [ticket, setTicket] = useState<TicketRow | null>(null);
  const [event, setEvent] = useState<EventRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [step, setStep] = useState<"form" | "processing" | "success">("form");

  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    (async () => {
      const { data: t, error } = await supabase
        .from("tickets")
        .select("id,event_id,quantity,unit_price,total_price,currency,status,buyer_name,buyer_email")
        .eq("id", ticketId!)
        .maybeSingle();
      if (error || !t) {
        toast.error("Billet introuvable");
        navigate("/soirees");
        return;
      }
      setTicket(t as TicketRow);
      setCardName(t.buyer_name ?? "");
      const { data: e } = await supabase
        .from("party_events")
        .select("name,venue,city,starts_at,image_url,category")
        .eq("id", t.event_id)
        .maybeSingle();
      if (e) setEvent(e as EventRow);
      setLoading(false);
    })();
  }, [ticketId, user, authLoading, navigate]);

  const digits = cardNumber.replace(/\s/g, "");
  const brand = useMemo(() => detectBrand(digits), [digits]);

  const pay = async () => {
    if (cardName.trim().length < 2) return toast.error("Nom du titulaire requis");
    if (digits.length < 13) return toast.error("Numéro de carte invalide");
    if (!/^\d{2}\/\d{2}$/.test(expiry)) return toast.error("Date d'expiration invalide (MM/AA)");
    if (!/^\d{3,4}$/.test(cvc)) return toast.error("CVC invalide");

    setPaying(true);
    setStep("processing");
    await new Promise((r) => setTimeout(r, 1200));

    const { error } = await supabase
      .from("tickets")
      .update({
        status: "paid",
        payment_ref: `card_${digits.slice(-4)}_${Date.now()}`,
      })
      .eq("id", ticket!.id);
    setPaying(false);
    if (error) {
      setStep("form");
      toast.error("Le paiement a échoué");
      return;
    }
    setStep("success");
    setTimeout(() => navigate("/billets"), 1600);
  };

  if (loading || !ticket) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const heroBg = event?.image_url
    ? `linear-gradient(180deg, hsl(var(--surface-deep) / 0.55), hsl(var(--surface-deep) / 0.92)), url(${event.image_url})`
    : "var(--gradient-hero)";

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      {/* Mesh ambient */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{ background: "var(--gradient-mesh)" }}
      />

      <div className="relative grid min-h-screen lg:grid-cols-2">
        {/* LEFT — immersive event panel */}
        <aside
          className="relative flex min-h-[42vh] flex-col justify-between overflow-hidden p-8 text-white lg:min-h-screen lg:p-12"
          style={{
            backgroundImage: heroBg,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(60% 50% at 20% 0%, hsl(var(--primary) / 0.35), transparent 60%), radial-gradient(50% 50% at 100% 100%, hsl(340 80% 60% / 0.28), transparent 60%)",
            }}
          />

          <div className="relative z-10 flex items-center justify-between">
            <Link
              to="/soirees"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur transition hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Retour
            </Link>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium backdrop-blur">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" /> Paiement sécurisé
            </div>
          </div>

          <div className="relative z-10 mt-auto space-y-5">
            {event?.category && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.15em] backdrop-blur">
                <Sparkles className="h-3 w-3" /> {event.category}
              </span>
            )}
            <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight md:text-5xl lg:text-6xl">
              {event?.name ?? "Événement"}
            </h1>

            {event && (
              <div className="space-y-2 text-sm text-white/85">
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" /> {event.venue} — {event.city}
                </p>
                <p className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  {format(new Date(event.starts_at), "EEEE d MMMM yyyy 'à' HH:mm", { locale: fr })}
                </p>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 pt-4">
              {[
                { v: "100%", l: "Chiffré" },
                { v: "QR", l: "Instantané" },
                { v: "24h", l: "Annulable" },
              ].map((s) => (
                <div
                  key={s.l}
                  className="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur"
                >
                  <div className="font-display text-lg font-bold">{s.v}</div>
                  <div className="text-[10px] uppercase tracking-wider text-white/70">{s.l}</div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* RIGHT — checkout */}
        <section className="relative flex flex-col px-5 py-10 sm:px-10 lg:px-14 lg:py-16">
          {step === "success" ? (
            <div className="m-auto max-w-md text-center animate-fade-up">
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <h2 className="font-display text-3xl font-bold">Paiement confirmé</h2>
              <p className="mt-2 text-muted-foreground">Vos billets vous attendent…</p>
              <Loader2 className="mx-auto mt-6 h-5 w-5 animate-spin text-primary" />
            </div>
          ) : step === "processing" ? (
            <div className="m-auto max-w-md text-center">
              <div className="relative mx-auto mb-6 h-20 w-20">
                <div className="absolute inset-0 animate-ping rounded-full bg-primary/30" />
                <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-coral text-primary-foreground shadow-glow">
                  <Lock className="h-8 w-8" />
                </div>
              </div>
              <h2 className="font-display text-2xl font-bold">Traitement sécurisé…</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Validation du paiement auprès de votre banque.
              </p>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-lg animate-fade-up">
              <div className="mb-8">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-secondary/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <TicketIcon className="h-3 w-3" /> Étape 2 / 2 — Paiement
                </span>
                <h2 className="mt-4 font-display text-3xl font-bold tracking-tight md:text-4xl">
                  Finalisez votre commande
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Paiement chiffré. Vos billets seront disponibles immédiatement.
                </p>
              </div>

              {/* Order summary chip */}
              <div className="mb-6 flex items-center justify-between rounded-2xl border border-border/60 bg-gradient-to-br from-secondary/60 to-card p-4 shadow-soft">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Billet × {ticket.quantity}
                  </p>
                  <p className="font-display text-xl font-bold">
                    {ticket.total_price === 0
                      ? "Gratuit"
                      : `${ticket.total_price} ${ticket.currency}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Total à payer
                  </p>
                  <p className="font-display text-2xl font-bold text-primary">
                    {ticket.total_price === 0
                      ? "0 MAD"
                      : `${ticket.total_price} ${ticket.currency}`}
                  </p>
                </div>
              </div>

              {/* Visual card preview */}
              <div
                className="relative mb-6 aspect-[16/9] w-full overflow-hidden rounded-2xl p-5 text-white shadow-luxe transition-transform duration-500 ease-out"
                style={{
                  background:
                    "linear-gradient(135deg, hsl(var(--surface-deep)) 0%, hsl(var(--primary-deep)) 60%, hsl(var(--primary)) 100%)",
                }}
              >
                <div
                  aria-hidden
                  className="absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-40 blur-3xl"
                  style={{ background: "hsl(var(--primary-glow))" }}
                />
                <div className="flex items-start justify-between">
                  <div className="text-xs uppercase tracking-[0.25em] text-white/70">NexvenHub</div>
                  <div className="rounded-md bg-white/15 px-2 py-1 text-[10px] font-bold tracking-wider backdrop-blur">
                    {brand}
                  </div>
                </div>
                <div className="mt-8 font-mono text-lg tracking-[0.2em] text-white/95">
                  {(cardNumber || "•••• •••• •••• ••••").padEnd(19, " ")}
                </div>
                <div className="mt-3 flex items-end justify-between text-xs">
                  <div>
                    <div className="text-[9px] uppercase tracking-wider text-white/60">Titulaire</div>
                    <div className="font-semibold uppercase tracking-wide">
                      {cardName || "VOTRE NOM"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase tracking-wider text-white/60">Expire</div>
                    <div className="font-mono font-semibold">{expiry || "MM/AA"}</div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="card-name">Nom du titulaire</Label>
                  <Input
                    id="card-name"
                    value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                    placeholder="Jean Dupont"
                    className="mt-1.5 h-12 rounded-xl"
                  />
                </div>
                <div>
                  <Label htmlFor="card-number">Numéro de carte</Label>
                  <div className="relative mt-1.5">
                    <Input
                      id="card-number"
                      inputMode="numeric"
                      autoComplete="cc-number"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                      placeholder="4242 4242 4242 4242"
                      className="h-12 rounded-xl pr-14 font-mono tracking-wider"
                    />
                    <CreditCard className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="exp">Expiration</Label>
                    <Input
                      id="exp"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      value={expiry}
                      onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                      placeholder="MM/AA"
                      className="mt-1.5 h-12 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <Label htmlFor="cvc">CVC</Label>
                    <Input
                      id="cvc"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      value={cvc}
                      onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      placeholder="123"
                      className="mt-1.5 h-12 rounded-xl font-mono"
                    />
                  </div>
                </div>

                <Button
                  variant="hero"
                  size="xl"
                  className="mt-4 w-full"
                  onClick={pay}
                  disabled={paying}
                >
                  {paying ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Lock className="h-5 w-5" />
                  )}
                  Payer{" "}
                  {ticket.total_price === 0
                    ? "Gratuit"
                    : `${ticket.total_price} ${ticket.currency}`}
                </Button>

                <div className="flex items-center justify-center gap-4 pt-1 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Lock className="h-3 w-3" /> Chiffrement 256-bit
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3 text-emerald-500" /> Démo — aucun débit réel
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default Checkout;
