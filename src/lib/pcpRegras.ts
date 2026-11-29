/* Regras do PCP usadas por mais de uma tela (o Kanban do PCP e o
   assistente do sistema): etiquetas do fluxo de teste, etiqueta de pagamento
   da Expedição e tags de volume. Nomes fixos de propósito -- o código
   procura essas strings exatas pra decidir o que mostrar em cada etapa. */

export const TAG_TESTE_ENVIADO = "TESTE ENVIADO";
export const TAG_TESTE_REFEITO = "TESTE REFEITO";
export const TAG_TESTE_APROVADO = "TESTE APROVADO";
export const TAG_TESTE_RECUSADO = "TESTE RECUSADO";

/* Tags do fluxo de teste — todas se excluem mutuamente, nunca coexistem no
   mesmo card (uma etapa por vez). */
export const TAGS_FLUXO_TESTE = [TAG_TESTE_ENVIADO, TAG_TESTE_REFEITO, TAG_TESTE_APROVADO, TAG_TESTE_RECUSADO];

/** Colunas do Kanban em que o item espera o teste físico. */
export const COLUNAS_TESTE = ["teste_fisico", "teste_fisico_terceirizada"];

/* "assim que o card é arrastado p/ expedição já aparece a tag CONFERIR
   PAGAMENTO" — sai quando o vendedor responde "PEDIDO PAGO 100%?" no
   popup de despacho, trocando por PEDIDO 100% PAGO. */
export const TAG_CONFERIR_PAGAMENTO = "CONFERIR PAGAMENTO";
/* Etiqueta de pagamento da Expedição: a expedição bate o olho e sabe se pode
   despachar, sem abrir o pedido.
     Cartão (qualquer parcelamento) .......... PAGO 100% CARTÃO
     PIX Total ............................... PAGO 100% PIX
     PIX 50% + 50% ........................... COBRAR 50% FALTA  -> PAGO 100% PIX
     Boleto 30d (faturado) / Transferência ... PAGO 100% BOLETO / PAGO 100% TRANSFERÊNCIA
     A combinar / sem forma de pagamento ..... CONFERIR PAGAMENTO -> PAGO 100% */
export const TAG_PAGO_100_CARTAO = "PAGO 100% CARTÃO";
export const TAG_PAGO_100_PIX = "PAGO 100% PIX";
export const TAG_COBRAR_50_FALTA = "COBRAR 50% FALTA";

export const semAcento = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const isPagamentoCartao = (nome: string | null | undefined) => {
  if (!nome) return false;
  const n = semAcento(nome);
  return n.includes("cartao") || n.includes("credito");
};

export const isPagamentoPix = (nome: string | null | undefined) =>
  !!nome && semAcento(nome).includes("pix");

export const isPixMetade = (nome: string | null | undefined) =>
  isPagamentoPix(nome) && semAcento(nome ?? "").includes("50");

export const isBoletoOuTransferencia = (nome: string | null | undefined) => {
  const n = semAcento(nome ?? "");
  return n.includes("boleto") || n.includes("transfer");
};

/** Já contam como pagos: cartão e PIX total (conferidos na impressão da
    O.P.) e boleto/transferência (faturado). Só PIX 50% + 50% -- e pedido sem
    forma de pagamento definida ("A combinar") -- pedem confirmação. */
export const pagoAutomatico = (nome: string | null | undefined) =>
  isPagamentoCartao(nome) || (isPagamentoPix(nome) && !isPixMetade(nome)) || isBoletoOuTransferencia(nome);

/** Qual etiqueta de pagamento o pedido deve ter agora. */
export const tagPagamentoExpedicao = (nome: string | null | undefined, pagoIntegral: boolean | null | undefined): string => {
  if (isPagamentoCartao(nome)) return TAG_PAGO_100_CARTAO;
  if (isPagamentoPix(nome)) return isPixMetade(nome) && !pagoIntegral ? TAG_COBRAR_50_FALTA : TAG_PAGO_100_PIX;
  const n = semAcento(nome ?? "");
  if (n.includes("boleto")) return "PAGO 100% BOLETO";
  if (n.includes("transfer")) return "PAGO 100% TRANSFERÊNCIA";
  return pagoIntegral ? "PAGO 100%" : TAG_CONFERIR_PAGAMENTO;
};

export interface VolumeMedido { comprimento: number; altura: number; largura: number; peso: number }

/* "os volumes que a produção preencheu acaba se tornando cada volume
   uma tag. TAG1 2V 50x40x30 / 7KG TAG2 1V 30x54x84 / 4KG" — agrupa
   volumes com as MESMAS dimensões/peso numa tag só, contando quantos
   são iguais; dimensões diferentes viram tags separadas. */
export const agruparVolumesEmTags = (volumes: VolumeMedido[]): string[] => {
  const grupos = new Map<string, number>();
  for (const v of volumes) {
    const chave = `${v.comprimento}X${v.altura}X${v.largura} / ${v.peso}KG`;
    grupos.set(chave, (grupos.get(chave) ?? 0) + 1);
  }
  return [...grupos.entries()].map(([medidas, qtd]) => `${qtd}V ${medidas}`);
};
