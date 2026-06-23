
CREATE TABLE public.party_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID,
  name TEXT NOT NULL,
  description TEXT,
  venue TEXT NOT NULL,
  city TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'club',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  image_url TEXT,
  price_from INTEGER NOT NULL DEFAULT 0,
  ticket_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_party_events_starts ON public.party_events(starts_at);
CREATE INDEX idx_party_events_city ON public.party_events(city);

ALTER TABLE public.party_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Party events are viewable by everyone"
  ON public.party_events FOR SELECT USING (true);

CREATE POLICY "Authenticated users can create events"
  ON public.party_events FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Owners can update their events"
  ON public.party_events FOR UPDATE USING (auth.uid() = owner_id);

CREATE POLICY "Owners can delete their events"
  ON public.party_events FOR DELETE USING (auth.uid() = owner_id);

CREATE TRIGGER update_party_events_updated_at
  BEFORE UPDATE ON public.party_events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.party_events (name, description, venue, city, category, starts_at, latitude, longitude, image_url, price_from, ticket_url) VALUES
('Neon Nights', 'Soirée techno avec DJ internationaux et show laser immersif.', 'Rex Club', 'Paris', 'club', now() + interval '3 days', 48.8709, 2.3477, 'https://images.unsplash.com/photo-1571266028243-d220bc562fc1?w=800', 25, 'https://example.com'),
('Rooftop Sunset', 'Coucher de soleil, cocktails artisanaux et house music.', 'Le Perchoir', 'Paris', 'rooftop', now() + interval '5 days', 48.8665, 2.3805, 'https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?w=800', 15, 'https://example.com'),
('Beach Party Marseille', 'Festival électro en bord de mer avec scène géante.', 'Plage du Prado', 'Marseille', 'festival', now() + interval '10 days', 43.2616, 5.3811, 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=800', 35, 'https://example.com'),
('Lyon Underground', 'Cave voûtée, drum & bass, ambiance brute.', 'Le Sucre', 'Lyon', 'club', now() + interval '7 days', 45.7330, 4.8180, 'https://images.unsplash.com/photo-1574391884720-bbc049ec09ad?w=800', 18, 'https://example.com'),
('Bordeaux Wine & Beats', 'Dégustation de vin et DJ set lounge.', 'Iboat', 'Bordeaux', 'lounge', now() + interval '4 days', 44.8636, -0.5500, 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800', 22, 'https://example.com'),
('Lille Warehouse Rave', 'Rave illégale légalisée dans un entrepôt désaffecté.', 'Magazine Club', 'Lille', 'rave', now() + interval '12 days', 50.6292, 3.0573, 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800', 20, 'https://example.com'),
('Riviera Pool Party', 'Pool party de luxe avec DJs résidents.', 'Plage Privée', 'Nice', 'pool', now() + interval '15 days', 43.6953, 7.2710, 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?w=800', 40, 'https://example.com'),
('Toulouse House Night', 'Nuit deep house dans une ancienne usine.', 'Le Bikini', 'Toulouse', 'club', now() + interval '8 days', 43.5410, 1.5081, 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800', 16, 'https://example.com');
