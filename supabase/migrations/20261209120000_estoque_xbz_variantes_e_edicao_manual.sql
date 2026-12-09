-- =====================================================================
-- GIFT WEB - Estoque da XBZ, variações e edição manual de produto.
--
-- Problema: a sincronização gravava produto_pai = NULL em todas as linhas,
-- desligando as variações do produto pai. O pai ficava só com o próprio
-- estoque (ex.: 01320-VM com 0, mesmo com AZU/CIN/PRE com 5714 cada), o
-- site mostrava "Fora de Estoque" no produto inteiro e o sistema mostrava
-- "0 variantes". A religação (set_variantes_por_prefixo) roda em segundo
-- plano depois da sincronização e nem sempre chegava ao fim.
--
-- 1) campos_manuais: nome/descrição/categoria/fotos editados no painel
--    não são mais sobrescritos pela sincronização (o SKU continua ligado
--    à XBZ -- estoque e custo seguem vindo de lá).
-- 2) recalc_estoque_total também atualiza a lista de variantes do pai
--    (estoque por cor no site) e os gatilhos só rodam quando o estoque ou
--    o vínculo mudam de verdade (a sincronização regrava tudo todo dia).
-- 3) Site: listagens só trazem produtos com estoque (pai + variações).
-- Religação em massa (set_variantes_por_prefixo) liga
-- app.pular_recalc_estoque: o gatilho não recalcula o pai linha a linha
-- (era isso que deixava a religação lenta demais) e a função recalcula
-- tudo de uma vez no final.
create or replace function public.trg_estoque_total_after()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(current_setting('app.pular_recalc_estoque', true), '') = 'on' then
    return null;
  end if;

  if new.is_variante = true and new.produto_pai is not null then
    perform public.recalc_estoque_total(new.produto_pai);
  end if;

  if new.is_variante = false then
    perform public.recalc_estoque_total(new.id);
  end if;

  if tg_op = 'UPDATE' and old.produto_pai is not null and old.produto_pai is distinct from new.produto_pai then
    perform public.recalc_estoque_total(old.produto_pai);
  end if;

  return null;
end;
$$;

create or replace function public.set_variantes_por_prefixo()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Só nesta transação (não usa session_replication_role: sem permissão).
  perform set_config('app.pular_recalc_estoque', 'on', true);

  create temp table if not exists tmp_parents (id uuid, codigo_prefixo text) on commit drop;
  truncate tmp_parents;
  insert into tmp_parents
  select distinct on (g.codigo_prefixo) g.id, g.codigo_prefixo
    from products_cache g
   where g.codigo_prefixo is not null and g.codigo_prefixo <> ''
     and exists (select 1 from products_cache p2
                  where p2.codigo_prefixo = g.codigo_prefixo and p2.id <> g.id)
   order by g.codigo_prefixo, g.ativo desc, length(g.codigo_amigavel), g.codigo_amigavel;
  create index on tmp_parents (codigo_prefixo);
  analyze tmp_parents;

  -- Sem grupo: desliga.
  update products_cache pc
     set produto_pai = null, is_variante = false, variantes = null, variantes_count = 1
   where (pc.produto_pai is not null or pc.is_variante = true or pc.variantes is not null)
     and not exists (select 1 from tmp_parents tp where tp.codigo_prefixo = pc.codigo_prefixo);

  -- Variantes -> pai.
  update products_cache v
     set produto_pai = parent.id, is_variante = true
    from tmp_parents parent
   where v.codigo_prefixo = parent.codigo_prefixo
     and v.id <> parent.id
     and (v.produto_pai is distinct from parent.id or v.is_variante = false);

  -- O pai não é variante.
  update products_cache p
     set is_variante = false, produto_pai = null
    from tmp_parents parent
   where p.id = parent.id
     and (p.is_variante = true or p.produto_pai is not null);

  -- Estoque somado + lista de variantes, tudo de uma vez.
  update products_cache p
     set estoque_total = coalesce(p.estoque, 0) + coalesce(sub.total, 0),
         sort_estoque = case when coalesce(p.estoque, 0) + coalesce(sub.total, 0) > 0 then 0 else 1 end,
         variantes = sub.variantes_json,
         variantes_count = sub.cnt + 1
    from (
      select produto_pai,
             count(*) as cnt,
             sum(coalesce(estoque, 0))::int as total,
             jsonb_agg(jsonb_build_object(
               'slug', slug, 'cor', cor, 'image', image_url, 'estoque', estoque, 'codigo_amigavel', codigo_amigavel
             ) order by codigo_amigavel) as variantes_json
        from products_cache
       where produto_pai is not null and is_variante = true
       group by produto_pai
    ) sub
   where p.id = sub.produto_pai;

  -- Quem não tem variante: estoque_total = o próprio estoque.
  update products_cache p
     set estoque_total = coalesce(p.estoque, 0),
         sort_estoque = case when coalesce(p.estoque, 0) > 0 then 0 else 1 end
   where not exists (select 1 from products_cache c where c.produto_pai = p.id and c.is_variante = true)
     and p.estoque_total is distinct from coalesce(p.estoque, 0);

  perform set_config('app.pular_recalc_estoque', 'off', true);
