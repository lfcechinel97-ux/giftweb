# Regras técnicas

- `set_variantes_por_prefixo` NÃO usa `session_replication_role` — o papel do banco não tem permissão para setar esse parâmetro (erro 42501 no Stage 4 do sync). O gatilho de estoque_total já tem guarda contra recursão.
- `sync-products`: CHUNK_SIZE = 25 (com concorrência 6) — com 150/100 o upsert do Stage 3c não termina dentro do wall-clock da edge function (~25 chunks/s vs ~3,5 chunks/s); sync completo leva ~160s.
- Não alterar código de `importar-pedido-calcme` (deploy com verify_jwt=true validado) nem excluir o secret CALCME_API_TOKEN (recusado pelo usuário).
- Papel `gerente` (migration 20261103120000): acessa tudo que o admin acessa, menos o financeiro (dashboard de lucro/despesas, fluxo de vendas, tabelas `sistema_*financeiro*`, despesas, recebimentos, custo_produto, calcme_vendas) e o cadastro de usuários/papéis. Em policy nova use `public.is_gestor(auth.uid())` para "admin ou gerente"; `has_role(auth.uid(), 'admin')` só para financeiro e usuários. No front: `isGestor` (admin ou gerente) x `isAdmin` (só admin).
- Keep the catalog maximum-price lookup in a shared React Query cache with matching freshness/retention and a partial index matching its eligibility predicates; this avoids repeated scans across component mounts without changing pricing.
- Keep the assistant model allowlist explicit and exclude retired or nonexistent gateway IDs; this prevents environment overrides from silently selecting an unverified model.
- Use the server-only Gateway SDK for assistant inference with zero automatic retries and the model's supported completion budget; this preserves action safety and response limits across providers.
