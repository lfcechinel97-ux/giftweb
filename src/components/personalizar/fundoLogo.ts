/**
 * Remoção de fundo da logo do cliente -- sem IA, só cor e vizinhança de
 * pixels. Cliente raramente tem PNG transparente: manda JPG com fundo
 * branco, logo dentro de um quadrado/placa colorida, print de tela...
 * Como "o que é fundo" é ambíguo (a placa preta é fundo ou faz parte da
 * marca?), em vez de adivinhar uma resposta geramos opções para o cliente
 * escolher vendo, e ele ainda pode clicar no que sobrou pra apagar.
 */

export interface Bitmap { w: number; h: number; data: Uint8ClampedArray }
type Rgb = [number, number, number];

export const TOLERANCIA = 42;
const ALFA_VAZIO = 20;

export interface OpcaoFundo { id: string; nome: string; bitmap: Bitmap }

const distCor = (p: Uint8ClampedArray, idx: number, ref: Rgb) => {
  const o = idx * 4;
  return Math.hypot(p[o] - ref[0], p[o + 1] - ref[1], p[o + 2] - ref[2]);
};

const vazio = (bm: Bitmap, idx: number) => bm.data[idx * 4 + 3] < ALFA_VAZIO;

function vizinhos(idx: number, w: number, h: number): number[] {
  const x = idx % w;
  const y = (idx - x) / w;
  const v: number[] = [];
  if (x > 0) v.push(idx - 1);
  if (x < w - 1) v.push(idx + 1);
  if (y > 0) v.push(idx - w);
  if (y < h - 1) v.push(idx + w);
  return v;
}

function corMediana(bm: Bitmap, idxs: number[]): Rgb {
  const canal = (k: number) => {
    const v = idxs.map((i) => bm.data[i * 4 + k]).sort((a, b) => a - b);
    return v[v.length >> 1];
  };
  return [canal(0), canal(1), canal(2)];
}

/** Pixels conectados às sementes cuja cor está perto de `ref`. */
function inundar(bm: Bitmap, sementes: number[], ref: Rgb, tol: number): Uint8Array {
  const marca = new Uint8Array(bm.w * bm.h);
  const fila: number[] = [];
  for (const s of sementes) {
    if (!marca[s] && !vazio(bm, s) && distCor(bm.data, s, ref) < tol) { marca[s] = 1; fila.push(s); }
  }
  while (fila.length) {
    const idx = fila.pop()!;
    for (const v of vizinhos(idx, bm.w, bm.h)) {
      if (!marca[v] && !vazio(bm, v) && distCor(bm.data, v, ref) < tol) { marca[v] = 1; fila.push(v); }
    }
  }
  return marca;
}

/** Todos os pixels (conectados ou não) da cor `ref`. */
function todosDaCor(bm: Bitmap, ref: Rgb, tol: number): Uint8Array {
  const marca = new Uint8Array(bm.w * bm.h);
  for (let i = 0; i < marca.length; i++) if (!vazio(bm, i) && distCor(bm.data, i, ref) < tol) marca[i] = 1;
  return marca;
}

function contar(m: Uint8Array) {
  let n = 0;
  for (let i = 0; i < m.length; i++) n += m[i];
  return n;
}

/** Faixa de até 2px em volta da máscara (onde o antialias misturou a arte com o fundo). */
function faixaEmVolta(m: Uint8Array, w: number, h: number): Uint8Array {
  let atual = m;
  for (let passo = 0; passo < 2; passo++) {
    const prox = new Uint8Array(atual);
    for (let i = 0; i < atual.length; i++) {
      if (atual[i]) continue;
      for (const v of vizinhos(i, w, h)) if (atual[v]) { prox[i] = 1; break; }
    }
    atual = prox;
  }
  return atual;
}

/** Apaga a máscara e limpa a borda: pixel meio-fundo fica semitransparente e
 * sem a "contaminação" da cor do fundo (senão sobra um halo em volta). */
function apagar(bm: Bitmap, m: Uint8Array, ref: Rgb, tol: number): Bitmap {
  const p = new Uint8ClampedArray(bm.data);
  const faixa = faixaEmVolta(m, bm.w, bm.h);
  for (let idx = 0; idx < m.length; idx++) {
    const o = idx * 4;
    if (m[idx]) { p[o + 3] = 0; continue; }
    if (!faixa[idx] || p[o + 3] < ALFA_VAZIO) continue;
    const d = distCor(p, idx, ref);
    const a = Math.min(1, Math.max(0, (d - tol * 0.6) / (tol * 1.6)));
    if (a < 0.12) { p[o + 3] = 0; continue; }
    if (a >= 1) continue;
    for (let k = 0; k < 3; k++) p[o + k] = Math.min(255, Math.max(0, Math.round((p[o + k] - (1 - a) * ref[k]) / a)));
    p[o + 3] = Math.round(p[o + 3] * a);
  }
  return { w: bm.w, h: bm.h, data: p };
}

function opacos(bm: Bitmap) {
  let n = 0;
  for (let i = 0; i < bm.w * bm.h; i++) if (!vazio(bm, i)) n++;
  return n;
}

function borda(w: number, h: number): number[] {
  const b: number[] = [];
  for (let x = 0; x < w; x++) b.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) b.push(y * w, y * w + w - 1);
  return b;
}

