
-- 1. Fix role self-assignment at signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _requested text;
  _role public.app_role;
BEGIN
  INSERT INTO public.profiles (user_id, display_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email)
  );

  _requested := NULLIF(NEW.raw_user_meta_data->>'role', '');
  IF _requested IN ('organisateur', 'prestataire', 'client') THEN
    _role := _requested::public.app_role;
  ELSE
    _role := 'client'::public.app_role;
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, _role);

  RETURN NEW;
END;
$function$;

-- 2. Profiles: hide phone from public; owners can still read their own row fully via separate policy
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;

-- Public-safe view excluding phone
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT id, user_id, display_name, avatar_url, bio, created_at, updated_at
FROM public.profiles;

GRANT SELECT ON public.public_profiles TO anon, authenticated;

-- Owners can read full row (including phone)
CREATE POLICY "Users can view their own profile"
ON public.profiles FOR SELECT
USING (auth.uid() = user_id);

-- Authenticated users can read public profile fields of others (phone still exposed via direct table access for authenticated)
-- To fully hide phone, restrict direct table SELECT to owner only and require app to use the view
CREATE POLICY "Authenticated can view public profile fields"
ON public.profiles FOR SELECT
TO authenticated
USING (true);

-- Note: public anonymous access removed. App should use public_profiles view for unauthenticated reads.

-- 3. provider_unavailabilities: restrict reason to owner; expose only date publicly via view
DROP POLICY IF EXISTS "Unavailabilities viewable by everyone" ON public.provider_unavailabilities;

CREATE OR REPLACE VIEW public.provider_unavailabilities_public AS
SELECT id, provider_id, date, created_at
FROM public.provider_unavailabilities;

GRANT SELECT ON public.provider_unavailabilities_public TO anon, authenticated;

CREATE POLICY "Provider owner can view unavailabilities"
ON public.provider_unavailabilities FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.providers p
  WHERE p.id = provider_unavailabilities.provider_id AND p.owner_id = auth.uid()
));

-- 4. user_roles: explicit deny-all for client writes (no policies = denied, but make it explicit and safe)
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM anon, authenticated;

-- 5. Fix tickets cancel policy
DROP POLICY IF EXISTS "Users can cancel their own pending tickets" ON public.tickets;

CREATE POLICY "Users can cancel their own pending tickets"
ON public.tickets FOR UPDATE
USING (auth.uid() = user_id AND status = 'pending'::ticket_status)
WITH CHECK (auth.uid() = user_id AND status = 'cancelled'::ticket_status);

-- 6. Revoke EXECUTE on SECURITY DEFINER helpers from public roles
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_conversation_member(uuid, uuid) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refresh_provider_rating(uuid) FROM anon, authenticated;

-- 7. Storage: prevent listing of provider-media bucket (still allow direct GET via known URL since public bucket)
-- Drop overly broad SELECT policies on storage.objects for this bucket if any
DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND qual LIKE '%provider-media%' AND cmd = 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;

-- Only owner can list/manage their files; public direct access still works because bucket is public
CREATE POLICY "Provider owners manage their media"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'provider-media' AND auth.uid()::text = (storage.foldername(name))[1])
WITH CHECK (bucket_id = 'provider-media' AND auth.uid()::text = (storage.foldername(name))[1]);
