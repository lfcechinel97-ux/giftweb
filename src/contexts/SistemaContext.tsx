import React, { createContext, useContext, useMemo, useState, useEffect, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { carregarCatalogoStatus } from "@/lib/statusPedido";
import { obterPerfil, vendedorRestritoDe } from "@/hooks/useUserRole";
import type { TipoPersonalizacao } from "@/lib/personalizacao";

// Helper: surface DB write errors to the user (otherwise inserts fail silently and data "disappears" on reload)
const reportDbError = (label: string) => (res: any) => {
  if (res?.error) {
    console.error(`[Sistema] ${label} falhou:`, res.error);
    toast.error(`Não foi possível salvar (${label}). ${res.error.message || ""}`);
  }
};

// Helper: every DB write goes through here — blocks writes without an authenticated
// session (RLS would silently reject them) and always surfaces errors.
const dbWrite = async (label: string, fn: () => PromiseLike<any>): Promise<any> => {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      console.error(`[Sistema] ${label}: gravação bloqueada — sem sessão autenticada`);
      toast.error(`Não foi possível salvar (${label}): sessão expirada. Faça login novamente em /admin/login.`);
      return { error: { message: "Sessão expirada" } };
    }
    const res: any = await fn();
    reportDbError(label)(res);
    return res;
  } catch (e: any) {
    console.error(`[Sistema] ${label} falhou:`, e);
    toast.error(`Não foi possível salvar (${label}). ${e?.message || ""}`);
    return { error: e };
  }
};

export const formatBRL = (valor: number | null | undefined): string => {
  if (valor == null || isNaN(valor)) return "—";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor);
};

export type Product = Tables<"products_cache">;

export type TipoPessoa = "PF" | "PJ";

