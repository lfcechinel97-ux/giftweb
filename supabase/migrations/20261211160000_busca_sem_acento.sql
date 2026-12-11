-- =====================================================================
-- GIFT WEB - Buscas sem diferença de acento.
-- "copo termico" acha "Copo Térmico" (e vice-versa) no site, no
-- catálogo, no admin de produtos e na busca de produto do orçamento/mockup.
--
-- 1) public.sem_acento(text): minúsculas e sem acento (SQL puro, sem
--    depender da extensão unaccent).
-- 2) products_cache.busca passa a ser guardada sem acento (gatilho que já
--    existia ganha a normalização) e as linhas atuais são normalizadas.
-- 3) O termo digitado perde o acento antes de comparar:
--    - buscas públicas (search_products_*): no invólucro;
--    - sistema_search_products (orçamento, /mockup2, estoque);
--    - admin_search_products (/admin/produtos).
-- =====================================================================

-- 1) -------------------------------------------------------------------
create or replace function public.sem_acento(p text)
returns text
language sql
immutable
parallel safe
as $$
  select translate(lower(p),
    'áàâãäåéèêëíìîïóòôõöúùûüçñýÿ',
    'aaaaaaeeeeiiiiooooouuuucnyy');
$$;

-- 2) -------------------------------------------------------------------
create or replace function public.trg_busca_inclui_nome()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.nome is not null and position(public.sem_acento(new.nome) in public.sem_acento(coalesce(new.busca, ''))) = 0 then
    new.busca := trim(coalesce(new.busca, '') || ' ' || lower(new.nome));
  end if;
  new.busca := public.sem_acento(new.busca);
  return new;
end;
$$;

update public.products_cache
   set busca = public.sem_acento(busca)
 where busca is not null and busca is distinct from public.sem_acento(busca);

-- 3a) Buscas públicas: termo sem acento -----------------------------------
create or replace function public.search_products_global(
  p_cor text[] default null, p_search text default null, p_apenas_estoque boolean default false,
  p_sort text default 'relevancia', p_page integer default 1, p_page_size integer default 20,
  p_preco_min numeric default null, p_preco_max numeric default null
) returns json
language sql stable security definer
set search_path = public
as $$
  select public.produtos_sem_custo(public.search_products_global_interno(
    p_cor, nullif(public.sem_acento(trim(p_search)), ''), p_apenas_estoque, p_sort, p_page, p_page_size, p_preco_min, p_preco_max));
$$;

create or replace function public.search_products_by_category(
  p_category_slug text, p_cor text[] default null, p_search text default null, p_apenas_estoque boolean default false,
  p_sort text default 'relevancia', p_page integer default 1, p_page_size integer default 20,
  p_preco_min numeric default null, p_preco_max numeric default null
) returns json
language sql stable security definer
set search_path = public
as $$
  select public.produtos_sem_custo(public.search_products_by_category_interno(
    p_category_slug, p_cor, nullif(public.sem_acento(trim(p_search)), ''), p_apenas_estoque, p_sort, p_page, p_page_size, p_preco_min, p_preco_max));
$$;

create or replace function public.search_products_by_collection(
  p_collection_slug text, p_cor text[] default null, p_search text default null, p_apenas_estoque boolean default false,
  p_sort text default 'relevancia', p_page integer default 1, p_page_size integer default 20,
  p_preco_min numeric default null, p_preco_max numeric default null
) returns json
language sql stable security definer
set search_path = public
as $$
  select public.produtos_sem_custo(public.search_products_by_collection_interno(
    p_collection_slug, p_cor, nullif(public.sem_acento(trim(p_search)), ''), p_apenas_estoque, p_sort, p_page, p_page_size, p_preco_min, p_preco_max));
$$;

-- 3b/3c) Sistema e admin: troca a comparação dentro da função atual ------
do $$
declare
  def text;
  novo text;
begin
  -- sistema_search_products: tokens sem acento (pc.busca já está sem acento)
  -- e produtos personalizados comparados sem acento.
  select pg_get_functiondef(p.oid) into def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'sistema_search_products'
   order by p.oid desc limit 1;
  if def is null then
    raise exception 'sistema_search_products não encontrada';
  end if;
  if position('sem_acento' in def) = 0 then
    novo := replace(def, 'array_agg(distinct lower(t))', 'array_agg(distinct public.sem_acento(t))');
    novo := replace(novo, '''lower(cp.nome || %L || cp.codigo || %L || COALESCE(cp.cor, %L) || %L || COALESCE(cp.categoria, %L)) ILIKE %L''',
                          '''public.sem_acento(cp.nome || %L || cp.codigo || %L || COALESCE(cp.cor, %L) || %L || COALESCE(cp.categoria, %L)) ILIKE %L''');
    if novo = def then
      raise exception 'Trecho da busca não encontrado em sistema_search_products';
    end if;
    execute novo;
  end if;

  -- admin_search_products: nome comparado sem acento.
  select pg_get_functiondef(p.oid) into def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'admin_search_products'
   order by p.oid desc limit 1;
  if def is null then
    raise exception 'admin_search_products não encontrada';
  end if;
  if position('sem_acento' in def) = 0 then
    novo := replace(def, 'pc.nome ilike ''%'' || p_search || ''%''',
                         'public.sem_acento(pc.nome) like ''%'' || public.sem_acento(p_search) || ''%''');
    if novo = def then
      raise exception 'Trecho da busca não encontrado em admin_search_products';
    end if;
    execute novo;
  end if;
end $$;

notify pgrst, 'reload schema';
