import { beforeEach, describe, expect, it, vi } from "vitest";

const linhasPcp: Record<string, unknown>[] = [];
const updates: { tabela: string; patch: Record<string, unknown> }[] = [];
const rpcs: Record<string, unknown>[] = [];

vi.mock("@/integrations/supabase/client", () => {
  const query = (tabela: string) => {
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.eq = () => (tabela === "vw_pcp" ? Promise.resolve({ data: linhasPcp, error: null }) : Promise.resolve({ error: null }));
    q.update = (patch: Record<string, unknown>) => { updates.push({ tabela, patch }); return q; };
    q.insert = () => Promise.resolve({ error: null });
    return q;
  };
  return {
    supabase: {
      from: query,
      rpc: (_n: string, args: Record<string, unknown>) => { rpcs.push(args); return Promise.resolve({ error: null }); },
    },
  };
});

vi.mock("@/pages/sistema/useSistemaProducts", () => ({
  fetchProductGroup: async (codigo: string) => (codigo.startsWith("3422") ? [
    { id: "p1", codigo_amigavel: "3422", nome: "Caneca Térmica", is_variante: false, preco_custo: 10, tabela_precos: null, image_url: "a.jpg" },
    { id: "p2", codigo_amigavel: "3422-PRE", nome: "Caneca Térmica Preta", is_variante: true, cor: "Preto", slug: "pre" },
  ] : []),
  searchProductsParents: async () => [],
}));

vi.mock("@/utils/price", () => ({ getEffectiveUnitPrice: (_t: unknown, custo: number, qtd: number) => (qtd >= 50 ? custo * 2 : custo * 3) }));
vi.mock("@/lib/uploadMockup", () => ({ uploadAnexoPcp: async () => ({ url: "https://x/teste.jpg", tipo: "foto" }) }));

import { executarFerramenta, executarRascunho, type ContextoAssistente } from "./ferramentas";

const cliente = {
  id: "c1", nome: "Spiti Plásticos", tipo: "PJ" as const, documento: "11.222.333/0001-81",
  contatos: [{ nome: "Ana", telefone: "(48) 99999-0000", email: "ana@spiti.com" }], enderecos: [],
  createdAt: "", updatedAt: "",
};

const ctx = (extra: Partial<ContextoAssistente> = {}): ContextoAssistente => ({
  clientes: [cliente], vendedorId: "v1", usuarioNome: "Luiz", anexos: [],
  addCliente: vi.fn(), addOrcamento: vi.fn(), baixarPdf: vi.fn(async () => undefined), aprovarOrcamento: vi.fn(async () => null), ...extra,
});

beforeEach(() => { linhasPcp.length = 0; updates.length = 0; rpcs.length = 0; });

describe("montar_orcamento", () => {
  it("usa o preço do site para a quantidade e o contato do cadastro", async () => {
    const r = await executarFerramenta("montar_orcamento", JSON.stringify({
      cliente: "11222333000181", itens: [{ codigo: "3422-pre", quantidade: 50, personalizacao: "laser" }],
    }), ctx());
    expect(r.paraIa.erro).toBeUndefined();
    expect(r.rascunho?.tipo).toBe("orcamento");
    if (r.rascunho?.tipo !== "orcamento") return;
    expect(r.rascunho.itens[0]).toMatchObject({ codigoComposto: "3422-PRE", quantidade: 50, precoUnitario: 20, precoManual: false, nome: "Caneca Térmica - Preto" });
    expect(r.rascunho.contatoNome).toBe("Ana");
    expect(r.rascunho.total).toBe(1000);
  });

  it("aceita preço alterado pelo vendedor", async () => {
    const r = await executarFerramenta("montar_orcamento", JSON.stringify({
      cliente: "Spiti", itens: [{ codigo: "3422-PRE", quantidade: 10, personalizacao: "sem", preco_unitario: 25.5 }],
    }), ctx());
    if (r.rascunho?.tipo !== "orcamento") throw new Error(String(r.paraIa.erro));
    expect(r.rascunho.itens[0]).toMatchObject({ precoUnitario: 25.5, precoOriginal: 30, precoManual: true, aplicacoes: 0 });
  });

  it("pede o que falta (personalização) em vez de inventar", async () => {
    const r = await executarFerramenta("montar_orcamento", JSON.stringify({
      cliente: "Spiti", itens: [{ codigo: "3422-PRE", quantidade: 10 }],
    }), ctx());
    expect(String(r.paraIa.erro)).toMatch(/personalização/);
    expect(r.rascunho).toBeUndefined();
  });

  it("produto inexistente vira erro explicado", async () => {
    const r = await executarFerramenta("montar_orcamento", JSON.stringify({
      cliente: "Spiti", itens: [{ codigo: "9999", quantidade: 10, personalizacao: "laser" }],
    }), ctx());
    expect(String(r.paraIa.erro)).toMatch(/não encontrado/);
  });
});

const linha = (over: Record<string, unknown>) => ({
  producao_id: "i1", pedido_id: "p1", pedido_numero: "100432", produto_nome: "Garrafa", quantidade: 10,
  status: "inserir_medidas", coluna_pcp: "inserir_medidas", status_nome: "Inserir Medidas", tags: ["X"],
  teste_anexo_url: null, pagamento_nome: "Cartão 4x", pedido_pago_integral: false, item_posicao: 1, cliente: "Spiti", ...over,
});

