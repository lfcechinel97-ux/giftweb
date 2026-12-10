import { apagarNoPonto, gerarOpcoesFundo, recortarProduto, type Bitmap, type OpcaoFundo } from "./fundoLogo";

/** Interface assíncrona para o worker de pixels (com recaída para a thread
 * principal se o navegador não criar o worker). */
let worker: Worker | null | undefined;
let seq = 0;
const pendentes = new Map<number, { ok: (v: unknown) => void; falha: (e: Error) => void }>();

function obterWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL("./fundo.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: number; r?: unknown; erro?: string }>) => {
      const p = pendentes.get(e.data.id);
      if (!p) return;
      pendentes.delete(e.data.id);
      if (e.data.erro) p.falha(new Error(e.data.erro));
      else p.ok(e.data.r);
    };
    worker.onerror = () => {
      pendentes.forEach((p) => p.falha(new Error("Falha no processamento da imagem.")));
      pendentes.clear();
      worker = null;
    };
  } catch {
    worker = null;
  }
  return worker;
}

function chamar<T>(msg: Record<string, unknown>, local: () => T): Promise<T> {
  const w = obterWorker();
  if (!w) return new Promise((ok, falha) => setTimeout(() => { try { ok(local()); } catch (e) { falha(e as Error); } }, 20));
  const id = ++seq;
  return new Promise<T>((ok, falha) => {
    pendentes.set(id, { ok: ok as (v: unknown) => void, falha });
    w.postMessage({ id, ...msg });
  });
}

export const opcoesFundoAsync = (bm: Bitmap) => chamar<OpcaoFundo[]>({ op: "opcoes", bm }, () => gerarOpcoesFundo(bm));
export const apagarNoPontoAsync = (bm: Bitmap, x: number, y: number) => chamar<Bitmap | null>({ op: "apagar", bm, x, y }, () => apagarNoPonto(bm, x, y));
export const recortarProdutoAsync = (bm: Bitmap) => chamar<Bitmap>({ op: "produto", bm }, () => recortarProduto(bm));
