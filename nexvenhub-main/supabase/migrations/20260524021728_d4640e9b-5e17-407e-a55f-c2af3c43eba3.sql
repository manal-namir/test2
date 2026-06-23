
-- Helper: is the parent event publicly visible?
CREATE OR REPLACE FUNCTION public.is_event_visible(_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.party_events e
    WHERE e.id = _event_id
      AND e.is_draft = false
      AND e.hidden = false
      AND e.status = 'approved'::public.moderation_status
  )
$$;

-- Helper: is the parent provider publicly visible?
CREATE OR REPLACE FUNCTION public.is_provider_visible(_provider_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = _provider_id
      AND p.hidden = false
      AND p.status = 'approved'::public.moderation_status
  )
$$;

-- Helper: get the owner of an event
CREATE OR REPLACE FUNCTION public.event_owner(_event_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT owner_id FROM public.party_events WHERE id = _event_id
$$;

-- Helper: get the owner of a provider
CREATE OR REPLACE FUNCTION public.provider_owner(_provider_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT owner_id FROM public.providers WHERE id = _provider_id
$$;

-- ============== Event sub-tables ==============
DROP POLICY IF EXISTS "Agenda viewable by everyone" ON public.event_agenda;
CREATE POLICY "Agenda viewable when event visible"
ON public.event_agenda FOR SELECT
USING (
  public.is_event_visible(event_id)
  OR public.event_owner(event_id) = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

DROP POLICY IF EXISTS "FAQ viewable by everyone" ON public.event_faq;
CREATE POLICY "FAQ viewable when event visible"
ON public.event_faq FOR SELECT
USING (
  public.is_event_visible(event_id)
  OR public.event_owner(event_id) = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

DROP POLICY IF EXISTS "Speakers viewable by everyone" ON public.event_speakers;
CREATE POLICY "Speakers viewable when event visible"
ON public.event_speakers FOR SELECT
USING (
  public.is_event_visible(event_id)
  OR public.event_owner(event_id) = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

DROP POLICY IF EXISTS "Sponsors viewable by everyone" ON public.event_sponsors;
CREATE POLICY "Sponsors viewable when event visible"
ON public.event_sponsors FOR SELECT
USING (
  public.is_event_visible(event_id)
  OR public.event_owner(event_id) = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

DROP POLICY IF EXISTS "VIP options viewable by everyone" ON public.event_vip_options;
CREATE POLICY "VIP options viewable when event visible"
ON public.event_vip_options FOR SELECT
USING (
  public.is_event_visible(event_id)
  OR public.event_owner(event_id) = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

DROP POLICY IF EXISTS "Event providers are viewable by everyone" ON public.event_providers;
CREATE POLICY "Event providers viewable when event visible"
ON public.event_providers FOR SELECT
USING (
  public.is_event_visible(event_id)
  OR public.event_owner(event_id) = auth.uid()
  OR public.provider_owner(provider_id) = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

-- ============== Provider sub-tables ==============
DROP POLICY IF EXISTS "Galleries are viewable by everyone" ON public.provider_galleries;
CREATE POLICY "Galleries viewable when provider visible"
ON public.provider_galleries FOR SELECT
USING (
  public.is_provider_visible(provider_id)
  OR public.provider_owner(provider_id) = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

DROP POLICY IF EXISTS "Active modules viewable by everyone" ON public.provider_active_modules;
CREATE POLICY "Active modules viewable when provider visible"
ON public.provider_active_modules FOR SELECT
USING (
  public.is_provider_visible(provider_id)
  OR public.provider_owner(provider_id) = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);
