/**
 * Cena do simulador: arte de fundo da Gift Web (branco com a assinatura em
 * marca d'água e o rodapé com contatos) e, na parte branca, a foto do produto
 * como veio do fornecedor (já tem fundo branco, então não precisa de recorte).
 * A imagem baixada leva os contatos junto.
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

/** Caixa do produto dentro da foto (0-1), achada pelo que não é branco. Sem acesso aos pixels: a foto inteira. */
export function caixaDoProduto(foto: Fonte): { x: number; y: number; w: number; h: number } {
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
    let y0 = c.height, y1 = -1;
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i + 3] > 20 && Math.min(d[i], d[i + 1], d[i + 2]) < 232) {
          porColuna[x]++;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (y1 < 0) return { x: 0, y: 0, w: 1, h: 1 };
    const corte = Math.max(...porColuna) * 0.5;
    let x0 = 0;
    while (porColuna[x0] < corte) x0++;
    let x1 = c.width - 1;
    while (porColuna[x1] < corte) x1--;
    return { x: x0 / c.width, y: y0 / c.height, w: (x1 - x0 + 1) / c.width, h: (y1 - y0 + 1) / c.height };
  } catch {
    return { x: 0, y: 0, w: 1, h: 1 };
  }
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
  ctx.drawImage(fundo, 0, 0, W, H);

  // A foto ocupa a parte branca; "multiply" some com o branco dela e a
  // assinatura de fundo continua aparecendo em volta do produto.
  const fw = largura(foto);
  const fh = altura(foto);
  const escala = Math.min((W * 0.9) / fw, (AREA_H * 0.94) / fh) * tamanho;
  const w = fw * escala;
  const h = fh * escala;
  const x = (W - w) / 2;
  const y = (AREA_H - h) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, AREA_H);
  ctx.clip();
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(foto, x, y, w, h);
  ctx.restore();

  const cx = caixaDoProduto(foto);
  return {
    cena: c,
    produto: {
      xPct: ((x + cx.x * w) / W) * 100,
      yPct: ((y + cx.y * h) / H) * 100,
      wPct: ((cx.w * w) / W) * 100,
      hPct: ((cx.h * h) / H) * 100,
    },
  };
}