describe("volumes", () => {
  it("monta os volumes e, ao confirmar, grava tags e manda para a Expedição", async () => {
    linhasPcp.push(linha({}));
    const r = await executarFerramenta("preparar_volumes", JSON.stringify({
      numero: "100432", volumes: [{ quantidade: 2, medida1: 32, medida2: 23, medida3: 48, peso: 18 }],
    }), ctx());
    expect(r.rascunho?.tipo).toBe("volumes");
    await executarRascunho(r.rascunho!, ctx());
    expect(updates[0].patch.tags).toEqual(["2V 32X23X48 / 18KG", "PAGO 100% CARTÃO"]);
    expect(rpcs[0]).toMatchObject({ p_producao_id: "i1" });
  });

  it("recusa quando nenhum produto está em Inserir Medidas", async () => {
    linhasPcp.push(linha({ status: "a_produzir", coluna_pcp: "em_producao" }));
    const r = await executarFerramenta("preparar_volumes", JSON.stringify({
      numero: "100432", volumes: [{ quantidade: 1, medida1: 1, medida2: 1, medida3: 1, peso: 1 }],
    }), ctx());
    expect(String(r.paraIa.erro)).toMatch(/Inserir Medidas/);
  });
});

describe("teste", () => {
  it("exige foto anexada", async () => {
    linhasPcp.push(linha({}));
    const r = await executarFerramenta("preparar_anexo_teste", JSON.stringify({ numero: "100432" }), ctx());
    expect(String(r.paraIa.erro)).toMatch(/foto/);
  });

  it("pergunta qual produto quando o pedido tem mais de um", async () => {
    linhasPcp.push(linha({}), linha({ producao_id: "i2", item_posicao: 2, produto_nome: "Mochila" }));
    const foto = new File(["x"], "t.jpg", { type: "image/jpeg" });
    const r = await executarFerramenta("preparar_anexo_teste", JSON.stringify({ numero: "100432" }), ctx({ anexos: [foto] }));
    expect(String(r.paraIa.erro)).toMatch(/mais de um produto/);
    const r2 = await executarFerramenta("preparar_anexo_teste", JSON.stringify({ numero: "100432", produtos: [2] }), ctx({ anexos: [foto] }));
    if (r2.rascunho?.tipo !== "teste") throw new Error("sem rascunho");
    expect(r2.rascunho.alvos.map(a => a.produto_nome)).toEqual(["Mochila"]);
    await executarRascunho(r2.rascunho, ctx({ anexos: [foto] }));
    expect(updates[0].patch).toMatchObject({ teste_anexo_url: "https://x/teste.jpg", tags: ["X", "TESTE ENVIADO"] });
  });
});

describe("mover_etapa", () => {
  it("coletado e enviado: só itens da Expedição, com dados do pedido no cartão", async () => {
    linhasPcp.push(
      linha({ status: "aguardando_coleta", coluna_pcp: "aguardando_coleta", pedido_total: 2575.16 }),
      linha({ producao_id: "i2", item_posicao: 2, status: "a_produzir", coluna_pcp: "em_producao" }),
    );
    const r = await executarFerramenta("mover_etapa", JSON.stringify({ numero: "100432", etapa: "coletado_enviado" }), ctx());
    if (r.rascunho?.tipo !== "mover") throw new Error(String(r.paraIa.erro));
    expect(r.rascunho.alvos.map(a => a.producao_id)).toEqual(["i1"]);
    expect(r.paraIa.ficam_de_fora).toHaveLength(1);
    await executarRascunho(r.rascunho, ctx());
    expect(rpcs[0]).toMatchObject({ p_producao_id: "i1", p_status: "coletado_enviado" });
  });

  it("bloqueia produção finalizada sem a foto da produção", async () => {
    linhasPcp.push(linha({ status: "a_produzir", coluna_pcp: "em_producao", producao_anexo_url: null }));
    const r = await executarFerramenta("mover_etapa", JSON.stringify({ numero: "100432", etapa: "producao_finalizada" }), ctx());
    expect(String(r.paraIa.erro)).toMatch(/Produção Finalizada/);
  });

  it("produção finalizada de terceirizado ganha COLETAR TERCEIRIZADA", async () => {
    linhasPcp.push(linha({ status: "a_produzir_terceirizada", coluna_pcp: "em_producao_terceirizada", producao_anexo_url: "x", tags: ["TERCEIRIZADA ABC"], local_producao: "terceirizada" }));
    const r = await executarFerramenta("mover_etapa", JSON.stringify({ numero: "100432", etapa: "producao_finalizada" }), ctx());
    await executarRascunho(r.rascunho!, ctx());
    expect(updates[0].patch.tags).toEqual(["TERCEIRIZADA ABC", "COLETAR TERCEIRIZADA"]);
    expect(rpcs[0]).toMatchObject({ p_status: "producao_finalizada" });
  });
});

describe("responder_teste", () => {
  it("aprovado: TESTE APROVADO e vai para A Produzir", async () => {
    linhasPcp.push(linha({ status: "aguardando_aprovacao_teste", coluna_pcp: "teste_enviado", tags: ["PROD. GALPÃO", "TESTE ENVIADO"] }));
    const r = await executarFerramenta("responder_teste", JSON.stringify({ numero: "100432", resultado: "aprovado" }), ctx());
    await executarRascunho(r.rascunho!, ctx());
    expect(updates[0].patch.tags).toEqual(["PROD. GALPÃO", "TESTE APROVADO"]);
    expect(rpcs[0]).toMatchObject({ p_status: "a_produzir" });
  });

  it("recusado sem motivo: pergunta o motivo", async () => {
    linhasPcp.push(linha({ status: "aguardando_aprovacao_teste", coluna_pcp: "teste_enviado" }));
    const r = await executarFerramenta("responder_teste", JSON.stringify({ numero: "100432", resultado: "recusado" }), ctx());
    expect(String(r.paraIa.erro)).toMatch(/motivo/);
  });
});
