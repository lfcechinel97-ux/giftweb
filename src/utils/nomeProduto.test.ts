import { describe, expect, it } from "vitest";
import { nomeProduto } from "./nomeProduto";

describe("nomeProduto", () => {
  it("primeira letra de cada palavra maiúscula", () => {
    expect(nomeProduto("MOCHILA ATLAS USB 20L")).toBe("Mochila Atlas USB 20L");
  });
  it("medidas e ligações", () => {
    expect(nomeProduto("CANECA TÉRMICA 1,2L")).toBe("Caneca Térmica 1,2L");
    expect(nomeProduto("COPO INOX 500ML COM TAMPA")).toBe("Copo Inox 500ml com Tampa");
    expect(nomeProduto("POWER BANK 10.000MAH")).toBe("Power Bank 10.000mAh");
    expect(nomeProduto("SACOLA TNT 28X22")).toBe("Sacola TNT 28x22");
  });
  it("siglas, códigos e abreviações", () => {
    expect(nomeProduto("CADERNO A5 CAPA PU")).toBe("Caderno A5 Capa PU");
    expect(nomeProduto("BONÉ C/ ABA CURVA")).toBe("Boné c/ Aba Curva");
    expect(nomeProduto("FONE TWS (BLUETOOTH)")).toBe("Fone TWS (Bluetooth)");
  });
  it("primeira palavra sempre maiúscula, hífen e nome já editado", () => {
    expect(nomeProduto("DE MESA")).toBe("De Mesa");
    expect(nomeProduto("CABO USB-C")).toBe("Cabo USB-C");
    expect(nomeProduto("Kit churrasco 3 peças")).toBe("Kit Churrasco 3 Peças");
    expect(nomeProduto(null)).toBe("");
  });
});
