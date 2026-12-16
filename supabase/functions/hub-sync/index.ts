import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.86.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-hub-secret, x-sync-secret",
};

const sectors = ["TI", "Marketing", "RH", "Financeiro", "Operações"] as const;
const statuses = [
  "aberto",
  "em_andamento",
  "aguardando_resposta",
  "resolvido",
  "fechado",
] as const;
const priorities = ["baixa", "media", "alta", "critica"] as const;

type TicketStatus = typeof statuses[number];
type TicketPriority = typeof priorities[number];

interface SyncPayload {
  source?: string;
  event?: string;
  protocol?: string;
  ticketId?: string;
  ticket_id?: string;
  id?: string;
  trello_card_id?: string | null;
  trello_card_url?: string | null;
  trello_board_id?: string;
  hub_ticket_id?: string;
  requester_email?: string;
  requester_name?: string;
  title?: string;
  description?: string;
  sector?: string | null;
  destination_sector?: string | null;
  tipo?: string;
  categoria?: string;
  priority?: string;
  status?: string;
  action?: {
    data?: {
      card?: { id?: string; idBoard?: string; name?: string; desc?: string };
      listAfter?: { name?: string };
    };
  };
  model?: { id?: string };
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });

const safeEqual = (left: string, right: string) => {
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
};

const normalizeStatus = (value: unknown): TicketStatus | null => {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  const aliases: Record<string, TicketStatus> = {
    open: "aberto",
    "in progress": "em_andamento",
    in_progress: "em_andamento",
    "waiting for response": "aguardando_resposta",
    waiting_for_response: "aguardando_resposta",
    resolved: "resolvido",
    closed: "fechado",
  };
  const status = aliases[normalized] || normalized;
  return statuses.includes(status as TicketStatus) ? status as TicketStatus : null;
};

const normalizePriority = (value: unknown): TicketPriority | null => {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  const aliases: Record<string, TicketPriority> = {
    low: "baixa",
    medium: "media",
    high: "alta",
    critical: "critica",
  };
  const priority = aliases[normalized] || normalized;
  return priorities.includes(priority as TicketPriority) ? priority as TicketPriority : null;
};

