-- =====================================================================
-- GIFT WEB - Parte 3: segunda sincronização diária com a XBZ, ao meio-dia
-- (12h Brasília = 15h UTC), além da das 05h. Se uma rodada falhar (API da
-- XBZ lenta ou fora do ar), o estoque não fica um dia inteiro parado.
-- Mesmo corpo do agendamento das 05h (20260929120000).
-- =====================================================================
do $$
begin
  perform cron.unschedule('sync-produtos-xbz-12h');
exception when others then null;
end $$;

select cron.schedule(
  'sync-produtos-xbz-12h',
  '0 15 * * *',
  $$
  select net.http_post(
    url := 'https://ozkbfxvouxgsdthnweyr.supabase.co/functions/v1/sync-products',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        select decrypted_secret from vault.decrypted_secrets where name = 'cron_sync_secret'
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);
