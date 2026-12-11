/**
 * Nome do produto para exibição no site e no catálogo: em vez de tudo em
 * maiúsculas (como vem da XBZ), a primeira letra de cada palavra maiúscula.
 *
 * - Siglas continuam em maiúsculas (USB, LED, TNT, PU, A5...).
 * - Medidas ficam como se escreve: 500ml, 20L, 1,2L, 10.000mAh, 28x22.
 * - Ligações curtas (de, com, para, e...) ficam em minúsculas no meio do nome.
 *
 * O nome gravado no banco não muda; só a exibição.
 */

const SIGLAS = new Set([
  "USB", "LED", "TNT", "PU", "PVC", "BIC", "TWS", "UV", "ABS", "EVA", "MDF", "RFID", "PET", "PP", "LCD",
  "NFC", "HD", "SD", "TV", "RGB", "DTF", "PS", "PE", "AA", "AAA", "XBZ", "GPS", "ID", "PDF", "SP", "SC", "RJ", "MG",
]);

const LIGACOES = new Set([
  "de", "da", "do", "das", "dos", "e", "em", "com", "sem", "para", "p/", "c/", "s/", "no", "na", "nos", "nas",
  "ou", "por", "a", "o", "as", "os", "ao", "à", "x",
]);

const minusc = (s: string) => s.toLocaleLowerCase("pt-BR");
const maiusc = (s: string) => s.toLocaleUpperCase("pt-BR");
const capitalizar = (s: string) => (s ? maiusc(s[0]) + minusc(s.slice(1)) : s);

/** Medida: número + unidade (500ML -> 500ml, 20L -> 20L, 10.000MAH -> 10.000mAh, 28X22 -> 28x22). */
function medida(p: string): string | null {
  const m = /^(\d[\d.,]*)([a-zçA-ZÇ]+)$/.exec(p);
  if (m) {
    const [, n, u] = m;
    const un = minusc(u);
    if (un === "l") return `${n}L`;
    if (un === "mah") return `${n}mAh`;
    if (un === "gb" || un === "mb" || un === "tb") return `${n}${maiusc(u)}`;
    if (un === "w" || un === "v") return `${n}${maiusc(u)}`;
    return `${n}${un}`;
  }
  if (/^\d[\d.,]*x\d[\d.,]*(x\d[\d.,]*)?([a-z]+)?$/i.test(p)) return minusc(p);
  return null;
}

function parte(p: string, primeira: boolean): string {
  if (!p) return p;
  const m = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}/]*)$/u.exec(p);
  const [, antes, miolo, depois] = m ?? ["", "", p, ""];
  if (!miolo) return p;
  let r: string;
  const sup = maiusc(miolo);
  if (SIGLAS.has(sup)) r = sup;
  else if (/^\d/.test(miolo)) r = medida(miolo) ?? miolo;
  // Letra + número (A5, G2): é código/sigla.
  else if (/^\p{L}+\d[\p{L}\d]*$/u.test(miolo) && miolo.length <= 4) r = sup;
  else if (!primeira && LIGACOES.has(minusc(miolo))) r = minusc(miolo);
  else r = capitalizar(miolo);
  return antes + r + depois;
}

export function nomeProduto(nome: string | null | undefined): string {
  if (!nome) return "";
  return nome
    .trim()
    .split(/\s+/)
    .map((palavra, i) => palavra.split("-").map((p, j) => parte(p, i === 0 && j === 0)).join("-"))
    .join(" ");
}
