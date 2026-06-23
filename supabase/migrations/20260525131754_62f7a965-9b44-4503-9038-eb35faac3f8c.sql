
-- 1) Helper
CREATE OR REPLACE FUNCTION public.has_accepted_booking(_client uuid, _provider uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.bookings
    WHERE client_id = _client
      AND provider_id = _provider
      AND status IN ('accepted'::booking_status, 'completed'::booking_status)
  )
$$;

-- 2) Helper: is the other user a provider owner?
CREATE OR REPLACE FUNCTION public.user_provider_id(_user uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT id FROM public.providers WHERE owner_id = _user LIMIT 1
$$;

-- 3) Replace conversation INSERT policy
DROP POLICY IF EXISTS "Users can create conversations" ON public.conversations;
CREATE POLICY "Users can create conversations"
ON public.conversations
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role)
  OR (
    -- provider-scoped conversation: must have accepted booking
    provider_id IS NOT NULL
    AND auth.uid() = client_id
    AND public.has_accepted_booking(auth.uid(), provider_id)
  )
  OR (
    -- direct user-to-user: allowed unless the other party is a provider owner
    provider_id IS NULL
    AND recipient_id IS NOT NULL
    AND (
      (auth.uid() = client_id AND (
        public.user_provider_id(recipient_id) IS NULL
        OR public.has_accepted_booking(auth.uid(), public.user_provider_id(recipient_id))
      ))
      OR (auth.uid() = recipient_id AND (
        public.user_provider_id(client_id) IS NULL
        OR public.has_accepted_booking(auth.uid(), public.user_provider_id(client_id))
      ))
    )
  )
);

-- 4) Replace chat_messages INSERT policy
DROP POLICY IF EXISTS "Members can send messages" ON public.chat_messages;
CREATE POLICY "Members can send messages"
ON public.chat_messages
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = sender_id
  AND is_conversation_member(conversation_id, auth.uid())
  AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.conversations c
      LEFT JOIN public.providers p ON p.id = c.provider_id
      WHERE c.id = conversation_id
        AND (
          -- provider conversation: require accepted booking
          (c.provider_id IS NOT NULL AND public.has_accepted_booking(c.client_id, c.provider_id))
          -- direct conversation: require accepted booking if other party is a provider owner
          OR (
            c.provider_id IS NULL AND c.recipient_id IS NOT NULL
            AND (
              (public.user_provider_id(c.recipient_id) IS NULL OR public.has_accepted_booking(c.client_id, public.user_provider_id(c.recipient_id)))
              AND (public.user_provider_id(c.client_id) IS NULL OR public.has_accepted_booking(c.recipient_id, public.user_provider_id(c.client_id)))
            )
          )
        )
    )
  )
);

-- 5) Update RPC: block direct conversation if recipient is a provider owner without accepted booking
CREATE OR REPLACE FUNCTION public.get_or_create_direct_conversation(_other uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _me uuid := auth.uid();
  _conv_id uuid;
  _other_provider uuid;
  _my_provider uuid;
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _other IS NULL OR _other = _me THEN RAISE EXCEPTION 'Invalid recipient'; END IF;

  _other_provider := public.user_provider_id(_other);
  _my_provider := public.user_provider_id(_me);

  IF _other_provider IS NOT NULL AND NOT public.has_accepted_booking(_me, _other_provider) THEN
    RAISE EXCEPTION 'Vous devez attendre que ce prestataire accepte votre demande de réservation pour pouvoir le contacter.';
  END IF;
  IF _my_provider IS NOT NULL AND NOT public.has_accepted_booking(_other, _my_provider) THEN
    RAISE EXCEPTION 'Vous ne pouvez contacter ce client qu''après avoir accepté sa demande de réservation.';
  END IF;

  SELECT id INTO _conv_id
  FROM public.conversations
  WHERE recipient_id IS NOT NULL
    AND ((client_id = _me AND recipient_id = _other) OR (client_id = _other AND recipient_id = _me))
  LIMIT 1;

  IF _conv_id IS NULL THEN
    INSERT INTO public.conversations (client_id, recipient_id)
    VALUES (_me, _other) RETURNING id INTO _conv_id;
  END IF;

  RETURN _conv_id;
END;
$$;

-- 6) Move conversation auto-creation from booking INSERT to ACCEPT
DROP TRIGGER IF EXISTS trg_booking_open_conversation ON public.bookings;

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

  INSERT INTO public.chat_messages (conversation_id, sender_id, content)
  VALUES (
    _conv_id,
    _provider_owner,
    'Bonjour ! J''ai accepté votre demande pour le ' ||
      to_char(NEW.event_date, 'DD/MM/YYYY') ||
      COALESCE(' (' || NEW.service_name || ')', '') ||
      '. Nous pouvons à présent échanger ici pour finaliser les détails.'
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_booking_accept_open_conversation
AFTER UPDATE ON public.bookings
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'accepted'::booking_status)
EXECUTE FUNCTION public.ensure_conversation_on_booking();
