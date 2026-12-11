-- =====================================================================
-- GIFT WEB - Amostras virtuais valem 72 horas.
-- O link curto do site (/amostra/<id>) já mostra "expirado" depois de 72h;
-- este agendamento chama a edge function limpar-amostras de hora em hora
-- para apagar do bucket amostras-virtuais os arquivos com mais de 72h.
-- Usa o mesmo segredo do sync (vault: cron_sync_secret).
-- =====================================================================
create or replace function public.disparar_limpeza_amostras()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform net.http_post(
    url := 'https://ozkbfxvouxgsdthnweyr.supabase.co/functions/v1/limpar-amostras',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        select decrypted_secret from vault.decrypted_secrets where name = 'cron_sync_secret'
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

revoke execute on function public.disparar_limpeza_amostras() from public, anon, authenticated;

do $$
begin
  perform cron.unschedule('limpar-amostras-72h');
exception when others then null;
end $$;

select cron.schedule('limpar-amostras-72h', '17 * * * *', $$ select public.disparar_limpeza_amostras(); $$);
