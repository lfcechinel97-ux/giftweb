import { useEffect, useState } from "react";

/**
 * Zoom automático da foto do produto: as fotos da XBZ vêm com muita margem
 * branca. Mede onde o produto está (pixels que não são branco/transparentes)
 * e devolve o transform que amplia até ele ocupar ~90% do quadrado, centrado.
 * Nunca corta: o zoom para no lado maior do produto. Se não der para ler os
 * pixels (CORS), devolve null e a foto fica como antes.
 */

const BASE_SUPABASE = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const OCUPACAO = 0.9;
const ZOOM_MAX = 2.2;

export interface Enquadramento { transform: string }

const cache = new Map<string, Promise<Enquadramento | null>>();

function carregar(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("imagem"));
    img.src = src;
  });
}

/** Retângulo do produto na foto, em px da imagem original. */
function medir(img: HTMLImageElement) {
  const w = img.naturalWidth, h = img.naturalHeight;
  if (!w || !h) return null;
  const k = Math.min(1, 240 / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
  const c = document.createElement("canvas");
  c.width = cw; c.height = ch;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, cw, ch);
  const d = ctx.getImageData(0, 0, cw, ch).data; // lança se a imagem "sujou" o canvas
  let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const i = (y * cw + x) * 4;
      const fundo = d[i + 3] < 16 || (d[i] > 238 && d[i + 1] > 238 && d[i + 2] > 238);
      if (fundo) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return null;
  return { w, h, x0: x0 / k, y0: y0 / k, x1: (x1 + 1) / k, y1: (y1 + 1) / k };
}

async function calcular(src: string): Promise<Enquadramento | null> {
  const tentativas = [src];
  if (BASE_SUPABASE && /^https?:/.test(src) && !src.startsWith(BASE_SUPABASE)) {
    tentativas.push(`${BASE_SUPABASE}/functions/v1/catalogo-imagem?url=${encodeURIComponent(src)}`);
  }
  for (const url of tentativas) {
    try {
      const r = medir(await carregar(url));
      if (!r) return null;
      // Com object-contain num quadrado, 1 unidade = lado maior da foto.
      const M = Math.max(r.w, r.h);
      const bw = (r.x1 - r.x0) / M, bh = (r.y1 - r.y0) / M;
      const zoom = Math.min(ZOOM_MAX, OCUPACAO / Math.max(bw, bh));
      if (zoom < 1.04) return null; // já preenche: deixa como está
      const dx = ((r.w / 2 - (r.x0 + r.x1) / 2) / M) * 100;
      const dy = ((r.h / 2 - (r.y0 + r.y1) / 2) / M) * 100;
      return { transform: `scale(${zoom.toFixed(3)}) translate(${dx.toFixed(2)}%, ${dy.toFixed(2)}%)` };
    } catch {
      // sem CORS ou falhou: tenta o próximo (proxy)
    }
  }
  return null;
}

export function useEnquadramento(src: string | null | undefined): Enquadramento | null {
  const [res, setRes] = useState<{ src: string; e: Enquadramento | null } | null>(null);
  useEffect(() => {
    if (!src) return;
    let vivo = true;
    if (!cache.has(src)) cache.set(src, calcular(src));
    cache.get(src)!.then((e) => { if (vivo) setRes({ src, e }); });
    return () => { vivo = false; };
  }, [src]);
  return res && res.src === src ? res.e : null;
}
