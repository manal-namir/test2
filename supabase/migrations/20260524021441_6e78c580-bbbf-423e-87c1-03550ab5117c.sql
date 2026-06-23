
-- Providers: hide non-approved or archived rows from the public
DROP POLICY IF EXISTS "Providers are viewable by everyone" ON public.providers;
CREATE POLICY "Providers are viewable by everyone"
ON public.providers
FOR SELECT
USING (
  (hidden = false AND status = 'approved'::public.moderation_status)
  OR owner_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

-- Events: hide drafts, hidden, or non-approved rows from the public
DROP POLICY IF EXISTS "Party events are viewable by everyone" ON public.party_events;
CREATE POLICY "Party events are viewable by everyone"
ON public.party_events
FOR SELECT
USING (
  (is_draft = false AND hidden = false AND status = 'approved'::public.moderation_status)
  OR owner_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);
