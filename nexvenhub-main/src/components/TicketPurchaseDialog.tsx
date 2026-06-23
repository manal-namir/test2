import { useState } from "react";
import { Ticket, Minus, Plus, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useCurrency } from "@/contexts/CurrencyContext";

type Props = {
  eventId: string;
  eventName: string;
  unitPrice: number;
  buttonSize?: "sm" | "default";
};

export const TicketPurchaseDialog = ({ eventId, eventName, unitPrice, buttonSize = "default" }: Props) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { format } = useCurrency();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(user?.email ?? "");
  const [busy, setBusy] = useState(false);

  const total = quantity * unitPrice;

  const buy = async () => {
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!name.trim() || !email.trim()) {
      toast.error("Renseignez votre nom et e-mail");
      return;
    }
    setBusy(true);
    // Crée un billet "pending" puis redirige vers la page de paiement par carte.
    const { data, error } = await supabase
      .from("tickets")
      .insert({
        event_id: eventId,
        user_id: user.id,
        ticket_type: "standard",
        quantity,
        unit_price: 0,
        total_price: 0,
        currency: "MAD",
        status: "pending",
        buyer_name: name,
        buyer_email: email,
      })
      .select("id")
      .single();
    setBusy(false);
    if (error || !data) {
      toast.error("Impossible de créer le billet");
      return;
    }
    setOpen(false);
    navigate(`/paiement/${data.id}`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="luxe" size={buttonSize} className="w-full text-xs">
          <Ticket className="h-3.5 w-3.5" /> Acheter — {format(unitPrice, { freeLabel: "Gratuit" })}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Réserver — {eventName}</DialogTitle>
          <DialogDescription>Vos billets seront disponibles immédiatement avec un QR code unique.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>Quantité</Label>
            <div className="mt-2 flex items-center gap-3">
              <Button variant="outline" size="icon" onClick={() => setQuantity(Math.max(1, quantity - 1))}>
                <Minus className="h-4 w-4" />
              </Button>
              <span className="min-w-10 text-center text-2xl font-bold">{quantity}</span>
              <Button variant="outline" size="icon" onClick={() => setQuantity(Math.min(10, quantity + 1))}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div>
            <Label htmlFor="buyer-name">Nom complet</Label>
            <Input id="buyer-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jean Dupont" />
          </div>
          <div>
            <Label htmlFor="buyer-email">E-mail</Label>
            <Input id="buyer-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@email.com" />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-border/60 bg-secondary/40 p-4">
            <span className="text-sm text-muted-foreground">Total</span>
            <span className="font-display text-2xl font-bold">{format(total, { freeLabel: "Gratuit" })}</span>
          </div>

          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Paiement sécurisé. Annulation possible jusqu'à 24h avant l'événement.
          </p>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Annuler</Button>
          <Button variant="luxe" onClick={buy} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Confirmer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
