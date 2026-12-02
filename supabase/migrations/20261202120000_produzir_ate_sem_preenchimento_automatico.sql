-- =====================================================================
-- "Produzir até" nunca vem preenchido: o vendedor escolhe a data.
--
-- O gatilho sistema_calc_datas_producao (20260806054125) preenchia
-- data_despachar_ate / data_produzir_ate na criação (created_at + prazo,
-- 15 dias) e recalculava quando o prazo mudava. Com isso o pedido nascido
-- da aprovação do orçamento já abria com uma data que ninguém escolheu.
--
-- Agora o gatilho não inventa data nenhuma: grava só o que o vendedor
-- informar (o formulário do pedido exige o campo para salvar). Pedidos
-- existentes não mudam.
-- =====================================================================

create or replace function public.sistema_calc_datas_producao()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
begin
  return new;
end;
$function$;
