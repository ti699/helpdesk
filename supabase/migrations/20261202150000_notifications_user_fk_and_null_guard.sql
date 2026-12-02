CREATE OR REPLACE FUNCTION public.create_notification(
  p_user_id UUID,
  p_tipo TEXT,
  p_titulo TEXT,
  p_mensagem TEXT,
  p_ticket_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_notification_id UUID;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.notifications (user_id, tipo, titulo, mensagem, ticket_id)
  VALUES (p_user_id, p_tipo, p_titulo, p_mensagem, p_ticket_id)
  RETURNING id INTO v_notification_id;

  RETURN v_notification_id;
END;
$$;

DELETE FROM public.notifications AS notification
WHERE NOT EXISTS (
  SELECT 1
  FROM auth.users AS auth_user
  WHERE auth_user.id = notification.user_id
);

DO $$
DECLARE
  foreign_key RECORD;
BEGIN
  FOR foreign_key IN
    SELECT constraint_row.conname
    FROM pg_constraint AS constraint_row
    JOIN LATERAL unnest(constraint_row.conkey) AS key_column(attnum)
      ON TRUE
    JOIN pg_attribute AS attribute
      ON attribute.attrelid = constraint_row.conrelid
      AND attribute.attnum = key_column.attnum
    WHERE constraint_row.contype = 'f'
      AND constraint_row.conrelid = 'public.notifications'::regclass
      AND attribute.attname = 'user_id'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.notifications DROP CONSTRAINT %I',
      foreign_key.conname
    );
  END LOOP;
END
$$;

ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_user_id_fkey
  FOREIGN KEY (user_id)
  REFERENCES auth.users(id)
  ON DELETE CASCADE;
