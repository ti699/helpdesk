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
    return jsonResponse({ success: false, message: "Método não permitido." }, 405);
  }

  const ssoSecret = (Deno.env.get("SSO_CLIENT_SECRET") || "").trim();
  if (!ssoSecret) {
    return jsonResponse({ success: false, message: "Integração SSO não configurada." }, 500);
  }

  if (request.headers.get("x-sso-secret") !== ssoSecret) {
    return jsonResponse({ success: false, message: "Não autorizado." }, 401);
  }

  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || !("email" in body) || typeof body.email !== "string") {
      return jsonResponse({ success: false, message: "Informe um email válido." }, 400);
    }

    const email = body.email.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      return jsonResponse({ success: false, message: "Informe um email válido." }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ success: false, message: "Integração com o Supabase não configurada." }, 500);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const usersPerPage = 1000;
    let userId: string | null = null;

    for (let page = 1; ; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({
        page,
        perPage: usersPerPage,
      });

      if (error) {
        console.error("[sso-delete-user] Falha ao consultar usuários do Auth:", error.message);
        return jsonResponse({ success: false, message: "Não foi possível consultar o usuário." }, 500);
      }

      const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email);
      if (user) {
        userId = user.id;
        break;
      }
      if (data.users.length < usersPerPage) break;
    }

    if (!userId) {
      return jsonResponse({ success: false, message: "Usuário não encontrado." }, 404);
    }

    const { error: roleError } = await admin.from("user_roles").delete().eq("user_id", userId);
    if (roleError) {
      console.error("[sso-delete-user] Falha ao remover roles:", roleError.message);
      return jsonResponse({ success: false, message: "Não foi possível remover as permissões do usuário." }, 500);
    }

    const { error: profileError } = await admin.from("profiles").delete().eq("id", userId);
    if (profileError) {
      console.error("[sso-delete-user] Falha ao remover perfil:", profileError.message);
      return jsonResponse({ success: false, message: "Não foi possível remover o perfil do usuário." }, 500);
    }

    const { error: deleteUserError } = await admin.auth.admin.deleteUser(userId);
    if (deleteUserError) {
      console.error("[sso-delete-user] Falha ao remover usuário do Auth:", deleteUserError.message);
      return jsonResponse({ success: false, message: "Não foi possível remover o usuário do Auth." }, 500);
    }

    return jsonResponse({ success: true, email });
  } catch (error) {
    console.error("[sso-delete-user] Falha inesperada:", error);
    return jsonResponse({ success: false, message: "Falha ao excluir o usuário." }, 500);
  }
});
