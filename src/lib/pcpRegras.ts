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

/* ── Galpão x terceirizada ─────────────────────────────────────────────── */

export type LocalProducao = "interna" | "terceirizada" | "fornecedor_para_terceirizada";
export const TERCEIRIZADA_TRIGGER: LocalProducao[] = ["terceirizada", "fornecedor_para_terceirizada"];

export const TAG_PROD_GALPAO = "PROD. GALPÃO";
export const TAG_TERCEIRIZADA_PREFIXO = "TERCEIRIZADA";
/* Produção Finalizada / Agrupamento: item terceirizado que terminou fica com
   esta tag até sair da coluna -- avisa que já pode buscar na terceirizada. */
export const TAG_COLETAR_TERCEIRIZADA = "COLETAR TERCEIRIZADA";
/* Pendências do Aguardando Teste Galpão (saem sozinhas quando o card
   sai dessa coluna). */
export const TAGS_PENDENCIA_TESTE = ["AGUARDANDO VETORIZAÇÃO", "AGUARDANDO CARTELA"];

/** As duas colunas de produção. */
export const COLUNAS_PRODUZIR = ["em_producao", "em_producao_terceirizada"];

/** Galpão ou Terceirizada, pelo que já está gravado no item -- usada para
    reenviar o item pra coluna certa em passos automáticos (aprovar/recusar
    teste), não mais para filtrar o quadro (isso virou coluna separada). */
export const classificarProducao = (r: { local_producao?: string | null; tags?: string[] | null }): "galpao" | "terceirizada" =>
  r.local_producao === "terceirizada" || (r.tags ?? []).some(t => t.toUpperCase().startsWith(TAG_TERCEIRIZADA_PREFIXO))
    ? "terceirizada"
    : "galpao";

/** Item produzido fora (terceirizada), pelo local, pela coluna ou pela tag. */
export const ehTerceirizado = (r: { local_producao?: string | null; tags?: string[] | null }, coluna: string) =>
  TERCEIRIZADA_TRIGGER.includes(r.local_producao as LocalProducao)
  || coluna === "em_producao_terceirizada"
  || (r.tags ?? []).some(t => t.toUpperCase().startsWith(TAG_TERCEIRIZADA_PREFIXO));

/** Tags automáticas ao mudar de coluna (mesma regra do arrasto no PCP):
    - saiu do Aguardando Teste Galpão: tira AGUARDANDO VETORIZAÇÃO / CARTELA;
    - entrou em Produção Finalizada sendo terceirizado: põe COLETAR TERCEIRIZADA;
    - saiu de lá: tira (na Expedição todas as tags já são trocadas). */
export const tagsAoMudarColuna = (
  tags: string[], origem: string, destino: string, terceirizado: boolean,
): string[] => {
  let t = tags;
  if (origem === "teste_fisico" && destino !== "teste_fisico") t = t.filter(x => !TAGS_PENDENCIA_TESTE.includes(x));
  if (destino === "producao_finalizada") {
    if (terceirizado && !t.includes(TAG_COLETAR_TERCEIRIZADA)) t = [...t, TAG_COLETAR_TERCEIRIZADA];
  } else if (destino !== "aguardando_coleta") {
    t = t.filter(x => x !== TAG_COLETAR_TERCEIRIZADA);
  }
  return t;
};
