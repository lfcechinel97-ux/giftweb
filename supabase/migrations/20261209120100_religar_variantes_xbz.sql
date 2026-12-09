-- =====================================================================
-- GIFT WEB - Parte 2: religa agora as variações da XBZ aos produtos pai e
-- recalcula o estoque somado (rodar DEPOIS da parte 1, 20261209120000).
-- =====================================================================
select public.set_variantes_por_prefixo();

-- Conferência: o 01320 deve mostrar o estoque somado das cores.
select codigo_amigavel, estoque, estoque_total, variantes_count
  from public.products_cache
 where codigo_prefixo = '01320'
 order by is_variante, codigo_amigavel;
