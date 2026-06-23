-- Table de liaison entre événements et prestataires sélectionnés
CREATE TABLE public.event_providers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id UUID NOT NULL REFERENCES public.party_events(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (event_id, provider_id)
);

CREATE INDEX idx_event_providers_event ON public.event_providers(event_id);
CREATE INDEX idx_event_providers_provider ON public.event_providers(provider_id);

ALTER TABLE public.event_providers ENABLE ROW LEVEL SECURITY;

-- Tout le monde peut voir les prestataires liés à un évènement (les évènements sont publics)
CREATE POLICY "Event providers are viewable by everyone"
ON public.event_providers FOR SELECT
USING (true);

-- Seul le propriétaire de l'évènement peut ajouter des prestataires
CREATE POLICY "Event owners can add providers"
ON public.event_providers FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.party_events e
    WHERE e.id = event_providers.event_id AND e.owner_id = auth.uid()
  )
);

CREATE POLICY "Event owners can update providers"
ON public.event_providers FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.party_events e
    WHERE e.id = event_providers.event_id AND e.owner_id = auth.uid()
  )
);

CREATE POLICY "Event owners can remove providers"
ON public.event_providers FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.party_events e
    WHERE e.id = event_providers.event_id AND e.owner_id = auth.uid()
  )
);
