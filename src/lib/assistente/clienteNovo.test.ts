import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/pages/sistema/useSistemaProducts", () => ({
  fetchProductGroup: async () => [
    { id: "p1", codigo_amigavel: "01320", nome: "Mochila de Nylon USB 20L", is_variante: false, preco_custo: 10, tabela_precos: null },
    { id: "p2", codigo_amigavel: "01320-PRE", nome: "Mochila Preta", is_variante: true, cor: "Preto", slug: "pre" },
  ],
  searchProductsParents: async () => [],
}));
vi.mock("@/utils/price", () => ({ getEffectiveUnitPrice: () => 73.5 }));
vi.mock("@/lib/uploadMockup", () => ({ uploadAnexoPcp: vi.fn() }));
vi.mock("@/pages/sistema/cnpj", async (orig) => ({
  ...(await orig<typeof import("@/pages/sistema/cnpj")>()),
  fetchCNPJ: async () => ({
    cnpj: "43956926000168", razao_social: "LUKATI UTILIDADES LTDA", nome_fantasia: "LUKATI UTILIDADES",
    ddd_telefone_1: "11987654321", email: "contato@lukati.com", municipio: "São Paulo", uf: "SP",
  }),
}));

import { executarFerramenta, type ContextoAssistente } from "./ferramentas";

const ctx: ContextoAssistente = {
  clientes: [], vendedorId: null, usuarioNome: "Luiz", anexos: [],
  addCliente: vi.fn(), addOrcamento: vi.fn(), baixarPdf: vi.fn(), aprovarOrcamento: vi.fn(),
};
const itens = [{ codigo: "01320-PRE", quantidade: 50, personalizacao: "dtf_textil" }];

describe("orçamento para CNPJ ainda não cadastrado", () => {
  it("devolve os dados da Receita, já sugere o celular/e-mail e deixa claro que não há botão", async () => {
    const r = await executarFerramenta("montar_orcamento", JSON.stringify({ cliente: "43956926000168", itens }), ctx);
    expect(r.rascunho).toBeUndefined();
    expect(String(r.paraIa.erro)).toMatch(/ainda NÃO está cadastrado/);
    expect(String(r.paraIa.erro)).toMatch(/nome do contato/);
    expect(String(r.paraIa.erro)).not.toMatch(/WhatsApp/);
    expect(r.paraIa).toMatchObject({ whatsapp_ja_preenchido: "(11) 98765-4321", email_ja_preenchido: "contato@lukati.com" });
    expect(String(r.paraIa.cartao)).toMatch(/NENHUM/);
  });

  it("com o nome do contato, monta o cartão do cliente novo", async () => {
    const r = await executarFerramenta("montar_orcamento", JSON.stringify({ cliente: "43956926000168", contato_nome: "Paula", itens }), ctx);
    if (r.rascunho?.tipo !== "orcamento") throw new Error(String(r.paraIa.erro));
    expect(r.rascunho.clienteNovo?.nome).toBe("LUKATI UTILIDADES");
    expect(r.rascunho.whatsapp).toBe("(11) 98765-4321");
    expect(r.rascunho.total).toBe(3675);
  });
});
