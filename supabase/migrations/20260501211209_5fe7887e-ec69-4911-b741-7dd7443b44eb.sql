
INSERT INTO storage.buckets (id, name, public)
VALUES ('provider-media', 'provider-media', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Provider media public read"
ON storage.objects FOR SELECT
USING (bucket_id = 'provider-media');

CREATE POLICY "Users upload to their own provider folder"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'provider-media'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users update their own provider media"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'provider-media'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users delete their own provider media"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'provider-media'
  AND auth.uid()::text = (storage.foldername(name))[1]
);
