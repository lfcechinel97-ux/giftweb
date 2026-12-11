import { describe, it, expect } from "vitest";
import { fotosDoCard } from "./fotoCapa";

describe("fotosDoCard", () => {
  it("prefere a cor preta com estoque", () => {
    const r = fotosDoCard(
      { cor: "Vermelho", image: "v.jpg", estoque: 10 },
      [{ cor: "Azul", image: "a.jpg", estoque: 5 }, { cor: "PRETO", image: "p.jpg", estoque: 3 }],
    );
    expect(r.capa).toBe("p.jpg");
    expect(r.alternativa).toBe("v.jpg");
  });
  it("sem preto em estoque fica a principal", () => {
    const r = fotosDoCard(
      { cor: "Vermelho", image: "v.jpg", estoque: 10 },
      [{ cor: "Preto", image: "p.jpg", estoque: 0 }, { cor: "Azul", image: "a.jpg", estoque: 2 }],
    );
    expect(r.capa).toBe("v.jpg");
    expect(r.alternativa).toBe("a.jpg");
  });
  it("sem variantes usa a 2ª foto como alternativa", () => {
    const r = fotosDoCard({ cor: "Branco", image: "b.jpg", estoque: 1 }, [], ["b.jpg", "b2.jpg"]);
    expect(r).toEqual({ capa: "b.jpg", alternativa: "b2.jpg", corCapa: "Branco" });
  });
});
