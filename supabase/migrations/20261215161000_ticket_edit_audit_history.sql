ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS audit_actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.can_agent_access_ticket(_user_id UUID, _ticket_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tickets ticket
    LEFT JOIN public.profiles profile ON profile.id = _user_id
    WHERE ticket.id = _ticket_id
      AND (
        public.has_role(_user_id, 'admin'::app_role)
        OR ticket.solicitante_id = _user_id
        OR ticket.agente_id = _user_id
        OR (
          (
            public.has_role(_user_id, 'agente_ti'::app_role)
            OR public.has_role(_user_id, 'agente_manutencao'::app_role)
          )
          AND profile.setor IS NOT NULL
          AND (
            lower(btrim(ticket.destination_sector)) = lower(btrim(profile.setor))
            OR lower(btrim(ticket.tipo)) = lower(btrim(profile.setor))
          )
        )
        OR (
          public.has_role(_user_id, 'agente_ti'::app_role)
          AND lower(btrim(ticket.tipo)) = 'ti'
        )
        OR (
          public.has_role(_user_id, 'agente_manutencao'::app_role)
          AND lower(btrim(ticket.tipo)) IN ('manutenção', 'manutencao', 'manutenção predial')
        )
      )
  );
$$;

CREATE TABLE public.ticket_audit_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  changed_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  changed_by_name TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('created', 'edited', 'status_changed')),
  changes JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ticket_audit_history_ticket_created_idx
  ON public.ticket_audit_history (ticket_id, created_at, id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'ticket_audit_history'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ticket_audit_history;
  END IF;
END;
$$;

ALTER TABLE public.ticket_audit_history ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.ticket_audit_history FROM anon, authenticated;
GRANT SELECT ON public.ticket_audit_history TO authenticated;

CREATE POLICY "Users can view audit history for accessible tickets"
ON public.ticket_audit_history
FOR SELECT
TO authenticated
USING (
  public.can_agent_access_ticket(auth.uid(), ticket_id)
  OR public.has_management_report_access(auth.uid())
  OR EXISTS (
    SELECT 1
    FROM public.tickets
    WHERE tickets.id = ticket_audit_history.ticket_id
      AND tickets.asset_id IS NOT NULL
      AND public.has_asset_module_access(auth.uid())
  )
);

CREATE OR REPLACE FUNCTION public.can_edit_open_ticket(_user_id UUID, _ticket_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tickets
    WHERE id = _ticket_id
      AND status = 'aberto'::public.ticket_status
      AND public.can_agent_access_ticket(_user_id, id)
  );
$$;

REVOKE ALL ON FUNCTION public.can_edit_open_ticket(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_edit_open_ticket(UUID, UUID) TO authenticated;

DROP POLICY IF EXISTS "Agents and admins can update accessible tickets" ON public.tickets;
CREATE POLICY "Users can update open accessible tickets"
ON public.tickets
FOR UPDATE
TO authenticated
USING (public.can_edit_open_ticket(auth.uid(), id))
WITH CHECK (public.can_edit_open_ticket(auth.uid(), id));

CREATE OR REPLACE FUNCTION public.record_ticket_audit_history()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_id UUID;
  actor_name TEXT;
  changed_values JSONB := '{}'::JSONB;
  audit_action TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    actor_id := COALESCE(auth.uid(), NEW.created_by_id, NEW.audit_actor_id, NEW.solicitante_id);
    audit_action := 'created';
    changed_values := jsonb_build_object(
      'titulo', jsonb_build_object('old', NULL, 'new', NEW.titulo),
      'descricao', jsonb_build_object('old', NULL, 'new', NEW.descricao),
      'tipo', jsonb_build_object('old', NULL, 'new', NEW.tipo),
      'categoria', jsonb_build_object('old', NULL, 'new', NEW.categoria),
      'setor', jsonb_build_object('old', NULL, 'new', NEW.setor),
      'destination_sector', jsonb_build_object('old', NULL, 'new', NEW.destination_sector),
      'status', jsonb_build_object('old', NULL, 'new', NEW.status)
    );
  ELSE
    actor_id := COALESCE(auth.uid(), NEW.audit_actor_id);
    IF NEW.titulo IS DISTINCT FROM OLD.titulo THEN
      changed_values := changed_values || jsonb_build_object('titulo', jsonb_build_object('old', OLD.titulo, 'new', NEW.titulo));
    END IF;
    IF NEW.descricao IS DISTINCT FROM OLD.descricao THEN
      changed_values := changed_values || jsonb_build_object('descricao', jsonb_build_object('old', OLD.descricao, 'new', NEW.descricao));
    END IF;
    IF NEW.tipo IS DISTINCT FROM OLD.tipo THEN
      changed_values := changed_values || jsonb_build_object('tipo', jsonb_build_object('old', OLD.tipo, 'new', NEW.tipo));
    END IF;
    IF NEW.categoria IS DISTINCT FROM OLD.categoria THEN
      changed_values := changed_values || jsonb_build_object('categoria', jsonb_build_object('old', OLD.categoria, 'new', NEW.categoria));
    END IF;
    IF NEW.setor IS DISTINCT FROM OLD.setor THEN
      changed_values := changed_values || jsonb_build_object('setor', jsonb_build_object('old', OLD.setor, 'new', NEW.setor));
    END IF;
    IF NEW.destination_sector IS DISTINCT FROM OLD.destination_sector THEN
      changed_values := changed_values || jsonb_build_object('destination_sector', jsonb_build_object('old', OLD.destination_sector, 'new', NEW.destination_sector));
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      changed_values := changed_values || jsonb_build_object('status', jsonb_build_object('old', OLD.status, 'new', NEW.status));
    END IF;
    IF NEW.prioridade IS DISTINCT FROM OLD.prioridade THEN
      changed_values := changed_values || jsonb_build_object('prioridade', jsonb_build_object('old', OLD.prioridade, 'new', NEW.prioridade));
    END IF;
    IF NEW.agente_id IS DISTINCT FROM OLD.agente_id THEN
      changed_values := changed_values || jsonb_build_object('agente_id', jsonb_build_object('old', OLD.agente_id, 'new', NEW.agente_id));
    END IF;

    IF changed_values = '{}'::JSONB THEN
      RETURN NEW;
    END IF;

    audit_action := CASE
      WHEN NEW.status IS DISTINCT FROM OLD.status THEN 'status_changed'
      ELSE 'edited'
    END;
  END IF;

  SELECT nome INTO actor_name
  FROM public.profiles
  WHERE id = actor_id;

  IF actor_name IS NULL THEN
    actor_id := NULL;
    actor_name := CASE WHEN auth.role() = 'service_role' THEN 'Integração' ELSE 'Sistema' END;
  END IF;

  INSERT INTO public.ticket_audit_history (
    ticket_id,
    changed_by_id,
    changed_by_name,
    action,
    changes
  )
  VALUES (
    NEW.id,
    actor_id,
    actor_name,
    audit_action,
    changed_values
  );

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.record_ticket_audit_history() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS ticket_audit_history_after_change ON public.tickets;
CREATE TRIGGER ticket_audit_history_after_change
AFTER INSERT OR UPDATE OF titulo, descricao, tipo, categoria, setor, destination_sector, status, prioridade, agente_id
ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.record_ticket_audit_history();

CREATE OR REPLACE FUNCTION public.record_ticket_no_reopen_feedback(
  _ticket_id UUID,
  _requester_id UUID,
  _outcome TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  ticket_row public.tickets%ROWTYPE;
  feedback_comment TEXT;
  history_message TEXT;
BEGIN
  IF _outcome NOT IN ('other_department', 'not_resolved_no_reopen') THEN
    RAISE EXCEPTION 'Motivo da avaliação inválido';
  END IF;

  SELECT * INTO ticket_row
  FROM public.tickets
  WHERE id = _ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ticket não encontrado';
  END IF;
  IF ticket_row.solicitante_id <> _requester_id THEN
    RAISE EXCEPTION 'Somente o solicitante pode avaliar este ticket';
  END IF;
  IF ticket_row.status NOT IN ('resolvido', 'fechado') THEN
    RAISE EXCEPTION 'A avaliação só pode ser registrada para tickets resolvidos ou fechados';
  END IF;
  IF EXISTS (SELECT 1 FROM public.feedbacks WHERE ticket_id = _ticket_id) THEN
    RAISE EXCEPTION 'Este atendimento já foi avaliado';
  END IF;

  IF _outcome = 'other_department' THEN
    feedback_comment := 'Não, é de outro setor';
    history_message := 'Solicitante informou que a solicitação pertence a outro setor. Chamado mantido fechado.';
  ELSE
    feedback_comment := 'Não foi resolvido, mas não quero reabrir';
    history_message := 'Solicitante informou que o chamado não foi resolvido, mas optou por não reabri-lo. Chamado mantido fechado.';
  END IF;

  IF ticket_row.status = 'resolvido' THEN
    UPDATE public.tickets
    SET
      status = 'fechado',
      closed_at = NOW(),
      resolved_at = COALESCE(resolved_at, NOW()),
      audit_actor_id = _requester_id
    WHERE id = _ticket_id;
  END IF;

  INSERT INTO public.feedbacks (
    ticket_id, avaliador_id, nota_satisfacao, eficacia_solucao, comentarios
  )
  VALUES (_ticket_id, _requester_id, NULL, FALSE, feedback_comment);

  INSERT INTO public.interactions (ticket_id, autor_id, mensagem, tipo)
  VALUES (_ticket_id, _requester_id, history_message, 'mudanca_status');

  RETURN ticket_row.status = 'resolvido';
END;
$$;

REVOKE ALL ON FUNCTION public.record_ticket_no_reopen_feedback(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_ticket_no_reopen_feedback(UUID, UUID, TEXT) TO service_role;
