import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Plus, Search } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

type PublicProfile = {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
};

export function NewConversationDialog({ onCreated }: { onCreated?: (conversationId: string) => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PublicProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [creatingFor, setCreatingFor] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      setLoading(true);
      const { data, error } = await supabase.rpc("search_users", { _q: q.trim() });
      if (error) setResults([]);
      else setResults(((data ?? []) as PublicProfile[]).filter((p) => p.user_id !== user?.id));
      setLoading(false);
    }, 200);
    return () => clearTimeout(t);
  }, [q, open, user?.id]);

  const startConversation = async (recipient: PublicProfile) => {
    if (!user) return;
    setCreatingFor(recipient.user_id);
    const { data, error } = await supabase.rpc("get_or_create_direct_conversation", {
      _other: recipient.user_id,
    });
    setCreatingFor(null);
    if (error || !data) {
      toast.error(error?.message ?? "Impossible de démarrer la conversation");
      return;
    }
    const convId = data as string;
    setOpen(false);
    if (onCreated) onCreated(convId);
    else navigate(`/messages?conversation=${convId}`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="hero" className="gap-1">
          <Plus className="h-4 w-4" /> Nouveau
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Démarrer une conversation</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher un utilisateur…"
            className="pl-9"
          />
        </div>
        <div className="max-h-80 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : results.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Aucun utilisateur trouvé</p>
          ) : (
            <ul className="space-y-1">
              {results.map((p) => (
                <li key={p.user_id}>
                  <button
                    type="button"
                    onClick={() => startConversation(p)}
                    disabled={creatingFor === p.user_id}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted"
                  >
                    <Avatar className="h-9 w-9">
                      {p.avatar_url && <AvatarImage src={p.avatar_url} />}
                      <AvatarFallback>
                        {(p.display_name ?? "?").charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="flex-1 truncate text-sm font-medium">
                      {p.display_name ?? "Utilisateur"}
                    </span>
                    {creatingFor === p.user_id && (
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
