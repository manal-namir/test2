
-- Allow provider_id to be NULL for direct user-to-user conversations
ALTER TABLE public.conversations ALTER COLUMN provider_id DROP NOT NULL;

-- Add recipient_id for direct user conversations
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS recipient_id uuid;

-- Ensure exactly one mode: provider_id or recipient_id
ALTER TABLE public.conversations DROP CONSTRAINT IF EXISTS conversations_mode_check;
ALTER TABLE public.conversations ADD CONSTRAINT conversations_mode_check
  CHECK ((provider_id IS NOT NULL AND recipient_id IS NULL) OR (provider_id IS NULL AND recipient_id IS NOT NULL));

-- Prevent duplicate direct conversations between same pair
CREATE UNIQUE INDEX IF NOT EXISTS conversations_direct_unique
  ON public.conversations (LEAST(client_id, recipient_id), GREATEST(client_id, recipient_id))
  WHERE recipient_id IS NOT NULL;

-- Update membership function to include recipient
CREATE OR REPLACE FUNCTION public.is_conversation_member(_conv_id uuid, _user uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.conversations c
    LEFT JOIN public.providers p ON p.id = c.provider_id
    WHERE c.id = _conv_id
      AND (
        c.client_id = _user
        OR c.recipient_id = _user
        OR p.owner_id = _user
      )
  )
$function$;

-- New SELECT policy: recipient can view direct conversations
DROP POLICY IF EXISTS "Recipient can view direct conversations" ON public.conversations;
CREATE POLICY "Recipient can view direct conversations"
ON public.conversations
FOR SELECT
USING (auth.uid() = recipient_id);

-- Allow recipient to update conversation (e.g., last_message_at via trigger context not needed but for consistency)
DROP POLICY IF EXISTS "Participants can update conversation" ON public.conversations;
CREATE POLICY "Participants can update conversation"
ON public.conversations
FOR UPDATE
USING (
  auth.uid() = client_id
  OR auth.uid() = recipient_id
  OR EXISTS (SELECT 1 FROM providers p WHERE p.id = conversations.provider_id AND p.owner_id = auth.uid())
);

-- Allow creating direct conversations: either party may create
DROP POLICY IF EXISTS "Client can create conversation" ON public.conversations;
CREATE POLICY "Users can create conversations"
ON public.conversations
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = client_id
  OR (recipient_id IS NOT NULL AND auth.uid() = recipient_id)
);
