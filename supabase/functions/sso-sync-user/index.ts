import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.86.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-sso-secret",
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });

serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return jsonResponse({ ok: false, message: "Método não permitido." }, 405);
  }

  const ssoSecret = (Deno.env.get("SSO_CLIENT_SECRET") || "").trim();
  if (!ssoSecret) {
    return jsonResponse({ ok: false, message: "Integração SSO não configurada." }, 500);
  }

  if (request.headers.get("x-sso-secret") !== ssoSecret) {
    return jsonResponse({ ok: false, message: "Não autorizado." }, 401);
  }

  let payload: Record<string, unknown>;
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse({ ok: false, message: "Dados do usuário inválidos." }, 400);
    }
    payload = body as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, message: "Corpo JSON inválido." }, 400);
  }

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const setor = typeof payload.setor === "string"
    ? payload.setor.trim()
    : payload.setor === null
      ? null
      : undefined;
  const active = payload.active;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || setor === undefined || typeof active !== "boolean") {
    return jsonResponse({ ok: false, message: "Informe email, nome, setor e active válidos." }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ ok: false, message: "Integração com o Supabase não configurada." }, 500);
  }

  try {
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    if (profileError) {
      console.error("[sso-sync-user] Falha ao consultar perfil:", profileError.message);
      return jsonResponse({ ok: false, message: "Não foi possível consultar o usuário." }, 500);
    }

    if (!profile) {
      return jsonResponse({ ok: true });
    }

    const { error: updateError } = await admin
      .from("profiles")
      .update({
        nome: name,
        setor: setor || null,
        active,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id);

    if (updateError) {
      console.error("[sso-sync-user] Falha ao atualizar perfil:", updateError.message);
      return jsonResponse({ ok: false, message: "Não foi possível atualizar o perfil." }, 500);
    }

    return jsonResponse({ ok: true });
  } catch (error) {
    console.error("[sso-sync-user] Falha inesperada:", error);
    return jsonResponse({ ok: false, message: "Falha ao sincronizar usuário." }, 500);
  }
});
