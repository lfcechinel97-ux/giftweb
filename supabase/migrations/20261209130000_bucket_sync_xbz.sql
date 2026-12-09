-- =====================================================================
-- GIFT WEB - Pasta privada no Storage para a sincronização com a XBZ.
-- A sync-products agora roda em duas etapas: (1) baixa a lista da XBZ
-- (a API leva minutos) e guarda aqui; (2) grava no banco numa segunda
-- chamada. Só o servidor (service role) lê/escreve -- sem policy pública.
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('sync-xbz', 'sync-xbz', false)
on conflict (id) do nothing;

select id, name, public from storage.buckets where id = 'sync-xbz';