export interface Endereco {
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export interface Cliente {
  id: string;
  nome: string;
  tipo: TipoPessoa;
  documento: string;
  ie?: string;
  contatos: { nome?: string; telefone: string; email?: string }[];
  enderecos: Endereco[];
  observacoes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LookupItem {
  id: string;
  nome: string;
  ativo?: boolean;
  meta?: Record<string, any>;
}

export interface Transportadora extends LookupItem {
  tipoFrete?: "CIF" | "FOB";
  prazoEntrega?: number;
}

export interface QuoteItem {
  id: string;
  tipo: "produto" | "manual";
  produtoId?: string;
  codigoComposto?: string;
  varianteSlug?: string;
  nome: string;
  descricao?: string;
  quantidade: number;
  precoUnitario: number;
  precoOriginal: number;
  precoManual: boolean;
  precoCusto?: number;
  tabelaPrecos?: any;
  imagem?: string;
  mockupImagem?: string;
  altura?: number;
  diametro?: number;
  observacao?: string;
  personalizacao?: TipoPersonalizacao;
  aplicacoes?: number;
}

export type OrcamentoStatus = "aberto" | "aprovado" | "cancelado";

export interface ClienteSnapshot {
  nome: string;
  tipo: TipoPessoa;
  documento: string;
  ie?: string;
  endereco?: Endereco;
  contato?: { nome?: string; telefone?: string; email?: string };
}

export interface Orcamento {
  id: string;
  numero: string;
  clienteId: string;
  clienteSnapshot?: ClienteSnapshot;
  contatoNome?: string;
  contatoTelefone?: string;
  contatoEmail?: string;
  vendedorId?: string;
  origemId?: string;
  itens: QuoteItem[];
  subtotal: number;
  freteTipo: "CIF" | "FOB" | null;
  freteValor: number;
  transportadoraId?: string;
  prazoEntrega?: number;
  /** Prazo em faixa ("10 a 15 dias úteis"): prazoEntrega = de, este = até. */
  prazoEntregaAte?: number | null;
  pagamentoId?: string;
  observacoes?: string;
  status: "aberto" | "aprovado" | "cancelado";
  createdAt: string;
  updatedAt: string;
  aprovadoEm?: string;
  anexoUrl?: string;
  prazoProducaoDias?: number;
  dataProduzirAte?: string;
  dataDespacharAte?: string;
}

export interface PedidoItem {
  id: string;
  produtoId?: string;
  codigoComposto?: string;
  varianteSlug?: string;
  nome: string;
  quantidade: number;
  precoUnitario: number;
  total: number;
  mockupImagem?: string;
  imagem?: string;
  observacao?: string;
  /** Arquivo de arte/logo do cliente pra personalização — separado do
      mockup (foto do produto pronto): este é o insumo, aquele é o
      resultado. Campo novo dentro do jsonb, sem migration. */
  arteAnexoUrl?: string;
  /** Todas as artes/logos do item (pode ser mais de uma). `arteAnexoUrl`
      continua sendo a primeira, por compatibilidade. Ver src/lib/artesItem.ts. */
  artesAnexos?: { url: string; nome: string }[];
  /** Nomes da gravação (um por peça), separados da observação. Undefined =
      item sem nomes; [] = caixa "Nomes" marcada, ainda vazia. */
  nomes?: string[];
  personalizacao?: TipoPersonalizacao;
  aplicacoes?: number;
  /** Item trazido do Calcme na migração: mantém o nome de lá, sem vínculo com o catálogo. */
  origemCalcme?: boolean;
}

export interface Pedido {
  id: string;
  numero: string;
  orcamentoId: string;
  clienteId: string;
  clienteSnapshot?: ClienteSnapshot;
  contatoNome?: string;
  contatoTelefone?: string;
  contatoEmail?: string;
  vendedorId?: string;
  itens: PedidoItem[];
  subtotal: number;
  freteTipo: "CIF" | "FOB" | null;
  freteValor: number;
  total: number;
  transportadoraId?: string;
  prazoEntrega?: number;
  pagamentoId?: string;
  observacoes?: string;
  /** slug de sistema_status — catálogo editável, não união fechada. */
  status: string;
  createdAt: string;
  updatedAt: string;
  prazoProducaoDias?: number;
  dataProduzirAte?: string;
  dataDespacharAte?: string;
  /* Integração Calcme (presentes só em pedidos importados) */
  calcmeOrderId?: string | null;
  calcmeOrderIdint?: number | null;
  calcmeStatus?: string | null;
  calcmeVendedorNome?: string | null;
  calcmeDataEntrega?: string | null;
}

export interface StockAdjustment {
  id: string;
  produtoId: string;
  codigoComposto: string;
  varianteSlug?: string;
  tipo: "reserva" | "ajuste";
  quantidade: number;
  motivo: string;
  orcamentoId?: string;
  pedidoId?: string;
  createdAt: string;
  createdBy?: string;
}

export interface SistemaData {
  orcamentos: Orcamento[];
  pedidos: Pedido[];
  clientes: Cliente[];
  vendedores: LookupItem[];
  meiosPagamento: LookupItem[];
  transportadoras: Transportadora[];
  origens: LookupItem[];
  ajustesEstoque: StockAdjustment[];
}

interface SistemaContextType extends SistemaData {
  loading: boolean;
  orcamentosTotal: number;
  pedidosTotal: number;
  refreshOrcamentos: (opts?: {
    vendedorId?: string | null;
    status?: string | null;
    search?: string | null;
    cliente?: string | null;
    dataInicio?: string | null;
    dataFim?: string | null;
    page?: number;
    pageSize?: number;
  }) => Promise<{ rows: Orcamento[]; total: number }>;
  /* Pedidos com paginação e filtros aplicados no SERVIDOR */
  refreshPedidos: (opts?: {
    status?: string | null;
    search?: string | null;
    dataInicio?: string | null;
    dataFim?: string | null;
    page?: number;
    pageSize?: number;
    ids?: string[];
    ordenacao?: "recente" | "antigo";
  }) => Promise<{ rows: Pedido[]; total: number }>;
  /* Carregadores sob demanda — a carga inicial traz só o bootstrap */
  ensureClientes: () => Promise<void>;
  ensurePedidos: () => Promise<void>;
  ensureAjustes: () => Promise<void>;
  fetchOrcamentoCompleto: (id: string) => Promise<Orcamento | null>;
  fetchOrcamentosItens: (ids: string[]) => Promise<void>;


  addOrcamento: (o: Omit<Orcamento, "id" | "numero" | "createdAt" | "updatedAt">) => Promise<Orcamento>;
  updateOrcamento: (id: string, changes: Partial<Orcamento>) => Promise<void>;
  removeOrcamento: (id: string) => void;
  aprovarOrcamento: (id: string) => Promise<Pedido | null>;
  updatePedido: (id: string, changes: Partial<Pedido>) => void;
  addCliente: (c: Omit<Cliente, "id" | "createdAt" | "updatedAt">) => Cliente;
  updateCliente: (id: string, changes: Partial<Cliente>) => void;
  removeCliente: (id: string) => void;
  addVendedor: (nome: string) => LookupItem;
  updateVendedor: (id: string, nome: string) => void;
  removeVendedor: (id: string) => void;
  toggleVendedorAtivo: (id: string) => void;
  addMeioPagamento: (nome: string) => LookupItem;
  updateMeioPagamento: (id: string, nome: string) => void;
  removeMeioPagamento: (id: string) => void;
  toggleMeioPagamentoAtivo: (id: string) => void;
  addTransportadora: (nome: string, tipoFrete?: "CIF" | "FOB", prazoEntrega?: number) => Transportadora;
  updateTransportadora: (id: string, nome: string, tipoFrete?: "CIF" | "FOB", prazoEntrega?: number) => void;
  removeTransportadora: (id: string) => void;
  toggleTransportadoraAtivo: (id: string) => void;
  addOrigem: (nome: string) => LookupItem;
  updateOrigem: (id: string, nome: string) => void;
  removeOrigem: (id: string) => void;
  toggleOrigemAtivo: (id: string) => void;
  currentVendedor: LookupItem | null;
  setCurrentVendedor: (v: LookupItem | null) => void;
  getEstoqueDisponivel: (produtoId: string, codigoComposto: string) => number;
}


const VENDEDOR_KEY = `sistema_vendedor_v1`;
const LEGACY_KEY = `sistema_data_v1`;

const emptyData: SistemaData = {
  orcamentos: [], pedidos: [], clientes: [], vendedores: [],
  meiosPagamento: [], transportadoras: [], origens: [], ajustesEstoque: [],
};

const SistemaContext = createContext<SistemaContextType | null>(null);

const arr = <T,>(value: any): T[] => Array.isArray(value) ? value : [];

// ---------- mappers ----------
const mapVendedor = (r: any): LookupItem => ({ id: r.id, nome: r.nome, ativo: r.ativo, meta: r.meta ?? undefined });
const mapMeio = mapVendedor;
const mapOrigem = mapVendedor;
const mapTransp = (r: any): Transportadora => ({
  id: r.id, nome: r.nome, ativo: r.ativo,
  tipoFrete: r.tipo_frete ?? undefined, prazoEntrega: r.prazo_entrega ?? undefined,
});
export const mapCliente = (r: any): Cliente => ({
  id: r.id, nome: r.nome, tipo: r.tipo, documento: r.documento, ie: r.ie ?? undefined,
  contatos: r.contatos ?? [], enderecos: r.enderecos ?? [], observacoes: r.observacoes ?? undefined,
  createdAt: r.created_at, updatedAt: r.updated_at,
});
const mapOrcamento = (r: any): Orcamento => ({
  id: r.id, numero: r.numero, clienteId: r.cliente_id ?? "",
  clienteSnapshot: r.cliente_snapshot ?? undefined,
  contatoNome: r.contato_nome ?? undefined, contatoTelefone: r.contato_telefone ?? undefined,
  contatoEmail: r.contato_email ?? undefined, vendedorId: r.vendedor_id ?? undefined,
  origemId: r.origem_id ?? undefined, itens: r.itens ?? [], subtotal: Number(r.subtotal ?? 0),
  freteTipo: r.frete_tipo ?? null, freteValor: Number(r.frete_valor ?? 0),
  transportadoraId: r.transportadora_id ?? undefined, prazoEntrega: r.prazo_entrega ?? undefined,
  prazoEntregaAte: r.prazo_entrega_ate ?? undefined,
  pagamentoId: r.pagamento_id ?? undefined, observacoes: r.observacoes ?? undefined,
  status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
  aprovadoEm: r.aprovado_em ?? undefined, anexoUrl: r.anexo_url ?? undefined,
  prazoProducaoDias: r.prazo_producao_dias ?? undefined,
  dataProduzirAte: r.data_produzir_ate ?? undefined,
  dataDespacharAte: r.data_despachar_ate ?? undefined,
});
/* Banco ainda sem a coluna prazo_entrega_ate (migration não aplicada): grava
   sem ela em vez de falhar o orçamento inteiro. */
const semPrazoAteSeFaltarColuna = async (payload: any, gravar: (p: any) => PromiseLike<any>) => {
  const res: any = await gravar(payload);
  if (res?.error && "prazo_entrega_ate" in payload && /prazo_entrega_ate/.test(res.error.message ?? "")) {
    const { prazo_entrega_ate: _ignorado, ...resto } = payload;
    return gravar(resto);
  }
  return res;
};

const orcamentoToDb = (o: Partial<Orcamento>): any => {
  const out: any = {};
  if (o.id !== undefined) out.id = o.id;
  if (o.numero !== undefined) out.numero = o.numero;
  if (o.clienteId !== undefined) out.cliente_id = o.clienteId || null;
  if (o.clienteSnapshot !== undefined) out.cliente_snapshot = o.clienteSnapshot as any;
  if (o.contatoNome !== undefined) out.contato_nome = o.contatoNome ?? null;
  if (o.contatoTelefone !== undefined) out.contato_telefone = o.contatoTelefone ?? null;
  if (o.contatoEmail !== undefined) out.contato_email = o.contatoEmail ?? null;
  if (o.vendedorId !== undefined) out.vendedor_id = o.vendedorId ?? null;
  if (o.origemId !== undefined) out.origem_id = o.origemId ?? null;
  if (o.itens !== undefined) out.itens = o.itens as any;
  if (o.subtotal !== undefined) out.subtotal = o.subtotal;
  if (o.freteTipo !== undefined) out.frete_tipo = o.freteTipo;
  if (o.freteValor !== undefined) out.frete_valor = o.freteValor;
  if (o.transportadoraId !== undefined) out.transportadora_id = o.transportadoraId ?? null;
  if (o.prazoEntrega !== undefined) out.prazo_entrega = o.prazoEntrega ?? null;
  if (o.prazoEntregaAte !== undefined) out.prazo_entrega_ate = o.prazoEntregaAte ?? null;
  if (o.pagamentoId !== undefined) out.pagamento_id = o.pagamentoId ?? null;
  if (o.observacoes !== undefined) out.observacoes = o.observacoes ?? null;
  if (o.status !== undefined) out.status = o.status;
  if (o.aprovadoEm !== undefined) out.aprovado_em = o.aprovadoEm ?? null;
  if (o.anexoUrl !== undefined) out.anexo_url = o.anexoUrl ?? null;
  out.updated_at = new Date().toISOString();
  return out;
};
export const mapPedido = (r: any): Pedido => ({
  id: r.id, numero: r.numero, orcamentoId: r.orcamento_id ?? "",
  clienteId: r.cliente_id ?? "",
  clienteSnapshot: r.cliente_snapshot ?? undefined,
  contatoNome: r.contato_nome ?? undefined,
  contatoTelefone: r.contato_telefone ?? undefined, contatoEmail: r.contato_email ?? undefined,
  vendedorId: r.vendedor_id ?? undefined, itens: r.itens ?? [],
  subtotal: Number(r.subtotal ?? 0), freteTipo: r.frete_tipo ?? null,
  freteValor: Number(r.frete_valor ?? 0), total: Number(r.total ?? 0),
  transportadoraId: r.transportadora_id ?? undefined, prazoEntrega: r.prazo_entrega ?? undefined,
  pagamentoId: r.pagamento_id ?? undefined, observacoes: r.observacoes ?? undefined,
  status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
  prazoProducaoDias: r.prazo_producao_dias ?? undefined,
  dataProduzirAte: r.data_produzir_ate ?? undefined,
  dataDespacharAte: r.data_despachar_ate ?? undefined,
  calcmeOrderId: r.calcme_order_id ?? undefined,
  calcmeOrderIdint: r.calcme_order_idint ?? undefined,
  calcmeStatus: r.calcme_status ?? undefined,
  calcmeVendedorNome: r.calcme_vendedor_nome ?? undefined,
  calcmeDataEntrega: r.calcme_data_entrega ?? undefined,
});
const pedidoToDb = (p: Partial<Pedido>): any => {
  const out: any = {};
  if (p.id !== undefined) out.id = p.id;
  if (p.numero !== undefined) out.numero = p.numero;
  if (p.orcamentoId !== undefined) out.orcamento_id = p.orcamentoId ?? null;
  if (p.clienteId !== undefined) out.cliente_id = p.clienteId || null;
  if (p.clienteSnapshot !== undefined) out.cliente_snapshot = p.clienteSnapshot as any;
  if (p.contatoNome !== undefined) out.contato_nome = p.contatoNome ?? null;
  if (p.contatoTelefone !== undefined) out.contato_telefone = p.contatoTelefone ?? null;
  if (p.contatoEmail !== undefined) out.contato_email = p.contatoEmail ?? null;
  if (p.vendedorId !== undefined) out.vendedor_id = p.vendedorId ?? null;
  if (p.itens !== undefined) out.itens = p.itens as any;
  if (p.subtotal !== undefined) out.subtotal = p.subtotal;
  if (p.freteTipo !== undefined) out.frete_tipo = p.freteTipo;
  if (p.freteValor !== undefined) out.frete_valor = p.freteValor;
  if (p.total !== undefined) out.total = p.total;
  if (p.transportadoraId !== undefined) out.transportadora_id = p.transportadoraId ?? null;
  if (p.prazoEntrega !== undefined) out.prazo_entrega = p.prazoEntrega ?? null;
  if (p.pagamentoId !== undefined) out.pagamento_id = p.pagamentoId ?? null;
  if (p.observacoes !== undefined) out.observacoes = p.observacoes ?? null;
  if (p.status !== undefined) out.status = p.status;
  if (p.prazoProducaoDias !== undefined) out.prazo_producao_dias = p.prazoProducaoDias;
  if (p.dataProduzirAte !== undefined) out.data_produzir_ate = p.dataProduzirAte ?? null;
  if (p.dataDespacharAte !== undefined) out.data_despachar_ate = p.dataDespacharAte ?? null;
  out.updated_at = new Date().toISOString();
  return out;
};

export const SistemaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  /* O cache do React Query vive FORA da árvore de componentes: mesmo que o
     provider seja remontado, as listas já buscadas são servidas na hora. */
  const qc = useQueryClient();
  const [data, setData] = useState<SistemaData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [currentVendedor, setCurrentVendedorState] = useState<LookupItem | null>(() => {
    try { const raw = localStorage.getItem(VENDEDOR_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
  });

  useEffect(() => {
    try {
      if (currentVendedor) localStorage.setItem(VENDEDOR_KEY, JSON.stringify(currentVendedor));
      else localStorage.removeItem(VENDEDOR_KEY);
    } catch {}
  }, [currentVendedor]);

  const migratedRef = useRef(false);
  const loadedRef = useRef(false);
  const [orcamentosTotal, setOrcamentosTotal] = useState(0);
  const [pedidosTotal, setPedidosTotal] = useState(0);


  const reconcileCurrentVendedor = useCallback((vendedores: LookupItem[]) => {
    setCurrentVendedorState(prev => {
      if (prev) {
        const fresh = vendedores.find(v => v.id === prev.id);
        if (fresh) return fresh;
        return vendedores.length > 0 ? null : prev;
      }

      const ativos = vendedores.filter(v => v.ativo !== false);
      return ativos.length === 1 ? ativos[0] : null;
    });
  }, []);

  /* Só a busca mais recente atualiza a lista: digitando rápido, uma resposta
     antiga que chega depois não sobrescreve o resultado do filtro atual. */
  const orcamentosSeqRef = useRef(0);
  const refreshOrcamentos = useCallback(async (opts?: {
    vendedorId?: string | null;
    status?: string | null;
    search?: string | null;
    cliente?: string | null;
    dataInicio?: string | null;
    dataFim?: string | null;
    page?: number;
    pageSize?: number;
  }): Promise<{ rows: Orcamento[]; total: number }> => {
    // Todos os filtros vão para o SERVIDOR, aplicados ANTES do recorte da página.
    // fetchQuery serve do cache do React Query (60s) quando os mesmos filtros
    // já foram buscados — voltar para a tela não gera nova requisição.
    const seq = ++orcamentosSeqRef.current;
    const restrito = vendedorRestritoDe(await obterPerfil(qc));
    const { data: payload, error } = await qc.fetchQuery({
      queryKey: ["sistema", "orcamentos", "list", opts ?? null, restrito],
      staleTime: 60 * 1000,
      queryFn: () => supabase.rpc("sistema_list_orcamentos", {
        /* Restrito a 1 vendedor: igual antes. A vários (usuário vinculado a
           mais de um): filtra pela lista -- ou só por um deles, se escolheu
           no filtro. */
        ...(() => {
          const escolhido = opts?.vendedorId || null;
          if (!restrito) return { p_vendedor_id: escolhido };
          if (restrito.length === 1) return { p_vendedor_id: restrito[0] };
          if (escolhido && restrito.includes(escolhido)) return { p_vendedor_id: escolhido };
          return { p_vendedor_id: null, p_vendedor_ids: restrito };
        })(),
        p_status: opts?.status && opts.status !== "todos" ? opts.status : null,
        p_search: opts?.search || null,
        p_cliente: opts?.cliente || null,
        p_data_inicio: opts?.dataInicio || null,
        p_data_fim: opts?.dataFim || null,
        p_page: opts?.page ?? 1,
        p_page_size: opts?.pageSize ?? 10,
      } as any),
    });


    if (error) {
      console.error("[Sistema] carregar orçamentos falhou:", error);
      toast.error(`Não foi possível carregar os orçamentos. ${error.message || ""}`);
      throw error;
    }

    const rows = arr<any>((payload as any)?.rows).map(mapOrcamento);
    const total = Number((payload as any)?.total_count ?? rows.length);
    if (seq !== orcamentosSeqRef.current) return { rows, total };
    setData(prev => {
      // Preserva itens já carregados (a função leve devolve itens vazios)
      const prevById = new Map(prev.orcamentos.map(o => [o.id, o]));
      const merged = rows.map(r => {
        const prevOrc = prevById.get(r.id);
        return prevOrc && prevOrc.itens.length > 0 ? { ...r, itens: prevOrc.itens } : r;
      });
      return { ...prev, orcamentos: merged };
    });
    setOrcamentosTotal(total);
    return { rows, total };
  }, [qc]);


  const fetchOrcamentoCompleto = useCallback(async (id: string): Promise<Orcamento | null> => {
    const { data, error } = await supabase.rpc("sistema_get_orcamento", { p_id: id });
    if (error) {
      console.error("[Sistema] carregar orçamento falhou:", error);
      toast.error(`Não foi possível abrir o orçamento. ${error.message || ""}`);
      return null;
    }
    if (!data) return null;
    const full = mapOrcamento(data as any);
    setData(prev => ({
      ...prev,
      orcamentos: prev.orcamentos.map(o => o.id === id ? { ...o, ...full } : o),
    }));
    return full;
  }, []);

  // Busca em LOTE os itens de vários orçamentos (1 requisição em vez de N)
  const fetchOrcamentosItens = useCallback(async (ids: string[]): Promise<void> => {
    if (ids.length === 0) return;
    const { data, error } = await supabase
      .from("sistema_orcamentos")
      .select("id,itens")
      .in("id", ids);
    if (error || !data) {
      if (error) console.error("[Sistema] carregar itens dos orçamentos falhou:", error);
      return;
    }
    const byId = new Map(data.map((r: any) => [r.id, arr<QuoteItem>(r.itens)]));
    setData(prev => ({
      ...prev,
      orcamentos: prev.orcamentos.map(o => {
        const itens = byId.get(o.id);
        return itens && itens.length > 0 && o.itens.length === 0 ? { ...o, itens } : o;
      }),
    }));
  }, []);


  /* ---------- Carregadores sob demanda ----------
     A carga inicial traz SÓ o bootstrap. Clientes, pedidos e ajustes de
     estoque são buscados pela primeira tela que precisa deles, uma única
     vez por sessão (guarda contra chamadas simultâneas). */
  const ensureClientes = useCallback(async () => {
    // Cache do React Query: sobrevive à remontagem do provider (troca de rota).
    const { data: rows, error } = await qc.fetchQuery({
      queryKey: ["sistema", "clientes"],
      staleTime: 5 * 60 * 1000,
      queryFn: () => supabase.from("sistema_clientes").select("*").order("nome"),
    });
    if (error) {
      console.error("[Sistema] carregar clientes falhou:", error);
      toast.error(`Não foi possível carregar os clientes. ${error.message || ""}`);
      return;
    }
    setData(prev => ({ ...prev, clientes: (rows ?? []).map(mapCliente) }));
  }, [qc]);

  /* Pedidos: paginação e filtros no SERVIDOR (antes: 500 registros com o
     jsonb `itens` embutido em cada linha — ~4s de espera). */
  const refreshPedidos = useCallback(async (opts?: {
    status?: string | null;
    search?: string | null;
    dataInicio?: string | null;
    dataFim?: string | null;
    page?: number;
    pageSize?: number;
    /** Restringe aos pedidos com este id — usado pelas abas de etapa do
     *  PCP (um pedido pode ter produtos em mais de uma etapa; a lista de
     *  ids vem de `sistema_pedidos_ids_por_coluna`). `[]` explícito = "sem
     *  resultado" (não busca nada); `undefined`/omitido = sem restrição. */
    ids?: string[];
    ordenacao?: "recente" | "antigo";
  }): Promise<{ rows: Pedido[]; total: number }> => {
    const page = opts?.page ?? 1;
    const pageSize = opts?.pageSize ?? 10;
    const from = (page - 1) * pageSize;

    if (opts?.ids && opts.ids.length === 0) {
      setData(prev => ({ ...prev, pedidos: [] }));
      setPedidosTotal(0);
      return { rows: [], total: 0 };
    }

    const restrito = vendedorRestritoDe(await obterPerfil(qc));
    const termo = (opts?.search || "").trim();
    /* "Buscar por cliente" precisa achar pelo NOME do cliente cadastrado, não
       só pelo contato avulso do pedido (contato_nome) -- a maioria dos
       pedidos tem cliente_id e nada em contato_nome. Resolve os ids que
       batem pelo nome antes de montar o filtro. */
    let clienteIdsAchados: string[] = [];
    /* Busca de verdade é no servidor (sistema_buscar_pedidos): nº, cliente,
       documento, contato e PRODUTO, sem diferenciar acento. Se a função
       ainda não existir no banco, cai na busca antiga mais simples. */
    let idsBusca: string[] | null = null;
    if (termo) {
      const { data: achados, error: erroBusca } = await supabase.rpc("sistema_buscar_pedidos" as any, { p_termo: termo });
      if (!erroBusca) {
        idsBusca = ((achados as string[] | null) ?? []).map(String);
      } else {
        const { data } = await supabase.from("sistema_clientes").select("id").ilike("nome", `%${termo}%`).limit(50);
        clienteIdsAchados = (data ?? []).map((c: { id: string }) => c.id);
      }
    }
    if (idsBusca) {
      const daAba = opts?.ids ? new Set(opts.ids) : null;
      const finais = daAba ? idsBusca.filter(id => daAba.has(id)) : idsBusca;
      if (finais.length === 0) {
        setData(prev => ({ ...prev, pedidos: [] }));
        setPedidosTotal(0);
        return { rows: [], total: 0 };
      }
      opts = { ...opts, ids: finais };
    }
    const res = await qc.fetchQuery({
      queryKey: ["sistema", "pedidos", "list", opts ?? null, restrito, clienteIdsAchados],
      staleTime: 60 * 1000,
      queryFn: () => {
        /* Desempate por id: sem ele, pedidos com o mesmo created_at saem em
           ordem arbitrária a cada consulta — e como a paginação é por OFFSET,
           isso faz linha aparecer duas vezes numa página e sumir de outra. */
        const asc = opts?.ordenacao === "antigo";
        let q = supabase
          .from("sistema_pedidos")
          .select("*", { count: "exact" })
          .order("created_at", { ascending: asc })
          .order("id", { ascending: asc });
        // Filtros ANTES do recorte da página
        if (restrito) q = q.in("vendedor_id", restrito);
        if (opts?.ids) q = q.in("id", opts.ids);
        if (opts?.status && opts.status !== "todos") q = q.eq("status", opts.status);
        if (opts?.dataInicio) q = q.gte("created_at", `${opts.dataInicio}T00:00:00`);
        if (opts?.dataFim) q = q.lte("created_at", `${opts.dataFim}T23:59:59`);
        if (termo && !idsBusca) {
          const like = `%${termo}%`;
          const partes = [
            `numero.ilike.${like}`,
            `contato_nome.ilike.${like}`,
            `contato_email.ilike.${like}`,
            `cliente_snapshot->>nome.ilike.${like}`,
          ];
          if (clienteIdsAchados.length) partes.push(`cliente_id.in.(${clienteIdsAchados.join(",")})`);
          q = q.or(partes.join(","));
        }
        return q.range(from, from + pageSize - 1);
      },
    });

    if (res.error) {
      console.error("[Sistema] carregar pedidos falhou:", res.error);
      toast.error(`Não foi possível carregar os pedidos. ${res.error.message || ""}`);
      throw res.error;
    }
    const rows = (res.data ?? []).map(mapPedido);
    const total = Number(res.count ?? rows.length);
    setData(prev => ({ ...prev, pedidos: rows }));
    setPedidosTotal(total);
    return { rows, total };
  }, [qc]);

  const ensurePedidos = useCallback(async () => {
    await refreshPedidos({ page: 1, pageSize: 10 });
  }, [refreshPedidos]);

  const ensureAjustes = useCallback(async () => {
    const { data: rows, error } = await qc.fetchQuery({
      queryKey: ["sistema", "ajustes"],
      staleTime: 60 * 1000,
      queryFn: () => supabase
        .from("sistema_ajustes_estoque").select("*").order("created_at", { ascending: false }).limit(1000),
    });
    if (error) {
      console.error("[Sistema] carregar ajustes de estoque falhou:", error);
      toast.error(`Não foi possível carregar o estoque. ${error.message || ""}`);
      return;
    }
    setData(prev => ({
      ...prev,
      ajustesEstoque: (rows ?? []).map((r: any) => ({
        id: r.id, produtoId: r.produto_id ?? "", codigoComposto: r.codigo_composto ?? "",
        varianteSlug: r.variante_slug ?? undefined, tipo: r.tipo, quantidade: r.quantidade,
        motivo: r.motivo ?? "", orcamentoId: r.orcamento_id ?? undefined,
        pedidoId: r.pedido_id ?? undefined, createdAt: r.created_at, createdBy: r.created_by ?? undefined,
      })),
    }));
  }, [qc]);

  /* Carga inicial mínima: apenas o bootstrap (vendedores, meios de pagamento,
     transportadoras e origens) — usado pelo cabeçalho e por todos os formulários. */
  const loadAll = useCallback(async (force = false) => {
    if (loadedRef.current && !force) return;
    setLoading(prev => (loadedRef.current ? prev : true));
    try {
      const bootstrapRes = await qc.fetchQuery({
        queryKey: ["sistema", "bootstrap"],
        staleTime: 5 * 60 * 1000,
        queryFn: () => supabase.rpc("sistema_get_bootstrap"),
      });
      if (bootstrapRes.error) throw bootstrapRes.error;

      const bootstrap = (bootstrapRes.data ?? {}) as any;
      const vendedores = arr<any>(bootstrap.vendedores).map(mapVendedor);

      setData(prev => ({
        ...prev,
        vendedores,
        meiosPagamento: arr<any>(bootstrap.meios_pagamento).map(mapMeio),
        transportadoras: arr<any>(bootstrap.transportadoras).map(mapTransp),
        origens: arr<any>(bootstrap.origens).map(mapOrigem),
      }));

      /* Catálogo de status editável (sistema_status): carregado uma vez por
         sessão, junto do bootstrap. Sem isso as telas usam a semente de
         src/lib/statusPedido.ts e não enxergam status criados pelo usuário. */
      void carregarCatalogoStatus();

      reconcileCurrentVendedor(vendedores);
      loadedRef.current = true;
      setLoading(false);

    } catch (e: any) {
      console.error("[Sistema] carregamento inicial falhou:", e);
      toast.error(`Não foi possível carregar o sistema. ${e?.message || "Tente novamente."}`);
      if (!loadedRef.current) setLoading(false);
    }
  }, [reconcileCurrentVendedor, qc]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Só carrega/migra dados com sessão autenticada — sem sessão, RLS devolve
      // listas vazias e gravações falham (causa do "sumiço" dos orçamentos).
      const { data: { session } } = await supabase.auth.getSession();
      if (cancelled) return;
      if (!session) { setLoading(false); return; }

      // One-time migration from legacy localStorage
      if (!migratedRef.current) {
        migratedRef.current = true;
        try {
          const raw = localStorage.getItem(LEGACY_KEY);
          if (raw) {
            const legacy = JSON.parse(raw);
            await migrateLegacy(legacy);
            localStorage.removeItem(LEGACY_KEY);
          }
        } catch (e) { console.warn("Legacy migration skipped", e); }
      }
      await loadAll();
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      // SIGNED_IN também é emitido em refresh de token / retorno de foco.
      // Recarregar tudo nesses casos causava piscar/sumiço dos itens.
      if (event === "SIGNED_IN" && session && !loadedRef.current) {
        setTimeout(() => { loadAll(true); }, 0);
      }
      if (event === "SIGNED_OUT") {
        loadedRef.current = false;
        setData(emptyData);
      }
    });
    return () => { cancelled = true; sub.subscription.unsubscribe(); };
  }, [loadAll]);

