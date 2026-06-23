import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { format, isToday, isYesterday } from "date-fns";
import { fr } from "date-fns/locale";
import { Loader2, Send, MessageCircle, ArrowLeft, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Header } from "@/components/landing/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { NewConversationDialog } from "@/components/NewConversationDialog";

type Conversation = {
  id: string;
  provider_id: string | null;
  client_id: string;
  recipient_id: string | null;
  last_message_at: string;
  provider?: { name: string; image_url: string | null; owner_id: string | null } | null;
  client_profile?: { display_name: string | null; avatar_url: string | null } | null;
  recipient_profile?: { display_name: string | null; avatar_url: string | null } | null;
  last_message?: string | null;
  unread_count?: number;
};

type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  read: boolean;
  created_at: string;
};

const formatTimeLabel = (iso: string) => {
  const d = new Date(iso);
  if (isToday(d)) return format(d, "HH:mm");
  if (isYesterday(d)) return "Hier";
  return format(d, "d MMM", { locale: fr });
};

const Messages = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeId = searchParams.get("conversation");

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [typingByConv, setTypingByConv] = useState<Record<string, string | null>>({});
  const typingTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const typingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastTypingSentRef = useRef<number>(0);

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth", { replace: true });
  }, [user, authLoading, navigate]);

  // Load conversations
  const loadConversations = async () => {
    if (!user) return;
    setLoading(true);
    // Get owned provider ids
    const { data: ownedProviders } = await supabase
      .from("providers")
      .select("id")
      .eq("owner_id", user.id);
    const ownedIds = (ownedProviders ?? []).map((p) => p.id);

    let query = supabase
      .from("conversations")
      .select("id,provider_id,client_id,recipient_id,last_message_at")
      .order("last_message_at", { ascending: false });

    // Match: I'm the client, OR I'm the direct recipient, OR I own the provider
    const orParts = [`client_id.eq.${user.id}`, `recipient_id.eq.${user.id}`];
    if (ownedIds.length > 0) orParts.push(`provider_id.in.(${ownedIds.join(",")})`);
    query = query.or(orParts.join(","));

    const { data, error } = await query;
    const baseConvs = (error ? [] : (data ?? [])) as any[];

    const providerIds = Array.from(new Set(baseConvs.map((c) => c.provider_id).filter(Boolean)));
    let providerMap = new Map<string, { name: string; image_url: string | null; owner_id: string | null }>();
    if (providerIds.length) {
      const { data: providers } = await supabase
        .from("providers")
        .select("id, name, image_url, owner_id")
        .in("id", providerIds);
      providerMap = new Map(
        (providers ?? []).map((p: any) => [p.id, { name: p.name, image_url: p.image_url, owner_id: p.owner_id }]),
      );
    }

    // Fetch profiles for both client_id and recipient_id
    const userIds = Array.from(
      new Set(baseConvs.flatMap((c) => [c.client_id, c.recipient_id]).filter(Boolean)),
    );
    let profileMap = new Map<string, { display_name: string | null; avatar_url: string | null }>();
    if (userIds.length) {
      const { data: profs } = await (supabase as any).rpc("get_public_profiles", { _user_ids: userIds });
      profileMap = new Map((profs ?? []).map((p: any) => [p.user_id, { display_name: p.display_name, avatar_url: p.avatar_url }]));
    }
    const enriched = baseConvs.map((c) => ({
      ...c,
      provider: c.provider_id ? providerMap.get(c.provider_id) ?? null : null,
      client_profile: profileMap.get(c.client_id) ?? null,
      recipient_profile: c.recipient_id ? profileMap.get(c.recipient_id) ?? null : null,
    }));

    // Compute counterpart user id for dedup (skip self-conversations)
    const counterpartId = (c: any): string | null => {
      if (c.recipient_id) {
        return c.client_id === user.id ? c.recipient_id : c.client_id;
      }
      if (c.provider_id) {
        const ownerId = c.provider?.owner_id ?? null;
        if (ownerId === user.id) return c.client_id;
        return ownerId; // may be null for ownerless providers
      }
      return null;
    };

    // Sort by most recent then dedup by counterpart, keeping the freshest
    const sorted = [...enriched].sort(
      (a, b) => new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime(),
    );
    const seen = new Set<string>();
    const deduped = sorted.filter((c) => {
      const key = counterpartId(c) ?? `conv:${c.id}`;
      if (key === user.id) return false; // skip self chats
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    // Fetch unread counts (messages not from me, unread) for visible conversations
    const convIds = deduped.map((c) => c.id);
    const unreadByConv = new Map<string, number>();
    if (convIds.length) {
      const { data: unreadRows } = await supabase
        .from("chat_messages")
        .select("conversation_id")
        .in("conversation_id", convIds)
        .eq("read", false)
        .neq("sender_id", user.id);
      for (const row of unreadRows ?? []) {
        const k = (row as any).conversation_id as string;
        unreadByConv.set(k, (unreadByConv.get(k) ?? 0) + 1);
      }
    }
    const withUnread = deduped.map((c) => ({ ...c, unread_count: unreadByConv.get(c.id) ?? 0 }));
    setConversations(withUnread as unknown as Conversation[]);
    setLoading(false);
  };

  useEffect(() => {
    if (!user) return;
    loadConversations();

    const channel = supabase
      .channel(`conversations-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations" },
        () => loadConversations(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_messages" },
        () => loadConversations(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Auto-pick first conversation on desktop only (mobile keeps the list view)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const isDesktop = window.matchMedia("(min-width: 768px)").matches;
    if (isDesktop && !activeId && conversations.length > 0) {
      setSearchParams({ conversation: conversations[0].id }, { replace: true });
    }
  }, [conversations, activeId, setSearchParams]);

  // Global presence: track which users are online
  useEffect(() => {
    if (!user) return;
    const channel = supabase.channel("presence:online", {
      config: { presence: { key: user.id } },
    });
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState() as Record<string, unknown[]>;
        setOnlineUsers(new Set(Object.keys(state)));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Typing channel for the active conversation
  useEffect(() => {
    if (!activeId || !user) return;
    const channel = supabase.channel(`typing:${activeId}`, {
      config: { broadcast: { self: false } },
    });
    typingChannelRef.current = channel;
    channel
      .on("broadcast", { event: "typing" }, (payload) => {
        const senderId = (payload.payload as any)?.user_id as string | undefined;
        if (!senderId || senderId === user.id) return;
        setTypingByConv((prev) => ({ ...prev, [activeId]: senderId }));
        if (typingTimers.current[activeId]) clearTimeout(typingTimers.current[activeId]);
        typingTimers.current[activeId] = setTimeout(() => {
          setTypingByConv((prev) => ({ ...prev, [activeId]: null }));
        }, 3500);
      })
      .on("broadcast", { event: "stop_typing" }, (payload) => {
        const senderId = (payload.payload as any)?.user_id as string | undefined;
        if (!senderId || senderId === user.id) return;
        setTypingByConv((prev) => ({ ...prev, [activeId]: null }));
      })
      .subscribe();
    return () => {
      typingChannelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [activeId, user]);

  // Load messages for active conversation + realtime
  useEffect(() => {
    if (!activeId || !user) {
      setMessages([]);
      return;
    }
    const markConversationRead = async () => {
      const { error } = await supabase
        .from("chat_messages")
        .update({ read: true })
        .eq("conversation_id", activeId)
        .eq("read", false)
        .neq("sender_id", user.id);
      if (!error) {
        // Optimistically clear the unread badge for this conversation
        setConversations((prev) =>
          prev.map((c) => (c.id === activeId ? { ...c, unread_count: 0 } : c)),
        );
        setMessages((prev) =>
          prev.map((m) => (m.sender_id !== user.id && !m.read ? { ...m, read: true } : m)),
        );
      }
    };

    const load = async () => {
      setLoadingMessages(true);
      const { data } = await supabase
        .from("chat_messages")
        .select("*")
        .eq("conversation_id", activeId)
        .order("created_at", { ascending: true });
      setMessages((data ?? []) as ChatMessage[]);
      setLoadingMessages(false);
      await markConversationRead();
    };
    load();

    const channel = supabase
      .channel(`messages-${activeId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `conversation_id=eq.${activeId}` },
        (payload) => {
          const m = payload.new as ChatMessage;
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
          if (m.sender_id !== user.id) {
            supabase
              .from("chat_messages")
              .update({ read: true })
              .eq("id", m.id)
              .then(() => {
                setConversations((prev) =>
                  prev.map((c) => (c.id === activeId ? { ...c, unread_count: 0 } : c)),
                );
              });
          }
        },
      )
      .subscribe();

    // Re-mark as read when the tab/window regains focus
    const onVisible = () => {
      if (document.visibilityState === "visible") markConversationRead();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", markConversationRead);

    return () => {
      supabase.removeChannel(channel);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", markConversationRead);
    };
  }, [activeId, user]);

  // Auto-scroll to last message
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  );

  const counterpartLabel = (c: Conversation) => {
    if (!user) return "—";
    // Direct user-to-user
    if (c.recipient_id) {
      const otherIsRecipient = c.client_id === user.id;
      const profile = otherIsRecipient ? c.recipient_profile : c.client_profile;
      return profile?.display_name ?? "Utilisateur";
    }
    const isClient = c.client_id === user.id;
    if (isClient) return c.provider?.name ?? "Prestataire";
    return c.client_profile?.display_name ?? "Client";
  };

  const counterpartAvatar = (c: Conversation) => {
    if (!user) return null;
    if (c.recipient_id) {
      const otherIsRecipient = c.client_id === user.id;
      const profile = otherIsRecipient ? c.recipient_profile : c.client_profile;
      return profile?.avatar_url ?? null;
    }
    const isClient = c.client_id === user.id;
    return isClient ? c.provider?.image_url : c.client_profile?.avatar_url ?? null;
  };

  // Returns the auth user id of the conversation counterpart (for presence/typing)
  const counterpartUserId = (c: Conversation): string | null => {
    if (!user) return null;
    if (c.recipient_id) {
      return c.client_id === user.id ? c.recipient_id : c.client_id;
    }
    const ownerId = (c.provider as any)?.owner_id ?? null;
    if (ownerId === user.id) return c.client_id;
    return ownerId;
  };

  const filtered = conversations.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const haystacks = [
      counterpartLabel(c),
      c.provider?.name ?? "",
      c.client_profile?.display_name ?? "",
      c.recipient_profile?.display_name ?? "",
    ];
    return haystacks.some((s) => s.toLowerCase().includes(q));
  });

  const broadcastTyping = (event: "typing" | "stop_typing") => {
    const ch = typingChannelRef.current;
    if (!ch || !user) return;
    ch.send({ type: "broadcast", event, payload: { user_id: user.id } });
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!user || !activeId) return;
    if (value.trim().length === 0) {
      broadcastTyping("stop_typing");
      lastTypingSentRef.current = 0;
      return;
    }
    const now = Date.now();
    if (now - lastTypingSentRef.current > 1500) {
      broadcastTyping("typing");
      lastTypingSentRef.current = now;
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeId || !draft.trim() || sending) return;
    const content = draft.trim().slice(0, 2000);
    setSending(true);
    const optimistic: ChatMessage = {
      id: `tmp-${Date.now()}`,
      conversation_id: activeId,
      sender_id: user.id,
      content,
      read: false,
      created_at: new Date().toISOString(),
    };
    setMessages((m) => [...m, optimistic]);
    setDraft("");
    broadcastTyping("stop_typing");
    lastTypingSentRef.current = 0;
    const { error, data } = await supabase
      .from("chat_messages")
      .insert({ conversation_id: activeId, sender_id: user.id, content })
      .select()
      .single();
    setSending(false);
    if (error) {
      setMessages((m) => m.filter((x) => x.id !== optimistic.id));
      toast({ title: "Échec de l'envoi", description: error.message, variant: "destructive" });
      return;
    }
    setMessages((m) =>
      m.map((x) => (x.id === optimistic.id ? (data as ChatMessage) : x)),
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-0 py-0 md:px-4 md:py-8">
        <div className="grid h-[calc(100dvh-4rem)] grid-cols-1 overflow-hidden border-y border-border/60 bg-card md:h-[calc(100dvh-8rem)] md:grid-cols-[320px_1fr] md:rounded-2xl md:border">
          {/* Sidebar */}
          <aside
            className={cn(
              "flex flex-col border-r border-border/60",
              activeId && "hidden md:flex",
            )}
          >
            <div className="border-b border-border/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <h1 className="font-display text-xl font-bold">Messages</h1>
                <NewConversationDialog
                  onCreated={(id) => {
                    setSearchParams({ conversation: id });
                    loadConversations();
                  }}
                />
              </div>
              <div className="relative mt-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un utilisateur ou un événement…"
                  className="pl-9 pr-9"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Effacer la recherche"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <span className="text-lg leading-none">×</span>
                  </button>
                )}
              </div>
              {search && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {filtered.length} résultat{filtered.length > 1 ? "s" : ""}
                </p>
              )}
            </div>
            <div className="flex-1 overflow-y-auto">
              {loading ? (
                <div className="space-y-2 p-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 rounded-lg" />
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  <MessageCircle className="mx-auto mb-3 h-8 w-8 opacity-40" />
                  Aucune conversation pour le moment.
                </div>
              ) : (
                <ul>
                  {filtered.map((c) => {
                    const active = c.id === activeId;
                    const avatar = counterpartAvatar(c);
                    const label = counterpartLabel(c);
                    const unread = c.unread_count ?? 0;
                    const hasUnread = unread > 0 && !active;
                    const otherId = counterpartUserId(c);
                    const isOnline = !!otherId && onlineUsers.has(otherId);
                    return (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => setSearchParams({ conversation: c.id })}
                          className={cn(
                            "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50",
                            active && "bg-muted",
                          )}
                        >
                          <div className="relative shrink-0">
                            <Avatar className="h-11 w-11">
                              {avatar && <AvatarImage src={avatar} />}
                              <AvatarFallback>{label.charAt(0).toUpperCase()}</AvatarFallback>
                            </Avatar>
                            {isOnline && (
                              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" />
                            )}
                            {hasUnread && (
                              <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-card bg-primary" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={cn(
                                  "truncate",
                                  hasUnread ? "font-bold text-foreground" : "font-semibold",
                                )}
                              >
                                {label}
                              </span>
                              <span
                                className={cn(
                                  "shrink-0 text-[11px]",
                                  hasUnread ? "font-semibold text-primary" : "text-muted-foreground",
                                )}
                              >
                                {formatTimeLabel(c.last_message_at)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className={cn(
                                  "truncate text-xs",
                                  typingByConv[c.id] && typingByConv[c.id] === otherId
                                    ? "font-semibold text-primary"
                                    : hasUnread
                                      ? "font-semibold text-foreground"
                                      : "text-muted-foreground",
                                )}
                              >
                                {typingByConv[c.id] && typingByConv[c.id] === otherId
                                  ? "en train d'écrire…"
                                  : hasUnread
                                    ? `${unread} nouveau${unread > 1 ? "x" : ""} message${unread > 1 ? "s" : ""}`
                                    : isOnline
                                      ? "En ligne"
                                      : "Hors ligne"}
                              </p>
                              {hasUnread && (
                                <span className="ml-auto inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
                                  {unread > 99 ? "99+" : unread}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          {/* Chat panel */}
          <section
            className={cn(
              "flex min-h-0 flex-col",
              !activeId && "hidden md:flex",
            )}
          >
            {activeConversation ? (
              <>
                <div className="flex items-center gap-3 border-b border-border/60 px-4 py-3">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="md:hidden"
                    onClick={() => setSearchParams({})}
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  {(() => {
                    const otherId = counterpartUserId(activeConversation);
                    const isOnline = !!otherId && onlineUsers.has(otherId);
                    const typingFromOther = typingByConv[activeConversation.id];
                    const isTyping = !!typingFromOther && typingFromOther === otherId;
                    return (
                      <>
                        <div className="relative">
                          <Avatar className="h-10 w-10">
                            {counterpartAvatar(activeConversation) && (
                              <AvatarImage src={counterpartAvatar(activeConversation) as string} />
                            )}
                            <AvatarFallback>
                              {counterpartLabel(activeConversation).charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span
                            className={cn(
                              "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card",
                              isOnline ? "bg-emerald-500" : "bg-muted-foreground/40",
                            )}
                            aria-label={isOnline ? "En ligne" : "Hors ligne"}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-display text-base font-semibold">
                            {counterpartLabel(activeConversation)}
                          </p>
                          {isTyping ? (
                            <p className="flex items-center gap-1.5 text-xs text-primary">
                              <span className="inline-flex gap-0.5">
                                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
                              </span>
                              en train d'écrire…
                            </p>
                          ) : (
                            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <span
                                className={cn(
                                  "h-2 w-2 rounded-full",
                                  isOnline ? "bg-emerald-500" : "bg-muted-foreground/40",
                                )}
                              />
                              {isOnline ? "En ligne" : "Hors ligne"}
                            </p>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>

                <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto bg-muted/20 p-4">
                  {loadingMessages ? (
                    <div className="space-y-3">
                      <Skeleton className="ml-auto h-12 w-2/3 rounded-2xl" />
                      <Skeleton className="h-12 w-2/3 rounded-2xl" />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {messages.map((m, i) => {
                        const mine = m.sender_id === user?.id;
                        const showTime =
                          i === 0 ||
                          new Date(m.created_at).getTime() -
                            new Date(messages[i - 1].created_at).getTime() >
                            5 * 60 * 1000;
                        return (
                          <div key={m.id}>
                            {showTime && (
                              <p className="my-3 text-center text-[11px] text-muted-foreground">
                                {format(new Date(m.created_at), "EEEE d MMMM · HH:mm", {
                                  locale: fr,
                                })}
                              </p>
                            )}
                            <div
                              className={cn(
                                "flex",
                                mine ? "justify-end" : "justify-start",
                              )}
                            >
                              <div
                                className={cn(
                                  "max-w-[80%] rounded-2xl px-4 py-2 text-sm leading-relaxed shadow-sm",
                                  mine
                                    ? "rounded-br-md bg-primary text-primary-foreground"
                                    : "rounded-bl-md bg-card border border-border/60",
                                )}
                              >
                                {m.content}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {messages.length === 0 && (
                        <p className="py-12 text-center text-sm text-muted-foreground">
                          Aucun message. Démarrez la conversation 👋
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <form
                  onSubmit={sendMessage}
                  className="flex shrink-0 items-center gap-2 border-t border-border/60 bg-card p-3"
                >
                  <Input
                    value={draft}
                    onChange={(e) => handleDraftChange(e.target.value)}
                    onBlur={() => broadcastTyping("stop_typing")}
                    placeholder="Écrivez votre message…"
                    maxLength={2000}
                    autoComplete="off"
                  />
                  <Button type="submit" variant="hero" size="icon" disabled={!draft.trim() || sending}>
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center text-center text-muted-foreground">
                <div>
                  <MessageCircle className="mx-auto mb-3 h-10 w-10 opacity-40" />
                  <p>Sélectionnez une conversation pour commencer</p>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

export default Messages;
