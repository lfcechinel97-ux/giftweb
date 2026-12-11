-- =====================================================================
-- GIFT WEB - Amostra virtual do site.
-- Bucket público com:
--   amostra/AAAA-MM/<uuid>.jpg  produto com a logo do cliente (vai pro carrinho)
--   pedido/AAAA-MM/<uuid>.jpg   resumo do carrinho enviado como link no WhatsApp
-- Visitante (anon) só pode ENVIAR JPEG de até 2 MB nessas duas pastas;
-- não lista, não troca e não apaga arquivo de ninguém.
-- =====================================================================
drop policy if exists "amostras virtuais: envio publico" on storage.objects;
create policy "amostras virtuais: envio publico" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'amostras-virtuais'
    and (storage.foldername(name))[1] in ('amostra', 'pedido')
    and lower(storage.extension(name)) = 'jpg'
  );