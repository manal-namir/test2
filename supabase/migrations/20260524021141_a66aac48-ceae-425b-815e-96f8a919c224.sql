
-- 1) Fix security definer view
ALTER VIEW public.public_profiles SET (security_invoker = true);

-- 2) Remove bookings from realtime publication (contains client contact info)
ALTER PUBLICATION supabase_realtime DROP TABLE public.bookings;

-- 3) Prevent provider owners from changing moderation fields
CREATE OR REPLACE FUNCTION public.guard_provider_owner_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Only admins can change provider status';
  END IF;
  IF NEW.hidden IS DISTINCT FROM OLD.hidden THEN
    -- Owners may toggle hidden (archive) themselves
    NULL;
  END IF;
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION 'owner_id cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_provider_owner_update ON public.providers;
CREATE TRIGGER guard_provider_owner_update
BEFORE UPDATE ON public.providers
FOR EACH ROW EXECUTE FUNCTION public.guard_provider_owner_update();

-- 4) Prevent event owners from changing moderation/visibility fields
CREATE OR REPLACE FUNCTION public.guard_event_owner_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Only admins can change event status';
  END IF;
  IF NEW.hidden IS DISTINCT FROM OLD.hidden THEN
    RAISE EXCEPTION 'Only admins can change event visibility';
  END IF;
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION 'owner_id cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_event_owner_update ON public.party_events;
CREATE TRIGGER guard_event_owner_update
BEFORE UPDATE ON public.party_events
FOR EACH ROW EXECUTE FUNCTION public.guard_event_owner_update();

-- 5) Prevent providers/clients from editing sensitive booking fields
CREATE OR REPLACE FUNCTION public.guard_booking_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF NEW.total_price IS DISTINCT FROM OLD.total_price
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.client_email IS DISTINCT FROM OLD.client_email
     OR NEW.client_phone IS DISTINCT FROM OLD.client_phone
     OR NEW.client_name IS DISTINCT FROM OLD.client_name
     OR NEW.client_id IS DISTINCT FROM OLD.client_id
     OR NEW.provider_id IS DISTINCT FROM OLD.provider_id
     OR NEW.event_date IS DISTINCT FROM OLD.event_date THEN
    RAISE EXCEPTION 'These booking fields cannot be modified';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_booking_update ON public.bookings;
CREATE TRIGGER guard_booking_update
BEFORE UPDATE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.guard_booking_update();

-- 6) Tighten notifications insert: admins only via client API
DROP POLICY IF EXISTS "Admins can insert notifications" ON public.notifications;
CREATE POLICY "Admins can insert notifications"
ON public.notifications
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- 7) Remove broad public listing on public buckets (public URLs still work)
DROP POLICY IF EXISTS "Ads images are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Event covers are publicly readable" ON storage.objects;