  // ---------- Orcamentos ----------
  const addOrcamento = useCallback(async (o: Omit<Orcamento, "id" | "numero" | "createdAt" | "updatedAt">): Promise<Orcamento> => {
    const { data: numeroData, error: numeroError } = await supabase.rpc("sistema_next_orcamento_numero");
    if (numeroError) {
      reportDbError("número do orçamento")({ error: numeroError });
      throw numeroError;
    }
    const numero = (numeroData as any) ?? String(Date.now());
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const orcamento: Orcamento = { ...o, id, numero, createdAt: now, updatedAt: now };
    setData(prev => ({ ...prev, orcamentos: [orcamento, ...prev.orcamentos] }));
    const res = await dbWrite("orçamento", () => semPrazoAteSeFaltarColuna(
      { ...orcamentoToDb(orcamento), created_at: now },
      payload => supabase.from("sistema_orcamentos").insert(payload),
    ));
    if (res?.error) {
      setData(prev => ({ ...prev, orcamentos: prev.orcamentos.filter(item => item.id !== id) }));
      throw res.error;
    }
    // Estado local já atualizado; não recarrega a lista para não perder a página atual.

    return orcamento;
  }, [refreshOrcamentos]);

  const updateOrcamento = useCallback(async (id: string, changes: Partial<Orcamento>) => {
    setData(prev => ({
      ...prev,
      orcamentos: prev.orcamentos.map(o => o.id === id ? { ...o, ...changes, updatedAt: new Date().toISOString() } : o),
    }));
    const res = await dbWrite("orçamento", () => semPrazoAteSeFaltarColuna(
      orcamentoToDb(changes),
      payload => supabase.from("sistema_orcamentos").update(payload).eq("id", id),
    ));
    if (res?.error) throw res.error;
    // Estado local já atualizado; não recarrega a lista para não perder a página atual.
  }, [refreshOrcamentos]);

