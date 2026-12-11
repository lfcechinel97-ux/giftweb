/**
 * Cena do simulador: arte de fundo da Gift Web (branco, faixa verde, "gift web"
 * clarinho no canto e rodapé com contatos) e o produto (foto do fornecedor, com
 * o fundo branco dela transparente) na frente. A imagem baixada leva os contatos junto.
 */
import { carregarImagem } from "./acabamento";

export const FUNDO_URL = "/simulador/fundo-giftweb.webp";

/** Parte de cima da arte, acima do rodapé azul, onde vai o produto (fração da altura). */
const AREA = 0.81;

/** Ponto em volta do qual o produto cresce/encolhe (centro da área do produto, em % da cena). */
export const BASE_PRODUTO = { xPct: 50, yPct: (AREA / 2) * 100 };

let fundoCache: Promise<HTMLImageElement> | null = null;
export const carregarFundo = () => (fundoCache ??= carregarImagem(FUNDO_URL, false));

type Fonte = HTMLImageElement | HTMLCanvasElement;
const largura = (i: Fonte) => (i instanceof HTMLImageElement ? i.naturalWidth : i.width);
const altura = (i: Fonte) => (i instanceof HTMLImageElement ? i.naturalHeight : i.height);

/**
 * Caixa do produto dentro da foto (0-1), achada pelo que não é branco: a
 * inteira (x,y,w,h -- pra dar o tamanho) e a do corpo (cx,cw -- colunas
 * "cheias", pra alça/cordão não puxarem a logo pro lado). Sem acesso aos pixels: a foto inteira.
 */
export interface CaixaFoto { x: number; y: number; w: number; h: number; cx: number; cw: number }
const FOTO_INTEIRA: CaixaFoto = { x: 0, y: 0, w: 1, h: 1, cx: 0, cw: 1 };
export function caixaDoProduto(foto: Fonte): CaixaFoto {
  try {
    const k = 200 / Math.max(largura(foto), altura(foto));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(largura(foto) * k));
    c.height = Math.max(1, Math.round(altura(foto) * k));
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(foto, 0, 0, c.width, c.height);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    // Altura: tudo que não é branco. Largura: só as colunas "cheias" (corpo do
    // produto), pra alça, tampa larga ou cordão não puxarem a logo pro lado.
    const porColuna = new Array<number>(c.width).fill(0);
    let y0 = c.height, y1 = -1, xa = c.width, xb = -1;
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i + 3] > 20 && Math.min(d[i], d[i + 1], d[i + 2]) < 232) {
          porColuna[x]++;
          if (x < xa) xa = x;
          if (x > xb) xb = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (y1 < 0) return FOTO_INTEIRA;
    const corte = Math.max(...porColuna) * 0.5;
    let x0 = 0;
    while (porColuna[x0] < corte) x0++;
    let x1 = c.width - 1;
    while (porColuna[x1] < corte) x1--;
    const n = c.width;
    return { x: xa / n, y: y0 / c.height, w: (xb - xa + 1) / n, h: (y1 - y0 + 1) / c.height, cx: x0 / n, cw: (x1 - x0 + 1) / n };
  } catch {
    return FOTO_INTEIRA;
  }
}

/**
 * Produto "na frente" da arte: a foto só com o produto opaco. O fundo da foto
 * é a cor da borda (preenchimento a partir das bordas, tolerância curta); o
 * resto, inclusive parte branca do produto, é produto.
 * Borda suavizada. Sem acesso aos pixels (CORS): null.
 * Como a arte em volta é quase toda branca, um recorte imperfeito na borda
 * não aparece -- no pior caso o traço claro da arte passa por ali.
 */
