-- =====================================================================
-- GIFT WEB - Sincronização com a XBZ só às 06h (Brasília = 09h UTC), com
-- novas tentativas se ela falhar.
--
-- - Remove os agendamentos das 05h e das 12h.
-- - 06h00: sincronização.
-- - 06h30, 07h30 e 08h30: tenta de novo SÓ se ainda não houver uma
--   sincronização com sucesso hoje (sync_log). Se a das 06h deu certo,
--   essas não fazem nada.
-- - 09h00: religa variações ao produto pai (rede de segurança).
-- =====================================================================
do $$
declare j text;
begin
  foreach j in array array['sync-produtos-xbz-05h', 'sync-produtos-xbz-12h', 'sync-produtos-xbz-06h',
                           'sync-produtos-xbz-retentativa', 'religar-variantes-xbz-0540', 'religar-variantes-xbz-09h']
  loop
    begin
      perform cron.unschedule(j);
    exception when others then null;
    end;
  end loop;
end $$;

-- Dispara a sync-products (com o segredo do agendamento, nunca login).
create or replace function public.disparar_sync_xbz(p_so_se_falhou boolean default false)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_so_se_falhou and exists (
    select 1 from public.sync_log
     where status = 'success'
       and synced_at >= (date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')
  ) then
    return;  -- já sincronizou hoje
  end if;

  perform net.http_post(
    url := 'https://ozkbfxvouxgsdthnweyr.supabase.co/functions/v1/sync-products',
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

revoke execute on function public.disparar_sync_xbz(boolean) from public, anon, authenticated;

select cron.schedule('sync-produtos-xbz-06h', '0 9 * * *', $$ select public.disparar_sync_xbz(false); $$);
select cron.schedule('sync-produtos-xbz-retentativa', '30 9,10,11 * * *', $$ select public.disparar_sync_xbz(true); $$);
select cron.schedule('religar-variantes-xbz-09h', '0 12 * * *', $$ select public.set_variantes_por_prefixo(); $$);

-- Conferência: devem aparecer só estes três agendamentos da XBZ.
select jobname, schedule from cron.job
 where jobname like 'sync-produtos-xbz%' or jobname like 'religar-variantes-xbz%'
 order by jobname;
