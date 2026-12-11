# Roadmap — segurança + deploy (21/09)

## PR #78 — 11/12/2026
- [x] Publicação do front-end atual do `main` solicitada; endereço principal respondeu HTTP 200.
- [x] Conferir as migrations 20261211130000, 20261211140000, 20261211150000 e 20261211160000: já aplicadas.
- [ ] Aplicar 20261212120000_limpar_amostras_72h.sql sem alterar o conteúdo: bloqueado porque a ferramenta não pode ler o segredo do cofre; precisa ser executada no SQL Editor.
- [ ] Garantir o bucket público `amostras-virtuais`: bloqueado por `public_buckets_blocked`; um administrador precisa liberar buckets públicos no workspace.
- [x] Publicar `limpar-amostras` com `verify_jwt = false`, sem alterar o código.
- [ ] Confirmar o agendamento `limpar-amostras-72h`: consulta vazia enquanto a migration estiver pendente.
- [x] Não alterar `importar-pedido-calcme`.

## PR #74 — 11/12/2026
- [x] Publicação do front-end atual do `main` solicitada.
- [x] Aplicar popularidade dos mais orçados.
- [x] Aplicar usos do simulador de mockup.
- [ ] Criar `amostras-virtuais` público: bloqueado pela política do workspace; regra de envio já aplicada.
- [x] Aplicar busca sem acento.
- [x] Conferir normalização, busca pública e agendamentos XBZ; bucket ausente enquanto a criação pública estiver bloqueada.
- [x] Não alterar `importar-pedido-calcme`.

## PRs 71, 72 e 73 — 11/12/2026
- [x] 1. Publicação do front-end atual solicitada.
- [x] 2. Publicar `sync-products` sem alterar código, Calcme ou secrets.
- [x] 3. Aplicar a agenda XBZ de 12h/16h e confirmar os cinco jobs.
- [x] 4. Disparar uma sincronização manual.
- [x] 5. Confirmar `success` no `sync_log` após a conclusão: 12.027 produtos, 11/12/2026 04:27:41 UTC, sem erro.
- [x] 6. Confirmar data da atualização e totais de estoque dos produtos ativos: 04:27:05 UTC, 3.164 com estoque de 3.707 ativos não variantes.

- [x] Deploy `sistema-criar-usuario` — 401 sem token confirmado
- [x] C2: policies `auth_all_*` substituídas por `is_admin_user()` (7 tabelas)
- [x] A1: `security_invoker = on` nas 3 views
- [x] M1: default privileges do anon revogados (tabelas e funções novas)
- [x] M2: EXECUTE de anon/public revogado nas funções internas + checagem em `sistema_contar_pedidos_por_coluna`
- [x] M3: policy duplicada de `products_cache` removida
- [x] Propostas escritas em `docs/seguranca-propostas.md` (bucket privado, A2, A3)

Aguardando decisão do usuário: aplicar bucket `financeiro-docs`, A2 (papéis) e A3 (senha de exclusão).

## PR #30 — publicação
- [x] Republicar `analisar-conversas-comercial` sem IA e verificar 401 sem sessão.
- [x] Manter `LOVABLE_API_KEY` intacto.
- [x] Revisar os quatro alertas de leitura pública, sem alterar permissões: dados de catálogo/preços, sem campos pessoais; leitura inclui produtos inativos.
- [ ] Publicar o site após a decisão do usuário sobre os acessos revisados.

## Otimizações após Mini — 25/11/2026

Aplicar uma etapa por vez, somente após apresentar seu diff/migration e obter aprovação. Não alterar o tamanho da instância.

- [x] Coletar linha de base de db_health, slow_queries e plano do preço máximo.
- [x] 1. Índice parcial de preço máximo + React Query com cache de 1h; 4 testes aprovados e remount real sem nova consulta.
- [ ] 2. Comparação inicial em 10 termos concluída: 9 coincidem; inox acrescenta 11 IDs. Aguardar decisão sobre equivalência, depois apresentar diff para contagem estimada e debounce 400ms antes de trocar.
- [ ] 3. RPC de categorias com contagens agregadas e cache de 1h.
- [ ] 4. RPC única de chat/menções; polling 120s somente com aba visível, preservando permissões.
- [ ] 5. Projeção do board e joins agregados em vw_pcp, preservando demais consumidores e security_invoker.
- [ ] 6. Cron trello-lembretes a cada 15min (96 execuções/dia).
- [ ] 7. Investigar os rollbacks históricos nos logs, apenas leitura.
- [ ] 8. Mapear mídia/base64 no JSONB de orçamentos e propor Storage, sem migrar.
- [ ] Comparar db_health e slow_queries após as etapas aprovadas, distinguindo estatísticas cumulativas e consultas de diagnóstico.

## Assistente — 29/11/2026
- [x] Comparar disponibilidade, custos e adequação dos dois Gemini Flash-Lite no gateway; 2.5 tem aposentadoria em 20/10/2026.
- [x] Fixar 3.1 como principal, remover IDs inexistentes/aposentados e registrar o modelo que respondeu; prompt/ferramentas/autenticação/CORS preservados.
- [x] Publicar assistente; 401 sem login, 200 com sessão e buscar_produto pelo chat confirmados; 19 testes aprovados.
- [x] GPT-5 nano como único modelo, Gemini removido; função publicada, 401 sem login e buscar_produto + resposta em português pelo chat confirmados; log confirma openai/gpt-5-nano e 20 testes aprovados.
