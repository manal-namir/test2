-- 1. Extend providers with universal fields
ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS subcategory text,
  ADD COLUMN IF NOT EXISTS banner_url text,
  ADD COLUMN IF NOT EXISTS video_urls text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS contact jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'EUR',
  ADD COLUMN IF NOT EXISTS price_to integer,
  ADD COLUMN IF NOT EXISTS languages text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS years_experience integer,
  ADD COLUMN IF NOT EXISTS team_size integer,
  ADD COLUMN IF NOT EXISTS custom_fields jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_providers_custom_fields ON public.providers USING GIN (custom_fields);
CREATE INDEX IF NOT EXISTS idx_providers_category ON public.providers (category);
CREATE INDEX IF NOT EXISTS idx_providers_subcategory ON public.providers (subcategory);

-- 2. provider_categories
CREATE TABLE IF NOT EXISTS public.provider_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  parent_slug text,
  icon text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.provider_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Categories are viewable by everyone" ON public.provider_categories FOR SELECT USING (true);
CREATE POLICY "Admins manage categories ins" ON public.provider_categories FOR INSERT WITH CHECK (has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "Admins manage categories upd" ON public.provider_categories FOR UPDATE USING (has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "Admins manage categories del" ON public.provider_categories FOR DELETE USING (has_role(auth.uid(),'admin'::app_role));

-- 3. provider_modules catalog
CREATE TABLE IF NOT EXISTS public.provider_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  icon text,
  schema jsonb NOT NULL DEFAULT '{"fields":[]}'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.provider_modules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Modules are viewable by everyone" ON public.provider_modules FOR SELECT USING (true);
CREATE POLICY "Admins manage modules ins" ON public.provider_modules FOR INSERT WITH CHECK (has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "Admins manage modules upd" ON public.provider_modules FOR UPDATE USING (has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "Admins manage modules del" ON public.provider_modules FOR DELETE USING (has_role(auth.uid(),'admin'::app_role));
CREATE TRIGGER trg_provider_modules_updated BEFORE UPDATE ON public.provider_modules
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. provider_active_modules
CREATE TABLE IF NOT EXISTS public.provider_active_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL,
  module_slug text NOT NULL,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(provider_id, module_slug)
);
CREATE INDEX IF NOT EXISTS idx_pam_provider ON public.provider_active_modules(provider_id);
CREATE INDEX IF NOT EXISTS idx_pam_module ON public.provider_active_modules(module_slug);
ALTER TABLE public.provider_active_modules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active modules viewable by everyone" ON public.provider_active_modules FOR SELECT USING (true);
CREATE POLICY "Owner inserts active modules" ON public.provider_active_modules FOR INSERT
  WITH CHECK (EXISTS(SELECT 1 FROM public.providers p WHERE p.id = provider_id AND p.owner_id = auth.uid()));
CREATE POLICY "Owner updates active modules" ON public.provider_active_modules FOR UPDATE
  USING (EXISTS(SELECT 1 FROM public.providers p WHERE p.id = provider_id AND p.owner_id = auth.uid()));
CREATE POLICY "Owner deletes active modules" ON public.provider_active_modules FOR DELETE
  USING (EXISTS(SELECT 1 FROM public.providers p WHERE p.id = provider_id AND p.owner_id = auth.uid()));
CREATE POLICY "Admins manage active modules" ON public.provider_active_modules FOR ALL
  USING (has_role(auth.uid(),'admin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role));
CREATE TRIGGER trg_pam_updated BEFORE UPDATE ON public.provider_active_modules
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5. Seed categories
INSERT INTO public.provider_categories (slug, name, sort_order) VALUES
  ('dj','DJ',10),
  ('photographer','Photographe',20),
  ('videographer','Vidéaste',30),
  ('fire-performer','Performer feu',40),
  ('caterer','Traiteur',50),
  ('venue','Lieu / Salle',60),
  ('decorator','Décorateur',70),
  ('security','Sécurité',80),
  ('sponsor','Sponsor',90),
  ('alcohol-brand','Marque d''alcool',100),
  ('organizer','Organisateur',110),
  ('artist','Artiste',120),
  ('technical-team','Équipe technique',130),
  ('entertainment','Animation',140),
  ('agency','Agence',150),
  ('freelancer','Freelance',160)
ON CONFLICT (slug) DO NOTHING;

-- 6. Seed modules with schemas
INSERT INTO public.provider_modules (slug, name, description, icon, sort_order, schema) VALUES
('dj','DJ','Modules pour DJs et performances musicales','Music',10, '{"fields":[
  {"key":"genres","label":"Genres musicaux","type":"multiselect","options":["House","Techno","Hip-Hop","R&B","Latino","Afro","Electro","Commercial","Mariage"],"filterable":true},
  {"key":"equipment_included","label":"Matériel inclus","type":"boolean","filterable":true},
  {"key":"set_duration_min","label":"Durée de set (minutes)","type":"number"},
  {"key":"mc_included","label":"MC / Animation incluse","type":"boolean"}
]}'::jsonb),
('venue','Lieu','Module pour salles et lieux d''évènement','MapPin',20,'{"fields":[
  {"key":"capacity_seated","label":"Capacité assise","type":"number","filterable":true},
  {"key":"capacity_standing","label":"Capacité debout","type":"number","filterable":true},
  {"key":"surface_m2","label":"Surface (m²)","type":"number"},
  {"key":"outdoor","label":"Espace extérieur","type":"boolean","filterable":true},
  {"key":"parking","label":"Parking","type":"boolean","filterable":true},
  {"key":"amenities","label":"Équipements","type":"tags"}
]}'::jsonb),
('catering','Traiteur','Module pour traiteurs et services F&B','Utensils',30,'{"fields":[
  {"key":"cuisine_types","label":"Types de cuisine","type":"multiselect","options":["Française","Italienne","Asiatique","Méditerranéenne","Végétarienne","Vegan","Halal","Casher"],"filterable":true},
  {"key":"min_guests","label":"Minimum d''invités","type":"number"},
  {"key":"max_guests","label":"Maximum d''invités","type":"number"},
  {"key":"service_styles","label":"Styles de service","type":"multiselect","options":["Buffet","Cocktail","Assis","Food-truck","Brunch"]}
]}'::jsonb),
('photography','Photographie','Module pour photographes','Camera',40,'{"fields":[
  {"key":"styles","label":"Styles","type":"multiselect","options":["Documentaire","Posé","Artistique","Mode","Reportage"],"filterable":true},
  {"key":"delivery_days","label":"Délai de livraison (jours)","type":"number"},
  {"key":"includes_album","label":"Album inclus","type":"boolean"},
  {"key":"second_shooter","label":"2e photographe","type":"boolean"}
]}'::jsonb),
('videography','Vidéo','Module pour vidéastes','Video',50,'{"fields":[
  {"key":"resolutions","label":"Résolutions","type":"multiselect","options":["1080p","4K","6K","8K"],"filterable":true},
  {"key":"drone","label":"Drone","type":"boolean","filterable":true},
  {"key":"delivery_days","label":"Délai de livraison (jours)","type":"number"},
  {"key":"highlight_video_minutes","label":"Durée du highlight (min)","type":"number"}
]}'::jsonb),
('entertainment','Animation','Module pour animateurs et performers','Sparkles',60,'{"fields":[
  {"key":"act_types","label":"Types de performance","type":"multiselect","options":["Feu","Acrobatie","Magie","Danse","Burlesque","Échassier","LED"],"filterable":true},
  {"key":"performers_count","label":"Nombre de performers","type":"number"},
  {"key":"show_duration_min","label":"Durée du show (min)","type":"number"}
]}'::jsonb),
('sponsor','Sponsor','Module pour sponsors et marques','Megaphone',70,'{"fields":[
  {"key":"sponsorship_types","label":"Types de sponsoring","type":"multiselect","options":["Financier","Produit","Échange","Média"],"filterable":true},
  {"key":"budget_min","label":"Budget minimum (€)","type":"number"},
  {"key":"budget_max","label":"Budget maximum (€)","type":"number"},
  {"key":"target_audience","label":"Audience cible","type":"text"},
  {"key":"sectors","label":"Secteurs d''activité","type":"tags"}
]}'::jsonb),
('security','Sécurité','Module pour sociétés de sécurité','Shield',80,'{"fields":[
  {"key":"licensed","label":"Société agréée","type":"boolean","filterable":true},
  {"key":"agents_available","label":"Nombre d''agents disponibles","type":"number"},
  {"key":"services","label":"Services","type":"multiselect","options":["Contrôle accès","Vidéosurveillance","Garde du corps","Sécurité incendie"]}
]}'::jsonb),
('decoration','Décoration','Module pour décorateurs','Flower',90,'{"fields":[
  {"key":"styles","label":"Styles","type":"multiselect","options":["Romantique","Moderne","Vintage","Bohème","Luxe","Tropical"],"filterable":true},
  {"key":"includes_setup","label":"Installation incluse","type":"boolean"},
  {"key":"includes_teardown","label":"Démontage inclus","type":"boolean"}
]}'::jsonb),
('agency','Agence','Module pour agences événementielles','Briefcase',100,'{"fields":[
  {"key":"specialties","label":"Spécialités","type":"tags","filterable":true},
  {"key":"team_size","label":"Taille de l''équipe","type":"number"},
  {"key":"full_service","label":"Full-service","type":"boolean","filterable":true}
]}'::jsonb)
ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, description=EXCLUDED.description, icon=EXCLUDED.icon, schema=EXCLUDED.schema, sort_order=EXCLUDED.sort_order, updated_at=now();

