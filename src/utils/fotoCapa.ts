import { semAcento } from "@/utils/semAcento";

interface OpcaoCor { cor?: string | null; image?: string | null; estoque?: number | null }

/** Preto puro primeiro ("Preto", "Preta", "Black"); depois cores que contêm preto ("Azul/Preto"). */
function notaPreto(cor: string | null | undefined): number {
  const c = semAcento(cor).trim();
  if (!c) return 0;
  if (/^(preto|preta|black|pto|pre)$/.test(c)) return 2;
  if (/\b(preto|preta|black)\b/.test(c)) return 1;
  return 0;
}

const valida = (u: string | null | undefined): u is string =>
  !!u && u.trim() !== "" && u !== "null" && !u.includes("placehold.co");

/**
 * Foto de capa dos cards: a da cor preta, para o site ficar com um padrão.
 * Sem preto (ou sem estoque no preto), a principal com estoque; sem nada
 * com estoque, a principal do produto.
 * `alternativa` é a foto de outra cor (para o hover), ou a 2ª foto do produto.
 */
export function fotosDoCard(
  principal: OpcaoCor,
  variantes: OpcaoCor[] | null | undefined,
  extras?: (string | null | undefined)[] | null,
): { capa: string | null; alternativa: string | null; corCapa: string | null } {
  const opcoes = [principal, ...(variantes ?? [])].filter((o) => valida(o.image));
  const comEstoque = opcoes.filter((o) => (o.estoque ?? 0) > 0);
  const base = comEstoque.length ? comEstoque : opcoes;
  let capa: OpcaoCor | undefined;
  let melhor = 0;
  for (const o of base) {
    const n = notaPreto(o.cor);
    if (n > melhor) { melhor = n; capa = o; }
  }
  if (!capa) capa = (principal.estoque ?? 0) > 0 && valida(principal.image) ? principal : base[0];
  const capaUrl = capa?.image ?? (valida(principal.image) ? principal.image : null);

  const outraCor = base.find((o) => o.image !== capaUrl && semAcento(o.cor) !== semAcento(capa?.cor));
  const outraFoto = (extras ?? []).find((u) => valida(u) && u !== capaUrl);
  return {
    capa: capaUrl ?? null,
    alternativa: outraCor?.image ?? outraFoto ?? null,
    corCapa: capa?.cor ?? null,
  };
}
