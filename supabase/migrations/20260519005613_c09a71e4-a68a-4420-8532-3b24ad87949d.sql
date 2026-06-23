ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role_selected boolean NOT NULL DEFAULT false;

UPDATE public.profiles SET role_selected = true WHERE role_selected = false;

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
  INSERT INTO public.profiles (user_id, display_name, role_selected)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email),
    false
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

DROP POLICY IF EXISTS "Users can pick their own client/prestataire role" ON public.user_roles;
CREATE POLICY "Users can pick their own client/prestataire role"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND role IN ('client'::public.app_role, 'prestataire'::public.app_role)
);

DROP POLICY IF EXISTS "Users can remove their own client/prestataire role" ON public.user_roles;
CREATE POLICY "Users can remove their own client/prestataire role"
ON public.user_roles
FOR DELETE
TO authenticated
USING (
  auth.uid() = user_id
  AND role IN ('client'::public.app_role, 'prestataire'::public.app_role)
);