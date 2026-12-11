import { supabase } from "@/integrations/supabase/client";
import { corDoItem, corLegivel, nomeSemCor, type QuotationItem } from "@/contexts/QuotationContext";
import { formatarBRL } from "@/utils/price";
import { nomeProduto } from "@/utils/nomeProduto";
import { SITE_URL } from "@/config/site";

/** Bucket público onde ficam as amostras virtuais e o resumo enviado no WhatsApp. */
const BUCKET = "amostras-virtuais";
const BASE_SUPABASE = import.meta.env.VITE_SUPABASE_URL as string;

/** Quanto tempo o link da amostra vale (o arquivo some depois; ver limpar-amostras). */
export const VALIDADE_AMOSTRA_MS = 72 * 60 * 60 * 1000;

type Pasta = "amostra" | "pedido";
const LETRA: Record<Pasta, string> = { amostra: "a", pedido: "p" };
const PASTA: Record<string, Pasta> = { a: "amostra", p: "pedido" };

/** Id curto: letra da pasta + hora (base36, 8 letras) + 5 aleatórias. Ex.: amf8k2x1q7c3z */
function novoId(pasta: Pasta): string {
  const hora = Date.now().toString(36).padStart(8, "0");
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  const aleat = Array.from(bytes, (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
  return `${LETRA[pasta]}${hora}${aleat}`;
}

/** Lê um id de link curto: pasta, quando foi criado e a URL da imagem. null se inválido. */
export function lerIdAmostra(id: string): { url: string; criadoEm: number; expirado: boolean } | null {
  if (!/^[ap][0-9a-z]{8}[a-z2-9]{5}$/.test(id)) return null;
  const criadoEm = parseInt(id.slice(1, 9), 36);
  if (!Number.isFinite(criadoEm)) return null;
  const caminho = `${PASTA[id[0]]}/${id}.jpg`;
  return {
    url: supabase.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl,
    criadoEm,
    expirado: Date.now() - criadoEm > VALIDADE_AMOSTRA_MS,
  };
}

/**
 * Sobe a imagem (JPEG) e devolve a URL pública do arquivo e o link curto do
 * site (www.giftwebbrindes.com.br/amostra/<id>), que vale por 72 horas.
 */
export async function enviarImagemPublica(blob: Blob, pasta: Pasta): Promise<{ url: string; curto: string }> {
  const id = novoId(pasta);
  const caminho = `${pasta}/${id}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, blob, {
    contentType: "image/jpeg",
    cacheControl: "259200",
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return {
    url: supabase.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl,
    curto: `${SITE_URL}/amostra/${id}`,
  };
}

/** Blob -> data URL (amostra guardada só no aparelho quando o envio falha). */
export function blobParaDataUrl(blob: Blob): Promise<string> {
  return new Promise((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => falha(r.error);
    r.readAsDataURL(blob);
  });
}

/** Foto do fornecedor passa pelo proxy (com CORS) para poder ser desenhada no canvas. */
function urlDesenhavel(url: string): string {
  if (!url) return "";
  if (url.startsWith(`${BASE_SUPABASE}/storage/v1/object/public/`)) return url;
  if (url.startsWith("blob:") || url.startsWith("data:")) return url;
  if (url.startsWith("/") || url.startsWith(window.location.origin)) return url;
  return `${BASE_SUPABASE}/functions/v1/catalogo-imagem?url=${encodeURIComponent(url)}`;
}

function carregar(url: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    if (!url) return ok(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = url;
  });
}

function quebrar(ctx: CanvasRenderingContext2D, texto: string, largura: number, maxLinhas: number): string[] {
  const palavras = texto.split(/\s+/);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    const teste = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(teste).width <= largura || !atual) atual = teste;
    else { linhas.push(atual); atual = p; }
  }
  if (atual) linhas.push(atual);
  if (linhas.length > maxLinhas) {
    const cortadas = linhas.slice(0, maxLinhas);
    cortadas[maxLinhas - 1] = cortadas[maxLinhas - 1].replace(/\s*\S*$/, "") + "…";
    return cortadas;
  }
  return linhas;
}

/**
 * Imagem única com todos os itens do carrinho (foto -- a personalizada,
 * quando houver --, quantidade e valores) e o total. Vai como link no
 * WhatsApp, que mostra a prévia da imagem na conversa.
 */
export async function montarResumoPedido(
  items: QuotationItem[],
  unitario: (i: QuotationItem) => number | null,
): Promise<Blob> {
  const L = 1080;
  const M = 48;
  const FOTO = 260;
  const LINHA = FOTO + 40;
  const TOPO = 150;
  const RODAPE = 150;
  const H = TOPO + items.length * LINHA + RODAPE;
  const fonte = "'Manrope', 'Inter', Arial, sans-serif";
  await document.fonts?.ready?.catch(() => undefined);

  const c = document.createElement("canvas");
  c.width = L;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, L, H);

  // Cabeçalho
  ctx.fillStyle = "#0B1F44";
  ctx.fillRect(0, 0, L, TOPO - 30);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `600 40px ${fonte}`;
  ctx.fillText("Pedido de orçamento", M, 68);
  ctx.font = `400 24px ${fonte}`;
  ctx.fillStyle = "#B9C6E0";
  ctx.fillText(`Gift Web Brindes · ${new Date().toLocaleDateString("pt-BR")}`, M, 102);

  const imagens = await Promise.all(items.map((i) => carregar(urlDesenhavel(i.image))));

  let total = 0;
  let semPreco = 0;
  items.forEach((item, idx) => {
    const y = TOPO + idx * LINHA;
    // Foto
    ctx.fillStyle = "#F4F6FA";
    ctx.beginPath();
    ctx.roundRect(M, y, FOTO, FOTO, 18);
    ctx.fill();
    const img = imagens[idx];
    if (img) {
      const k = Math.min((FOTO - 16) / img.width, (FOTO - 16) / img.height);
      const w = img.width * k;
      const h = img.height * k;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(M, y, FOTO, FOTO, 18);
      ctx.clip();
      ctx.drawImage(img, M + (FOTO - w) / 2, y + (FOTO - h) / 2, w, h);
      ctx.restore();
    }
    // Textos
    const x = M + FOTO + 32;
    const largura = L - x - M;
    ctx.fillStyle = "#0B1F44";
    ctx.font = `500 32px ${fonte}`;
    const linhasNome = quebrar(ctx, nomeProduto(nomeSemCor(item)), largura, 2);
    linhasNome.forEach((t, i) => ctx.fillText(t, x, y + 40 + i * 40));
    let yy = y + 40 + linhasNome.length * 40;
    ctx.fillStyle = "#7A8AA8";
    ctx.font = `400 22px ${fonte}`;
    const cor = corDoItem(item);
    ctx.fillText(
      [`Cód. ${item.codigo_amigavel}`, cor && `Cor: ${corLegivel(cor)}`, item.personalizada && "com logo"].filter(Boolean).join("  ·  "),
      x,
      yy,
    );
    yy += 56;
    const u = unitario(item);
    ctx.fillStyle = "#1E3A6E";
    ctx.font = `400 26px ${fonte}`;
    if (u === null) {
      semPreco += 1;
      ctx.fillText(`${item.quantity.toLocaleString("pt-BR")} unid. · valor sob consulta`, x, yy);
    } else {
      const sub = u * item.quantity;
      total += sub;
      ctx.fillText(`${item.quantity.toLocaleString("pt-BR")} unid. × ${formatarBRL(u)}`, x, yy);
      ctx.fillStyle = "#0B1F44";
      ctx.font = `600 34px ${fonte}`;
      ctx.fillText(formatarBRL(sub), x, yy + 48);
    }
    if (idx < items.length - 1) {
      ctx.fillStyle = "#E6EAF2";
      ctx.fillRect(M, y + LINHA - 20, L - 2 * M, 2);
    }
  });

  // Total
  const yT = H - RODAPE;
  ctx.fillStyle = "#F4F6FA";
  ctx.fillRect(0, yT, L, RODAPE);
  const unidades = items.reduce((s, i) => s + i.quantity, 0);
  ctx.fillStyle = "#7A8AA8";
  ctx.font = `400 24px ${fonte}`;
  ctx.fillText(`${unidades.toLocaleString("pt-BR")} unidades${semPreco ? ` · ${semPreco} item(ns) sob consulta` : ""}`, M, yT + 58);
  ctx.fillStyle = "#0B1F44";
  ctx.font = `600 44px ${fonte}`;
  const textoTotal = total > 0 ? formatarBRL(total) : "Sob consulta";
  ctx.fillText(textoTotal, L - M - ctx.measureText(textoTotal).width, yT + 70);
  ctx.fillStyle = "#7A8AA8";
  ctx.font = `400 20px ${fonte}`;
  ctx.fillText("Valores do site por faixa de quantidade, a confirmar com o consultor.", M, yT + 112);

  return new Promise((ok, falha) => c.toBlob((b) => (b ? ok(b) : falha(new Error("Imagem"))), "image/jpeg", 0.88));
}
