-- =====================================================================
-- Portal da terceirizada: chat, histórico e anexos voltam a funcionar.
--
-- Problema: "new row violates row-level security policy for table
-- sistema_producao_comentarios" ao comentar. A coluna "Produção
-- Finalizada" (20261122120000) entrou no portal (sistema_pcp_terceirizada),
-- mas a policy de SELECT da terceirizada em sistema_producao_itens ficou
-- com a lista antiga de colunas. As policies do chat/histórico/anexos
-- checam o item com um EXISTS que passa por essa RLS -- o item some e o
-- comentário é recusado.
--
-- Agora: uma função única (SECURITY DEFINER, não depende da RLS de
-- sistema_producao_itens) diz se o item é da terceirizada logada e está
-- numa coluna que o portal mostra. As policies usam ela, e a policy de
-- SELECT dos itens ganha a coluna nova (Realtime do portal).
-- =====================================================================

create or replace function public.terceirizada_acessa_item(p_item uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.sistema_producao_itens pi
      join public.sistema_status s on s.slug = pi.status
     where pi.id = p_item
       and public.terceirizada_id_atual() is not null
       and pi.terceirizada_id = public.terceirizada_id_atual()
       and s.coluna_pcp in ('teste_fisico_terceirizada', 'teste_enviado', 'em_producao_terceirizada',
                            'producao_finalizada', 'inserir_medidas')
  )
$$;
revoke all on function public.terceirizada_acessa_item(uuid) from public, anon;
grant execute on function public.terceirizada_acessa_item(uuid) to authenticated;

-- Itens: mesma lista de colunas do portal (Realtime).
drop policy if exists "terceirizada le os proprios itens" on public.sistema_producao_itens;
create policy "terceirizada le os proprios itens" on public.sistema_producao_itens
  for select to authenticated
  using (public.terceirizada_acessa_item(id));

-- Chat
drop policy if exists "leem comentarios dos proprios itens" on public.sistema_producao_comentarios;
create policy "leem comentarios dos proprios itens" on public.sistema_producao_comentarios
  for select to authenticated
  using (public.is_admin_user() or public.terceirizada_acessa_item(producao_item_id));

drop policy if exists "criam comentarios nos proprios itens" on public.sistema_producao_comentarios;
create policy "criam comentarios nos proprios itens" on public.sistema_producao_comentarios
  for insert to authenticated
  with check (
    (auth.uid() = autor_id or autor_id is null)
    and (public.is_admin_user() or public.terceirizada_acessa_item(producao_item_id))
  );

drop policy if exists "marcam mensagens como lidas" on public.sistema_producao_comentarios;
create policy "marcam mensagens como lidas" on public.sistema_producao_comentarios
  for update to authenticated
  using (public.is_admin_user() or public.terceirizada_acessa_item(producao_item_id))
  with check (public.is_admin_user() or public.terceirizada_acessa_item(producao_item_id));

-- Histórico e anexos (só leitura)
drop policy if exists "terceirizada le historico dos proprios itens" on public.sistema_producao_historico;
create policy "terceirizada le historico dos proprios itens" on public.sistema_producao_historico
  for select to authenticated
  using (public.terceirizada_acessa_item(producao_item_id));

drop policy if exists "terceirizada le anexos dos proprios itens" on public.sistema_producao_anexos;
create policy "terceirizada le anexos dos proprios itens" on public.sistema_producao_anexos
  for select to authenticated
  using (public.terceirizada_acessa_item(producao_item_id));

notify pgrst, 'reload schema';