/** Pixels com arte encostados no vazio (ou na borda da imagem): o "contorno de fora". */
function contornoExterno(bm: Bitmap): number[] {
  const { w, h } = bm;
  const c: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (vazio(bm, i)) continue;
    const x = i % w;
    const y = (i - x) / w;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || vizinhos(i, w, h).some((v) => vazio(bm, v))) c.push(i);
  }
  return c;
}

/**
 * Se o que sobrou é uma "placa" de cor única (quadrado, círculo, faixa) com
 * a marca dentro, devolve a logo sem a placa. Critério: o contorno de fora é
 * quase todo de uma cor, essa cor ocupa boa parte da arte e sobra desenho
 * de verdade dentro dela.
 */
function semPlaca(bm: Bitmap, tol: number): { bitmap: Bitmap; ref: Rgb } | null {
  const contorno = contornoExterno(bm);
  if (contorno.length < 40) return null;
  const ref = corMediana(bm, contorno);
  const iguais = contorno.filter((i) => distCor(bm.data, i, ref) < tol);
  if (iguais.length < contorno.length * 0.75) return null;
  const placa = inundar(bm, iguais, ref, tol);
  const total = opacos(bm);
  const nPlaca = contar(placa);
  const resto = total - nPlaca;
  if (nPlaca < total * 0.2 || resto < bm.w * bm.h * 0.003 || resto > total * 0.95) return null;
  // Dentro da placa, a mesma cor em vãos fechados (miolo do "O" etc.) também é placa.
  const mesmaCor = todosDaCor(bm, ref, tol);
  for (let i = 0; i < placa.length; i++) if (mesmaCor[i]) placa[i] = 1;
  return { bitmap: apagar(bm, placa, ref, tol), ref };
}

/** Diferença relevante de pixels visíveis entre duas versões? */
function difere(a: Bitmap, b: Bitmap) {
  return Math.abs(opacos(a) - opacos(b)) > a.w * a.h * 0.002;
}

/** Opções de recorte para o cliente escolher; a primeira é a recomendada. */
export function gerarOpcoesFundo(original: Bitmap, tol = TOLERANCIA): OpcaoFundo[] {
  const opcoes: OpcaoFundo[] = [];
  const b = borda(original.w, original.h);
  const jaTransparente = b.filter((i) => vazio(original, i)).length > b.length * 0.5;

  let base = original;
  if (!jaTransparente) {
    // Moldura fina na borda (linha de print, contorno do JPG) sai primeiro,
    // aí o fundo de verdade aparece na camada seguinte.
    let semente = b;
    for (let camada = 0; camada < 3; camada++) {
      const ref = corMediana(base, semente);
      const fundo = inundar(base, semente, ref, tol);
      if (!contar(fundo)) break;
      const anterior = base;
      base = apagar(anterior, fundo, ref, tol);
      if (contar(fundo) > original.w * original.h * 0.03) {
        const todos = todosDaCor(anterior, ref, tol);
        for (let i = 0; i < todos.length; i++) if (fundo[i]) todos[i] = 1;
        const miolo = apagar(anterior, todos, ref, tol);
        opcoes.push({ id: "fundo", nome: "Sem fundo", bitmap: base });
        if (difere(base, miolo)) opcoes.push({ id: "miolo", nome: "Sem fundo, inclusive dentro das letras", bitmap: miolo });
        break;
      }
      semente = contornoExterno(base);
      if (!semente.length) break;
    }
  }

  const placa = semPlaca(base, tol);
  // Logo dentro de quadrado/placa: o mais comum é a placa ser só o fundo do
  // arquivo, então essa vira a recomendada (as outras continuam à mão).
  if (placa) opcoes.unshift({ id: "placa", nome: "Só a marca, sem o quadrado/placa", bitmap: placa.bitmap });
  opcoes.push({ id: "original", nome: "Como enviei", bitmap: original });
  return opcoes;
}

/** Conta-gotas: apaga a área contínua da cor clicada (x, y em px da logo). */
export function apagarNoPonto(bm: Bitmap, x: number, y: number, tol = TOLERANCIA): Bitmap | null {
  const idx = Math.floor(y) * bm.w + Math.floor(x);
  if (idx < 0 || idx >= bm.w * bm.h || vazio(bm, idx)) return null;
  const o = idx * 4;
  const ref: Rgb = [bm.data[o], bm.data[o + 1], bm.data[o + 2]];
  const area = inundar(bm, [idx], ref, tol);
  return apagar(bm, area, ref, tol);
}

/** Recorta o vazio em volta (a caixa de seleção fica justa na arte). */
export function recortarVazio(bm: Bitmap): Bitmap {
  let x0 = bm.w, y0 = bm.h, x1 = -1, y1 = -1;
  for (let y = 0; y < bm.h; y++) for (let x = 0; x < bm.w; x++) {
    if (vazio(bm, y * bm.w + x)) continue;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (x1 < 0) return bm;
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) data.set(bm.data.subarray(((y + y0) * bm.w + x0) * 4, ((y + y0) * bm.w + x1 + 1) * 4), y * w * 4);
  return { w, h, data };
}

export function bitmapDeImagem(img: HTMLImageElement): Bitmap {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  return { w: c.width, h: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data };
}

export function bitmapParaDataUrl(bm: Bitmap): string {
  const c = document.createElement("canvas");
  c.width = bm.w;
  c.height = bm.h;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(bm.data), bm.w, bm.h), 0, 0);
  return c.toDataURL("image/png");
}
