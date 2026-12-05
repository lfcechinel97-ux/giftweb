/** Nomes da personalização (gravação de nome por peça) de um item do
 *  pedido. Ficam em `nomes` dentro do jsonb do item, separados da
 *  observação: colados de planilha/WhatsApp, um por linha. */

/** Tira marcadores do começo da linha: "1.", "1)", "01 -", "-", "•", "*", "☐". */
const semMarcador = (s: string) =>
  s.replace(/^\s*(?:\d{1,4}\s*[.)\-–:]\s*|[-–•*·☐□✓✔]\s*)/, "").trim();

/** Separa um texto colado em nomes. Quebra de linha, tab e ";" sempre
 *  separam; vírgula só quando o texto veio numa linha só (senão "Silva, João"
 *  viraria dois). Linhas vazias saem. */
export function separarNomes(texto: string): string[] {
  const t = (texto ?? "").replace(/\r\n?/g, "\n");
  const temQuebra = /[\n\t;]/.test(t);
  const partes = temQuebra ? t.split(/[\n\t;]+/) : t.split(",");
  return partes.map(semMarcador).filter(Boolean);
}

export const nomesDoItem = (item: { nomes?: unknown } | null | undefined): string[] =>
  Array.isArray(item?.nomes) ? (item!.nomes as unknown[]).map(String).filter(Boolean) : [];

/** Texto pra colar no programa de gravação: um nome por linha. */
export const nomesComoTexto = (nomes: string[]) => nomes.join("\n");
