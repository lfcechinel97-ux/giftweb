/**
 * Simulador público "Personalize com sua logo": material do produto e
 * técnicas de gravação que a Gift Web faz. O material não existe como
 * coluna em products_cache -- é deduzido do nome/descrição/categoria e o
 * cliente pode trocar no popup.
 */

export type Material = "tecido" | "metal" | "madeira" | "couro" | "vidro" | "plastico" | "ceramica" | "papel" | "outros";
export type TecnicaPublica = "laser" | "dtf_uv" | "dtf_textil";

export const MATERIAIS: { id: Material; nome: string }[] = [
  { id: "tecido", nome: "Tecido" },
  { id: "metal", nome: "Metal" },
  { id: "madeira", nome: "Madeira / bambu" },
  { id: "couro", nome: "Couro" },
  { id: "vidro", nome: "Vidro" },
  { id: "plastico", nome: "Plástico" },
  { id: "ceramica", nome: "Cerâmica" },
  { id: "papel", nome: "Papel / cortiça" },
  { id: "outros", nome: "Outros" },
];

export const TECNICAS_PUBLICAS: Record<TecnicaPublica, { nome: string; descricao: string; detalhe: string }> = {
  laser: { nome: "Gravação a laser", descricao: "Grava direto no material, sem tinta.", detalhe: "uma cor · não sai" },
  dtf_uv: { nome: "DTF UV", descricao: "Impressão colorida em superfície rígida.", detalhe: "cores da logo · leve relevo" },
  dtf_textil: { nome: "DTF têxtil", descricao: "Impressão colorida prensada no tecido.", detalhe: "cores da logo · tecido" },
};

/** Técnicas possíveis por material; a primeira é a pré-selecionada. */
export const TECNICAS_POR_MATERIAL: Record<Material, TecnicaPublica[]> = {
  tecido: ["dtf_textil"],
  metal: ["laser", "dtf_uv"],
  madeira: ["laser", "dtf_uv"],
  couro: ["laser", "dtf_uv"],
  vidro: ["laser", "dtf_uv"],
  plastico: ["dtf_uv", "laser"],
  ceramica: ["dtf_uv"],
  papel: ["laser", "dtf_uv"],
  outros: ["dtf_uv", "laser", "dtf_textil"],
};

const PALAVRAS: Record<Exclude<Material, "outros">, string[]> = {
  tecido: ["algodao", "poliester", "nylon", "oxford", "tecido", "camiseta", "camisa", "bone", "mochila", "sacola", "ecobag", "necessaire", "bolsa", "avental", "toalha", "tnt", "lona", "jeans", "feltro", "microfibra", "brim", "malha", "pochete", "estojo de tecido"],
  metal: ["inox", "aco", "aluminio", "metal", "metalic", "latao", "zamac"],
  madeira: ["madeira", "bambu", "mdf", "pinus", "eucalipto"],
  couro: ["couro"],
  vidro: ["vidro", "cristal"],
  plastico: ["plastico", "abs", "polipropileno", "acrilico", "pet", "silicone", "policarbonato", "tritan"],
  ceramica: ["ceramica", "porcelana"],
  papel: ["papel", "kraft", "cortica", "papelao"],
};

const ORDEM: Exclude<Material, "outros">[] = ["tecido", "metal", "madeira", "couro", "vidro", "ceramica", "plastico", "papel"];

function normalizar(t: string | null | undefined) {
  return ` ${(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
}

function contar(texto: string, palavras: string[]) {
  // Palavra inteira (ou começo de palavra para "metalic" -> "metalico/metalica").
  return palavras.reduce((n, p) => n + (texto.split(` ${p}`).length - 1), 0);
}

/** Material mais provável: o nome pesa mais que a descrição. */
export function detectarMaterial(p: { nome?: string | null; descricao?: string | null; categoria?: string | null }): Material {
  const nome = normalizar(`${p.nome ?? ""} ${p.categoria ?? ""}`);
  const desc = normalizar(p.descricao);
  let melhor: Material = "outros";
  let melhorPontos = 0;
  for (const m of ORDEM) {
    const pontos = contar(nome, PALAVRAS[m]) * 3 + contar(desc, PALAVRAS[m]);
    if (pontos > melhorPontos) { melhor = m; melhorPontos = pontos; }
  }
  return melhor;
}