  const removeOrcamento = useCallback((id: string) => {
    setData(prev => ({ ...prev, orcamentos: prev.orcamentos.filter(o => o.id !== id) }));
    dbWrite("excluir orçamento", () => supabase.from("sistema_orcamentos").delete().eq("id", id));
  }, []);

  /* Números de orçamento e pedido vêm SEMPRE das sequências do banco
     (sistema_next_orcamento_numero / sistema_next_pedido_numero).
     As antigas funções baseadas em .length foram removidas: com carga
     sob demanda elas gerariam número duplicado. */


  /* Orçamentos sendo aprovados agora: clique duplo no "Aprovar" não dispara
     duas aprovações em paralelo. */
  const aprovandoRef = useRef<Set<string>>(new Set());

  const aprovarOrcamento = useCallback(async (id: string): Promise<Pedido | null> => {
    let orcamento = data.orcamentos.find(o => o.id === id);
    /* Fora da página carregada da lista (ex.: aprovado pelo assistente do
       chat, pelo número): lê o orçamento completo do banco. */
    if (!orcamento) {
      const { data: full } = await supabase.rpc("sistema_get_orcamento", { p_id: id });
      orcamento = full ? mapOrcamento(full as any) : undefined;
    }
    if (!orcamento || orcamento.status !== "aberto") return null;
    if (aprovandoRef.current.has(id)) return null;
    aprovandoRef.current.add(id);
    try {
    const marcarAprovadoLocal = (quando: string) => setData(prev => ({
      ...prev,
      orcamentos: prev.orcamentos.map(o => o.id === id ? { ...o, status: "aprovado" as const, aprovadoEm: quando, updatedAt: quando } : o),
    }));

    /* Um orçamento gera UM pedido só. Confere no banco (outra aba, outro
       vendedor ou a lista desatualizada podem ter aprovado antes). */
    const { data: jaTem } = await supabase
      .from("sistema_pedidos").select("id, numero").eq("orcamento_id", id).limit(1).maybeSingle();
    if (jaTem) {
      toast.info(`Esse orçamento já foi aprovado e gerou o pedido ${(jaTem as any).numero}.`);
      marcarAprovadoLocal(new Date().toISOString());
      return null;
    }

    // A listagem é "leve" (itens vazios). Sem recarregar o orçamento completo,
    // o pedido seria criado com itens: [] — causa da tabela vazia em /sistema/pedidos.
    if (orcamento.itens.length === 0) {
      const { data: full } = await supabase.rpc("sistema_get_orcamento", { p_id: id });
      const mapped = full ? mapOrcamento(full as any) : null;
      if (mapped && mapped.itens.length > 0) orcamento = { ...orcamento, itens: mapped.itens };
    }

    const now = new Date().toISOString();
    const { data: nrData } = await supabase.rpc("sistema_next_pedido_numero");
    const numero = (nrData as any) ?? `PED-${Date.now()}`;
    const pedidoId = crypto.randomUUID();

    const itensPedido: PedidoItem[] = orcamento.itens.map(item => ({
      id: crypto.randomUUID(), produtoId: item.produtoId, codigoComposto: item.codigoComposto,
      varianteSlug: item.varianteSlug, nome: item.nome, quantidade: item.quantidade,
      precoUnitario: item.precoUnitario, total: item.quantidade * item.precoUnitario,
      mockupImagem: item.mockupImagem, imagem: item.imagem, observacao: (item as any).observacao,
      personalizacao: item.personalizacao, aplicacoes: item.aplicacoes,
    }));

    const pedido: Pedido = {
      id: pedidoId, numero, orcamentoId: orcamento.id, clienteId: orcamento.clienteId,
      contatoNome: orcamento.contatoNome, contatoTelefone: orcamento.contatoTelefone,
      contatoEmail: orcamento.contatoEmail, vendedorId: orcamento.vendedorId, itens: itensPedido,
      subtotal: orcamento.subtotal, freteTipo: orcamento.freteTipo, freteValor: orcamento.freteValor,
      total: orcamento.subtotal + orcamento.freteValor, transportadoraId: orcamento.transportadoraId,
      prazoEntrega: orcamento.prazoEntrega, pagamentoId: orcamento.pagamentoId,
      // "novo" deixou de existir no catálogo de status (FK em sistema_status).
      observacoes: orcamento.observacoes, status: "organizando_anotacoes", createdAt: now, updatedAt: now,
    };

    const reservas: StockAdjustment[] = itensPedido.map(item => ({
      id: crypto.randomUUID(), produtoId: item.produtoId || "",
      codigoComposto: item.codigoComposto || item.produtoId || "", varianteSlug: item.varianteSlug,
      tipo: "reserva", quantidade: -item.quantidade, motivo: `Pedido ${numero}`,
      orcamentoId: orcamento.id, pedidoId: pedido.id, createdAt: now,
    }));

    /* Trava: só quem conseguir passar o orçamento de "aberto" para
       "aprovado" cria o pedido -- a 2ª aprovação simultânea não acha mais o
       orçamento aberto e para aqui. */
    const { data: travado, error: erroTrava } = await supabase
      .from("sistema_orcamentos")
      .update({ status: "aprovado", aprovado_em: now, updated_at: now })
      .eq("id", id).eq("status", "aberto")
      .select("id");
    if (erroTrava) { reportDbError("orçamento")({ error: erroTrava }); return null; }
    if (!travado?.length) {
      toast.info("Esse orçamento já foi aprovado — não foi criado outro pedido.");
      marcarAprovadoLocal(now);
      return null;
    }

    const resPedido = await dbWrite("pedido", () =>
      supabase.from("sistema_pedidos").insert({ ...pedidoToDb(pedido), created_at: now }));
    if (resPedido?.error) {
      // Pedido não gravou: devolve o orçamento para "aberto" (não fica aprovado sem pedido).
      await supabase.from("sistema_orcamentos").update({ status: "aberto", aprovado_em: null, updated_at: now }).eq("id", id);
      return null;
    }

    setData(prev => ({
      ...prev,
      pedidos: [pedido, ...prev.pedidos],
      orcamentos: prev.orcamentos.map(o => o.id === id ? { ...o, status: "aprovado" as const, aprovadoEm: now, updatedAt: now } : o),
      ajustesEstoque: [...reservas, ...prev.ajustesEstoque],
    }));

    await dbWrite("reserva de estoque", () => supabase.from("sistema_ajustes_estoque").insert(reservas.map(r => ({
      id: r.id, produto_id: r.produtoId, codigo_composto: r.codigoComposto, variante_slug: r.varianteSlug,
      tipo: r.tipo, quantidade: r.quantidade, motivo: r.motivo, orcamento_id: r.orcamentoId, pedido_id: r.pedidoId,
    }))));

    return pedido;
    } finally {
      aprovandoRef.current.delete(id);
    }
  }, [data.orcamentos]);

