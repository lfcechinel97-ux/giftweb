-- =====================================================================
-- GIFT WEB - Amostra virtual do site.
-- Bucket público com:
--   amostra/AAAA-MM/<uuid>.jpg  produto com a logo do cliente (vai pro carrinho)
--   pedido/AAAA-MM/<uuid>.jpg   resumo do carrinho enviado como link no WhatsApp
-- Visitante (anon) só pode ENVIAR JPEG de até 2 MB nessas duas pastas;
-- não lista, não troca e não apaga arquivo de ninguém.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('amostras-virtuais', 'amostras-virtuais', true, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "amostras virtuais: envio publico" on storage.objects;
create policy "amostras virtuais: envio publico" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'amostras-virtuais'
    and (storage.foldername(name))[1] in ('amostra', 'pedido')
    and lower(storage.extension(name)) = 'jpg'
  );
