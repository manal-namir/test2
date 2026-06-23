
CREATE OR REPLACE FUNCTION public.search_users(_q text)
RETURNS TABLE (user_id uuid, display_name text, avatar_url text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p.user_id, p.display_name, p.avatar_url
  FROM public.profiles p
  WHERE auth.uid() IS NOT NULL
    AND p.user_id <> auth.uid()
    AND p.display_name IS NOT NULL
    AND (
      _q IS NULL
      OR _q = ''
      OR p.display_name ILIKE (_q || '%')
      OR p.display_name ILIKE ('% ' || _q || '%')
    )
  ORDER BY p.display_name ASC
  LIMIT 20;
$$;

REVOKE ALL ON FUNCTION public.search_users(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_users(text) TO authenticated;