  const updatePedido = useCallback((id: string, changes: Partial<Pedido>) => {
    setData(prev => ({
      ...prev,
      pedidos: prev.pedidos.map(p => p.id === id ? { ...p, ...changes, updatedAt: new Date().toISOString() } : p),
    }));
    dbWrite("pedido", () => supabase.from("sistema_pedidos").update(pedidoToDb(changes)).eq("id", id));
  }, []);

  // ---------- Clientes ----------
  const addCliente = useCallback((c: Omit<Cliente, "id" | "createdAt" | "updatedAt">): Cliente => {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const cliente: Cliente = { ...c, id, createdAt: now, updatedAt: now };
    setData(prev => ({ ...prev, clientes: [...prev.clientes, cliente] }));
    dbWrite("cliente", () => supabase.from("sistema_clientes").insert({
      id, nome: c.nome, tipo: c.tipo, documento: c.documento, ie: c.ie ?? null,
      contatos: c.contatos as any, enderecos: c.enderecos as any, observacoes: c.observacoes ?? null,
    }));
    return cliente;
  }, []);

  const updateCliente = useCallback((id: string, changes: Partial<Cliente>) => {
    setData(prev => ({
      ...prev,
      clientes: prev.clientes.map(c => c.id === id ? { ...c, ...changes, updatedAt: new Date().toISOString() } : c),
    }));
    const dbc: any = { updated_at: new Date().toISOString() };
    if (changes.nome !== undefined) dbc.nome = changes.nome;
    if (changes.tipo !== undefined) dbc.tipo = changes.tipo;
    if (changes.documento !== undefined) dbc.documento = changes.documento;
    if (changes.ie !== undefined) dbc.ie = changes.ie ?? null;
    if (changes.contatos !== undefined) dbc.contatos = changes.contatos as any;
    if (changes.enderecos !== undefined) dbc.enderecos = changes.enderecos as any;
    if (changes.observacoes !== undefined) dbc.observacoes = changes.observacoes ?? null;
    dbWrite("cliente", () => supabase.from("sistema_clientes").update(dbc).eq("id", id));
  }, []);

