
ALTER FUNCTION public.set_updated_at() SET search_path = public;
ALTER FUNCTION public.handle_new_user() SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

DROP POLICY "Logos publicly readable" ON storage.objects;
CREATE POLICY "Logos readable by owner" ON storage.objects FOR SELECT USING (
  bucket_id = 'logos' AND auth.uid()::text = (storage.foldername(name))[1]
);
