import { describe, expect, it } from "vitest";
import { detectarMaterial } from "./materiais";

describe("detectarMaterial", () => {
  it("categoria do site decide primeiro", () => {
    expect(detectarMaterial({ nome: "Garrafa 630ml", categoria: "garrafas-termicas" })).toBe("metal");
    expect(detectarMaterial({ nome: "Mochila 24L", categoria: "mochilas-e-sacochilas" })).toBe("tecido");
    expect(detectarMaterial({ nome: "Tábua", categoria: "tabuas-petisqueiras" })).toBe("madeira");
  });
  it("categoria mista (canetas) cai no nome", () => {
    expect(detectarMaterial({ nome: "Caneta metal com touch", categoria: "canetas" })).toBe("metal");
    expect(detectarMaterial({ nome: "Caneta plástica", descricao: "corpo em plástico ABS", categoria: "canetas" })).toBe("plastico");
  });
  it("sem categoria usa o nome", () => {
    expect(detectarMaterial({ nome: "Garrafa Térmica Inox 750ml" })).toBe("metal");
    expect(detectarMaterial({ nome: "Camiseta 100% Algodão" })).toBe("tecido");
  });
  it("mochila vira tecido mesmo com detalhe de metal na descrição", () => {
    expect(detectarMaterial({ nome: "Mochila para notebook 24L", descricao: "Poliéster com zíper de metal" })).toBe("tecido");
  });
  it("sem pista nenhuma fica em outros", () => {
    expect(detectarMaterial({ nome: "Kit executivo" })).toBe("outros");
  });
  it("não confunde 'aço' dentro de outra palavra", () => {
    expect(detectarMaterial({ nome: "Espaçador de mesa", descricao: "material plástico" })).toBe("plastico");
  });
});
