-- Agents can access tickets by profile sector, assigned requester, or self-created requester.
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
          profile.setor IS NOT NULL
          AND (
            lower(btrim(ticket.destination_sector)) = lower(btrim(profile.setor))
            OR lower(btrim(ticket.setor)) = lower(btrim(profile.setor))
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

DROP POLICY IF EXISTS "Agents and admins can view team tickets" ON public.tickets;
CREATE POLICY "Agents and admins can view accessible tickets"
ON public.tickets
FOR SELECT
TO authenticated
USING (public.can_agent_access_ticket(auth.uid(), id));

DROP POLICY IF EXISTS "Agents and admins can update team tickets" ON public.tickets;
CREATE POLICY "Agents and admins can update accessible tickets"
ON public.tickets
FOR UPDATE
TO authenticated
USING (
  public.can_agent_access_ticket(auth.uid(), id)
)
WITH CHECK (
  public.can_agent_access_ticket(auth.uid(), id)
);

DROP POLICY IF EXISTS "Users can view interactions of their tickets" ON public.interactions;
CREATE POLICY "Users can view interactions of their tickets"
ON public.interactions
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.tickets
    WHERE tickets.id = interactions.ticket_id
      AND public.can_agent_access_ticket(auth.uid(), tickets.id)
  )
);

DROP POLICY IF EXISTS "Users can create interactions on their tickets" ON public.interactions;
CREATE POLICY "Users can create interactions on their tickets"
ON public.interactions
FOR INSERT
TO authenticated
WITH CHECK (
  autor_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.tickets
    WHERE tickets.id = interactions.ticket_id
      AND public.can_agent_access_ticket(auth.uid(), tickets.id)
  )
);

CREATE OR REPLACE FUNCTION public.can_view_ticket_attachment(_object_name TEXT, _user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tickets AS ticket
    WHERE (
      COALESCE(ticket.anexos -> 'imagens', '[]'::JSONB) ? _object_name
      OR COALESCE(ticket.anexos -> 'arquivos', '[]'::JSONB) ? _object_name
      OR ticket.anexos ->> 'audio' = _object_name
    )
    AND (
      public.can_agent_access_ticket(_user_id, ticket.id)
    )
  );
$$;