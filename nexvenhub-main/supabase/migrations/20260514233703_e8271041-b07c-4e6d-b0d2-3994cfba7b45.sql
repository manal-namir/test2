-- 1) Add moderation status to party_events
ALTER TABLE public.party_events
ADD COLUMN IF NOT EXISTS status public.moderation_status NOT NULL DEFAULT 'pending';

-- Existing events stay visible
UPDATE public.party_events SET status = 'approved' WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_party_events_status ON public.party_events(status);

-- 2) Auto-approve when an admin is the creator
CREATE OR REPLACE FUNCTION public.auto_approve_event_if_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.owner_id IS NOT NULL AND public.has_role(NEW.owner_id, 'admin'::public.app_role) THEN
    NEW.status := 'approved';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_approve_event_if_admin ON public.party_events;
CREATE TRIGGER trg_auto_approve_event_if_admin
BEFORE INSERT ON public.party_events
FOR EACH ROW EXECUTE FUNCTION public.auto_approve_event_if_admin();

-- 3) Notify owner on status change
CREATE OR REPLACE FUNCTION public.notify_event_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.owner_id IS NOT NULL AND NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.notifications (user_id, type, title, message, link, metadata)
    VALUES (
      NEW.owner_id,
      'system',
      CASE NEW.status::text
        WHEN 'approved' THEN 'Soirée validée 🎉'
        WHEN 'rejected' THEN 'Soirée refusée'
        ELSE 'Mise à jour de votre soirée'
      END,
      'Votre soirée « ' || NEW.name || ' » est maintenant : ' || NEW.status::text,
      '/soirees/' || NEW.id::text,
      jsonb_build_object('event_id', NEW.id, 'status', NEW.status::text)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_event_status_change ON public.party_events;
CREATE TRIGGER trg_notify_event_status_change
AFTER UPDATE OF status ON public.party_events
FOR EACH ROW EXECUTE FUNCTION public.notify_event_status_change();