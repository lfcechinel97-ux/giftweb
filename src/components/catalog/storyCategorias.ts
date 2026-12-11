/** Ordem e imagens dos stories de categoria do /catalogo. */

/** Story virtual "Os Mais Vendidos" (Top 10 do /catalogo-clientes), sempre o primeiro. */
export const MAIS_VENDIDOS_SLUG = "mais-vendidos";

/**
 * Ordem dos stories: primeiro o foco comercial, depois o restante na ordem do
 * menu do site. Categoria nova que não estiver aqui vai para o fim, pela
 * posição cadastrada.
 */
const ORDEM = [
  // foco
  "garrafas-termicas", "copos", "mochilas-e-sacochilas", "bolsas", "kit-churrasco",
  "guarda-chuvas", "canecas", "cadernetas", "canetas",
  // restante (ordem do menu do site)
  "garrafas-inox-aluminio", "kit-vinho", "malas", "necessaires", "porta-joias", "kit-manicure",
  "agendas", "blocos", "chaveiros", "mouse-pads", "kit-executivo", "caixas-de-som", "fones",
  "power-banks", "sacolas", "marmitas", "tabuas-petisqueiras",
];

/** Fotos recortadas (fundo transparente) do /catalogo-clientes, que saem do círculo. */
export const RECORTE: Record<string, string> = {
  "garrafas-termicas": "grupo-garrafas",
  copos: "grupo-copos-e-canecas",
  "mochilas-e-sacochilas": "grupo-mochilas",
  bolsas: "grupo-bolsas-termicas",
  "kit-churrasco": "grupo-kit-vinho-e-churrasco",
  "guarda-chuvas": "grupo-guarda-chuvas",
  cadernetas: "grupo-cadernetas",
  canetas: "grupo-canetas",
  malas: "grupo-malas-de-viagem",
  necessaires: "grupo-necessaires-e-porta-joias",
  chaveiros: "grupo-chaveiros",
  "mouse-pads": "grupo-mouse-pad",
  "kit-executivo": "grupo-kit-executivo",
  "caixas-de-som": "grupo-som-e-power-bank",
  sacolas: "grupo-sacolas",
  marmitas: "grupo-marmitas",
  "tabuas-petisqueiras": "grupo-tabuas",
};

export interface CategoriaStory { slug: string; label: string; category_position: number | null; image_url: string | null }

export function ordenarStories<T extends { slug: string; category_position: number | null }>(cats: T[]): T[] {
  const pos = (c: T) => {
    const i = ORDEM.indexOf(c.slug);
    return i >= 0 ? i : ORDEM.length + (c.category_position ?? 999);
  };
  return [...cats].sort((a, b) => pos(a) - pos(b));
}
