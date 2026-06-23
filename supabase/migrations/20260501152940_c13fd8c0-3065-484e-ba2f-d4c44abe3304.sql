
CREATE TYPE public.ticket_status AS ENUM ('pending', 'paid', 'cancelled', 'used');

CREATE TABLE public.tickets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id UUID NOT NULL REFERENCES public.party_events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  ticket_type TEXT NOT NULL DEFAULT 'standard',
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price INTEGER NOT NULL DEFAULT 0,
  total_price INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'EUR',
  status public.ticket_status NOT NULL DEFAULT 'pending',
  ticket_code TEXT NOT NULL UNIQUE DEFAULT upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  payment_ref TEXT,
  buyer_email TEXT,
  buyer_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tickets_user ON public.tickets(user_id, created_at DESC);
CREATE INDEX idx_tickets_event ON public.tickets(event_id);

ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own tickets"
  ON public.tickets FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Event owners can view tickets for their events"
  ON public.tickets FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.party_events e WHERE e.id = event_id AND e.owner_id = auth.uid()));

CREATE POLICY "Users can create their own tickets"
  ON public.tickets FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can cancel their own pending tickets"
  ON public.tickets FOR UPDATE
  USING (auth.uid() = user_id AND status IN ('pending', 'paid'));

CREATE POLICY "Event owners can mark tickets as used"
  ON public.tickets FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.party_events e WHERE e.id = event_id AND e.owner_id = auth.uid()));

CREATE TRIGGER update_tickets_updated_at
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
