import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

type Props = {
  targetType: "provider" | "event" | "review" | "message" | "user";
  targetId: string;
  variant?: "ghost" | "outline";
  size?: "sm" | "icon";
};

export function ReportButton({ targetType, targetId, variant = "ghost", size = "sm" }: Props) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!user) {
      toast.error("Connectez-vous pour signaler");
      return;
    }
    if (!reason.trim()) {
      toast.error("Indiquez une raison");
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("reports").insert({
      reporter_id: user.id,
      target_type: targetType,
      target_id: targetId,
      reason: reason.trim(),
      details: details.trim() || null,
    });
    setSubmitting(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Signalement envoyé");
      setOpen(false);
      setReason("");
      setDetails("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size={size}>
          <Flag className="h-4 w-4" />
          {size !== "icon" && <span className="ml-1">Signaler</span>}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Signaler ce contenu</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Raison</Label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex: contenu inapproprié" />
          </div>
          <div>
            <Label>Détails (optionnel)</Label>
            <Textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Annuler
          </Button>
          <Button onClick={submit} disabled={submitting}>
            Envoyer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
