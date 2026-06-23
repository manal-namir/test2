
CREATE OR REPLACE FUNCTION public.ensure_conversation_on_booking()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _conv_id uuid;
  _provider_owner uuid;
  _provider_name text;
  _client_name text;
  _link text;
BEGIN
  SELECT owner_id, name INTO _provider_owner, _provider_name
  FROM public.providers WHERE id = NEW.provider_id;

  IF _provider_owner IS NULL THEN RETURN NEW; END IF;

  SELECT id INTO _conv_id FROM public.conversations
  WHERE provider_id = NEW.provider_id AND client_id = NEW.client_id;

  IF _conv_id IS NULL THEN
    INSERT INTO public.conversations (provider_id, client_id, booking_id)
    VALUES (NEW.provider_id, NEW.client_id, NEW.id)
    RETURNING id INTO _conv_id;
  END IF;

  -- Premier message du prestataire pour lancer l'échange
  INSERT INTO public.chat_messages (conversation_id, sender_id, content)
  VALUES (
    _conv_id,
    _provider_owner,
    'Bonjour ! J''ai accepté votre demande pour le ' ||
      to_char(NEW.event_date, 'DD/MM/YYYY') ||
      COALESCE(' (' || NEW.service_name || ')', '') ||
      '. Nous pouvons à présent échanger ici pour finaliser les détails.'
  );

  _link := '/messages?conversation=' || _conv_id::text;
  _client_name := COALESCE(NEW.client_name, 'votre client');

  -- Notification au client
  INSERT INTO public.notifications (user_id, type, title, message, link, metadata)
  VALUES (
    NEW.client_id,
    'message',
    'Réservation acceptée 🎉',
    COALESCE(_provider_name, 'Le prestataire') ||
      ' a accepté votre demande du ' || to_char(NEW.event_date, 'DD/MM/YYYY') ||
      '. Vous pouvez démarrer la conversation.',
    _link,
    jsonb_build_object('booking_id', NEW.id, 'conversation_id', _conv_id, 'provider_id', NEW.provider_id)
  );

  -- Notification au prestataire
  INSERT INTO public.notifications (user_id, type, title, message, link, metadata)
  VALUES (
    _provider_owner,
    'message',
    'Conversation ouverte',
    'Vous pouvez désormais échanger avec ' || _client_name ||
      ' au sujet de la réservation du ' || to_char(NEW.event_date, 'DD/MM/YYYY') || '.',
    _link,
    jsonb_build_object('booking_id', NEW.id, 'conversation_id', _conv_id, 'client_id', NEW.client_id)
  );

  RETURN NEW;
END;
$$;
