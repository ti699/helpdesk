ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS destination_sector TEXT,
  ADD COLUMN IF NOT EXISTS trello_card_id TEXT,
  ADD COLUMN IF NOT EXISTS trello_board_id TEXT,
  ADD COLUMN IF NOT EXISTS hub_ticket_id TEXT;
