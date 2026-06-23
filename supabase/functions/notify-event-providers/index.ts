import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Verify caller
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: userErr,
    } = await userClient.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { eventId } = await req.json();
    if (!eventId || typeof eventId !== "string") {
      return new Response(JSON.stringify({ error: "eventId required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(supabaseUrl, serviceKey);

    // Verify event ownership
    const { data: ev, error: evErr } = await admin
      .from("party_events")
      .select("id,name,city,starts_at,owner_id,venue")
      .eq("id", eventId)
      .single();
    if (evErr || !ev) {
      return new Response(JSON.stringify({ error: "Event not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (ev.owner_id !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch linked providers + owners
    const { data: links } = await admin
      .from("event_providers")
      .select("provider_id, providers:provider_id(name, owner_id)")
      .eq("event_id", eventId);

    const notifications = (links || [])
      .map((l: any) => {
        const ownerId = l.providers?.owner_id;
        if (!ownerId) return null;
        return {
          user_id: ownerId,
          type: "system",
          title: `Vous êtes invité à "${ev.name}"`,
          message: `${ev.venue}, ${ev.city} — ${new Date(ev.starts_at).toLocaleString("fr-FR")}`,
          link: `/soirees`,
          metadata: { event_id: ev.id, provider_id: l.provider_id },
        };
      })
      .filter(Boolean);

    let inserted = 0;
    if (notifications.length > 0) {
      const { error: insErr, count } = await admin
        .from("notifications")
        .insert(notifications, { count: "exact" });
      if (insErr) throw insErr;
      inserted = count ?? notifications.length;
    }

    return new Response(
      JSON.stringify({ success: true, notified: inserted }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("notify-event-providers error:", e);
    return new Response(
      JSON.stringify({ error: "Une erreur interne est survenue." }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
