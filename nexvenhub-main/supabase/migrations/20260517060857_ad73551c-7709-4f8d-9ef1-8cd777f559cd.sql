-- Multiple galleries per provider, grouped by event type
CREATE TABLE public.provider_galleries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  event_type text,
  event_date date,
  location text,
  cover_url text,
  photo_urls text[] NOT NULL DEFAULT '{}',
  video_urls text[] NOT NULL DEFAULT '{}',
  tags text[] NOT NULL DEFAULT '{}',
  sort_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_provider_galleries_provider ON public.provider_galleries(provider_id);
CREATE INDEX idx_provider_galleries_event_type ON public.provider_galleries(event_type);

ALTER TABLE public.provider_galleries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Galleries are viewable by everyone"
  ON public.provider_galleries FOR SELECT USING (true);

CREATE POLICY "Owner inserts galleries"
  ON public.provider_galleries FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.providers p WHERE p.id = provider_id AND p.owner_id = auth.uid()));

CREATE POLICY "Owner updates galleries"
  ON public.provider_galleries FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.providers p WHERE p.id = provider_id AND p.owner_id = auth.uid()));

CREATE POLICY "Owner deletes galleries"
  ON public.provider_galleries FOR DELETE
  USING (EXISTS (SELECT 1 FROM public.providers p WHERE p.id = provider_id AND p.owner_id = auth.uid()));

CREATE POLICY "Admins manage galleries"
  ON public.provider_galleries FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_provider_galleries_updated
  BEFORE UPDATE ON public.provider_galleries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();