const handleSync = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ ok: false, error: "Método não permitido" }, 405);
  }

  const expectedSecret = Deno.env.get("HUB_SYNC_SECRET");
  if (!expectedSecret) {
    console.error("[hub-sync] HUB_SYNC_SECRET is not configured");
    return jsonResponse({ ok: false, error: "Integração não configurada" }, 503);
  }
  const providedSecret = req.headers.get("x-hub-secret") || req.headers.get("x-sync-secret") || "";
  if (!safeEqual(providedSecret, expectedSecret)) {
    return jsonResponse({ ok: false, error: "Credencial de sincronização inválida" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("[hub-sync] Supabase service configuration is incomplete");
    return jsonResponse({ ok: false, error: "Integração não configurada" }, 503);
  }

  try {
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const rawPayload: unknown = await req.json();
    if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) {
      return jsonResponse({ ok: false, error: "Corpo da requisição inválido" }, 400);
    }

    const payload = rawPayload as SyncPayload;
    if (typeof payload.ticket_id === "string") {
      const ticketId = payload.ticket_id.trim();
      if (!ticketId) {
        return jsonResponse({ ok: false, error: "ticket_id é obrigatório" }, 400);
      }

      const status = payload.status === undefined ? null : normalizeStatus(payload.status);
      if (payload.status !== undefined && !status) {
        return jsonResponse({ ok: false, error: "Status inválido" }, 400);
      }
      if (
        Object.prototype.hasOwnProperty.call(payload, "trello_card_id") &&
        payload.trello_card_id !== null &&
        typeof payload.trello_card_id !== "string"
      ) {
        return jsonResponse({ ok: false, error: "trello_card_id inválido" }, 400);
      }
      if (
        Object.prototype.hasOwnProperty.call(payload, "trello_card_url") &&
        payload.trello_card_url !== null &&
        typeof payload.trello_card_url !== "string"
      ) {
        return jsonResponse({ ok: false, error: "trello_card_url inválido" }, 400);
      }

      const { data: currentTicket, error: lookupError } = await admin.from("tickets")
        .select("id, status, trello_card_id, trello_card_url")
        .eq("id", ticketId)
        .maybeSingle();
      if (lookupError) throw lookupError;
      if (!currentTicket) {
        return jsonResponse({ ok: false, error: "Chamado não encontrado" }, 404);
      }

      const patch: Record<string, unknown> = { audit_actor_id: null };
      if (status) patch.status = status;
      if (Object.prototype.hasOwnProperty.call(payload, "trello_card_id")) {
        patch.trello_card_id = payload.trello_card_id?.trim() || null;
      }
      if (Object.prototype.hasOwnProperty.call(payload, "trello_card_url")) {
        patch.trello_card_url = payload.trello_card_url?.trim() || null;
      }
      if (Object.keys(patch).length === 1) {
        return jsonResponse({ ok: false, error: "Nenhuma alteração informada" }, 400);
      }

      const { error: updateError } = await admin.from("tickets")
        .update(patch)
        .eq("id", ticketId);
      if (updateError) throw updateError;

      const changes: Record<string, { old: unknown; new: unknown }> = {};
      if (status) changes.status = { old: currentTicket.status, new: status };
      if (Object.prototype.hasOwnProperty.call(payload, "trello_card_id")) {
        changes.trello_card_id = {
          old: currentTicket.trello_card_id,
          new: payload.trello_card_id?.trim() || null,
        };
      }
      if (Object.prototype.hasOwnProperty.call(payload, "trello_card_url")) {
        changes.trello_card_url = {
          old: currentTicket.trello_card_url,
          new: payload.trello_card_url?.trim() || null,
        };
      }
      if (status) {
        changes.origem = { old: null, new: "Status atualizado via Trello" };
      }
      const { error: auditError } = await admin.from("ticket_audit_history").insert({
        ticket_id: ticketId,
        changed_by_name: "Astrotur Hub/Trello",
        action: status ? "status_changed" : "edited",
        changes,
      });
      if (auditError) throw auditError;

      return jsonResponse({ ok: true, ticket_id: ticketId, status });
    }

    const trelloCard = payload.action?.data?.card;
    const sourceValue = typeof payload.source === "string"
      ? payload.source
      : payload.trello_card_id || trelloCard
      ? "TRELLO"
      : "HUB";
    const source = sourceValue.toUpperCase();
    if (source !== "TRELLO" && source !== "HUB") {
      return jsonResponse({ ok: false, error: "Origem inválida para sincronização" }, 400);
    }

    const titleValue = payload.title || trelloCard?.name;
    const descriptionValue = payload.description || trelloCard?.desc;
    const title = typeof titleValue === "string" ? titleValue.trim() : "";
    const description = typeof descriptionValue === "string" ? descriptionValue.trim() : "";
    const destinationSector = Object.prototype.hasOwnProperty.call(payload, "destination_sector")
      ? payload.destination_sector
      : payload.sector;
    if (destinationSector !== undefined && destinationSector !== null) {
      const normalizedSector = destinationSector.trim().toLocaleLowerCase();
      const isExistingSector = sectors.some((sector) => sector.toLocaleLowerCase() === normalizedSector);
      if (!isExistingSector) {
        const { data: configuredSectors, error: sectorsError } = await admin
          .from("ticket_sectors")
          .select("name");
        if (sectorsError) throw sectorsError;

        if (!configuredSectors.some((sector) => sector.name.trim().toLocaleLowerCase() === normalizedSector)) {
          return jsonResponse({ ok: false, error: "Setor Destino inválido" }, 400);
        }
      }
    }

    const status = payload.status === undefined && payload.event === "closed"
      ? "fechado"
      : payload.status === undefined
      ? null
      : normalizeStatus(payload.status);
    if (payload.status !== undefined && !status) {
      return jsonResponse({ ok: false, error: "Status inválido" }, 400);
    }
    const priority = payload.priority === undefined ? null : normalizePriority(payload.priority);
    if (payload.priority !== undefined && !priority) {
      return jsonResponse({ ok: false, error: "Prioridade inválida" }, 400);
    }

    const trelloCardValue = payload.trello_card_id || trelloCard?.id;
    const trelloCardId = typeof trelloCardValue === "string"
      ? trelloCardValue.trim() || null
      : null;
    const trelloBoardValue = payload.trello_board_id || trelloCard?.idBoard || payload.model?.id;
    const trelloBoardId = typeof trelloBoardValue === "string"
      ? trelloBoardValue.trim() || null
      : null;
    const remoteTicketId = typeof payload.ticketId === "string"
      ? payload.ticketId.trim()
      : typeof payload.id === "string"
      ? payload.id.trim()
      : "";
    const hubTicketId = typeof payload.hub_ticket_id === "string"
      ? payload.hub_ticket_id.trim() || null
      : source === "HUB"
      ? remoteTicketId || null
      : null;

    if (source === "TRELLO" && !trelloCardId) {
      return jsonResponse({ ok: false, error: "trello_card_id é obrigatório para origem Trello" }, 400);
    }
    if (source === "HUB" && !hubTicketId) {
      return jsonResponse({ ok: false, error: "hub_ticket_id ou ticketId é obrigatório para origem Hub" }, 400);
    }

    let existing: { id: string; protocolo: string; solicitante_id: string; status: string | null } | null = null;
    if (source === "TRELLO" && trelloCardId) {
      const { data, error } = await admin.from("tickets")
        .select("id, protocolo, solicitante_id, status")
        .eq("trello_card_id", trelloCardId)
        .maybeSingle();
      if (error) throw error;
      existing = data;
    } else if (hubTicketId) {
      const { data, error } = await admin.from("tickets")
        .select("id, protocolo, solicitante_id, status")
        .eq("hub_ticket_id", hubTicketId)
        .maybeSingle();
      if (error) throw error;
      existing = data;
    }

    let requesterId = existing?.solicitante_id || null;
    let requesterSector: string | null = null;
    if (!existing) {
      const requesterEmail = typeof payload.requester_email === "string"
        ? payload.requester_email.trim().toLowerCase()
        : Deno.env.get("HUB_SYNC_REQUESTER_EMAIL")?.trim().toLowerCase() || "";
      const requesterName = typeof payload.requester_name === "string"
        ? payload.requester_name.trim()
        : "";
      if (!requesterEmail && !requesterName) {
        return jsonResponse({
          ok: false,
          error: "Para criar um chamado, informe requester_email ou um requester_name único já cadastrado no Helpdesk",
        }, 400);
      }

      let requesterQuery = admin.from("profiles").select("id, nome, email, setor");
      requesterQuery = requesterEmail
        ? requesterQuery.eq("email", requesterEmail)
        : requesterQuery.eq("nome", requesterName);
      const { data: requesters, error } = await requesterQuery.limit(2);
      if (error) throw error;
      if (!requesters?.length || requesters.length !== 1) {
        return jsonResponse({
          ok: false,
          error: "Solicitante não encontrado ou ambíguo; informe um requester_email cadastrado",
        }, 422);
      }
      requesterId = requesters[0].id;
      requesterSector = requesters[0].setor;
    }

    const patch: Record<string, unknown> = {};
    if (title) patch.titulo = title;
    if (description) patch.descricao = description;
    if (priority) patch.prioridade = priority;
    if (status) patch.status = status;
    if (destinationSector !== undefined) patch.destination_sector = destinationSector;
    if (trelloCardId) patch.trello_card_id = trelloCardId;
    if (trelloBoardId) patch.trello_board_id = trelloBoardId;
    if (hubTicketId) patch.hub_ticket_id = hubTicketId;

    let ticket: { id: string; protocolo: string };
    if (existing) {
      if (Object.keys(patch).length === 0) {
        ticket = { id: existing.id, protocolo: existing.protocolo };
      } else {
        patch.audit_actor_id = null;
        const { data, error } = await admin.from("tickets")
          .update(patch)
          .eq("id", existing.id)
          .select("id, protocolo")
          .single();
        if (error || !data) throw error || new Error("Não foi possível atualizar o chamado");
        ticket = data;
      }
    } else {
      if (!title || !description) {
        return jsonResponse({ ok: false, error: "title e description são obrigatórios para criar um chamado" }, 400);
      }
      const ticketType = payload.tipo === "Manutenção predial" ? "Manutenção predial" : "TI";
      const { data, error } = await admin.from("tickets")
        .insert({
          solicitante_id: requesterId,
          titulo: title,
          descricao: description,
          tipo: ticketType,
          categoria: typeof payload.categoria === "string" ? payload.categoria.trim() || "Integração" : "Integração",
          setor: requesterSector,
          prioridade: priority || "media",
          status: status || "aberto",
          destination_sector: destinationSector || null,
          trello_card_id: trelloCardId,
          trello_board_id: trelloBoardId,
          hub_ticket_id: hubTicketId,
          anexos: { imagens: [], arquivos: [], audio: null },
        })
        .select("id, protocolo")
        .single();
      if (error || !data) throw error || new Error("Não foi possível criar o chamado");
      ticket = data;
    }

    return jsonResponse({
      ok: true,
      source: "HELPDESK",
      ticketId: ticket.id,
      protocol: ticket.protocolo,
    });
  } catch (error) {
    console.error("[hub-sync] Request failed", error);
    const message = error instanceof Error ? error.message : "Erro desconhecido";
    return jsonResponse({ ok: false, error: message }, 500);
  }
};

serve(handleSync);
