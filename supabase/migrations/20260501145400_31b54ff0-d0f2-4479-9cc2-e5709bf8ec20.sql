CREATE TABLE public.reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  provider_id UUID NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (provider_id, user_id)
);

CREATE INDEX idx_reviews_provider ON public.reviews(provider_id);

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reviews are viewable by everyone"
ON public.reviews FOR SELECT USING (true);

CREATE POLICY "Authenticated users can create their own reviews"
ON public.reviews FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own reviews"
ON public.reviews FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own reviews"
ON public.reviews FOR DELETE USING (auth.uid() = user_id);

-- Validate rating range via trigger (avoid CHECK constraints per guidelines)
CREATE OR REPLACE FUNCTION public.validate_review()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.rating < 1 OR NEW.rating > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5';
  END IF;
  IF NEW.comment IS NOT NULL AND length(NEW.comment) > 2000 THEN
    RAISE EXCEPTION 'Comment too long';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER reviews_validate
BEFORE INSERT OR UPDATE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.validate_review();

CREATE TRIGGER reviews_updated_at
BEFORE UPDATE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Recompute provider aggregates
CREATE OR REPLACE FUNCTION public.refresh_provider_rating(_provider_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.providers p
  SET rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM public.reviews WHERE provider_id = _provider_id), 0),
      reviews_count = (SELECT COUNT(*) FROM public.reviews WHERE provider_id = _provider_id),
      updated_at = now()
  WHERE p.id = _provider_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_review_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.refresh_provider_rating(OLD.provider_id);
    RETURN OLD;
  ELSE
    PERFORM public.refresh_provider_rating(NEW.provider_id);
    IF TG_OP = 'UPDATE' AND NEW.provider_id <> OLD.provider_id THEN
      PERFORM public.refresh_provider_rating(OLD.provider_id);
    END IF;
    RETURN NEW;
  END IF;
END;
$$;

CREATE TRIGGER reviews_aggregate
AFTER INSERT OR UPDATE OR DELETE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.handle_review_change();