const camadasProduto = new WeakMap<Fonte, HTMLCanvasElement | null>();
export function camadaDoProduto(foto: Fonte): HTMLCanvasElement | null {
  if (camadasProduto.has(foto)) return camadasProduto.get(foto)!;
  let saida: HTMLCanvasElement | null = null;
  try {
    const w = largura(foto);
    const h = altura(foto);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(foto, 0, 0);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    // Cor do fundo da foto = mediana da borda (nas fotos da XBZ, branco puro).
    // Tolerância curta: produto branco (~235-250) não pode virar fundo.
    const borda: number[][] = [[], [], []];
    const amostra = (p: number) => { for (let k = 0; k < 3; k++) borda[k].push(d[p * 4 + k]); };
    for (let x = 0; x < w; x += 3) { amostra(x); amostra((h - 1) * w + x); }
    for (let y = 0; y < h; y += 3) { amostra(y * w); amostra(y * w + w - 1); }
    const ref = borda.map((v) => v.sort((a, b) => a - b)[v.length >> 1]);
    const TOL = 7;
    const fundoDaFoto = (p: number) => {
      const i = p * 4;
      return d[i + 3] < 20 || (Math.abs(d[i] - ref[0]) <= TOL && Math.abs(d[i + 1] - ref[1]) <= TOL && Math.abs(d[i + 2] - ref[2]) <= TOL);
    };
    const visto = new Uint8Array(w * h);
    const pilha = new Int32Array(w * h);
    let topo = 0;
    const semear = (p: number) => { if (!visto[p] && fundoDaFoto(p)) { visto[p] = 1; pilha[topo++] = p; } };
    for (let x = 0; x < w; x++) { semear(x); semear((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { semear(y * w); semear(y * w + w - 1); }
    while (topo) {
      const p = pilha[--topo];
      const x = p % w;
      if (x > 0) semear(p - 1);
      if (x < w - 1) semear(p + 1);
      if (p >= w) semear(p - w);
      if (p < (h - 1) * w) semear(p + w);
    }
    // Máscara: produto opaco, fundo da foto transparente; depois desfoca a borda.
    const m = document.createElement("canvas");
    m.width = w;
    m.height = h;
    const mctx = m.getContext("2d")!;
    const md = mctx.createImageData(w, h);
    for (let p = 0; p < w * h; p++) md.data[p * 4 + 3] = visto[p] ? 0 : 255;
    mctx.putImageData(md, 0, 0);
    ctx.globalCompositeOperation = "destination-in";
    ctx.filter = `blur(${Math.max(0.6, w / 900).toFixed(2)}px)`;
    ctx.drawImage(m, 0, 0);
    ctx.filter = "none";
    ctx.globalCompositeOperation = "source-over";
    saida = c;
  } catch {
    saida = null;
  }
  camadasProduto.set(foto, saida);
  return saida;
}

/**
 * Monta a cena com a foto do produto no tamanho escolhido. Devolve também a
 * caixa do produto (em % da cena) pra posicionar a logo no centro dele.
 */
export function montarCena(
  foto: Fonte,
  fundo: HTMLImageElement,
  tamanho = 1,
): { cena: HTMLCanvasElement; produto: { xPct: number; yPct: number; wPct: number; hPct: number } } {
  const W = fundo.naturalWidth;
  const H = fundo.naturalHeight;
  const AREA_H = H * AREA;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(fundo, 0, 0, W, H);

  // O produto (não a foto com a margem branca dela) ocupa a área branca da
  // arte: até 88% da altura ou 84% da largura, centralizado.
  const fw = largura(foto);
  const fh = altura(foto);
  const cx = caixaDoProduto(foto);
  const escala = Math.min((AREA_H * 0.88) / (cx.h * fh), (W * 0.84) / (cx.w * fw)) * tamanho;
  const w = fw * escala;
  const h = fh * escala;
  const x = W / 2 - (cx.x + cx.w / 2) * w;
  const y = AREA_H / 2 - (cx.y + cx.h / 2) * h;
  const camada = camadaDoProduto(foto);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, AREA_H);
  ctx.clip();
  // Foto em "multiply": o branco dela some e a sombra do produto fica no
  // chão. Por cima, só o produto (opaco), na frente da arte.
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(foto, x, y, w, h);
  ctx.globalCompositeOperation = "source-over";
  if (camada) ctx.drawImage(camada, x, y, w, h);
  ctx.restore();

  return {
    cena: c,
    produto: {
      xPct: ((x + cx.cx * w) / W) * 100,
      yPct: ((y + cx.y * h) / H) * 100,
      wPct: ((cx.cw * w) / W) * 100,
      hPct: ((cx.h * h) / H) * 100,
    },
  };
}
