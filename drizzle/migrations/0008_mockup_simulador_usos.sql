-- =====================================================================
-- GIFT WEB - /mockup2: registra cada mockup baixado no simulador de logo.
-- Usado para mostrar os produtos feitos recentemente e, na busca, os
-- produtos com mais mockups primeiro.
-- =====================================================================
create table if not exists public.mockup_simulador_usos (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  user_id uuid not null default auth.uid(),
  produto_id uuid,
  produto_codigo text not null,
  codigo_prefixo text not null,
  produto_nome text
);

grant select, insert on public.mockup_simulador_usos to authenticated;
grant all on public.mockup_simulador_usos to service_role;

create index if not exists idx_mockup_simulador_usos_criado on public.mockup_simulador_usos (criado_em desc);
create index if not exists idx_mockup_simulador_usos_prefixo on public.mockup_simulador_usos (codigo_prefixo);

alter table public.mockup_simulador_usos enable row level security;

drop policy if exists "equipe registra uso do simulador" on public.mockup_simulador_usos;
create policy "equipe registra uso do simulador" on public.mockup_simulador_usos
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_admin_user());

drop policy if exists "equipe le usos do simulador" on public.mockup_simulador_usos;
create policy "equipe le usos do simulador" on public.mockup_simulador_usos
  for select to authenticated
  using (public.is_admin_user());

-- Ranking para a tela: últimos feitos (sem repetir produto) e contagem por
-- produto nos últimos 12 meses.
create or replace function public.mockup_simulador_ranking()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select case when not public.is_admin_user() then '{}'::json else json_build_object(
    'recentes', coalesce((
      select json_agg(codigo_prefixo order by ultimo desc)
        from (
          select codigo_prefixo, max(criado_em) as ultimo
            from mockup_simulador_usos
           group by codigo_prefixo
           order by max(criado_em) desc
           limit 9
        ) r
    ), '[]'::json),
    'contagem', coalesce((
      select json_object_agg(codigo_prefixo, n)
        from (
          select codigo_prefixo, count(*)::int as n
            from mockup_simulador_usos
           where criado_em >= now() - interval '365 days'
           group by codigo_prefixo
        ) c
    ), '{}'::json)
  ) end;
$$;

revoke execute on function public.mockup_simulador_ranking() from public, anon;
grant execute on function public.mockup_simulador_ranking() to authenticated;

notify pgrst, 'reload schema';