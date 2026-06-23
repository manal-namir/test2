-- Harden bookings provider UPDATE policy with WITH CHECK
DROP POLICY IF EXISTS "Providers update their bookings" ON public.bookings;
CREATE POLICY "Providers update their bookings"
ON public.bookings
FOR UPDATE
TO authenticated
USING (EXISTS (SELECT 1 FROM public.providers p WHERE p.id = bookings.provider_id AND p.owner_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.providers p WHERE p.id = bookings.provider_id AND p.owner_id = auth.uid()));

-- Reaffirm user_roles self-insert restriction (defense in depth; admin/organisateur excluded)
DROP POLICY IF EXISTS "Users can pick their own client/prestataire role" ON public.user_roles;
CREATE POLICY "Users can pick their own client/prestataire role"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND role IN ('client'::public.app_role, 'prestataire'::public.app_role)
);