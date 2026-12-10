import type { Material, TecnicaPublica } from "./materiais";

export type CorGravacao = { tipo: "original" } | { tipo: "solida"; hex: string };

export interface Acabamento {
  /** Logo já tingida/tratada, mesmo tamanho da logo original. */
  imagem: HTMLCanvasElement;
  opacidade: number;
  /** Modo de mescla com a foto do produto (deixa a textura aparecer). */
  mescla: GlobalCompositeOperation;
}

/**
 * Laser no metal: tira a tinta e mostra o inox. Referência (simulador de
 * concorrente que o cliente aprovou, medida): ~85% da arte branco puro e
 * uma faixa prata fria (~RGB 205/210/216) suave num canto -- liso, sem
 * riscos nem faixas. Em produto claro o inox aparece mais escuro que a pintura.
 * Pares [cor, posição 0-1] do gradiente.
 */
type Parada = [string, number];
const INOX_EM_ESCURO: Parada[] = [["#D3D8DF", 0], ["#F1F3F6", 0.22], ["#FFFFFF", 0.36], ["#DDE2E8", 0.52], ["#C9CFD7", 0.62], ["#F3F5F8", 0.8], ["#FFFFFF", 1]];
const INOX_EM_CLARO: Parada[] = [["#8E959C", 0], ["#A9AFB5", 0.45], ["#C2C7CC", 0.55], ["#979EA5", 1]];

function laser(material: Material, fundoClaro: boolean): { cores: string[] | Parada[]; opacidade: number; mescla: GlobalCompositeOperation; queimado: boolean } {
  switch (material) {
    case "madeira":
      return { cores: ["#4A2C17", "#5C3A1E"], opacidade: 0.85, mescla: "multiply", queimado: true };
    case "metal":
      return { cores: fundoClaro ? INOX_EM_CLARO : INOX_EM_ESCURO, opacidade: 1, mescla: "source-over", queimado: false };
    default:
      // Plástico/outros: o laser clareia (ou escurece em peça clara).
      return fundoClaro
        ? { cores: ["#6A6F74", "#808589"], opacidade: 0.8, mescla: "multiply", queimado: false }
        : { cores: ["#E4E6E8", "#CACDD0"], opacidade: 0.9, mescla: "source-over", queimado: false };
  }
}

/** Pinta tudo que é desenho da logo (pela transparência) com um gradiente. */
function tingir(ctx: CanvasRenderingContext2D, w: number, h: number, cores: string[] | Parada[]) {
  ctx.globalCompositeOperation = "source-in";
  if (cores.length === 1) {
    const c = cores[0];
    ctx.fillStyle = typeof c === "string" ? c : c[0];
  } else {
    const g = ctx.createLinearGradient(0, h, w, 0);
    cores.forEach((c, i) => {
      if (typeof c === "string") g.addColorStop(i / (cores.length - 1), c);
      else g.addColorStop(c[1], c[0]);
    });
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
}

/** Granulado fino (inox jateado/acetinado): o gravado não fica liso de adesivo. */
function acetinar(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  let semente = 7;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    semente = (semente * 16807) % 2147483647;
    const r = ((semente / 2147483647) - 0.5) * 8;
    d[i] = Math.max(0, Math.min(255, d[i] + r));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + r));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + r));
  }
  ctx.putImageData(img, 0, 0);
}

/** Verniz: faixa de brilho diagonal e um leve escurecimento embaixo (relevo). */
function envernizar(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.globalCompositeOperation = "source-atop";
  const brilho = ctx.createLinearGradient(0, 0, w * 0.6, h);
  brilho.addColorStop(0, "rgba(255,255,255,0.55)");
  brilho.addColorStop(0.35, "rgba(255,255,255,0.12)");
  brilho.addColorStop(0.5, "rgba(255,255,255,0)");
  brilho.addColorStop(1, "rgba(0,0,0,0.12)");
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
}

export interface OpcoesAcabamento {
  tecnica: TecnicaPublica;
  material: Material;
  cor: CorGravacao;
  fundoClaro: boolean;
  verniz?: boolean;
}

export function aplicarAcabamento(logo: HTMLImageElement | HTMLCanvasElement, o: OpcoesAcabamento): Acabamento {
  const w = logo instanceof HTMLImageElement ? logo.naturalWidth : logo.width;
  const h = logo instanceof HTMLImageElement ? logo.naturalHeight : logo.height;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;

  if (o.tecnica === "laser") {
    const l = laser(o.material, o.fundoClaro);
    // Borda levemente "queimada" (desfocada) na madeira; no metal só um
    // toque, pra parecer gravado e não um adesivo recortado.
    if (l.queimado) ctx.filter = `blur(${Math.max(0.6, w / 700).toFixed(2)}px)`;
    else if (o.material === "metal") ctx.filter = `blur(${Math.min(1.2, Math.max(0.3, w / 1000)).toFixed(2)}px)`;
    ctx.drawImage(logo, 0, 0);
    ctx.filter = "none";
    tingir(ctx, w, h, l.cores);
    if (o.material === "metal") acetinar(ctx, w, h);
    return { imagem: c, opacidade: l.opacidade, mescla: l.mescla };
  }

  ctx.drawImage(logo, 0, 0);
  if (o.cor.tipo === "solida") tingir(ctx, w, h, [o.cor.hex]);
  if (o.tecnica === "dtf_uv" && o.verniz) envernizar(ctx, w, h);
  if (o.tecnica === "dtf_textil") return { imagem: c, opacidade: 0.92, mescla: "source-over" };
  if (o.tecnica === "silk") return { imagem: c, opacidade: 0.96, mescla: "source-over" };
  return { imagem: c, opacidade: 0.98, mescla: "source-over" };
}

