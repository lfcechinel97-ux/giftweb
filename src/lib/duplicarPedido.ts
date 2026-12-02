import { supabase } from "@/integrations/supabase/client";

/** Itens copiados ganham id novo (a produção/PCP liga pelo id do item) e
 *  os cancelados ficam de fora. */
const copiarItens = (itens: unknown): Record<string, unknown>[] =>
  (Array.isArray(itens) ? itens : [])
    .filter((i: Record<string, unknown>) => !i?.cancelado)
    .map((i: Record<string, unknown>) => ({ ...i, id: crypto.randomUUID() }));

const somaItens = (itens: Record<string, unknown>[]) =>
  itens.reduce((s, i) => s + (Number(i.quantidade) || 0) * (Number(i.precoUnitario) || 0), 0);

/** Cria um pedido novo igual ao original (cliente, contato, itens, frete,
 *  pagamento, observações e anexos) e devolve o id. Fica de fora o que é da
 *  vida do pedido original: número, status/etapa, vínculo com orçamento,
 *  pagamento recebido, volumes, Calcme e o "Produzir até" (o vendedor
 *  escolhe de novo). */
export async function duplicarPedido(pedidoId: string, vendedorId?: string | null): Promise<string> {
  const { data: orig, error } = await supabase
    .from("sistema_pedidos").select("*").eq("id", pedidoId).single();
  if (error || !orig) throw error ?? new Error("Pedido não encontrado");

  const { data: numero, error: errNum } = await supabase.rpc("sistema_next_pedido_numero");
  if (errNum) throw errNum;

  const itens = copiarItens(orig.itens);
  const subtotal = somaItens(itens);
  const freteValor = Number(orig.frete_valor) || 0;

  const { data, error: errIns } = await supabase
    .from("sistema_pedidos")
    .insert({
      numero: numero as unknown as string,
      status: "organizando_anotacoes",
      cliente_id: orig.cliente_id,
      cliente_snapshot: orig.cliente_snapshot,
      contato_nome: orig.contato_nome,
      contato_telefone: orig.contato_telefone,
      contato_email: orig.contato_email,
      vendedor_id: vendedorId ?? orig.vendedor_id,
      itens: itens as never,
      subtotal,
      frete_tipo: orig.frete_tipo,
      frete_valor: freteValor,
      total: subtotal + freteValor,
      transportadora_id: orig.transportadora_id,
      prazo_entrega: orig.prazo_entrega,
      pagamento_id: orig.pagamento_id,
      observacoes: orig.observacoes,
      prazo_producao_dias: orig.prazo_producao_dias,
      anexos: orig.anexos ?? [],
    })
    .select("id")
    .single();
  if (errIns) throw errIns;
  return data.id;
}

export { copiarItens };
