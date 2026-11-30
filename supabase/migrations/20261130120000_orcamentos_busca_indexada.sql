-- =====================================================================
-- GIFT WEB - Orçamentos: busca indexada (fim do "statement timeout").
--
-- Problema: mesmo lendo só nome/código dos itens, a busca abria o jsonb
-- `itens` de TODOS os orçamentos (ele carrega mockups/imagens e fica
-- enorme, guardado em TOAST). Buscar "126435" ou o nome do cliente
-- estourava o tempo limite e a tela mostrava
-- "canceling statement due to statement timeout".
--
-- Agora:
--  - coluna `busca_texto` (sem acento, minúsculo) com nº, cliente do
--    snapshot, contato (nome, e-mail, WhatsApp só dígitos) e nome/código
--    de cada produto; mantida por gatilho no INSERT/UPDATE;
--  - índice trigram nela, então `like '%termo%'` usa índice;
--  - cliente cadastrado (sistema_clientes) é resolvido antes, uma vez só,
--    numa lista de ids;
--  - a assinatura de sistema_list_orcamentos não muda.
-- =====================================================================

set local statement_timeout = 0;

create extension if not exists pg_trgm;

alter table public.sistema_orcamentos
  add column if not exists busca_texto text;

create or replace function public.sistema_orcamento_busca_texto(
  p_numero text,
  p_cliente_snapshot jsonb,
  p_contato_nome text,
  p_contato_email text,
  p_contato_telefone text,
  p_itens jsonb
)
returns text
language sql immutable
set search_path = public
as $$
  select public.sistema_sem_acento(concat_ws(' ',
    p_numero,
    p_cliente_snapshot->>'nome',
    regexp_replace(coalesce(p_cliente_snapshot->>'documento', ''), '\D', '', 'g'),
    p_cliente_snapshot#>>'{contato,nome}',
    p_cliente_snapshot#>>'{contato,email}',
    regexp_replace(coalesce(p_cliente_snapshot#>>'{contato,telefone}', ''), '\D', '', 'g'),
    p_contato_nome,
    p_contato_email,
    regexp_replace(coalesce(p_contato_telefone, ''), '\D', '', 'g'),
    (select string_agg(concat_ws(' ', i->>'nome', i->>'codigoComposto', i->>'codigo'), ' ')
       from jsonb_array_elements(
              case when jsonb_typeof(p_itens) = 'array' then p_itens else '[]'::jsonb end) i)
  ));
$$;

create or replace function public.sistema_orcamentos_busca_trg()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT'
     or new.busca_texto is null
     or new.numero is distinct from old.numero
     or new.cliente_snapshot is distinct from old.cliente_snapshot
     or new.contato_nome is distinct from old.contato_nome
     or new.contato_email is distinct from old.contato_email
     or new.contato_telefone is distinct from old.contato_telefone
     or new.itens is distinct from old.itens then
    new.busca_texto := public.sistema_orcamento_busca_texto(
      new.numero, new.cliente_snapshot, new.contato_nome,
      new.contato_email, new.contato_telefone, new.itens);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_busca_orcamentos on public.sistema_orcamentos;
create trigger trg_busca_orcamentos
before insert or update on public.sistema_orcamentos
for each row execute function public.sistema_orcamentos_busca_trg();

-- Preenche os orçamentos existentes (o gatilho calcula, pois busca_texto é null).
update public.sistema_orcamentos
   set busca_texto = public.sistema_orcamento_busca_texto(
         numero, cliente_snapshot, contato_nome, contato_email, contato_telefone, itens)
 where busca_texto is null;

create index if not exists idx_sistema_orcamentos_busca_trgm
  on public.sistema_orcamentos using gin (busca_texto gin_trgm_ops);

create or replace function public.sistema_list_orcamentos(
  p_vendedor_id uuid default null,
  p_status text default null,
  p_search text default null,
  p_cliente text default null,
  p_limit integer default 250,
  p_page integer default 1,
  p_page_size integer default null,
  p_data_inicio date default null,
  p_data_fim date default null,
  p_vendedor_ids uuid[] default null
)
returns json
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare
  v_rows json;
  v_total bigint;
  v_size integer;
  v_offset integer;
  v_search text;
  v_cliente text;
  v_digitos text;
  v_clientes_busca uuid[];
  v_clientes_filtro uuid[];
begin
  if not public.is_admin_user() then
    raise exception 'Not authorized';
  end if;

  v_size := least(greatest(coalesce(p_page_size, p_limit, 250), 1), 500);
  v_offset := (greatest(coalesce(p_page, 1), 1) - 1) * v_size;
  v_search := nullif(public.sistema_sem_acento(trim(coalesce(p_search, ''))), '');
  v_cliente := nullif(public.sistema_sem_acento(trim(coalesce(p_cliente, ''))), '');
  v_digitos := regexp_replace(coalesce(p_search, ''), '\D', '', 'g');
  if length(v_digitos) < 4 then
    v_digitos := null;
  end if;

  -- Clientes cadastrados que batem com a busca: resolvido uma vez só.
  if v_search is not null then
    select coalesce(array_agg(c.id), '{}')
      into v_clientes_busca
      from public.sistema_clientes c
     where public.sistema_sem_acento(c.nome) like '%' || v_search || '%'
        or public.sistema_sem_acento(c.razao_social) like '%' || v_search || '%'
        or (v_digitos is not null
            and regexp_replace(coalesce(c.documento, ''), '\D', '', 'g') like '%' || v_digitos || '%');
  end if;

  if v_cliente is not null then
    select coalesce(array_agg(c.id), '{}')
      into v_clientes_filtro
      from public.sistema_clientes c
     where public.sistema_sem_acento(c.nome) like '%' || v_cliente || '%';
  end if;

  with filtrado as (
    select o.id, o.numero, o.cliente_id, o.cliente_snapshot,
           o.contato_nome, o.contato_telefone, o.contato_email,
           o.vendedor_id, o.origem_id,
           o.subtotal, o.frete_tipo, o.frete_valor, o.transportadora_id,
           o.prazo_entrega, o.pagamento_id, o.observacoes, o.status, o.aprovado_em,
           o.prazo_producao_dias, o.data_produzir_ate, o.data_despachar_ate,
           o.created_at, o.updated_at,
           count(*) over () as total
      from public.sistema_orcamentos o
     where (p_vendedor_id is null or o.vendedor_id = p_vendedor_id)
       and (p_vendedor_ids is null or o.vendedor_id = any(p_vendedor_ids))
       and (p_status is null or p_status = '' or p_status = 'todos' or o.status = p_status)
       and (p_data_inicio is null or o.created_at >= p_data_inicio::timestamptz)
       and (p_data_fim is null or o.created_at < (p_data_fim + 1)::timestamptz)
       and (
         v_cliente is null
         or o.cliente_id = any(v_clientes_filtro)
         or o.busca_texto like '%' || v_cliente || '%'
       )
       and (
         v_search is null
         or o.busca_texto like '%' || v_search || '%'
         or (v_digitos is not null and o.busca_texto like '%' || v_digitos || '%')
         or o.cliente_id = any(v_clientes_busca)
       )
     order by o.created_at desc, o.id desc
  ),
  pagina as (
    select * from filtrado limit v_size offset v_offset
  )
  select
    (select coalesce(max(total), 0) from filtrado),
    (select json_agg(row_to_json(t)) from (
       select p.id, p.numero, p.cliente_id, p.cliente_snapshot,
              p.contato_nome, p.contato_telefone, p.contato_email,
              p.vendedor_id, p.origem_id,
              '[]'::jsonb as itens,
              p.subtotal, p.frete_tipo, p.frete_valor, p.transportadora_id,
              p.prazo_entrega, p.pagamento_id, p.observacoes, p.status, p.aprovado_em,
              p.prazo_producao_dias, p.data_produzir_ate, p.data_despachar_ate,
              null::text as anexo_url,
              p.created_at, p.updated_at
         from pagina p
        order by p.created_at desc, p.id desc
     ) t)
  into v_total, v_rows;

  return json_build_object('rows', coalesce(v_rows, '[]'::json), 'total_count', coalesce(v_total, 0));
end;
$function$;

revoke all on function public.sistema_list_orcamentos(uuid, text, text, text, integer, integer, integer, date, date, uuid[]) from public, anon;
grant execute on function public.sistema_list_orcamentos(uuid, text, text, text, integer, integer, integer, date, date, uuid[]) to authenticated, service_role;

notify pgrst, 'reload schema';
