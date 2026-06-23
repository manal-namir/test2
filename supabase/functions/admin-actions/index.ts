import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type ActionPayload =
  | { action: "set_role"; user_id: string; role: "admin" | "client" | "organisateur" | "prestataire"; mode: "grant" | "revoke" }
  | { action: "delete_provider"; provider_id: string }
  | { action: "delete_event"; event_id: string }
  | { action: "resolve_report"; report_id: string; status: "resolved" | "rejected" }
  | { action: "hide_provider"; provider_id: string; hidden: boolean }
  | { action: "hide_event"; event_id: string; hidden: boolean };

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json(401, { error: "Unauthorized" });

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
  const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // 1) Verify caller identity via JWT
  const userClient = createClient(SUPABASE_URL, ANON, {
    global: { headers: { Authorization: authHeader } },
  });
  const token = authHeader.replace("Bearer ", "");
  const { data: claims, error: claimsErr } = await userClient.auth.getClaims(token);
  if (claimsErr || !claims?.claims?.sub) return json(401, { error: "Invalid token" });
  const adminId = claims.claims.sub as string;

  // 2) Re-verify admin role server-side using service role (bypass RLS, source of truth)
  const admin = createClient(SUPABASE_URL, SERVICE);
  const { data: roleRow, error: roleErr } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", adminId)
    .eq("role", "admin")
    .maybeSingle();
  if (roleErr) return json(500, { error: roleErr.message });
  if (!roleRow) {
    await admin.from("admin_audit_log").insert({
      admin_id: adminId,
      action: "access.denied",
      success: false,
      error_message: "Caller is not admin",
      ip_address: req.headers.get("x-forwarded-for") ?? null,
    });
    return json(403, { error: "Forbidden — admin role required" });
  }

  // 3) Parse + dispatch
  let payload: ActionPayload;
  try {
    payload = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON body" });
  }
  if (!payload?.action) return json(400, { error: "Missing 'action'" });

  const ip = req.headers.get("x-forwarded-for") ?? null;
  const log = async (
    action: string,
    target_type: string | null,
    target_id: string | null,
    metadata: Record<string, unknown>,
    success: boolean,
    error_message?: string,
  ) => {
    await admin.from("admin_audit_log").insert({
      admin_id: adminId,
      action,
      target_type,
      target_id,
      metadata,
      success,
      error_message: error_message ?? null,
      ip_address: ip,
    });
  };

  try {
    switch (payload.action) {
      case "set_role": {
        const { user_id, role, mode } = payload;
        if (!user_id || !role || !mode) return json(400, { error: "Missing fields" });
        if (mode === "grant") {
          const { error } = await admin
            .from("user_roles")
            .upsert({ user_id, role }, { onConflict: "user_id,role" });
          if (error) throw error;
        } else {
          const { error } = await admin
            .from("user_roles")
            .delete()
            .eq("user_id", user_id)
            .eq("role", role);
          if (error) throw error;
        }
        // The user_roles trigger also logs role.granted/revoked automatically.
        await log(`set_role.${mode}`, "user", user_id, { role }, true);
        return json(200, { ok: true });
      }
      case "delete_provider": {
        const { error } = await admin.from("providers").delete().eq("id", payload.provider_id);
        if (error) throw error;
        await log("provider.deleted", "provider", payload.provider_id, {}, true);
        return json(200, { ok: true });
      }
      case "hide_provider": {
        const { error } = await admin
          .from("providers")
          .update({ hidden: payload.hidden })
          .eq("id", payload.provider_id);
        if (error) throw error;
        await log("provider.hidden", "provider", payload.provider_id, { hidden: payload.hidden }, true);
        return json(200, { ok: true });
      }
      case "delete_event": {
        const { error } = await admin.from("party_events").delete().eq("id", payload.event_id);
        if (error) throw error;
        await log("event.deleted", "event", payload.event_id, {}, true);
        return json(200, { ok: true });
      }
      case "hide_event": {
        const { error } = await admin
          .from("party_events")
          .update({ hidden: payload.hidden })
          .eq("id", payload.event_id);
        if (error) throw error;
        await log("event.hidden", "event", payload.event_id, { hidden: payload.hidden }, true);
        return json(200, { ok: true });
      }
      case "resolve_report": {
        const { error } = await admin
          .from("reports")
          .update({
            status: payload.status,
            resolved_by: adminId,
            resolved_at: new Date().toISOString(),
          })
          .eq("id", payload.report_id);
        if (error) throw error;
        await log("report.resolved", "report", payload.report_id, { status: payload.status }, true);
        return json(200, { ok: true });
      }
      default:
        return json(400, { error: "Unknown action" });
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await log(`${payload.action}.error`, null, null, {}, false, msg);
    return json(500, { error: msg });
  }
});