-- 7. Search RPC
CREATE OR REPLACE FUNCTION public.search_providers(
  _q text DEFAULT NULL,
  _category text DEFAULT NULL,
  _subcategory text DEFAULT NULL,
  _modules text[] DEFAULT NULL,
  _city text DEFAULT NULL,
  _price_min integer DEFAULT NULL,
  _price_max integer DEFAULT NULL
) RETURNS SETOF public.providers
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.* FROM public.providers p
  WHERE p.hidden = false
    AND p.status = 'approved'::moderation_status
    AND (_q IS NULL OR _q = '' OR p.name ILIKE '%'||_q||'%' OR p.description ILIKE '%'||_q||'%')
    AND (_category IS NULL OR p.category = _category)
    AND (_subcategory IS NULL OR p.subcategory = _subcategory)
    AND (_city IS NULL OR _city = '' OR p.city ILIKE '%'||_city||'%')
    AND (_price_min IS NULL OR p.price_from >= _price_min)
    AND (_price_max IS NULL OR p.price_from <= _price_max)
    AND (
      _modules IS NULL OR array_length(_modules,1) IS NULL
      OR (
        SELECT COUNT(DISTINCT module_slug) FROM public.provider_active_modules
        WHERE provider_id = p.id AND enabled = true AND module_slug = ANY(_modules)
      ) = array_length(_modules,1)
    )
  ORDER BY p.rating DESC, p.reviews_count DESC, p.created_at DESC
  LIMIT 200;
$$;