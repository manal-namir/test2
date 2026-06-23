CREATE OR REPLACE FUNCTION public.get_public_profiles(_user_ids uuid[])
RETURNS TABLE(user_id uuid, display_name text, avatar_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT p.user_id, p.display_name, p.avatar_url
  FROM public.profiles p
  WHERE auth.uid() IS NOT NULL
    AND p.user_id = ANY(COALESCE(_user_ids, ARRAY[]::uuid[]))
  ORDER BY p.display_name ASC
  LIMIT 100;
$function$;

REVOKE ALL ON FUNCTION public.get_public_profiles(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_public_profiles(uuid[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_chat_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _client uuid;
  _provider_id uuid;
  _recipient_col uuid;
  _provider_owner uuid;
  _recipient uuid;
  _sender_name text;
BEGIN
  UPDATE public.conversations
  SET last_message_at = now(), updated_at = now()
  WHERE id = NEW.conversation_id
  RETURNING client_id, provider_id, recipient_id INTO _client, _provider_id, _recipient_col;

  IF _provider_id IS NOT NULL THEN
    SELECT owner_id INTO _provider_owner FROM public.providers WHERE id = _provider_id;
    _recipient := CASE WHEN NEW.sender_id = _client THEN _provider_owner ELSE _client END;
  ELSE
    _recipient := CASE WHEN NEW.sender_id = _client THEN _recipient_col ELSE _client END;
  END IF;

  IF _recipient IS NOT NULL AND _recipient <> NEW.sender_id THEN
    SELECT COALESCE(display_name, 'Quelqu''un') INTO _sender_name
    FROM public.profiles WHERE user_id = NEW.sender_id;

    INSERT INTO public.notifications (user_id, type, title, message, link, metadata)
    VALUES (
      _recipient,
      'message',
      'Nouveau message',
      _sender_name || ' : ' || left(NEW.content, 120),
      '/messages?conversation=' || NEW.conversation_id::text,
      jsonb_build_object('conversation_id', NEW.conversation_id, 'message_id', NEW.id)
    );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_chat_message_created ON public.chat_messages;
CREATE TRIGGER trg_chat_message_created
AFTER INSERT ON public.chat_messages
FOR EACH ROW EXECUTE FUNCTION public.handle_new_chat_message();

DROP TRIGGER IF EXISTS trg_booking_open_conversation ON public.bookings;
CREATE TRIGGER trg_booking_open_conversation
AFTER INSERT ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.ensure_conversation_on_booking();