REVOKE EXECUTE ON FUNCTION public.notify_provider_on_booking() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notify_provider_on_booking() TO authenticated;