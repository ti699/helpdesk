DROP POLICY IF EXISTS "Admins can update ticket sectors"
  ON public.ticket_sectors;

CREATE POLICY "Admins can update ticket sectors"
  ON public.ticket_sectors
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can delete ticket sectors"
  ON public.ticket_sectors;

CREATE POLICY "Admins can delete ticket sectors"
  ON public.ticket_sectors
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));