end;
$$;

-- 4) Religação diária de segurança às 05h40 (sync é às 05h) + religa agora.
-- =====================================================================

-- 1) Campos editados à mão --------------------------------------------
alter table public.products_cache
  add column if not exists campos_manuais text[] not null default '{}';

comment on column public.products_cache.campos_manuais is
  'Campos editados no painel que a sincronização XBZ não sobrescreve: nome, descricao, categoria, imagens.';

-- 2) Estoque somado + variantes do pai --------------------------------
create or replace function public.recalc_estoque_total(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_self integer;
  v_children integer;
  v_qtd integer;
  v_json jsonb;
begin
  select coalesce(estoque, 0) into v_self from products_cache where id = p_id;
  if v_self is null then return; end if;

  select coalesce(sum(coalesce(estoque, 0)), 0)::int,
         count(*)::int,
         jsonb_agg(jsonb_build_object(
           'slug', slug, 'cor', cor, 'image', image_url, 'estoque', estoque, 'codigo_amigavel', codigo_amigavel
         ) order by codigo_amigavel)
    into v_children, v_qtd, v_json
    from products_cache
   where produto_pai = p_id and is_variante = true;

  update products_cache
     set estoque_total = v_self + v_children,
         sort_estoque = case when (v_self + v_children) > 0 then 0 else 1 end,
         variantes = case when v_qtd > 0 then v_json else variantes end,
         variantes_count = case when v_qtd > 0 then v_qtd + 1 else variantes_count end
   where id = p_id;
end;
$$;

-- Gatilhos: no UPDATE só quando algo relevante mudou de fato.
drop trigger if exists estoque_total_before on public.products_cache;
drop trigger if exists estoque_total_before_ins on public.products_cache;
drop trigger if exists estoque_total_before_upd on public.products_cache;
create trigger estoque_total_before_ins
  before insert on public.products_cache
  for each row execute function public.trg_estoque_total();
create trigger estoque_total_before_upd
  before update of estoque, produto_pai, is_variante on public.products_cache
  for each row
  when (old.estoque is distinct from new.estoque
     or old.produto_pai is distinct from new.produto_pai
     or old.is_variante is distinct from new.is_variante)
  execute function public.trg_estoque_total();

drop trigger if exists estoque_total_after on public.products_cache;
drop trigger if exists estoque_total_after_ins on public.products_cache;
drop trigger if exists estoque_total_after_upd on public.products_cache;
create trigger estoque_total_after_ins
  after insert on public.products_cache
  for each row execute function public.trg_estoque_total_after();
create trigger estoque_total_after_upd
  after update of estoque, produto_pai, is_variante, image_url, cor, slug on public.products_cache
  for each row
  when (old.estoque is distinct from new.estoque
     or old.produto_pai is distinct from new.produto_pai
     or old.is_variante is distinct from new.is_variante
     or old.image_url is distinct from new.image_url
     or old.cor is distinct from new.cor
     or old.slug is distinct from new.slug)
  execute function public.trg_estoque_total_after();

-- 3) Site: só produtos com estoque ------------------------------------
-- As buscas públicas passam a filtrar sempre (o parâmetro continua
-- existindo para não quebrar quem chama).
create or replace function public.search_products_global(
  p_cor text[] default null, p_search text default null, p_apenas_estoque boolean default false,
  p_sort text default 'relevancia', p_page integer default 1, p_page_size integer default 20,
  p_preco_min numeric default null, p_preco_max numeric default null
) returns json
language sql stable security definer
set search_path = public
as $$
  select public.produtos_sem_custo(public.search_products_global_interno(
    p_cor, p_search, true, p_sort, p_page, p_page_size, p_preco_min, p_preco_max));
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
    p_category_slug, p_cor, p_search, true, p_sort, p_page, p_page_size, p_preco_min, p_preco_max));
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
    p_collection_slug, p_cor, p_search, true, p_sort, p_page, p_page_size, p_preco_min, p_preco_max));
