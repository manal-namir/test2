-- 1) Enrichir providers
ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS gallery_urls text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS services jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS available_days int[] NOT NULL DEFAULT ARRAY[1,2,3,4,5,6,0];
  -- 0 = dimanche ... 6 = samedi (compatible Date.getDay())

COMMENT ON COLUMN public.providers.gallery_urls IS 'Galerie d''images supplémentaires (URLs)';
COMMENT ON COLUMN public.providers.services IS 'Liste de services: [{name, description, duration_minutes, price}]';
COMMENT ON COLUMN public.providers.available_days IS 'Jours de la semaine disponibles (0=dimanche, 6=samedi)';

-- 2) Indisponibilités (jours bloqués par le prestataire)
CREATE TABLE IF NOT EXISTS public.provider_unavailabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL,
  date date NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_id, date)
);

CREATE INDEX IF NOT EXISTS idx_unavail_provider_date
  ON public.provider_unavailabilities (provider_id, date);

ALTER TABLE public.provider_unavailabilities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Unavailabilities viewable by everyone"
  ON public.provider_unavailabilities FOR SELECT USING (true);

CREATE POLICY "Provider owner can insert unavailabilities"
  ON public.provider_unavailabilities FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = provider_unavailabilities.provider_id AND p.owner_id = auth.uid()
  ));

CREATE POLICY "Provider owner can update unavailabilities"
  ON public.provider_unavailabilities FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = provider_unavailabilities.provider_id AND p.owner_id = auth.uid()
  ));

CREATE POLICY "Provider owner can delete unavailabilities"
  ON public.provider_unavailabilities FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = provider_unavailabilities.provider_id AND p.owner_id = auth.uid()
  ));

-- 3) Réservations
DO $$ BEGIN
  CREATE TYPE public.booking_status AS ENUM ('pending', 'accepted', 'declined', 'cancelled', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL,
  client_id uuid NOT NULL,
  service_name text,
  event_date date NOT NULL,
  start_time time,
  duration_minutes integer NOT NULL DEFAULT 60,
  guest_count integer,
  message text,
  client_name text,
  client_email text,
  client_phone text,
  total_price integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'EUR',
  status public.booking_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bookings_provider_date
  ON public.bookings (provider_id, event_date);
CREATE INDEX IF NOT EXISTS idx_bookings_client
  ON public.bookings (client_id);

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- Le client voit ses propres demandes
CREATE POLICY "Clients view their bookings"
  ON public.bookings FOR SELECT
  USING (auth.uid() = client_id);

-- Le prestataire voit les demandes le concernant
CREATE POLICY "Providers view their bookings"
  ON public.bookings FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = bookings.provider_id AND p.owner_id = auth.uid()
  ));

-- Le client crée sa propre demande
CREATE POLICY "Clients create their bookings"
  ON public.bookings FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = client_id);

-- Le client peut annuler sa propre demande (statut pending ou accepted)
CREATE POLICY "Clients cancel their bookings"
  ON public.bookings FOR UPDATE
  USING (auth.uid() = client_id);

-- Le prestataire peut mettre à jour le statut
CREATE POLICY "Providers update their bookings"
  ON public.bookings FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = bookings.provider_id AND p.owner_id = auth.uid()
  ));

CREATE TRIGGER update_bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4) Notification automatique au prestataire à la création d'une réservation
CREATE OR REPLACE FUNCTION public.notify_provider_on_booking()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _provider_owner uuid;
  _provider_name text;
BEGIN
  SELECT owner_id, name INTO _provider_owner, _provider_name
  FROM public.providers
  WHERE id = NEW.provider_id;

  IF _provider_owner IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, title, message, link, metadata)
    VALUES (
      _provider_owner,
      'system',
      'Nouvelle demande de réservation',
      COALESCE(NEW.client_name, 'Un client') || ' souhaite réserver ' || COALESCE(_provider_name, 'votre service') || ' le ' || to_char(NEW.event_date, 'DD/MM/YYYY'),
      '/profile',
      jsonb_build_object('booking_id', NEW.id, 'provider_id', NEW.provider_id)
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_provider_on_booking ON public.bookings;
CREATE TRIGGER trg_notify_provider_on_booking
  AFTER INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.notify_provider_on_booking();