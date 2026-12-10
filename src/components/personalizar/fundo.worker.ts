/// <reference lib="webworker" />
/* Processamento de pixels fora da thread da tela: sem isso a página
   "congelava" alguns segundos a cada logo/clique e parecia ter travado. */
import { apagarNoPonto, gerarOpcoesFundo, recortarProduto, type Bitmap } from "./fundoLogo";

type Pedido =
  | { id: number; op: "opcoes"; bm: Bitmap }
  | { id: number; op: "apagar"; bm: Bitmap; x: number; y: number }
  | { id: number; op: "produto"; bm: Bitmap };

self.onmessage = (e: MessageEvent<Pedido>) => {
  const p = e.data;
  try {
    let r: unknown;
    const buffers: ArrayBuffer[] = [];
    if (p.op === "opcoes") {
      const ops = gerarOpcoesFundo(p.bm);
      ops.forEach((o) => buffers.push(o.bitmap.data.buffer as ArrayBuffer));
      r = ops;
    } else if (p.op === "apagar") {
      const bm = apagarNoPonto(p.bm, p.x, p.y);
      if (bm) buffers.push(bm.data.buffer as ArrayBuffer);
      r = bm;
    } else {
      const bm = recortarProduto(p.bm);
      buffers.push(bm.data.buffer as ArrayBuffer);
      r = bm;
    }
    // A mesma imagem pode aparecer em 2 opções (ex.: "Como enviei"): só transfere buffers distintos.
    (self as unknown as Worker).postMessage({ id: p.id, r }, [...new Set(buffers)]);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id: p.id, erro: err instanceof Error ? err.message : String(err) });
  }
};
