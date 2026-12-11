/**
 * Simulador "Personalizar com a minha logo": material do produto e técnicas
 * de gravação que a Gift Web faz. A XBZ não manda material -- ele vem da
 * categoria do produto (a classificação que o sync monta) e, quando a
 * categoria não decide (canetas, copos...), do nome/descrição. O material
 * não aparece pro cliente: só decide a técnica indicada e o tom do laser.
 */

export type Material = "metal" | "plastico" | "tecido" | "madeira" | "outros";
export type TecnicaPublica = "laser" | "dtf" | "silk";

/** As três técnicas aparecem pra todo produto; o que não der pra fazer o time avisa. */
export const TECNICAS: TecnicaPublica[] = ["laser", "dtf", "silk"];

export const TECNICAS_PUBLICAS: Record<TecnicaPublica, { nome: string; descricao: string; detalhe: string }> = {
  laser: { nome: "Gravação a laser", descricao: "Grava direto no material, sem tinta.", detalhe: "uma cor · não sai" },
  dtf: { nome: "DTF", descricao: "Impressão colorida, com todas as cores da logo.", detalhe: "cores da logo · opção de verniz" },
  silk: { nome: "Serigrafia (silk)", descricao: "Tinta aplicada por tela, cor chapada.", detalhe: "1 a 4 cores · traço firme" },
};

/** Técnica pré-selecionada: laser em metal e madeira, DTF no resto. */
export function tecnicaIndicada(m: Material): TecnicaPublica {
  return m === "metal" || m === "madeira" ? "laser" : "dtf";
}

/** Categoria do site (products_cache.categoria/categoria_manual) -> material.
 * Categorias que misturam materiais (canetas, copos, canecas, chaveiros,
 * marmitas...) ficam de fora e caem na leitura do nome. */
const MATERIAL_DA_CATEGORIA: Record<string, Material> = {
  "garrafas-inox-aluminio": "metal",
  "garrafas-termicas": "metal",
  "kit-churrasco": "metal",
  "kit-vinho": "metal",
  "kit-manicure": "metal",
  "bolsas": "tecido",
  "mochilas-e-sacochilas": "tecido",
  "sacolas": "tecido",
  "necessaires": "tecido",
  "toalhas": "tecido",
  "guarda-chuvas": "tecido",
  "malas": "tecido",
  "kit-viagem": "tecido",
  "tabuas-petisqueiras": "madeira",
  "caixas-organizadoras": "plastico",
  "power-banks": "plastico",
  "caixas-de-som": "plastico",
  "fones": "plastico",
  "pen-drives": "plastico",
};

const PALAVRAS: Record<Exclude<Material, "outros">, string[]> = {
  tecido: ["algodao", "poliester", "nylon", "oxford", "tecido", "camiseta", "camisa", "bone", "mochila", "sacola", "ecobag", "necessaire", "bolsa", "avental", "toalha", "tnt", "lona", "jeans", "feltro", "microfibra", "brim", "malha", "pochete"],
  metal: ["inox", "aco", "aluminio", "metal", "metalic", "latao", "zamac"],
  madeira: ["madeira", "bambu", "mdf", "pinus", "eucalipto"],
  plastico: ["plastico", "abs", "polipropileno", "acrilico", "pet", "silicone", "policarbonato", "tritan"],
};

const ORDEM: Exclude<Material, "outros">[] = ["tecido", "metal", "madeira", "plastico"];

function normalizar(t: string | null | undefined) {
  return ` ${(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
}

function contar(texto: string, palavras: string[]) {
  // Começo de palavra ("metalic" pega "metalico/metalica").
  return palavras.reduce((n, p) => n + (texto.split(` ${p}`).length - 1), 0);
}

/** Material mais provável: categoria primeiro; senão o nome pesa mais que a descrição. */
export function detectarMaterial(p: { nome?: string | null; descricao?: string | null; categoria?: string | null }): Material {
  const daCategoria = p.categoria ? MATERIAL_DA_CATEGORIA[p.categoria] : undefined;
  if (daCategoria) return daCategoria;
  const nome = normalizar(p.nome);
  const desc = normalizar(p.descricao);
  let melhor: Material = "outros";
  let melhorPontos = 0;
  for (const m of ORDEM) {
    const pontos = contar(nome, PALAVRAS[m]) * 3 + contar(desc, PALAVRAS[m]);
    if (pontos > melhorPontos) { melhor = m; melhorPontos = pontos; }
  }
  return melhor;
}
