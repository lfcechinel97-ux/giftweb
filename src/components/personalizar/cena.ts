/**
 * Cena do simulador: fundo branco com marca d'água da Gift Web, a foto do
 * produto como veio do fornecedor (já tem fundo branco, então não precisa de
 * recorte) e um rodapé com os contatos. A imagem baixada leva os contatos junto.
 */
import { carregarImagem } from "./acabamento";

export const LOGO_GIFTWEB_URL = "/simulador/logo-giftweb.svg";

const W = 1200;
const H = 1400;
const RODAPE = 190;
const AREA_H = H - RODAPE;

const CONTATOS = [
  { rotulo: "Matriz SC", telefone: "(48) 99665-2844" },
  { rotulo: "Filial SP", telefone: "(11) 97016-9697" },
];
const AZUL = "#0B3768";

/** Ponto em volta do qual o produto cresce/encolhe (centro da área do produto, em % da cena). */
export const BASE_PRODUTO = { xPct: 50, yPct: (AREA_H / 2 / H) * 100 };

// Ícone do WhatsApp (o mesmo do cabeçalho do site), em 24x24.
const WHATSAPP = new Path2D(
  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z",
);

let marcaCache: Promise<HTMLImageElement> | null = null;
export const carregarMarca = () => (marcaCache ??= carregarImagem(LOGO_GIFTWEB_URL, false));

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

function marcaDagua(ctx: CanvasRenderingContext2D, marca: HTMLImageElement) {
  const mw = 230;
  const mh = (mw * marca.naturalHeight) / marca.naturalWidth;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, AREA_H);
  ctx.clip();
  // "darken": só escurece o que é mais claro que a marca -> aparece no fundo
  // branco e não suja o produto.
  ctx.globalCompositeOperation = "darken";
  ctx.globalAlpha = 0.06;
  ctx.translate(W / 2, AREA_H / 2);
  ctx.rotate(-Math.PI / 9);
  const passoX = mw * 1.9;
  const passoY = mh * 2.3;
  for (let linha = -5; linha <= 5; linha++) {
    const desloc = linha % 2 ? passoX / 2 : 0;
    for (let col = -4; col <= 4; col++) {
      ctx.drawImage(marca, col * passoX + desloc - mw / 2, linha * passoY - mh / 2, mw, mh);
    }
  }
  ctx.restore();
}

function rodape(ctx: CanvasRenderingContext2D, marca: HTMLImageElement) {
  const fonte = getComputedStyle(document.body).fontFamily || "Inter, system-ui, sans-serif";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, AREA_H, W, RODAPE);
  ctx.fillStyle = "#E5E7EB";
  ctx.fillRect(60, AREA_H, W - 120, 2);

  const lh = 118;
  const lw = (lh * marca.naturalWidth) / marca.naturalHeight;
  ctx.drawImage(marca, 70, AREA_H + (RODAPE - lh) / 2, lw, lh);

  // Contatos à direita, em colunas: ícone do WhatsApp | unidade | telefone.
  const icone = 40;
  const espaco = 14;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const fRotulo = `500 30px ${fonte}`;
  const fTel = `700 38px ${fonte}`;
  ctx.font = fRotulo;
  const wRotulo = Math.max(...CONTATOS.map((c) => ctx.measureText(c.rotulo).width));
  ctx.font = fTel;
  const wTel = Math.max(...CONTATOS.map((c) => ctx.measureText(c.telefone).width));
  const x0 = W - 70 - (icone + espaco + wRotulo + espaco * 1.5 + wTel);
  CONTATOS.forEach((c, i) => {
    const y = AREA_H + RODAPE / 2 + (i === 0 ? -32 : 32);
    ctx.save();
    ctx.translate(x0, y - icone / 2);
    ctx.scale(icone / 24, icone / 24);
    ctx.fillStyle = "#25D366";
    ctx.fill(WHATSAPP);
    ctx.restore();
    ctx.font = fRotulo;
    ctx.fillStyle = "#6B7280";
    ctx.fillText(c.rotulo, x0 + icone + espaco, y);
    ctx.font = fTel;
    ctx.fillStyle = AZUL;
    ctx.fillText(c.telefone, x0 + icone + espaco + wRotulo + espaco * 1.5, y);
  });
}

/**
 * Monta a cena com a foto do produto no tamanho escolhido. Devolve também a
 * caixa do produto (em % da cena) pra posicionar a logo no centro dele.
 */
export function montarCena(
  foto: Fonte,
  marca: HTMLImageElement,
  tamanho = 1,
): { cena: HTMLCanvasElement; produto: { xPct: number; yPct: number; wPct: number; hPct: number } } {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  // A foto ocupa a área do produto; "multiply" funde o branco dela com o fundo
  // (some a borda levemente cinza da foto).
  const fw = largura(foto);
  const fh = altura(foto);
  const escala = Math.min((W * 0.96) / fw, (AREA_H * 0.96) / fh) * tamanho;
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
  marcaDagua(ctx, marca);

  rodape(ctx, marca);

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
