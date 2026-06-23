
CREATE OR REPLACE FUNCTION public.get_or_create_direct_conversation(_other uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _me uuid := auth.uid();
  _conv_id uuid;
BEGIN
  IF _me IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF _other IS NULL OR _other = _me THEN
    RAISE EXCEPTION 'Invalid recipient';
  END IF;

  SELECT id INTO _conv_id
  FROM public.conversations
  WHERE recipient_id IS NOT NULL
    AND (
      (client_id = _me AND recipient_id = _other)
      OR (client_id = _other AND recipient_id = _me)
    )
  LIMIT 1;

  IF _conv_id IS NULL THEN
    INSERT INTO public.conversations (client_id, recipient_id)
    VALUES (_me, _other)
    RETURNING id INTO _conv_id;
  END IF;

  RETURN _conv_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_or_create_direct_conversation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_or_create_direct_conversation(uuid) TO authenticated;
