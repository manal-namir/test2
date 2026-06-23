CREATE OR REPLACE FUNCTION public.validate_provider_included()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  _item text;
  _cleaned text[] := '{}';
BEGIN
  IF NEW.included IS NULL THEN
    NEW.included := '{}';
    RETURN NEW;
  END IF;

  IF array_length(NEW.included, 1) > 20 THEN
    RAISE EXCEPTION 'Trop d''éléments dans « inclus » (max 20)';
  END IF;

  FOREACH _item IN ARRAY NEW.included LOOP
    IF _item IS NULL THEN
      CONTINUE;
    END IF;
    -- strip control chars, trim
    _item := btrim(regexp_replace(_item, '[[:cntrl:]]', '', 'g'));
    IF length(_item) = 0 THEN
      CONTINUE;
    END IF;
    IF length(_item) > 120 THEN
      RAISE EXCEPTION 'Élément « inclus » trop long (max 120 caractères)';
    END IF;
    _cleaned := array_append(_cleaned, _item);
  END LOOP;

  NEW.included := _cleaned;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS providers_validate_included ON public.providers;
CREATE TRIGGER providers_validate_included
BEFORE INSERT OR UPDATE OF included ON public.providers
FOR EACH ROW
EXECUTE FUNCTION public.validate_provider_included();