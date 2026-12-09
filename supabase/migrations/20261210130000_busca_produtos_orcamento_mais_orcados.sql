-- =====================================================================
-- GIFT WEB - Busca de produto no orçamento: recentes e mais orçados.
--
-- - sistema_produto_orcado: quantas vezes cada produto (pai/grupo) entrou
--   em orçamentos nos últimos 12 meses. Recalculado de hora em hora.
-- - sistema_search_products ganha p_ordem = 'orcamento':
--     * sem termo: primeiro os produtos dos orçamentos recentes do
--       vendedor logado, depois os mais orçados;
--     * com termo ("copo térmico"): código exato primeiro, depois os mais
--       orçados, depois o resto.
--   Sem p_ordem, a ordem continua a de antes (catálogo do sistema etc.).
-- =====================================================================

-- 1) Contagem de vezes orçado -------------------------------------------
create table if not exists public.sistema_produto_orcado (
  group_key text not null,
  is_custom boolean not null,
  vezes integer not null default 0,
  ultimo timestamptz,
  primary key (group_key, is_custom)
);
alter table public.sistema_produto_orcado enable row level security;
-- Sem policy: só as funções security definer abaixo usam.

create or replace function public.recalcular_produto_orcado()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  create temp table if not exists tmp_orcado (group_key text, is_custom boolean, vezes int, ultimo timestamptz) on commit drop;
  truncate tmp_orcado;

  insert into tmp_orcado
  with itens as (
    select o.id as orcamento_id, o.created_at,
           case when (it->>'produtoId') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                then (it->>'produtoId')::uuid end as produto_id
      from sistema_orcamentos o
      cross join lateral jsonb_array_elements(
        case when jsonb_typeof(o.itens) = 'array' then o.itens else '[]'::jsonb end) it
     where o.created_at >= now() - interval '365 days'
  ), grupos as (
    select i.orcamento_id, i.created_at,
           coalesce(nullif(pc.codigo_prefixo, ''), split_part(pc.codigo_amigavel, '-', 1), pc.codigo_amigavel) as group_key,
           false as is_custom
      from itens i join products_cache pc on pc.id = i.produto_id
    union all
    select i.orcamento_id, i.created_at, coalesce(cp.parent_id::text, cp.id::text), true
      from itens i join sistema_produtos_custom cp on cp.id = i.produto_id
  )
  select group_key, is_custom, count(distinct orcamento_id)::int, max(created_at)
    from grupos
   group by group_key, is_custom;

  delete from sistema_produto_orcado s
   where not exists (select 1 from tmp_orcado t where t.group_key = s.group_key and t.is_custom = s.is_custom);
  insert into sistema_produto_orcado (group_key, is_custom, vezes, ultimo)
  select group_key, is_custom, vezes, ultimo from tmp_orcado
  on conflict (group_key, is_custom) do update
    set vezes = excluded.vezes, ultimo = excluded.ultimo
  where sistema_produto_orcado.vezes is distinct from excluded.vezes
     or sistema_produto_orcado.ultimo is distinct from excluded.ultimo;
end;
$$;

revoke execute on function public.recalcular_produto_orcado() from public, anon, authenticated;

do $$
begin
  perform cron.unschedule('recalcular-produto-orcado');
exception when others then null;
end $$;
select cron.schedule('recalcular-produto-orcado', '17 * * * *', $$ select public.recalcular_produto_orcado(); $$);

select public.recalcular_produto_orcado();

-- 2) Busca ---------------------------------------------------------------
drop function if exists public.sistema_search_products(text, integer, integer);

create or replace function public.sistema_search_products(
  p_search text default null::text,
  p_page integer default 1,
  p_page_size integer default 60,
  p_ordem text default null
)
returns json
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare
  v_offset integer;
  v_limit integer;
  v_term text;
  v_tokens text[];
  v_xbz_or text[] := array[]::text[];
  v_custom_or text[] := array[]::text[];
  v_token_xbz text[];
  v_token_custom text[];
  tok text;
  v_xbz_where text;
  v_custom_where text;
  v_sql text;
  v_rows json;
  v_total bigint;
  v_orcamento boolean := coalesce(p_ordem, '') = 'orcamento';
  v_vendedor uuid;
