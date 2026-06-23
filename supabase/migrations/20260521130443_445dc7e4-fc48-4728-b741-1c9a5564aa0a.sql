CREATE OR REPLACE FUNCTION public.auto_approve_event_if_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.owner_id IS NOT NULL AND (
    public.has_role(NEW.owner_id, 'admin'::public.app_role)
    OR public.has_role(NEW.owner_id, 'prestataire'::public.app_role)
  ) THEN
    NEW.status := 'approved';
  END IF;
  RETURN NEW;
END;
$function$;

-- Approuver aussi les événements déjà créés par des prestataires en attente
UPDATE public.party_events pe
SET status = 'approved'
WHERE pe.status = 'pending'
  AND pe.owner_id IS NOT NULL
  AND public.has_role(pe.owner_id, 'prestataire'::public.app_role);