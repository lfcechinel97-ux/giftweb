import { describe, expect, it } from "vitest";
import { detectarMaterial } from "./materiais";

describe("detectarMaterial", () => {
  it("garrafa de inox vira metal", () => {
    expect(detectarMaterial({ nome: "Garrafa Térmica Inox 750ml" })).toBe("metal");
  });
  it("camiseta de algodão vira tecido", () => {
    expect(detectarMaterial({ nome: "Camiseta 100% Algodão" })).toBe("tecido");
  });
  it("mochila vira tecido mesmo com detalhe de metal na descrição", () => {
    expect(detectarMaterial({ nome: "Mochila para notebook 24L", descricao: "Poliéster com zíper de metal" })).toBe("tecido");
  });
  it("tábua de bambu vira madeira", () => {
    expect(detectarMaterial({ nome: "Tábua de corte em bambu" })).toBe("madeira");
  });
  it("sem pista nenhuma fica em outros", () => {
    expect(detectarMaterial({ nome: "Kit executivo" })).toBe("outros");
  });
  it("não confunde 'aço' dentro de outra palavra", () => {
    expect(detectarMaterial({ nome: "Espaçador de mesa", descricao: "material plástico" })).toBe("plastico");
  });
});
