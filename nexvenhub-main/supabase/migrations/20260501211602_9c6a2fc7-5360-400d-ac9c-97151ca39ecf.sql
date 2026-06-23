
CREATE OR REPLACE FUNCTION public.notify_client_on_booking_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _provider_name text;
  _title text;
  _msg text;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    SELECT name INTO _provider_name FROM public.providers WHERE id = NEW.provider_id;

    _title := CASE NEW.status
      WHEN 'accepted'  THEN 'Réservation acceptée 🎉'
      WHEN 'declined'  THEN 'Réservation refusée'
      WHEN 'cancelled' THEN 'Réservation annulée'
      WHEN 'completed' THEN 'Prestation terminée ✅'
      ELSE 'Mise à jour de votre réservation'
    END;

    _msg := COALESCE(_provider_name, 'Le prestataire') ||
            ' a mis à jour votre demande du ' ||
            to_char(NEW.event_date, 'DD/MM/YYYY') ||
            ' (statut: ' || NEW.status || ').';

    INSERT INTO public.notifications (user_id, type, title, message, link, metadata)
    VALUES (
      NEW.client_id,
      'system',
      _title,
      _msg,
      '/profile',
      jsonb_build_object('booking_id', NEW.id, 'provider_id', NEW.provider_id, 'status', NEW.status)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_booking_status_notify ON public.bookings;
CREATE TRIGGER trg_booking_status_notify
AFTER UPDATE ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.notify_client_on_booking_status();

DROP TRIGGER IF EXISTS trg_booking_created_notify ON public.bookings;
CREATE TRIGGER trg_booking_created_notify
AFTER INSERT ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.notify_provider_on_booking();
