import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.86.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-sync-secret, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
);
const expectedSecret = Deno.env.get("HUB_SYNC_SECRET") ?? "";
const validEvents = new Set(["created", "updated", "status_changed", "closed"]);
const validStatuses = new Set(["aberto", "em_andamento", "aguardando_resposta", "resolvido", "fechado"]);
const validPriorities = new Set(["baixa", "media", "alta", "critica"]);
const validSectors = new Set(["TI", "Marketing", "RH", "Financeiro", "Operações"]);

type JsonRecord = Record<string, unknown>;

const response = (body: JsonRecord, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });

const stringValue = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

const authenticate = (request: Request) => {
  if (!expectedSecret) {
    console.error("[hub-sync] HUB_SYNC_SECRET is not configured");
    return false;
  }
  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const suppliedSecrets: string[] = [];
  const syncSecret = request.headers.get("x-sync-secret");
  if (syncSecret) suppliedSecrets.push(syncSecret);
  if (bearer) suppliedSecrets.push(bearer);
  return suppliedSecrets.some((supplied) =>
    supplied.length === expectedSecret.length && supplied === expectedSecret
  );
};

const handler = async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (request.method !== "POST") return response({ ok: false, error: "Method not allowed" }, 405);
  if (!authenticate(request)) return response({ ok: false, error: "Unauthorized" }, 401);

  try {
    let body: JsonRecord;
    try {
      body = await request.json() as JsonRecord;
    } catch {
      return response({ ok: false, error: "Invalid JSON body" }, 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response({ ok: false, error: "Invalid request body" }, 400);
    }
    const action = body.action && typeof body.action === "object"
      ? body.action as JsonRecord
      : {};
    const actionData = action.data && typeof action.data === "object"
      ? action.data as JsonRecord
      : {};
    const trelloAction = stringValue(action.type);
    const nativeTrelloEvent = trelloAction === "createCard"
      ? "created"
      : trelloAction === "updateCard"
      ? actionData.card && typeof actionData.card === "object" &&
        (actionData.card as JsonRecord).closed === true
        ? "closed"
        : "updated"
      : "";
    const ticketData = body.ticket && typeof body.ticket === "object"
      ? body.ticket as JsonRecord
      : body.card && typeof body.card === "object"
      ? body.card as JsonRecord
      : actionData.card && typeof actionData.card === "object"
      ? actionData.card as JsonRecord
      : body;
    const model = body.model && typeof body.model === "object"
      ? body.model as JsonRecord
      : {};
    const actionBoard = actionData.board && typeof actionData.board === "object"
      ? actionData.board as JsonRecord
      : {};
    const isTrelloCard = ticketData === body.card || ticketData === actionData.card ||
      !!ticketData.idBoard || !!ticketData.desc;
    const event = stringValue(body.event || ticketData.event || nativeTrelloEvent);
    if (!validEvents.has(event)) {
      return response({ ok: false, error: "Invalid event" }, 400);
    }

    const title = stringValue(ticketData.title || ticketData.titulo || ticketData.name);
    const description = stringValue(ticketData.description || ticketData.descricao || ticketData.desc);
    const protocol = stringValue(ticketData.protocol || ticketData.protocolo);
    const hubTicketId = stringValue(
      ticketData.hub_ticket_id || ticketData.hubTicketId || ticketData.ticketId ||
        ticketData.ticket_id || (!isTrelloCard ? ticketData.id : ""),
    );
    const trelloCardId = stringValue(
      ticketData.trello_card_id || ticketData.trelloCardId || (isTrelloCard ? ticketData.id : ""),
    );
    const trelloBoardId = stringValue(
      ticketData.trello_board_id || ticketData.trelloBoardId || ticketData.idBoard ||
        actionBoard.id || model.id,
    );
    const requestedSector = stringValue(ticketData.sector || ticketData.setor_destino);
    const requestedStatus = stringValue(ticketData.status);
    const requestedPriority = stringValue(ticketData.priority || ticketData.prioridade);
    const requesterName = stringValue(ticketData.requester_name || ticketData.solicitante_nome);

    if (!title || !description) {
      return response({ ok: false, error: "title and description are required" }, 400);
    }
    if (requestedSector && !validSectors.has(requestedSector)) {
      return response({ ok: false, error: "Invalid destination sector" }, 400);
    }
    if (requestedStatus && !validStatuses.has(requestedStatus)) {
      return response({ ok: false, error: "Invalid status" }, 400);
    }
    if (requestedPriority && !validPriorities.has(requestedPriority)) {
      return response({ ok: false, error: "Invalid priority" }, 400);
    }

    let existing: {
      id: string;
      protocolo: string;
      status: string | null;
      prioridade: string | null;
      setor_destino: string;
      trello_card_id: string | null;
      trello_board_id: string | null;
      hub_ticket_id: string | null;
      solicitante_nome_externo: string | null;
      closed_at: string | null;
      resolved_at: string | null;
    } | null = null;
    for (const [column, value] of [
      ["hub_ticket_id", hubTicketId],
      ["trello_card_id", trelloCardId],
      ["protocolo", protocol],
    ] as const) {
      if (!value) continue;
      const { data, error } = await supabase
        .from("tickets")
        .select("id, protocolo, status, prioridade, setor_destino, trello_card_id, trello_board_id, hub_ticket_id, solicitante_nome_externo, closed_at, resolved_at")
        .eq(column, value)
        .maybeSingle();
      if (error) throw error;
      if (data) {
        existing = data;
        break;
      }
    }

    const status = event === "closed"
      ? "fechado"
      : validStatuses.has(requestedStatus)
      ? requestedStatus
      : existing?.status || "aberto";
    const priority = validPriorities.has(requestedPriority)
      ? requestedPriority
      : existing?.prioridade || "media";
    const sector = requestedSector || existing?.setor_destino || "TI";
    const now = new Date().toISOString();
    const update = {
      titulo: title,
      descricao: description,
      setor_destino: sector,
      status,
      prioridade: priority,
      hub_ticket_id: hubTicketId || existing?.hub_ticket_id || null,
      trello_card_id: trelloCardId || existing?.trello_card_id || null,
      trello_board_id: trelloBoardId || existing?.trello_board_id || null,
      solicitante_nome_externo: requesterName || existing?.solicitante_nome_externo || null,
      closed_at: status === "fechado" ? existing?.closed_at || now : null,
      resolved_at: ["resolvido", "fechado"].includes(status)
        ? existing?.resolved_at || now
        : null,
    };

    const savedTicket = existing
      ? await supabase.from("tickets").update(update).eq("id", existing.id)
        .select("id, protocolo").single()
      : await supabase.from("tickets").insert({
        ...update,
        ...(protocol ? { protocolo: protocol } : {}),
        solicitante_id: null,
        created_by_id: null,
        setor: sector,
        tipo: sector === "TI" ? "TI" : sector === "Operações" ? "Manutenção predial" : null,
      }).select("id, protocolo").single();
    const { data, error } = savedTicket;
    if (error || !data) throw error || new Error("Ticket could not be saved");

    return response({
      ok: true,
      source: "HELPDESK",
      ticketId: data.id,
      protocol: data.protocolo,
    });
  } catch (error) {
    console.error("[hub-sync] Sync failed", error);
    return response({
      ok: false,
      error: error instanceof Error ? error.message : "Sync failed",
    }, 500);
  }
};

serve(handler);
