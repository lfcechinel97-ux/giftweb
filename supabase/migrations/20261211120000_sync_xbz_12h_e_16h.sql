-- =====================================================================
-- GIFT WEB - Sincronização com a XBZ também às 12h e às 16h (Brasília),
-- para o estoque do orçamento ficar atualizado durante o dia.
--
-- Horários (Brasília = UTC-3):
--   06h00  sync (já existia)            -> 09h UTC
--   06h30/07h30/08h30 retentativa       -> só se a das 06h falhou (já existia)
--   12h00  sync                         -> 15h UTC
--   16h00  sync                         -> 19h UTC
--
-- Se uma rodada falhar (XBZ fora do ar, lista incompleta etc.), nada é
-- apagado: o site continua com o estoque da última rodada boa e o erro
-- fica registrado em sync_log.
-- =====================================================================
do $$
declare j text;
begin
  foreach j in array array['sync-produtos-xbz-12h', 'sync-produtos-xbz-16h']
  loop
    begin
      perform cron.unschedule(j);
    exception when others then null;
    end;
  end loop;
end $$;

select cron.schedule('sync-produtos-xbz-12h', '0 15 * * *', $$ select public.disparar_sync_xbz(false); $$);
select cron.schedule('sync-produtos-xbz-16h', '0 19 * * *', $$ select public.disparar_sync_xbz(false); $$);