begin
  if not public.is_admin_user() then
    raise exception 'Not authorized';
  end if;

  v_limit := least(greatest(coalesce(p_page_size, 60), 1), 200);
  v_offset := (greatest(coalesce(p_page, 1), 1) - 1) * v_limit;
  v_term := nullif(trim(coalesce(p_search, '')), '');
  if v_orcamento then
    select vendedor_id into v_vendedor from admin_users where id = auth.uid();
  end if;

  if v_term is null then
    v_xbz_where := 'pc.ativo = true';
    v_custom_where := 'true';
  else
    select coalesce(array_agg(distinct lower(t)), array[]::text[]) into v_tokens
    from unnest(regexp_split_to_array(v_term, '\s+')) as t
    where length(t) >= 2;

    v_xbz_or := array_append(v_xbz_or, format('pc.codigo_amigavel ILIKE %L', '%' || v_term || '%'));
    v_xbz_or := array_append(v_xbz_or, format('COALESCE(pc.codigo_prefixo, %L) ILIKE %L', '', '%' || v_term || '%'));
    v_custom_or := array_append(v_custom_or, format('cp.codigo ILIKE %L', '%' || v_term || '%'));

    if v_tokens is not null and array_length(v_tokens, 1) > 0 then
      v_token_xbz := array[]::text[];
      v_token_custom := array[]::text[];
      foreach tok in array v_tokens loop
        v_token_xbz := array_append(v_token_xbz, format('pc.busca ILIKE %L', '%' || tok || '%'));
        v_token_custom := array_append(v_token_custom, format(
          'lower(cp.nome || %L || cp.codigo || %L || COALESCE(cp.cor, %L) || %L || COALESCE(cp.categoria, %L)) ILIKE %L',
          ' ', ' ', '', ' ', '', '%' || tok || '%'));
      end loop;
      v_xbz_or := array_append(v_xbz_or, '(' || array_to_string(v_token_xbz, ' AND ') || ')');
      v_custom_or := array_append(v_custom_or, '(' || array_to_string(v_token_custom, ' AND ') || ')');
    end if;

    v_xbz_where := 'pc.ativo = true AND (' || array_to_string(v_xbz_or, ' OR ') || ')';
    v_custom_where := '(' || array_to_string(v_custom_or, ' OR ') || ')';
  end if;

  v_sql := format($q$
    WITH xbz AS (
      SELECT
        pc.id, pc.nome, pc.slug, pc.codigo_amigavel, pc.codigo_prefixo, pc.image_url, pc.image_urls,
        pc.preco_custo, pc.estoque, pc.estoque_total, pc.categoria, pc.tabela_precos, pc.variantes,
        pc.variantes_count, pc.is_variante, pc.is_hidden, pc.produto_pai, pc.ativo, pc.has_image, pc.cor,
        pc.altura, pc.largura, false AS is_custom,
        COALESCE(NULLIF(pc.codigo_prefixo, ''), split_part(pc.codigo_amigavel, '-', 1), pc.codigo_amigavel) AS group_key
      FROM public.products_cache pc
      WHERE %s
    ), custom AS (
      SELECT
        cp.id, cp.nome, NULL::text AS slug, cp.codigo AS codigo_amigavel, NULL::text AS codigo_prefixo,
        cp.image_url, NULL::text[] AS image_urls, cp.preco_custo, cp.estoque, cp.estoque AS estoque_total,
        cp.categoria, NULL::jsonb AS tabela_precos, NULL::jsonb AS variantes,
        (1 + (SELECT count(*) FROM public.sistema_produtos_custom v WHERE v.parent_id = cp.id))::int AS variantes_count,
        (cp.parent_id IS NOT NULL) AS is_variante, false AS is_hidden, cp.parent_id AS produto_pai,
        true AS ativo, (cp.image_url IS NOT NULL AND cp.image_url <> '') AS has_image, cp.cor,
        NULL::numeric AS altura, NULL::numeric AS largura, true AS is_custom,
        COALESCE(cp.parent_id::text, cp.id::text) AS group_key
      FROM public.sistema_produtos_custom cp
      WHERE %s
    ), unioned AS (
      SELECT * FROM xbz
      UNION ALL
      SELECT * FROM custom
    ), recentes AS (
      -- Produtos dos últimos orçamentos do vendedor (só no modo orçamento).
      SELECT g.group_key, g.is_custom, max(o.created_at) AS ultimo
        FROM (
          SELECT so.itens, so.created_at
            FROM public.sistema_orcamentos so
           WHERE $4 AND ($5::uuid IS NULL OR so.vendedor_id = $5)
           ORDER BY so.created_at DESC
           LIMIT 40
        ) o
        CROSS JOIN LATERAL jsonb_array_elements(
          CASE WHEN jsonb_typeof(o.itens) = 'array' THEN o.itens ELSE '[]'::jsonb END) it
        CROSS JOIN LATERAL (
          SELECT CASE WHEN (it->>'produtoId') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                      THEN (it->>'produtoId')::uuid END AS produto_id
        ) pid
        JOIN LATERAL (
          SELECT COALESCE(NULLIF(pc.codigo_prefixo, ''), split_part(pc.codigo_amigavel, '-', 1), pc.codigo_amigavel) AS group_key,
                 false AS is_custom
            FROM public.products_cache pc WHERE pc.id = pid.produto_id
          UNION ALL
          SELECT COALESCE(cp.parent_id::text, cp.id::text), true
            FROM public.sistema_produtos_custom cp WHERE cp.id = pid.produto_id
        ) g ON true
       GROUP BY g.group_key, g.is_custom
    ), ranked AS (
      SELECT u.*,
        row_number() OVER (
          PARTITION BY u.group_key, u.is_custom
          ORDER BY COALESCE(u.is_variante, false) ASC, length(u.codigo_amigavel), u.codigo_amigavel ASC
        ) AS rn,
        CASE
          WHEN $1 IS NOT NULL AND (u.codigo_amigavel ILIKE $1 || %L OR u.nome ILIKE $1 || %L) THEN 0
          WHEN $1 IS NOT NULL AND u.nome ILIKE %L || $1 || %L THEN 1
          ELSE 2
        END AS rank_score,
        CASE WHEN $4 AND $1 IS NOT NULL
               AND (u.codigo_amigavel ILIKE $1 OR u.group_key ILIKE $1) THEN 0 ELSE 1 END AS codigo_exato,
        CASE WHEN $4 THEN COALESCE(so.vezes, 0) ELSE 0 END AS vezes_orcado,
        CASE WHEN $4 AND $1 IS NULL THEN r.ultimo END AS recente_em
      FROM unioned u
      LEFT JOIN public.sistema_produto_orcado so
        ON so.group_key = u.group_key AND so.is_custom = u.is_custom
      LEFT JOIN recentes r
        ON r.group_key = u.group_key AND r.is_custom = u.is_custom
    ), final AS (
      SELECT *, count(*) OVER () AS total_count
      FROM ranked
      WHERE rn = 1
      ORDER BY codigo_exato ASC, recente_em DESC NULLS LAST, vezes_orcado DESC,
               rank_score ASC, codigo_amigavel ASC
      LIMIT $2 OFFSET $3
    )
    SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json), COALESCE(max(t.total_count), 0)
    FROM (
      SELECT
        id, nome, slug, codigo_amigavel, codigo_prefixo, image_url, image_urls,
        preco_custo, estoque, estoque_total, categoria, tabela_precos, variantes,
        variantes_count, is_variante, is_hidden, produto_pai, ativo, has_image, cor,
        altura, largura, is_custom, total_count,
        vezes_orcado, (recente_em IS NOT NULL) AS recente
      FROM final
    ) t
  $q$, v_xbz_where, v_custom_where, '%', '%', '%', '%');

  execute v_sql into v_rows, v_total using v_term, v_limit, v_offset, v_orcamento, v_vendedor;

  return json_build_object('rows', v_rows, 'total_count', v_total);
end;
$function$;

grant execute on function public.sistema_search_products(text, integer, integer, text) to authenticated, service_role;

notify pgrst, 'reload schema';