$$;

-- Religação em massa (set_variantes_por_prefixo) liga
-- app.pular_recalc_estoque: o gatilho não recalcula o pai linha a linha
-- (era isso que deixava a religação lenta demais) e a função recalcula
-- tudo de uma vez no final.
create or replace function public.trg_estoque_total_after()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(current_setting('app.pular_recalc_estoque', true), '') = 'on' then
    return null;
  end if;

  if new.is_variante = true and new.produto_pai is not null then
    perform public.recalc_estoque_total(new.produto_pai);
  end if;

  if new.is_variante = false then
    perform public.recalc_estoque_total(new.id);
  end if;

  if tg_op = 'UPDATE' and old.produto_pai is not null and old.produto_pai is distinct from new.produto_pai then
    perform public.recalc_estoque_total(old.produto_pai);
  end if;

  return null;
end;
$$;

create or replace function public.set_variantes_por_prefixo()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Só nesta transação (não usa session_replication_role: sem permissão).
  perform set_config('app.pular_recalc_estoque', 'on', true);

  create temp table if not exists tmp_parents (id uuid, codigo_prefixo text) on commit drop;
  truncate tmp_parents;
  insert into tmp_parents
  select distinct on (g.codigo_prefixo) g.id, g.codigo_prefixo
    from products_cache g
   where g.codigo_prefixo is not null and g.codigo_prefixo <> ''
     and exists (select 1 from products_cache p2
                  where p2.codigo_prefixo = g.codigo_prefixo and p2.id <> g.id)
   order by g.codigo_prefixo, g.ativo desc, length(g.codigo_amigavel), g.codigo_amigavel;
  create index on tmp_parents (codigo_prefixo);
  analyze tmp_parents;

  -- Sem grupo: desliga.
  update products_cache pc
     set produto_pai = null, is_variante = false, variantes = null, variantes_count = 1
   where (pc.produto_pai is not null or pc.is_variante = true or pc.variantes is not null)
     and not exists (select 1 from tmp_parents tp where tp.codigo_prefixo = pc.codigo_prefixo);

  -- Variantes -> pai.
  update products_cache v
     set produto_pai = parent.id, is_variante = true
    from tmp_parents parent
   where v.codigo_prefixo = parent.codigo_prefixo
     and v.id <> parent.id
     and (v.produto_pai is distinct from parent.id or v.is_variante = false);

  -- O pai não é variante.
  update products_cache p
     set is_variante = false, produto_pai = null
    from tmp_parents parent
   where p.id = parent.id
     and (p.is_variante = true or p.produto_pai is not null);

  -- Estoque somado + lista de variantes, tudo de uma vez.
  update products_cache p
     set estoque_total = coalesce(p.estoque, 0) + coalesce(sub.total, 0),
         sort_estoque = case when coalesce(p.estoque, 0) + coalesce(sub.total, 0) > 0 then 0 else 1 end,
         variantes = sub.variantes_json,
         variantes_count = sub.cnt + 1
    from (
      select produto_pai,
             count(*) as cnt,
             sum(coalesce(estoque, 0))::int as total,
             jsonb_agg(jsonb_build_object(
               'slug', slug, 'cor', cor, 'image', image_url, 'estoque', estoque, 'codigo_amigavel', codigo_amigavel
             ) order by codigo_amigavel) as variantes_json
        from products_cache
       where produto_pai is not null and is_variante = true
       group by produto_pai
    ) sub
   where p.id = sub.produto_pai;

  -- Quem não tem variante: estoque_total = o próprio estoque.
  update products_cache p
     set estoque_total = coalesce(p.estoque, 0),
         sort_estoque = case when coalesce(p.estoque, 0) > 0 then 0 else 1 end
   where not exists (select 1 from products_cache c where c.produto_pai = p.id and c.is_variante = true)
     and p.estoque_total is distinct from coalesce(p.estoque, 0);

  perform set_config('app.pular_recalc_estoque', 'off', true);
end;
$$;

-- 4) Religação diária de segurança (05h40 Brasília; passou para 09h em 20261209120300) -------------------
do $$
begin
  perform cron.unschedule('religar-variantes-xbz-0540');
exception when others then null;
end $$;

select cron.schedule(
  'religar-variantes-xbz-0540',
  '40 8 * * *',
  $$ select public.set_variantes_por_prefixo(); $$
);

-- A religação imediata fica na parte 2 (20261209120100): junto com o resto
-- passava do tempo do SQL Editor ("Query failed").

notify pgrst, 'reload schema';
