-- Consulta SÓ DE LEITURA: o que cada usuário mais faz no sistema (últimos 90 dias).
-- Rodar no SQL Editor do Supabase e exportar o resultado (CSV).
-- Usada para decidir quais tarefas o assistente do sistema deve saber fazer.
with
pcp as (
  select coalesce(au.nome, v.nome, 'desconhecido') as usuario,
         'PCP' as fonte,
         case
           when h.status_anterior is distinct from h.status_novo and h.status_novo is not null
             then 'moveu para: ' || h.status_novo
           else left(regexp_replace(coalesce(h.observacao, '(sem descrição)'), '[0-9]+([.,][0-9]+)?', '#', 'g'), 70)
         end as acao,
         h.created_at
    from public.sistema_producao_historico h
    left join public.admin_users au on au.id = h.usuario_id
    left join public.sistema_vendedores v on v.id = h.vendedor_id
   where h.created_at >= now() - interval '90 days'
),
auditoria as (
  select coalesce(au.nome, a.usuario_email, 'desconhecido') as usuario,
         'Auditoria' as fonte,
         a.entidade || ': ' || a.acao as acao,
         a.created_at
    from public.sistema_auditoria a
    left join public.admin_users au on au.id = a.usuario_id
   where a.created_at >= now() - interval '90 days'
),
orcamentos as (
  select coalesce(v.nome, 'sem vendedor') as usuario, 'Comercial' as fonte,
         'criou orçamento (' || o.status || ')' as acao, o.created_at
    from public.sistema_orcamentos o
    left join public.sistema_vendedores v on v.id = o.vendedor_id
   where o.created_at >= now() - interval '90 days'
),
pedidos as (
  select coalesce(v.nome, 'sem vendedor') as usuario, 'Comercial' as fonte,
         'pedido criado' as acao, p.created_at
    from public.sistema_pedidos p
    left join public.sistema_vendedores v on v.id = p.vendedor_id
   where p.created_at >= now() - interval '90 days'
),
tudo as (
  select * from pcp
  union all select * from auditoria
  union all select * from orcamentos
  union all select * from pedidos
)
select usuario, fonte, acao,
       count(*) as vezes,
       to_char(max(created_at) at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') as ultima_vez
  from tudo
 group by usuario, fonte, acao
having count(*) >= 3
 order by usuario, vezes desc;