/** Luminância média (0-255) de um retângulo da foto, ignorando fundo branco
 * puro em volta do produto. Sem CORS a leitura falha -> assume escuro. */
/**
 * Reduz a imagem até `largura` px em etapas de metade, com suavização alta.
 * Reduzir 1000px -> 100px de uma vez (como o canvas faz) "serrilha" e some
 * com traço fino e letra pequena da logo.
 */
export function reduzirComQualidade(src: HTMLImageElement | HTMLCanvasElement, largura: number): HTMLCanvasElement {
  const w0 = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const h0 = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  let atual: HTMLImageElement | HTMLCanvasElement = src;
  let w = w0;
  let h = h0;
  const alvo = Math.max(1, Math.round(Math.min(largura, w0)));
  const passo = (nw: number, nh: number) => {
    const c = document.createElement("canvas");
    c.width = nw;
    c.height = nh;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(atual, 0, 0, nw, nh);
    atual = c;
    w = nw;
    h = nh;
  };
  while (w / 2 >= alvo) passo(Math.round(w / 2), Math.round(h / 2));
  if (w !== alvo || !(atual instanceof HTMLCanvasElement)) passo(alvo, Math.max(1, Math.round((h0 * alvo) / w0)));
  return atual as HTMLCanvasElement;
}

export function luminanciaRegiao(img: CanvasImageSource, x: number, y: number, w: number, h: number): number {
  try {
    const c = document.createElement("canvas");
    const amostra = 48;
    c.width = amostra;
    c.height = amostra;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, x, y, Math.max(1, w), Math.max(1, h), 0, 0, amostra, amostra);
    const p = ctx.getImageData(0, 0, amostra, amostra).data;
    let soma = 0;
    let n = 0;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 128) continue;
      const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      if (lum > 250) continue;
      soma += lum;
      n++;
    }
    return n ? soma / n : 255;
  } catch {
    return 60;
  }
}

/** Lê o arquivo enviado e devolve PNG (dataURL) com no máx. `max` px no lado
 * maior -- SVG sem tamanho vira bitmap e foto enorme não trava o canvas. */
export async function lerLogo(file: File, max = 1400): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await carregarImagem(url, false);
    let w = img.naturalWidth || 1000;
    let h = img.naturalHeight || 1000;
    const escala = Math.min(1, max / Math.max(w, h));
    if (file.type === "image/svg+xml" && Math.max(w, h) < max) {
      const s = max / Math.max(w, h);
      w *= s;
      h *= s;
    } else {
      w *= escala;
      h *= escala;
    }
    const c = document.createElement("canvas");
    c.width = Math.round(w);
    c.height = Math.round(h);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function carregarImagem(src: string, cors = true): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não foi possível carregar a imagem."));
    img.src = src;
  });
}

/** Cenário fixo do simulador (loja com mesa); o produto vai em cima da mesa. */
export const CENARIO_URL = "/simulador/cenario-loja.webp";

/** Produto (já sem fundo) em pé sobre a mesa do cenário, com sombra de contato. */
/** Ponto da mesa onde o produto se apoia (em % da cena); o tamanho do produto cresce/encolhe a partir dele. */
export const BASE_PRODUTO = { xPct: 50, yPct: 86 };

export function montarCena(
  cenario: HTMLImageElement,
  produto: HTMLCanvasElement | HTMLImageElement,
  tamanho = 1,
): { cena: HTMLCanvasElement; produto: { xPct: number; yPct: number; wPct: number; hPct: number } } {
  const W = cenario.naturalWidth;
  const H = cenario.naturalHeight;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(cenario, 0, 0, W, H);
  const pw = produto instanceof HTMLImageElement ? produto.naturalWidth : produto.width;
  const ph = produto instanceof HTMLImageElement ? produto.naturalHeight : produto.height;
  // Altura até 60% da cena, largura até 62% (x tamanho escolhido); base apoiada na mesa.
  const escala = Math.min((H * 0.6) / ph, (W * 0.62) / pw) * tamanho;
  const w = pw * escala;
  const h = ph * escala;
  const base = (H * BASE_PRODUTO.yPct) / 100;
  const x = (W - w) / 2;
  const sombra = ctx.createRadialGradient(W / 2, base, 0, W / 2, base, w * 0.55);
  sombra.addColorStop(0, "rgba(40,30,20,0.38)");
  sombra.addColorStop(1, "rgba(40,30,20,0)");
  ctx.save();
  ctx.translate(0, base);
  ctx.scale(1, 0.09);
  ctx.translate(0, -base);
  ctx.fillStyle = sombra;
  ctx.beginPath();
  ctx.arc(W / 2, base, w * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.drawImage(produto, x, base - h, w, h);
  return { cena: c, produto: { xPct: (x / W) * 100, yPct: ((base - h) / H) * 100, wPct: (w / W) * 100, hPct: (h / H) * 100 } };
}
