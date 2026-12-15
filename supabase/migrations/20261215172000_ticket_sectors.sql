CREATE TABLE IF NOT EXISTS public.ticket_sectors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (btrim(name) <> '' AND lower(btrim(name)) <> 'none'),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ticket_sectors_name_normalized_key
  ON public.ticket_sectors (lower(btrim(name)));

INSERT INTO public.ticket_sectors (name)
VALUES
  ('TI'),
  ('Manutenção'),
  ('Marketing'),
  ('RH'),
  ('Financeiro'),
  ('Operações')
ON CONFLICT DO NOTHING;

ALTER TABLE public.ticket_sectors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view ticket sectors"
  ON public.ticket_sectors;

CREATE POLICY "Authenticated users can view ticket sectors"
  ON public.ticket_sectors
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can create ticket sectors"
  ON public.ticket_sectors;

CREATE POLICY "Admins can create ticket sectors"
  ON public.ticket_sectors
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::app_role)
    AND (created_by IS NULL OR created_by = auth.uid())
  );
