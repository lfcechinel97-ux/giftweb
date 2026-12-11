-- =====================================================================
-- GIFT WEB - "Mais relevantes" nas categorias: mais orçados primeiro.
--
-- A popularidade passa a somar as vezes que o produto entrou em orçamentos
-- do comercial (sistema_produto_orcado, últimos 12 meses), com peso alto:
--   pontos = 1000 x orçamentos + 20 x pedidos + acessos à página (90 dias)
-- Assim os mais orçados ficam no topo das categorias (depois de "tem
-- estoque", que continua vindo antes) e acessos/pedidos desempatam.
-- Nada aparece na página pública: só muda a ordem.
-- Recalcula de hora em hora (logo depois da contagem de orçados, :17).
-- =====================================================================
create or replace function public.recalcular_popularidade()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  with acessos as (
    select codigo_prefixo, sum(acessos)::int as n
      from produto_acessos
     where dia >= current_date - 90
     group by codigo_prefixo
  ), vendas as (
    select pc.codigo_prefixo, count(distinct i.pedido_id)::int as n
      from sistema_pedido_itens i
      join products_cache pc on pc.id = i.produto_cache_id
     where i.created_at >= now() - interval '365 days'
       and pc.codigo_prefixo is not null
      group by pc.codigo_prefixo
  ), orcados as (
    select group_key as codigo_prefixo, vezes as n
      from sistema_produto_orcado
     where is_custom = false
  ), chaves as (
    select codigo_prefixo from acessos
    union select codigo_prefixo from vendas
    union select codigo_prefixo from orcados
  ), score as (
    select c.codigo_prefixo,
           least(2000000000::bigint,
                 1000::bigint * coalesce(o.n, 0) + 20 * coalesce(v.n, 0) + coalesce(a.n, 0))::int as pontos
      from chaves c
      left join acessos a on a.codigo_prefixo = c.codigo_prefixo
      left join vendas v on v.codigo_prefixo = c.codigo_prefixo
      left join orcados o on o.codigo_prefixo = c.codigo_prefixo
  )
  update products_cache pc
     set popularidade = coalesce(s.pontos, 0)
     from (
      select pc2.id, sc.pontos
        from products_cache pc2
        left join score sc
          on sc.codigo_prefixo = coalesce(nullif(pc2.codigo_prefixo, ''), split_part(pc2.codigo_amigavel, '-', 1), pc2.codigo_amigavel)
    ) s
   where pc.id = s.id
     and pc.popularidade is distinct from coalesce(s.pontos, 0);
end;
$$;

revoke execute on function public.recalcular_popularidade() from public, anon, authenticated;

do $$
begin
  perform cron.unschedule('recalcular-popularidade-produtos');
exception when others then null;
end $$;
select cron.schedule('recalcular-popularidade-produtos', '27 * * * *', $$ select public.recalcular_popularidade(); $$);

select public.recalcular_produto_orcado();
select public.recalcular_popularidade();