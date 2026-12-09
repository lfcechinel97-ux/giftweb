import { supabase } from "@/integrations/supabase/client";

/** Conta uma visita à página do produto (uma por produto por sessão do
 *  navegador). Alimenta a ordem "Mais relevantes" das categorias: os mais
 *  acessados aparecem primeiro. Falha em silêncio -- nunca atrapalha a página. */
export function registrarAcessoProduto(codigoPrefixo: string | null | undefined) {
  const prefixo = (codigoPrefixo ?? "").trim();
  if (!prefixo) return;
  const chave = `acesso-produto:${prefixo}`;
  try {
    if (sessionStorage.getItem(chave)) return;
    sessionStorage.setItem(chave, "1");
  } catch {
    /* sem sessionStorage (modo privado): conta mesmo assim */
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  void (supabase.rpc as any)("registrar_acesso_produto", { p_codigo_prefixo: prefixo })
    .then(() => undefined, () => undefined);
}
