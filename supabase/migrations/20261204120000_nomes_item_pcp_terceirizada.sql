-- =====================================================================
-- Nomes da gravação (lista "Nomes" do item do pedido) no PCP e no portal
-- da terceirizada.
--
-- O item do pedido (jsonb sistema_pedidos.itens) ganhou `nomes` [texto]:
-- lista colada pelo vendedor, separada da observação. Aqui ela é exposta:
--  - vw_pcp.item_nomes (coluna nova no FIM; o resto igual a 20261202130000);
--  - sistema_pcp_terceirizada().nomes (o resto igual a 20261201130000).
-- =====================================================================

create or replace view public.vw_pcp as
select
  pi.id as producao_id,
  p.id as pedido_id,
  p.numero as pedido_numero,
  public.sistema_cor_pedido(p.numero) as pedido_cor,
  p.vendedor_id as pedido_vendedor_id,
  c.nome as cliente,
  it.item ->> 'nome'          as produto_nome,
  it.item ->> 'mockupImagem'  as mockup_url,
  it.item ->> 'imagem'        as imagem_catalogo_url,
  it.item ->> 'arteAnexoUrl'  as arte_anexo_url,
  (it.item ->> 'quantidade')::numeric    as quantidade,
  (it.item ->> 'precoUnitario')::numeric as valor_unitario,
  it.item ->> 'observacao'    as item_observacao,
  pi.status,
  s.nome       as status_nome,
  s.cor        as status_cor,
  s.coluna_pcp as coluna_pcp,
  pi.local_producao,
  pi.origem_estoque,
  pi.data_entrega_item,
  pi.tecnica_id,
  t.nome as tecnica_nome,
  pi.terceirizada_id,
  f.nome as terceirizada_nome,
  f.telefone as terceirizada_telefone,
  pi.terceirizada_nome_livre,
  pi.enviado_terceiro_em,
  pi.previsao_retorno,
  pi.qtd_enviada,
  pi.qtd_retornada,
  pi.compra_confirmada_em,
  pi.fornecedor_compra_id,
  pi.medidas_ok,
  pi.pagamento_ok,
  pi.etiqueta_ok,
  pi.coleta_solicitada_em,
  pi.pagamento_cartao_conferido_em,
  pi.pix_recebido_integral_em,
  pi.teste_anexo_url,
  pi.teste_enviado_em,
  pi.producao_anexo_url,
  pi.producao_anexo_tipo,
  pi.producao_anexo_em,
  pi.volumes as item_volumes,
  pi.grupo_id,
  pi.tags,
  pi.created_at as item_criado_em,
  mp.nome as pagamento_nome,
  p.total as pedido_total,
  p.observacoes as pedido_observacoes,
  p.volumes as pedido_volumes,
  p.volumes_responsavel as pedido_volumes_responsavel,
  p.pago_integral as pedido_pago_integral,
  p.comprovante_pagamento_url as pedido_comprovante_pagamento_url,
  p.anexos as pedido_anexos,
  h.ultima_mudanca as etapa_desde,
  extract(epoch from (now() - h.ultima_mudanca)) / 3600::numeric as horas_na_etapa,
  (select count(*) from public.sistema_producao_itens x
    where x.pedido_id = p.id) as total_itens_pedido,
  (select count(*) from public.sistema_producao_itens x
     join public.sistema_status sx on sx.slug = x.status
    where x.pedido_id = p.id and sx.coluna_pcp = 'enviado') as itens_enviados_pedido,
  (select count(*) from public.sistema_producao_itens x
     join public.sistema_status sx on sx.slug = x.status
    where x.pedido_id = p.id and sx.coluna_pcp = 'aguardando_coleta') as itens_expedicao_pedido,
  it.posicao::int as item_posicao,
  it.item ->> 'personalizacao'         as item_personalizacao,
  (it.item ->> 'aplicacoes')::int      as item_aplicacoes,
  p.created_at as pedido_criado_em,
  p.data_despachar_ate::date as pedido_data_despacho,
  vd.nome as pedido_vendedor_nome,
  it.item -> 'artesAnexos' as artes_anexos,
  it.item -> 'nomes' as item_nomes
from public.sistema_producao_itens pi
join public.sistema_pedidos p on p.id = pi.pedido_id
join public.sistema_status s on s.slug = pi.status
left join public.sistema_clientes c on c.id = p.cliente_id
left join public.sistema_tecnicas t on t.id = pi.tecnica_id
left join public.sistema_fornecedores f on f.id = pi.terceirizada_id
left join public.sistema_meios_pagamento mp on mp.id = p.pagamento_id
left join public.sistema_vendedores vd on vd.id = p.vendedor_id
cross join lateral (
  select e.value as item, e.ord as posicao
  from jsonb_array_elements(p.itens) with ordinality e(value, ord)
  where (e.value ->> 'id')::uuid = pi.item_id
  limit 1
) it
left join lateral (
  select coalesce(
    (select hh.created_at from public.sistema_producao_historico hh
      where hh.producao_item_id = pi.id
      order by hh.created_at desc limit 1),
    pi.created_at) as ultima_mudanca
) h on true
where s.coluna_pcp <> 'cancelado'
  and p.status <> 'cancelado';

