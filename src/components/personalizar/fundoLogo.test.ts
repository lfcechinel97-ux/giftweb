import { describe, expect, it } from "vitest";
import { apagarNoPonto, gerarOpcoesFundo, recortarProduto, type Bitmap } from "./fundoLogo";

type Rgba = [number, number, number, number];
const BRANCO: Rgba = [255, 255, 255, 255];
const PRETO: Rgba = [0, 0, 0, 255];
const VERMELHO: Rgba = [200, 20, 20, 255];

/** Desenha retângulos [x0, y0, x1, y1, cor] sobre um fundo. */
function imagem(w: number, h: number, fundo: Rgba, rets: [number, number, number, number, Rgba][]): Bitmap {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c = fundo;
    for (const [x0, y0, x1, y1, cor] of rets) if (x >= x0 && x < x1 && y >= y0 && y < y1) c = cor;
    data.set(c, (y * w + x) * 4);
  }
  return { w, h, data };
}
const cor = (bm: Bitmap, x: number, y: number) => Array.from(bm.data.subarray((y * bm.w + x) * 4, (y * bm.w + x) * 4 + 4));
const visivel = (bm: Bitmap, x: number, y: number) => bm.data[(y * bm.w + x) * 4 + 3] > 200;

describe("gerarOpcoesFundo", () => {
  it("logo branca dentro de quadrado preto, JPG de fundo branco: oferece tirar a placa", () => {
    // fundo branco, placa preta no meio, "letra" branca dentro da placa
    const img = imagem(100, 100, BRANCO, [[20, 20, 80, 80, PRETO], [40, 40, 60, 60, BRANCO]]);
    const ops = gerarOpcoesFundo(img);
    const ids = ops.map((o) => o.id);
    expect(ids[0]).toBe("placa"); // recomendada
    const placa = ops.find((o) => o.id === "placa")!.bitmap;
    expect(visivel(placa, 5, 5)).toBe(false); // fundo saiu
    expect(visivel(placa, 25, 25)).toBe(false); // placa saiu
    expect(visivel(placa, 50, 50)).toBe(true); // a marca ficou
    expect(cor(placa, 50, 50)).toEqual(BRANCO);
    // "Só por fora" mantém a placa e a letra
    const fundo = ops.find((o) => o.id === "contorno")!.bitmap;
    expect(visivel(fundo, 5, 5)).toBe(false);
    expect(visivel(fundo, 25, 25)).toBe(true);
    expect(visivel(fundo, 50, 50)).toBe(true);
  });

  it("logo colorida em fundo branco: tira o fundo e mantém a arte", () => {
    const img = imagem(100, 60, BRANCO, [[10, 10, 90, 50, VERMELHO]]);
    const ops = gerarOpcoesFundo(img);
    expect(ops[0].id).toBe("fundo");
    expect(visivel(ops[0].bitmap, 2, 2)).toBe(false);
    expect(visivel(ops[0].bitmap, 50, 30)).toBe(true);
    expect(ops.map((o) => o.id)).not.toContain("placa"); // retângulo sozinho não tem marca dentro
  });

  it("moldura fina na borda não impede de achar o fundo", () => {
    // 1px de moldura numa imagem de 300px (< 3% da área, como num print real)
    const img = imagem(300, 300, BRANCO, [[0, 0, 300, 1, PRETO], [0, 299, 300, 300, PRETO], [0, 0, 1, 300, PRETO], [299, 0, 300, 300, PRETO], [100, 100, 200, 200, VERMELHO]]);
    const ops = gerarOpcoesFundo(img);
    expect(ops[0].id).toBe("fundo");
    expect(visivel(ops[0].bitmap, 10, 10)).toBe(false);
    expect(visivel(ops[0].bitmap, 150, 150)).toBe(true);
  });

  it("por padrão tira o fundo de dentro das letras (miolo do O)", () => {
    // "O" vermelho fino (anel) com miolo branco fechado + outra letra ao lado
    const img = imagem(120, 100, BRANCO, [[20, 20, 80, 80, VERMELHO], [30, 30, 70, 70, BRANCO], [90, 20, 100, 80, VERMELHO]]);
    const ops = gerarOpcoesFundo(img);
    expect(ops[0].id).not.toBe("placa");
    const padrao = ops.find((o) => o.id === "fundo")!.bitmap;
    expect(visivel(padrao, 50, 50)).toBe(false); // miolo saiu
    expect(visivel(padrao, 22, 22)).toBe(true); // letra ficou
    expect(visivel(padrao, 95, 50)).toBe(true);
    const soFora = ops.find((o) => o.id === "contorno")!.bitmap;
    expect(visivel(soFora, 50, 50)).toBe(true);
  });

  it("sempre oferece a imagem como enviada", () => {
    const ops = gerarOpcoesFundo(imagem(20, 20, BRANCO, []));
    expect(ops[ops.length - 1].id).toBe("original");
  });
});

describe("apagarNoPonto", () => {
  it("apaga a cor clicada em todos os lugares, e só ela", () => {
    const img = imagem(60, 20, BRANCO, [[5, 5, 15, 15, PRETO], [40, 5, 50, 15, PRETO], [20, 5, 30, 15, VERMELHO]]);
    const r = apagarNoPonto(img, 10, 10)!;
    expect(visivel(r, 10, 10)).toBe(false);
    expect(visivel(r, 45, 10)).toBe(false);
    expect(visivel(r, 25, 10)).toBe(true);
    expect(visivel(r, 1, 1)).toBe(true);
  });
});

describe("recortarProduto", () => {
  it("tira o fundo branco e recorta justo no produto", () => {
    const r = recortarProduto(imagem(100, 100, BRANCO, [[30, 10, 70, 90, VERMELHO]]));
    expect(r.w).toBe(40);
    expect(r.h).toBe(80);
    expect(visivel(r, 20, 40)).toBe(true);
  });
});

describe("recortarProduto: sombra e borda", () => {
  it("tira a sombra cinza clara do chão embaixo do produto", () => {
    const SOMBRA: Rgba = [205, 205, 205, 255];
    // produto escuro e uma faixa de sombra logo abaixo, colada nele
    const r = recortarProduto(imagem(100, 120, BRANCO, [[30, 10, 70, 100, PRETO], [20, 100, 80, 108, SOMBRA]]));
    expect(r.h).toBe(90); // só o produto, sem a faixa da sombra
    expect(r.w).toBe(40);
  });
  it("não come a parte de cima de um produto branco", () => {
    const CINZA: Rgba = [120, 120, 120, 255];
    const QUASE_BRANCO: Rgba = [235, 235, 235, 255];
    // produto quase branco com contorno cinza
    const r = recortarProduto(imagem(100, 100, BRANCO, [[29, 9, 71, 91, CINZA], [30, 10, 70, 90, QUASE_BRANCO]]));
    expect(visivel(r, 21, 20)).toBe(true);
  });
});
