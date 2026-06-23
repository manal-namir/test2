
-- Extend party_events with advanced fields
ALTER TABLE public.party_events
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS gallery_urls text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS video_urls text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS trailer_url text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'Europe/Paris',
  ADD COLUMN IF NOT EXISTS capacity integer,
  ADD COLUMN IF NOT EXISTS age_min integer,
  ADD COLUMN IF NOT EXISTS dress_code text,
  ADD COLUMN IF NOT EXISTS rules text,
  ADD COLUMN IF NOT EXISTS access_conditions text,
  ADD COLUMN IF NOT EXISTS is_draft boolean NOT NULL DEFAULT true;

-- Helper: check event ownership
CREATE OR REPLACE FUNCTION public.is_event_owner(_event_id uuid, _user uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.party_events WHERE id = _event_id AND owner_id = _user)
$$;

-- Agenda
CREATE TABLE IF NOT EXISTS public.event_agenda (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL,
  title text NOT NULL,
  description text,
  starts_at timestamptz,
  ends_at timestamptz,
  speaker text,
  location text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.event_agenda ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Agenda viewable by everyone" ON public.event_agenda FOR SELECT USING (true);
CREATE POLICY "Owner manage agenda" ON public.event_agenda FOR ALL USING (public.is_event_owner(event_id, auth.uid())) WITH CHECK (public.is_event_owner(event_id, auth.uid()));

-- FAQ
CREATE TABLE IF NOT EXISTS public.event_faq (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL,
  question text NOT NULL,
  answer text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.event_faq ENABLE ROW LEVEL SECURITY;
CREATE POLICY "FAQ viewable by everyone" ON public.event_faq FOR SELECT USING (true);
CREATE POLICY "Owner manage faq" ON public.event_faq FOR ALL USING (public.is_event_owner(event_id, auth.uid())) WITH CHECK (public.is_event_owner(event_id, auth.uid()));

-- Sponsors & partners (kind = 'sponsor' | 'partner')
CREATE TABLE IF NOT EXISTS public.event_sponsors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'sponsor',
  name text NOT NULL,
  logo_url text,
  website text,
  tier text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.event_sponsors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Sponsors viewable by everyone" ON public.event_sponsors FOR SELECT USING (true);
CREATE POLICY "Owner manage sponsors" ON public.event_sponsors FOR ALL USING (public.is_event_owner(event_id, auth.uid())) WITH CHECK (public.is_event_owner(event_id, auth.uid()));

-- Speakers & special guests (kind = 'speaker' | 'guest')
CREATE TABLE IF NOT EXISTS public.event_speakers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'speaker',
  name text NOT NULL,
  role text,
  bio text,
  avatar_url text,
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.event_speakers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Speakers viewable by everyone" ON public.event_speakers FOR SELECT USING (true);
CREATE POLICY "Owner manage speakers" ON public.event_speakers FOR ALL USING (public.is_event_owner(event_id, auth.uid())) WITH CHECK (public.is_event_owner(event_id, auth.uid()));

-- VIP options
CREATE TABLE IF NOT EXISTS public.event_vip_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  price integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'EUR',
  perks text[] NOT NULL DEFAULT '{}',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.event_vip_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY "VIP options viewable by everyone" ON public.event_vip_options FOR SELECT USING (true);
CREATE POLICY "Owner manage VIP options" ON public.event_vip_options FOR ALL USING (public.is_event_owner(event_id, auth.uid())) WITH CHECK (public.is_event_owner(event_id, auth.uid()));

-- Indexes
CREATE INDEX IF NOT EXISTS idx_event_agenda_event ON public.event_agenda(event_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_event_faq_event ON public.event_faq(event_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_event_sponsors_event ON public.event_sponsors(event_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_event_speakers_event ON public.event_speakers(event_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_event_vip_event ON public.event_vip_options(event_id, sort_order);