alter view public.vw_pcp set (security_invoker = on);
revoke all on public.vw_pcp from anon;
grant select on public.vw_pcp to authenticated;

-- Mudou o tipo de retorno (coluna nova): precisa recriar.
drop function if exists public.sistema_pcp_terceirizada();
create function public.sistema_pcp_terceirizada()
returns table (
  producao_id uuid,
  pedido_numero text,
  coluna_pcp text,
  produto_nome text,
  mockup_url text,
  imagem_catalogo_url text,
  quantidade numeric,
  personalizacao text,
  aplicacoes int,
  observacao text,
  pedido_observacoes text,
  tags text[],
  teste_anexo_url text,
  producao_anexo_url text,
  producao_anexo_tipo text,
  volumes jsonb,
  item_posicao int,
  item_total_pedido int,
  etapa_desde timestamptz,
  logo_url text,
  logo_dimensao_cm numeric,
  logo_dimensao_tipo text,
  logo_link_id uuid,
  logo_expira_em timestamptz,
  nomes jsonb
)
language sql stable security definer set search_path = public as $$
  select
    pi.id as producao_id,
    p.numero::text as pedido_numero,
    s.coluna_pcp,
    it.item ->> 'nome' as produto_nome,
    it.item ->> 'mockupImagem' as mockup_url,
    it.item ->> 'imagem' as imagem_catalogo_url,
    (it.item ->> 'quantidade')::numeric as quantidade,
    it.item ->> 'personalizacao' as personalizacao,
    (it.item ->> 'aplicacoes')::int as aplicacoes,
    it.item ->> 'observacao' as observacao,
    p.observacoes as pedido_observacoes,
    pi.tags,
    pi.teste_anexo_url,
    pi.producao_anexo_url,
    pi.producao_anexo_tipo,
    pi.volumes,
    it.posicao::int as item_posicao,
    (select count(*)::int from public.sistema_producao_itens x where x.pedido_id = pi.pedido_id) as item_total_pedido,
    coalesce(
      (select hh.created_at from public.sistema_producao_historico hh
        where hh.producao_item_id = pi.id
        order by hh.created_at desc limit 1),
      pi.created_at) as etapa_desde,
    /* Logo sempre disponível, mesmo antes da medida/link da O.P.: a
       anexada no PCP (mais recente) vence a arte que veio do pedido; o
       link gerado fica por último (é cópia de uma das duas). */
    coalesce(
      (select a.url from public.sistema_producao_anexos a
        where a.producao_item_id = pi.id and a.categoria = 'logo'
        order by a.created_at desc limit 1),
      nullif(it.item -> 'artesAnexos' -> 0 ->> 'url', ''),
      nullif(it.item ->> 'arteAnexoUrl', ''),
      opl.conteudo ->> 'arte_url') as logo_url,
    opl.dimensao_cm as logo_dimensao_cm,
    opl.dimensao_tipo as logo_dimensao_tipo,
    opl.id as logo_link_id,
    opl.expira_em as logo_expira_em,
    it.item -> 'nomes' as nomes
  from public.sistema_producao_itens pi
  join public.sistema_pedidos p on p.id = pi.pedido_id
  join public.sistema_status s on s.slug = pi.status
  cross join lateral (
    select e.value as item, e.ord as posicao
    from jsonb_array_elements(p.itens) with ordinality e(value, ord)
    where (e.value ->> 'id')::uuid = pi.item_id
    limit 1
  ) it
  left join lateral (
    select l.id, l.conteudo, l.dimensao_cm, l.dimensao_tipo, l.expira_em
      from public.sistema_op_terceirizada_links l
     where l.producao_item_id = pi.id
     order by l.criado_em desc
     limit 1
  ) opl on true
  where pi.terceirizada_id = public.terceirizada_id_atual()
    and public.terceirizada_id_atual() is not null
    and s.coluna_pcp in ('teste_fisico_terceirizada', 'teste_enviado', 'em_producao_terceirizada', 'producao_finalizada', 'inserir_medidas')
$$;
revoke all on function public.sistema_pcp_terceirizada() from public, anon;
grant execute on function public.sistema_pcp_terceirizada() to authenticated;


notify pgrst, 'reload schema';
