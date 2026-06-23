import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type Provider = {
  id: string;
  name: string;
  category: string;
  city: string;
  price_from: number;
  rating: number;
  tags?: string[] | null;
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // Auth guard: require authenticated caller
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: claims, error: authErr } = await userClient.auth.getClaims(
    authHeader.replace("Bearer ", ""),
  );
  if (authErr || !claims?.claims) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { prompt, providers } = (await req.json()) as {
      prompt?: string;
      providers?: Provider[];
    };

    if (!prompt || typeof prompt !== "string" || prompt.trim().length < 3) {
      return new Response(JSON.stringify({ error: "Prompt requis (3 caractères min)" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY manquant" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const providerList = (providers || []).slice(0, 80).map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      city: p.city,
      price_from: p.price_from,
      rating: p.rating,
    }));

    const systemPrompt = `Tu es un assistant expert en organisation d'événements festifs (clubs, soirées, festivals, raves, soirées privées).
À partir d'un prompt utilisateur décrivant son projet de soirée, tu dois :
1. Rédiger une description marketing engageante (2-4 phrases, ton fun et professionnel)
2. Suggérer un nom court et accrocheur pour la soirée
3. Suggérer une catégorie parmi : club, rooftop, festival, rave, prive
4. Estimer un budget total réaliste en euros, basé sur les prestataires choisis
5. Choisir entre 3 et 6 prestataires pertinents dans la liste fournie en respectant la cohérence (ville, catégorie, gamme de prix)

Tu DOIS utiliser uniquement des IDs présents dans la liste de prestataires fournie.
Réponds UNIQUEMENT via l'outil "suggest_event".`;

    const userPrompt = `Demande de l'utilisateur :
"""${prompt}"""

Liste des prestataires disponibles (JSON) :
${JSON.stringify(providerList)}`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "suggest_event",
              description: "Retourne une suggestion structurée pour une soirée",
              parameters: {
                type: "object",
                properties: {
                  name: { type: "string", description: "Nom court de la soirée" },
                  category: {
                    type: "string",
                    enum: ["club", "rooftop", "festival", "rave", "prive"],
                  },
                  description: {
                    type: "string",
                    description: "Description marketing 2-4 phrases",
                  },
                  estimated_budget_eur: {
                    type: "number",
                    description: "Budget total estimé en euros",
                  },
                  recommended_provider_ids: {
                    type: "array",
                    items: { type: "string" },
                    description: "IDs des prestataires recommandés (3-6)",
                  },
                  rationale: {
                    type: "string",
                    description: "Brève justification du choix des prestataires",
                  },
                },
                required: [
                  "name",
                  "category",
                  "description",
                  "estimated_budget_eur",
                  "recommended_provider_ids",
                  "rationale",
                ],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "suggest_event" } },
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Trop de requêtes, réessayez dans quelques instants." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({
            error: "Crédit IA insuffisant. Ajoutez des crédits dans votre espace Lovable.",
          }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const text = await aiResponse.text();
      console.error("AI gateway error:", aiResponse.status, text);
      return new Response(JSON.stringify({ error: "Erreur du service IA" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await aiResponse.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      return new Response(JSON.stringify({ error: "Réponse IA invalide" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const suggestion = JSON.parse(toolCall.function.arguments);

    // Filtre les IDs pour ne garder que ceux réellement présents
    const validIds = new Set(providerList.map((p) => p.id));
    suggestion.recommended_provider_ids = (suggestion.recommended_provider_ids || []).filter(
      (id: string) => validIds.has(id),
    );

    return new Response(JSON.stringify(suggestion), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("event-ai-suggest error:", e);
    return new Response(
      JSON.stringify({ error: "Une erreur interne est survenue." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
