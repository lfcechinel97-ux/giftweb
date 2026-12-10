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
 * Como o laser fica em cada material. `fundoClaro` = a região da foto sob a
 * logo é clara (aí metal sem pintura/plástico claro escurecem em vez de
 * clarear).
 */
function laser(material: Material, fundoClaro: boolean): { cores: string[]; opacidade: number; mescla: GlobalCompositeOperation; queimado: boolean } {
  switch (material) {
    case "madeira":
    case "papel":
      return { cores: ["#4A2C17", "#5C3A1E"], opacidade: 0.85, mescla: "multiply", queimado: true };
    case "couro":
      return { cores: ["#2E1C10", "#3B2416"], opacidade: 0.7, mescla: "multiply", queimado: true };
    case "vidro":
      return fundoClaro
        ? { cores: ["#9AA3AD", "#B4BCC4"], opacidade: 0.55, mescla: "multiply", queimado: false }
        : { cores: ["#F4F6F8", "#DDE2E6"], opacidade: 0.55, mescla: "source-over", queimado: false };
    case "metal":
      // Pintado (escuro/colorido): tira a tinta e aparece o inox prateado.
      // Inox cru/claro: a marca fica escura (oxidação).
      return fundoClaro
        ? { cores: ["#3A3A3A", "#555555"], opacidade: 0.8, mescla: "multiply", queimado: false }
        : { cores: ["#E6E8EA", "#B8BCC0", "#D6D9DC"], opacidade: 0.93, mescla: "source-over", queimado: false };
    default:
      return fundoClaro
        ? { cores: ["#5A5A5A", "#707070"], opacidade: 0.75, mescla: "multiply", queimado: false }
        : { cores: ["#D8D8D8", "#BDBDBD"], opacidade: 0.85, mescla: "source-over", queimado: false };
  }
}

/** Pinta tudo que é desenho da logo (pela transparência) com um gradiente. */
function tingir(ctx: CanvasRenderingContext2D, w: number, h: number, cores: string[]) {
  ctx.globalCompositeOperation = "source-in";
  if (cores.length === 1) {
    ctx.fillStyle = cores[0];
  } else {
    const g = ctx.createLinearGradient(0, 0, w, h);
    cores.forEach((c, i) => g.addColorStop(i / (cores.length - 1), c));
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
}

export function aplicarAcabamento(
  logo: HTMLImageElement | HTMLCanvasElement,
  tecnica: TecnicaPublica,
  material: Material,
  cor: CorGravacao,
  fundoClaro: boolean,
): Acabamento {
  const w = logo instanceof HTMLImageElement ? logo.naturalWidth : logo.width;
  const h = logo instanceof HTMLImageElement ? logo.naturalHeight : logo.height;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;

  if (tecnica === "laser") {
    const l = laser(material, fundoClaro);
    if (l.queimado) {
      // Borda levemente "queimada" (desfocada), proporcional ao tamanho da arte.
      ctx.filter = `blur(${Math.max(0.6, w / 700).toFixed(2)}px)`;
    }
    ctx.drawImage(logo, 0, 0);
    ctx.filter = "none";
    tingir(ctx, w, h, l.cores);
    return { imagem: c, opacidade: l.opacidade, mescla: l.mescla };
  }

  ctx.drawImage(logo, 0, 0);
  if (cor.tipo === "solida") tingir(ctx, w, h, [cor.hex]);
  if (tecnica === "dtf_textil") {
    // Tinta no tecido: um pouco menos "chapada" que em superfície rígida.
    return { imagem: c, opacidade: 0.92, mescla: "source-over" };
  }
  return { imagem: c, opacidade: 0.97, mescla: "source-over" };
}

/** Luminância média (0-255) de um retângulo da foto, ignorando fundo branco
 * puro em volta do produto. Sem CORS a leitura falha -> assume escuro. */
export function luminanciaRegiao(img: HTMLImageElement, x: number, y: number, w: number, h: number): number {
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
export async function lerLogo(file: File, max = 1200): Promise<string> {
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
