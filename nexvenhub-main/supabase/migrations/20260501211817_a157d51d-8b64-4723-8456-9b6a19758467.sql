
-- Conversations table
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL,
  client_id uuid NOT NULL,
  booking_id uuid,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_id, client_id)
);

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Client can view own conversations"
ON public.conversations FOR SELECT
USING (auth.uid() = client_id);

CREATE POLICY "Provider owner can view conversations"
ON public.conversations FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.providers p
  WHERE p.id = conversations.provider_id AND p.owner_id = auth.uid()
));

CREATE POLICY "Client can create conversation"
ON public.conversations FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = client_id);

CREATE POLICY "Participants can update conversation"
ON public.conversations FOR UPDATE
USING (
  auth.uid() = client_id
  OR EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = conversations.provider_id AND p.owner_id = auth.uid()
  )
);

CREATE INDEX IF NOT EXISTS idx_conversations_client ON public.conversations(client_id);
CREATE INDEX IF NOT EXISTS idx_conversations_provider ON public.conversations(provider_id);

-- Messages table
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  content text NOT NULL,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- Helper to check membership
CREATE OR REPLACE FUNCTION public.is_conversation_member(_conv_id uuid, _user uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversations c
    LEFT JOIN public.providers p ON p.id = c.provider_id
    WHERE c.id = _conv_id
      AND (c.client_id = _user OR p.owner_id = _user)
  )
$$;

CREATE POLICY "Members can view messages"
ON public.chat_messages FOR SELECT
USING (public.is_conversation_member(conversation_id, auth.uid()));

CREATE POLICY "Members can send messages"
ON public.chat_messages FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = sender_id
  AND public.is_conversation_member(conversation_id, auth.uid())
);

CREATE POLICY "Members can mark messages read"
ON public.chat_messages FOR UPDATE
USING (public.is_conversation_member(conversation_id, auth.uid()));

CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON public.chat_messages(conversation_id, created_at DESC);

-- Trigger: bump conversation last_message_at + notify other party
CREATE OR REPLACE FUNCTION public.handle_new_chat_message()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _client uuid; _provider_id uuid; _provider_owner uuid; _recipient uuid;
  _sender_name text;
BEGIN
  UPDATE public.conversations
  SET last_message_at = now(), updated_at = now()
  WHERE id = NEW.conversation_id
  RETURNING client_id, provider_id INTO _client, _provider_id;

  SELECT owner_id INTO _provider_owner FROM public.providers WHERE id = _provider_id;

  _recipient := CASE WHEN NEW.sender_id = _client THEN _provider_owner ELSE _client END;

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
$$;

DROP TRIGGER IF EXISTS trg_chat_message_created ON public.chat_messages;
CREATE TRIGGER trg_chat_message_created
AFTER INSERT ON public.chat_messages
FOR EACH ROW EXECUTE FUNCTION public.handle_new_chat_message();

-- Trigger: open a conversation automatically on new booking
CREATE OR REPLACE FUNCTION public.ensure_conversation_on_booking()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _conv_id uuid;
  _provider_owner uuid;
  _provider_name text;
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

  -- System-style first message (sent on behalf of the client)
  INSERT INTO public.chat_messages (conversation_id, sender_id, content)
  VALUES (
    _conv_id,
    NEW.client_id,
    'Bonjour ! Je viens d''envoyer une demande de réservation pour le ' ||
      to_char(NEW.event_date, 'DD/MM/YYYY') ||
      COALESCE(' (' || NEW.service_name || ')', '') ||
      '. ' || COALESCE(NEW.message, 'Merci de me confirmer votre disponibilité.')
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_booking_open_conversation ON public.bookings;
CREATE TRIGGER trg_booking_open_conversation
AFTER INSERT ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.ensure_conversation_on_booking();

-- Realtime
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;
ALTER TABLE public.conversations REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
