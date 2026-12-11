/** Menu de categorias do site (cabeçalho) e nomes das categorias por slug. */
export const menuSections = [
  {
    title: "Copos, Garrafas e Canecas",
    items: [
      { name: "Copos", slug: "copos" },
      { name: "Garrafas Térmicas / Squeezes", slug: "garrafas-termicas" },
      { name: "Garrafas de Inox / Alumínio", slug: "garrafas-inox-aluminio" },
      { name: "Canecas", slug: "canecas" },
    ],
  },
  {
    title: "Mochilas, Bolsas Térmicas e Malas",
    items: [
      { name: "Mochilas e Sacochilas", slug: "mochilas-e-sacochilas" },
      { name: "Bolsas Térmicas", slug: "bolsas" },
      { name: "Malas de Viagem", slug: "malas" },
    ],
  },
  {
    title: "Necessaires, Porta Joias e Kit Manicure",
    items: [
      { name: "Necessaires", slug: "necessaires" },
      { name: "Porta Joias", slug: "porta-joias" },
      { name: "Kit Manicure", slug: "kit-manicure" },
    ],
  },
  {
    title: "Cadernetas, Agendas, Blocos e Canetas",
    items: [
      { name: "Cadernetas", slug: "cadernetas" },
      { name: "Agendas", slug: "agendas" },
      { name: "Blocos de Anotações", slug: "blocos" },
      { name: "Canetas", slug: "canetas" },
    ],
  },
  {
    title: "Chaveiros, Mouse Pad e Kit Executivo",
    items: [
      { name: "Chaveiros", slug: "chaveiros" },
      { name: "Mouse Pad", slug: "mouse-pads" },
      { name: "Kit Executivo", slug: "kit-executivo" },
    ],
  },
  {
    title: "Caixas de Som, Fones e Power Bank",
    items: [
      { name: "Caixas de Som", slug: "caixas-de-som" },
      { name: "Fones de Ouvido", slug: "fones" },
      { name: "Power Banks", slug: "power-banks" },
    ],
  },
  {
    title: "Sacola de Algodão e TNT",
    items: [
      { name: "Sacolas de Algodão e TNT", slug: "sacolas" },
    ],
  },
  {
    title: "Kit Churrasco e Kit Vinho",
    items: [
      { name: "Kit Churrasco", slug: "kit-churrasco" },
      { name: "Kit Vinho", slug: "kit-vinho" },
    ],
  },
  {
    title: "Marmitas e Tábuas de Madeira",
    items: [
      { name: "Marmitas", slug: "marmitas" },
      { name: "Tábuas e Petisqueiras", slug: "tabuas-petisqueiras" },
    ],
  },
  {
    title: "Guarda-Chuvas",
    items: [
      { name: "Guarda-Chuvas", slug: "guarda-chuvas" },
    ],
  },
];

/** slug -> nome da categoria, para a página já abrir com o nome certo. */
export const ROTULO_CATEGORIA: Record<string, string> = Object.fromEntries(
  menuSections.flatMap((s) => s.items.map((i) => [i.slug, i.name] as const)),
);

/** "mochilas-e-sacochilas" -> "Mochilas e Sacochilas" (categoria fora do menu). */
export function rotuloDoSlug(slug: string): string {
  const conhecido = ROTULO_CATEGORIA[slug];
  if (conhecido) return conhecido;
  const pequenas = new Set(["e", "de", "da", "do", "das", "dos", "para", "com"]);
  return slug
    .split("-")
    .filter(Boolean)
    .map((p, i) => (i > 0 && pequenas.has(p.toLowerCase()) ? p.toLowerCase() : p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()))
    .join(" ");
}

/**
 * Última categoria aberta na aba: o "voltar para a categoria" da página do
 * produto leva para onde o cliente estava.
 */
const CHAVE_ULTIMA = "gw-ultima-categoria";
export function guardarUltimaCategoria(href: string, rotulo: string) {
  try { sessionStorage.setItem(CHAVE_ULTIMA, JSON.stringify({ href, rotulo })); } catch { /* modo privado */ }
}
export function ultimaCategoria(): { href: string; rotulo: string } | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(CHAVE_ULTIMA) || "null");
    return v && typeof v.href === "string" && v.href.startsWith("/categoria/") && typeof v.rotulo === "string" ? v : null;
  } catch { return null; }
}
