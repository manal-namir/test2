REVOKE EXECUTE ON FUNCTION public.refresh_provider_rating(UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_review_change() FROM PUBLIC, anon, authenticated;