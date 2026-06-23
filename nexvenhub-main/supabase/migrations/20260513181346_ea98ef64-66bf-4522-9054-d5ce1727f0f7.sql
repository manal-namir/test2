
CREATE OR REPLACE FUNCTION public.handle_new_chat_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _client uuid; _provider_id uuid; _recipient_col uuid; _provider_owner uuid; _recipient uuid;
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
    -- Direct user-to-user conversation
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
