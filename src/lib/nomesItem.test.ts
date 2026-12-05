import { describe, expect, it } from "vitest";
import { separarNomes } from "./nomesItem";

describe("separarNomes", () => {
  it("um por linha, ignorando vazias e espaços", () => {
    expect(separarNomes("MARCELO\n GUSTAVO \n\nA.THIAGO\r\nALEX")).toEqual(["MARCELO", "GUSTAVO", "A.THIAGO", "ALEX"]);
  });
  it("colunas de planilha (tab) e ponto e vírgula", () => {
    expect(separarNomes("ANA\tJOÃO;PEDRO")).toEqual(["ANA", "JOÃO", "PEDRO"]);
  });
  it("vírgula só separa quando veio numa linha só", () => {
    expect(separarNomes("Ana, Bia, Caio")).toEqual(["Ana", "Bia", "Caio"]);
    expect(separarNomes("Silva, João\nSouza, Maria")).toEqual(["Silva, João", "Souza, Maria"]);
  });
  it("tira numeração e marcadores", () => {
    expect(separarNomes("1. Ana\n2) Bia\n03 - Caio\n- Davi\n• Eva")).toEqual(["Ana", "Bia", "Caio", "Davi", "Eva"]);
  });
  it("não corta nome que começa com número sem marcador", () => {
    expect(separarNomes("3º SGT SILVA")).toEqual(["3º SGT SILVA"]);
  });
});
