ALTER TABLE public.tickets
  ADD COLUMN setor_destino TEXT,
  ADD COLUMN trello_card_id TEXT,
  ADD COLUMN trello_board_id TEXT,
  ADD COLUMN hub_ticket_id TEXT,
  ADD COLUMN solicitante_nome_externo TEXT;

UPDATE public.tickets
SET setor_destino = CASE
  WHEN tipo = 'Manutenção predial' THEN 'Operações'
  ELSE 'TI'
END;

ALTER TABLE public.tickets
  ALTER COLUMN setor_destino SET DEFAULT 'TI',
  ALTER COLUMN setor_destino SET NOT NULL,
  ALTER COLUMN solicitante_id DROP NOT NULL;

CREATE UNIQUE INDEX tickets_hub_ticket_id_unique
  ON public.tickets (hub_ticket_id)
  WHERE hub_ticket_id IS NOT NULL;

CREATE UNIQUE INDEX tickets_trello_card_id_unique
  ON public.tickets (trello_card_id)
  WHERE trello_card_id IS NOT NULL;

CREATE INDEX tickets_sector_destination_idx
  ON public.tickets (setor_destino);

CREATE OR REPLACE FUNCTION public.notify_on_new_ticket()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_agent RECORD;
  v_team_type TEXT;
BEGIN
  IF NEW.solicitante_id IS NOT NULL THEN
    PERFORM public.create_notification(
      NEW.solicitante_id,
      'ticket_created',
      'Ticket criado com sucesso',
      'Seu ticket #' || NEW.protocolo || ' foi registrado. Acompanhe o andamento aqui.',
      NEW.id
    );
  END IF;

  IF NEW.tipo = 'TI' THEN
    v_team_type := 'agente_ti';
  ELSIF NEW.tipo = 'Manutenção predial' THEN
    v_team_type := 'agente_manutencao';
  ELSE
    v_team_type := NULL;
  END IF;

  IF v_team_type IS NOT NULL THEN
    FOR v_agent IN
      SELECT user_id FROM public.user_roles WHERE role::text = v_team_type
    LOOP
      PERFORM public.create_notification(
        v_agent.user_id,
        'new_ticket_alert',
        'Novo ticket recebido',
        'Novo ticket #' || NEW.protocolo || ': ' || NEW.titulo,
        NEW.id
      );
    END LOOP;
  END IF;

  FOR v_agent IN
    SELECT user_id FROM public.user_roles WHERE role = 'admin'
  LOOP
    PERFORM public.create_notification(
      v_agent.user_id,
      'new_ticket_alert',
      'Novo ticket recebido',
      'Novo ticket #' || NEW.protocolo || ': ' || NEW.titulo,
      NEW.id
    );
  END LOOP;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_on_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status_label TEXT;
BEGIN
  IF OLD.status = NEW.status OR NEW.solicitante_id IS NULL THEN
    RETURN NEW;
  END IF;

  CASE NEW.status
    WHEN 'aberto' THEN v_status_label := 'Aberto';
    WHEN 'em_andamento' THEN v_status_label := 'Em Andamento';
    WHEN 'aguardando_resposta' THEN v_status_label := 'Aguardando Resposta';
    WHEN 'resolvido' THEN v_status_label := 'Resolvido';
    WHEN 'fechado' THEN v_status_label := 'Fechado';
    ELSE v_status_label := NEW.status::text;
  END CASE;

  PERFORM public.create_notification(
    NEW.solicitante_id,
    'status_updated',
    'Status do ticket atualizado',
    'Seu ticket #' || NEW.protocolo || ' agora está: ' || v_status_label,
    NEW.id
  );

  IF NEW.status = 'resolvido' THEN
    PERFORM public.create_notification(
      NEW.solicitante_id,
      'feedback_request',
      'Avalie o atendimento',
      'Seu ticket #' || NEW.protocolo || ' foi resolvido. Avalie o atendimento!',
      NEW.id
    );
  END IF;

  RETURN NEW;
END;
$$;
