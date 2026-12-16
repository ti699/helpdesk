ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS trello_card_id TEXT,
  ADD COLUMN IF NOT EXISTS trello_card_url TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS tickets_trello_card_id_unique_idx
  ON public.tickets (trello_card_id)
  WHERE trello_card_id IS NOT NULL;
