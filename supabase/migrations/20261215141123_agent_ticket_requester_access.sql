-- Agents can access tickets from their team, tickets assigned to them,
-- and tickets they opened themselves.

DROP POLICY IF EXISTS "Agents and admins can view team tickets" ON public.tickets;
CREATE POLICY "Agents and admins can view accessible tickets"
ON public.tickets
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  OR solicitante_id = auth.uid()
  OR agente_id = auth.uid()
  OR (
    public.has_role(auth.uid(), 'agente_ti'::app_role)
    AND tipo = 'TI'
  )
  OR (
    public.has_role(auth.uid(), 'agente_manutencao'::app_role)
    AND tipo = 'Manutenção predial'
  )
);

DROP POLICY IF EXISTS "Agents and admins can update team tickets" ON public.tickets;
CREATE POLICY "Agents and admins can update accessible tickets"
ON public.tickets
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  OR solicitante_id = auth.uid()
  OR agente_id = auth.uid()
  OR (
    public.has_role(auth.uid(), 'agente_ti'::app_role)
    AND tipo = 'TI'
  )
  OR (
    public.has_role(auth.uid(), 'agente_manutencao'::app_role)
    AND tipo = 'Manutenção predial'
  )
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role)
  OR solicitante_id = auth.uid()
  OR agente_id = auth.uid()
  OR (
    public.has_role(auth.uid(), 'agente_ti'::app_role)
    AND tipo = 'TI'
  )
  OR (
    public.has_role(auth.uid(), 'agente_manutencao'::app_role)
    AND tipo = 'Manutenção predial'
  )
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
      AND (
        tickets.solicitante_id = auth.uid()
        OR tickets.agente_id = auth.uid()
        OR public.has_role(auth.uid(), 'admin'::app_role)
        OR (
          public.has_role(auth.uid(), 'agente_ti'::app_role)
          AND tickets.tipo = 'TI'
        )
        OR (
          public.has_role(auth.uid(), 'agente_manutencao'::app_role)
          AND tickets.tipo = 'Manutenção predial'
        )
      )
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
      AND (
        tickets.solicitante_id = auth.uid()
        OR tickets.agente_id = auth.uid()
        OR public.has_role(auth.uid(), 'admin'::app_role)
        OR (
          public.has_role(auth.uid(), 'agente_ti'::app_role)
          AND tickets.tipo = 'TI'
        )
        OR (
          public.has_role(auth.uid(), 'agente_manutencao'::app_role)
          AND tickets.tipo = 'Manutenção predial'
        )
      )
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
      ticket.solicitante_id = _user_id
      OR ticket.agente_id = _user_id
      OR public.has_role(_user_id, 'admin'::public.app_role)
      OR (
        ticket.tipo = 'TI'
        AND public.has_role(_user_id, 'agente_ti'::public.app_role)
      )
      OR (
        ticket.tipo = 'Manutenção predial'
        AND public.has_role(_user_id, 'agente_manutencao'::public.app_role)
      )
    )
  );
$$;