  const removeCliente = useCallback((id: string) => {
    setData(prev => ({ ...prev, clientes: prev.clientes.filter(c => c.id !== id) }));
    dbWrite("excluir cliente", () => supabase.from("sistema_clientes").delete().eq("id", id));
  }, []);

  // ---------- Generic lookup helpers ----------
  const addLookup = useCallback(<K extends keyof SistemaData>(
    key: K, table: "sistema_vendedores" | "sistema_meios_pagamento" | "sistema_origens",
    nome: string,
  ): LookupItem => {
    const item: LookupItem = { id: crypto.randomUUID(), nome, ativo: true };
    setData(prev => ({ ...prev, [key]: [...(prev[key] as any), item] } as any));
    dbWrite("cadastro", () => supabase.from(table).insert({ id: item.id, nome, ativo: true }));
    return item;
  }, []);

  const updateLookup = useCallback((
    key: keyof SistemaData, table: "sistema_vendedores" | "sistema_meios_pagamento" | "sistema_origens",
    id: string, nome: string,
  ) => {
    setData(prev => ({ ...prev, [key]: (prev[key] as any[]).map(x => x.id === id ? { ...x, nome } : x) } as any));
    dbWrite("cadastro", () => supabase.from(table).update({ nome, updated_at: new Date().toISOString() }).eq("id", id));
  }, []);

