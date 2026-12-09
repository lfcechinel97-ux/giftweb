-- =====================================================================
-- GIFT WEB - Ordem por popularidade, busca pelo nome editado e lista de
-- produtos do admin com variações.
--
-- 1) Busca do site acha o nome editado à mão (a busca usa a coluna
--    `busca`, que guardava só o nome da XBZ).
-- 2) Acessos às páginas de produto + pedidos -> `popularidade`; em
--    "Mais relevantes" os mais procurados/vendidos aparecem primeiro.
-- 3) admin_search_products devolve estoque somado e as variações (com
--    estoque de cada uma) e ganha os filtros "Com estoque"/"Sem estoque".
-- =====================================================================

-- 1) Nome editado entra na busca -------------------------------------
-- Nome que não está no texto de busca da XBZ = nome editado à mão: marca
-- como manual (a sincronização não sobrescreve mais) e inclui na busca.
update public.products_cache
   set campos_manuais = array_append(campos_manuais, 'nome')
 where nome is not null and busca is not null
   and position(lower(nome) in busca) = 0
   and not ('nome' = any(campos_manuais));

create or replace function public.trg_busca_inclui_nome()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.nome is not null and position(lower(new.nome) in coalesce(new.busca, '')) = 0 then
    new.busca := trim(coalesce(new.busca, '') || ' ' || lower(new.nome));
  end if;
  return new;
end;
$$;

drop trigger if exists busca_inclui_nome on public.products_cache;
create trigger busca_inclui_nome
  before insert or update of nome, busca on public.products_cache
  for each row execute function public.trg_busca_inclui_nome();

update public.products_cache
   set busca = trim(coalesce(busca, '') || ' ' || lower(nome))
 where nome is not null and position(lower(nome) in coalesce(busca, '')) = 0;

-- 2) Popularidade -----------------------------------------------------
create table if not exists public.produto_acessos (
  codigo_prefixo text not null,
  dia date not null default current_date,
  acessos integer not null default 0,
  primary key (codigo_prefixo, dia)
);
alter table public.produto_acessos enable row level security;
-- Sem policy: só as funções abaixo (security definer) leem/escrevem.

alter table public.products_cache
  add column if not exists popularidade integer not null default 0;

create or replace function public.registrar_acesso_produto(p_codigo_prefixo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_codigo_prefixo is null or length(p_codigo_prefixo) = 0 or length(p_codigo_prefixo) > 40 then
    return;
  end if;
  if not exists (select 1 from products_cache where codigo_prefixo = p_codigo_prefixo) then
    return;
  end if;
  insert into produto_acessos (codigo_prefixo, dia, acessos)
  values (p_codigo_prefixo, current_date, 1)
  on conflict (codigo_prefixo, dia) do update set acessos = produto_acessos.acessos + 1;
end;
$$;

revoke execute on function public.registrar_acesso_produto(text) from public;
grant execute on function public.registrar_acesso_produto(text) to anon, authenticated;

-- Acessos dos últimos 90 dias + 20 pontos por pedido (últimos 12 meses).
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
  ), score as (
    select coalesce(a.codigo_prefixo, v.codigo_prefixo) as codigo_prefixo,
           coalesce(a.n, 0) + 20 * coalesce(v.n, 0) as pontos
      from acessos a
      full join vendas v on v.codigo_prefixo = a.codigo_prefixo
  )
  update products_cache pc
     set popularidade = coalesce(s.pontos, 0)
    from (
      select pc2.id, sc.pontos
        from products_cache pc2
        left join score sc on sc.codigo_prefixo = pc2.codigo_prefixo
    ) s
   where pc.id = s.id
     and pc.popularidade is distinct from coalesce(s.pontos, 0);
end;
$$;

revoke execute on function public.recalcular_popularidade() from public, anon, authenticated;

create index if not exists idx_products_cache_popularidade on public.products_cache (popularidade desc);

-- "Mais relevantes": popularidade logo depois de "tem estoque".
do $$
declare
  f regprocedure;
  def text;
  antigo constant text := 'CASE WHEN p_sort = ''relevancia'' OR p_sort IS NULL THEN pc.sort_estoque END ASC,';
  novo constant text := antigo || E'\n      CASE WHEN p_sort = ''relevancia'' OR p_sort IS NULL THEN pc.popularidade END DESC NULLS LAST,';
begin
  foreach f in array array[
    'public.search_products_global_interno(text[], text, boolean, text, integer, integer, numeric, numeric)'::regprocedure,
    'public.search_products_by_category_interno(text, text[], text, boolean, text, integer, integer, numeric, numeric)'::regprocedure,
    'public.search_products_by_collection_interno(text, text[], text, boolean, text, integer, integer, numeric, numeric)'::regprocedure
  ] loop
    def := pg_get_functiondef(f);
    if position('pc.popularidade' in def) > 0 then
      continue;  -- já aplicado
    end if;
    if position(antigo in def) = 0 then
      raise exception 'Ordenação "relevancia" não encontrada em %', f;
    end if;
    execute replace(def, antigo, novo);
  end loop;
end $$;

-- Recalcula todo dia às 07h (Brasília) e agora.
do $$
begin
  perform cron.unschedule('recalcular-popularidade-produtos');
exception when others then null;
end $$;
select cron.schedule('recalcular-popularidade-produtos', '0 10 * * *', $$ select public.recalcular_popularidade(); $$);

select public.recalcular_popularidade();

-- 3) Lista de produtos do admin ---------------------------------------
create or replace function public.admin_search_products(
  p_search text default null,
  p_category_slug text default null,
  p_status text default 'all',
  p_page integer default 0,
  p_page_size integer default 20
)
returns json
language plpgsql
stable security definer
set search_path to 'public'
as $$
declare
  v_offset integer;
  v_total bigint;
  v_rows json;
begin
  if not exists (select 1 from admin_users where id = auth.uid()) then
    raise exception 'Not authorized';
  end if;

  v_offset := p_page * p_page_size;

  with filtrados as (
    select pc.*
      from products_cache pc
     where pc.is_variante = false
       and pc.ativo = true
       and (p_search is null or p_search = '' or pc.nome ilike '%' || p_search || '%' or pc.codigo_amigavel ilike '%' || p_search || '%')
       and (p_category_slug is null or p_category_slug = '' or exists (
         select 1 from product_spotlight_categories psc
           join spotlight_categories sc on sc.id = psc.category_id
          where psc.product_id = pc.id and sc.slug = p_category_slug
       ))
       and (
         p_status = 'all'
         or (p_status = 'featured' and pc.is_featured = true)
         or (p_status = 'hidden' and pc.is_hidden = true)
         or (p_status = 'active' and (pc.is_hidden is null or pc.is_hidden = false))
         or (p_status = 'com_estoque' and coalesce(pc.estoque_total, 0) > 0)
         or (p_status = 'sem_estoque' and coalesce(pc.estoque_total, 0) = 0)
       )
  )
  select (select count(*) from filtrados),
         (select json_agg(row_to_json(t)) from (
            select f.id, f.nome, f.slug, f.image_url, f.codigo_amigavel, f.categoria,
                   f.preco_custo, f.estoque, f.estoque_total, f.is_featured, f.is_hidden,
                   f.variantes_count, f.variantes, f.tabela_precos
              from filtrados f
             order by f.nome asc
             limit p_page_size offset v_offset
          ) t)
    into v_total, v_rows;

  return json_build_object('rows', coalesce(v_rows, '[]'::json), 'total_count', v_total);
end;
$$;

notify pgrst, 'reload schema';