  const removeLookup = useCallback((
    key: keyof SistemaData, table: "sistema_vendedores" | "sistema_meios_pagamento" | "sistema_origens" | "sistema_transportadoras",
    id: string,
  ) => {
    setData(prev => ({ ...prev, [key]: (prev[key] as any[]).filter(x => x.id !== id) } as any));
    dbWrite("excluir cadastro", () => supabase.from(table).delete().eq("id", id));
  }, []);

  const toggleLookupAtivo = useCallback((
    key: keyof SistemaData, table: "sistema_vendedores" | "sistema_meios_pagamento" | "sistema_origens" | "sistema_transportadoras",
    id: string,
  ) => {
    let novoAtivo = true;
    setData(prev => {
      const arr = (prev[key] as any[]).map(x => {
        if (x.id === id) { novoAtivo = !x.ativo; return { ...x, ativo: novoAtivo }; }
        return x;
      });
      return { ...prev, [key]: arr } as any;
    });
    // Need correct value - use a small delay through promise
    setTimeout(() => {
      dbWrite("cadastro", () => supabase.from(table).update({ ativo: novoAtivo, updated_at: new Date().toISOString() }).eq("id", id));
    }, 0);
  }, []);

  const addVendedor = useCallback((nome: string) => addLookup("vendedores", "sistema_vendedores", nome), [addLookup]);
  const updateVendedor = useCallback((id: string, nome: string) => updateLookup("vendedores", "sistema_vendedores", id, nome), [updateLookup]);
  const removeVendedor = useCallback((id: string) => removeLookup("vendedores", "sistema_vendedores", id), [removeLookup]);
  const toggleVendedorAtivo = useCallback((id: string) => toggleLookupAtivo("vendedores", "sistema_vendedores", id), [toggleLookupAtivo]);

  const addMeioPagamento = useCallback((nome: string) => addLookup("meiosPagamento", "sistema_meios_pagamento", nome), [addLookup]);
  const updateMeioPagamento = useCallback((id: string, nome: string) => updateLookup("meiosPagamento", "sistema_meios_pagamento", id, nome), [updateLookup]);
  const removeMeioPagamento = useCallback((id: string) => removeLookup("meiosPagamento", "sistema_meios_pagamento", id), [removeLookup]);
  const toggleMeioPagamentoAtivo = useCallback((id: string) => toggleLookupAtivo("meiosPagamento", "sistema_meios_pagamento", id), [toggleLookupAtivo]);

  const addOrigem = useCallback((nome: string) => addLookup("origens", "sistema_origens", nome), [addLookup]);
  const updateOrigem = useCallback((id: string, nome: string) => updateLookup("origens", "sistema_origens", id, nome), [updateLookup]);
  const removeOrigem = useCallback((id: string) => removeLookup("origens", "sistema_origens", id), [removeLookup]);
  const toggleOrigemAtivo = useCallback((id: string) => toggleLookupAtivo("origens", "sistema_origens", id), [toggleLookupAtivo]);

  // ---------- Transportadoras ----------
  const addTransportadora = useCallback((nome: string, tipoFrete?: "CIF" | "FOB", prazoEntrega?: number): Transportadora => {
    const item: Transportadora = { id: crypto.randomUUID(), nome, ativo: true, tipoFrete, prazoEntrega };
    setData(prev => ({ ...prev, transportadoras: [...prev.transportadoras, item] }));
    dbWrite("transportadora", () => supabase.from("sistema_transportadoras").insert({
      id: item.id, nome, ativo: true, tipo_frete: tipoFrete ?? null, prazo_entrega: prazoEntrega ?? null,
    }));
    return item;
  }, []);

  const updateTransportadora = useCallback((id: string, nome: string, tipoFrete?: "CIF" | "FOB", prazoEntrega?: number) => {
    setData(prev => ({
      ...prev,
      transportadoras: prev.transportadoras.map(t => t.id === id ? { ...t, nome, tipoFrete, prazoEntrega } : t),
    }));
    dbWrite("transportadora", () => supabase.from("sistema_transportadoras").update({
      nome, tipo_frete: tipoFrete ?? null, prazo_entrega: prazoEntrega ?? null, updated_at: new Date().toISOString(),
    }).eq("id", id));
  }, []);

  const removeTransportadora = useCallback((id: string) => removeLookup("transportadoras", "sistema_transportadoras", id), [removeLookup]);
  const toggleTransportadoraAtivo = useCallback((id: string) => toggleLookupAtivo("transportadoras", "sistema_transportadoras", id), [toggleLookupAtivo]);

  const getEstoqueDisponivel = useCallback((produtoId: string, codigoComposto: string) => {
    // Garante que os ajustes estejam carregados mesmo se a tela não pediu.
    void ensureAjustes();
    const baseStock = 100;
    const ajuste = data.ajustesEstoque
      .filter(a => a.codigoComposto === codigoComposto || a.produtoId === produtoId)
      .reduce((sum, a) => sum + a.quantidade, 0);
    return Math.max(0, baseStock + ajuste);
  }, [data.ajustesEstoque, ensureAjustes]);


  const value = useMemo<SistemaContextType>(() => ({
    ...data, loading, orcamentosTotal, pedidosTotal,
    refreshOrcamentos, refreshPedidos, fetchOrcamentoCompleto, fetchOrcamentosItens,
    ensureClientes, ensurePedidos, ensureAjustes,
    addOrcamento, updateOrcamento, removeOrcamento, aprovarOrcamento, updatePedido,
    addCliente, updateCliente, removeCliente,
    addVendedor, updateVendedor, removeVendedor, toggleVendedorAtivo,
    addMeioPagamento, updateMeioPagamento, removeMeioPagamento, toggleMeioPagamentoAtivo,
    addTransportadora, updateTransportadora, removeTransportadora, toggleTransportadoraAtivo,
    addOrigem, updateOrigem, removeOrigem, toggleOrigemAtivo,
    currentVendedor, setCurrentVendedor: setCurrentVendedorState,
    getEstoqueDisponivel,
  }), [
    data, loading, orcamentosTotal, pedidosTotal, refreshOrcamentos, refreshPedidos, fetchOrcamentoCompleto, fetchOrcamentosItens,
    ensureClientes, ensurePedidos, ensureAjustes,
    addOrcamento, updateOrcamento, removeOrcamento, aprovarOrcamento, updatePedido,
    addCliente, updateCliente, removeCliente,
    addVendedor, updateVendedor, removeVendedor, toggleVendedorAtivo,
    addMeioPagamento, updateMeioPagamento, removeMeioPagamento, toggleMeioPagamentoAtivo,
    addTransportadora, updateTransportadora, removeTransportadora, toggleTransportadoraAtivo,
    addOrigem, updateOrigem, removeOrigem, toggleOrigemAtivo,
    currentVendedor, getEstoqueDisponivel,
  ]);


  return <SistemaContext.Provider value={value}>{children}</SistemaContext.Provider>;
};

// One-time legacy migration helper
async function migrateLegacy(legacy: any) {
  if (!legacy || typeof legacy !== "object") return;
  try {
    if (Array.isArray(legacy.vendedores) && legacy.vendedores.length) {
      await supabase.from("sistema_vendedores").upsert(
        legacy.vendedores.filter((v: any) => !["v1","v2"].includes(v.id)).map((v: any) => ({
          id: isUuid(v.id) ? v.id : crypto.randomUUID(), nome: v.nome, ativo: v.ativo ?? true,
        })), { onConflict: "id" }
      );
    }
    if (Array.isArray(legacy.meiosPagamento)) {
      await supabase.from("sistema_meios_pagamento").upsert(
        legacy.meiosPagamento.filter((x: any) => !/^p\d+$/.test(x.id)).map((x: any) => ({
          id: isUuid(x.id) ? x.id : crypto.randomUUID(), nome: x.nome, ativo: x.ativo ?? true,
        })), { onConflict: "id" }
      );
    }
    if (Array.isArray(legacy.transportadoras)) {
      await supabase.from("sistema_transportadoras").upsert(
        legacy.transportadoras.filter((x: any) => !/^t\d+$/.test(x.id)).map((x: any) => ({
          id: isUuid(x.id) ? x.id : crypto.randomUUID(), nome: x.nome, ativo: x.ativo ?? true,
          tipo_frete: x.tipoFrete ?? null, prazo_entrega: x.prazoEntrega ?? null,
        })), { onConflict: "id" }
      );
    }
    if (Array.isArray(legacy.origens)) {
      await supabase.from("sistema_origens").upsert(
        legacy.origens.filter((x: any) => !/^o\d+$/.test(x.id)).map((x: any) => ({
          id: isUuid(x.id) ? x.id : crypto.randomUUID(), nome: x.nome, ativo: x.ativo ?? true,
        })), { onConflict: "id" }
      );
    }
    if (Array.isArray(legacy.clientes)) {
      await supabase.from("sistema_clientes").upsert(
        legacy.clientes.map((c: any) => ({
          id: isUuid(c.id) ? c.id : crypto.randomUUID(), nome: c.nome, tipo: c.tipo,
          documento: c.documento, ie: c.ie ?? null, contatos: c.contatos ?? [],
          enderecos: c.enderecos ?? [], observacoes: c.observacoes ?? null,
        })), { onConflict: "id" }
      );
    }
    if (Array.isArray(legacy.orcamentos)) {
      for (const o of legacy.orcamentos) {
        await supabase.from("sistema_orcamentos").upsert({
          id: isUuid(o.id) ? o.id : crypto.randomUUID(),
          numero: o.numero ?? String(Date.now()),
          cliente_id: o.clienteId || null, contato_nome: o.contatoNome ?? null,
          contato_telefone: o.contatoTelefone ?? null, contato_email: o.contatoEmail ?? null,
          vendedor_id: isUuid(o.vendedorId) ? o.vendedorId : null,
          origem_id: isUuid(o.origemId) ? o.origemId : null,
          itens: o.itens ?? [], subtotal: o.subtotal ?? 0, frete_tipo: o.freteTipo ?? null,
          frete_valor: o.freteValor ?? 0,
          transportadora_id: isUuid(o.transportadoraId) ? o.transportadoraId : null,
          prazo_entrega: o.prazoEntrega ?? null,
          pagamento_id: isUuid(o.pagamentoId) ? o.pagamentoId : null,
          observacoes: o.observacoes ?? null, status: o.status ?? "aberto",
          aprovado_em: o.aprovadoEm ?? null, anexo_url: o.anexoUrl ?? null,
        }, { onConflict: "id" });
      }
    }
    if (Array.isArray(legacy.pedidos)) {
      for (const p of legacy.pedidos) {
        await supabase.from("sistema_pedidos").upsert({
          id: isUuid(p.id) ? p.id : crypto.randomUUID(),
          numero: p.numero ?? `PED-${Date.now()}`,
          orcamento_id: isUuid(p.orcamentoId) ? p.orcamentoId : null,
          cliente_id: p.clienteId || null,
          contato_nome: p.contatoNome ?? null, contato_telefone: p.contatoTelefone ?? null,
          contato_email: p.contatoEmail ?? null,
          vendedor_id: isUuid(p.vendedorId) ? p.vendedorId : null,
          itens: p.itens ?? [], subtotal: p.subtotal ?? 0, frete_tipo: p.freteTipo ?? null,
          frete_valor: p.freteValor ?? 0, total: p.total ?? 0,
          transportadora_id: isUuid(p.transportadoraId) ? p.transportadoraId : null,
          prazo_entrega: p.prazoEntrega ?? null,
          pagamento_id: isUuid(p.pagamentoId) ? p.pagamentoId : null,
          observacoes: p.observacoes ?? null, status: p.status ?? "novo",
        }, { onConflict: "id" });
      }
    }
  } catch (e) {
    console.warn("migrateLegacy error", e);
  }
}

function isUuid(v: any): boolean {
  return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

// Helper functions
export const calcSubtotal = (orcamento: Orcamento): number =>
  orcamento.itens.reduce((sum, item) => sum + (item.precoUnitario * item.quantidade), 0);

export const calcTotal = (orcamento: Orcamento): number =>
  calcSubtotal(orcamento) + (orcamento.freteValor || 0);

export const clienteDisplay = (cliente: Cliente | null | undefined): string => {
  if (!cliente) return "—";
  return cliente.nome || "—";
};

export const useSistema = () => {
  const ctx = useContext(SistemaContext);
  if (!ctx) throw new Error("useSistema must be used within SistemaProvider");
  return ctx;
};
