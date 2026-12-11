import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { dataValida, paginasVisiveis, useAoMudar, useEstadoPersistente, useRestaurarRolagem } from "@/lib/listaPersistente";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search, SlidersHorizontal, Printer, Trash2, Ban, Copy, MoreHorizontal, Pencil, FileText, CopyPlus,
  ChevronLeft, ChevronRight, X, ShoppingCart, Plus, ArrowRight,
  CalendarDays, CreditCard, User as UserIcon, CheckCircle2, CircleDashed,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Thumb, StatusBadge } from "@/components/sistema/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { statusInfo, ordemDaColuna, etapaPcpDoStatus, opcoesEtapasPcp } from "@/lib/statusPedido";
import { ordenarTagsPorPrioridade, rotuloTag } from "@/lib/tagsPcp";
import { useSistema, clienteDisplay, mapPedido, type Pedido } from "@/contexts/SistemaContext";
import { duplicarPedido } from "@/lib/duplicarPedido";
import { supabase } from "@/integrations/supabase/client";
import { obterPerfil, vendedorRestritoDe, useUserRole } from "@/hooks/useUserRole";
import { excluirPedidoDefinitivo } from "@/lib/excluirPedido";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { resumoPersonalizacao } from "@/lib/personalizacao";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { nomeProduto } from "@/utils/nomeProduto";

// jsPDF (~400 KB) só é baixado quando o PDF é gerado, não ao abrir a tela.
const gerarPDFPedidoCompra = (...args: Parameters<typeof import("./pdf").gerarPDFPedidoCompra>) =>
  import("./pdf").then((m) => m.gerarPDFPedidoCompra(...args));
const gerarOrdemProducaoPDF = (...args: Parameters<typeof import("./ordemProducaoPDF").gerarOrdemProducaoPDF>) =>
  import("./ordemProducaoPDF").then((m) => m.gerarOrdemProducaoPDF(...args));

type PedidoStatus = Pedido["status"];

/* ── Helpers ─────────────────────────────────────────────────────────────── */

const dateBR = (v?: string | null) =>
  v ? new Date(`${String(v).slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR") : "—";

const dataHoraBR = (iso: string) => {
  const d = new Date(iso);
  return {
    data: d.toLocaleDateString("pt-BR"),
    hora: d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
  };
};

const addDays = (iso: string, days: number) => {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const brl = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

/**
 * Abas do topo. Cada uma agrupa várias etapas pela COLUNA do PCP — assim um
 * status novo criado em Configurações já cai na aba certa, sem tocar aqui.
 */
/* Mesma quantidade de etapas do PCP, na mesma ordem -- a única diferença é
   "Organizando Pedido" (organizando_comercial), que existe só aqui: é a
   etapa do vendedor ANTES do pedido entrar no radar da produção. Some do
   PCP no momento em que o item vai pra "Imprimir O.P.". Duas classes de
   usuário, um catálogo de status só por trás. */
const ABAS = [
  { id: "todos",       rotulo: "Todos",                colunas: null },
  { id: "organizando", rotulo: "Organizando Pedido",   colunas: ["organizando_comercial"] },
  { id: "imprimir_op", rotulo: "Imprimir O.P.",        colunas: ["organizando_pedido"] },
  { id: "mercadoria",  rotulo: "Aguardando Mercadoria", colunas: ["aguardando_mercadoria"] },
  { id: "teste",       rotulo: "Aguardando Teste Galpão", colunas: ["teste_fisico"] },
  { id: "teste_terc",  rotulo: "Aguardando Teste Terceirizada", colunas: ["teste_fisico_terceirizada"] },
  { id: "teste_env",   rotulo: "Teste Enviado",        colunas: ["teste_enviado"] },
  { id: "produzir",    rotulo: "A Produzir Galpão",    colunas: ["em_producao"] },
  { id: "produzir_terc", rotulo: "A Produzir Terceirizada", colunas: ["em_producao_terceirizada"] },
  { id: "finalizada",  rotulo: "Produção Finalizada",  colunas: ["producao_finalizada"] },
  { id: "medidas",     rotulo: "Inserir Medidas",      colunas: ["inserir_medidas"] },
  { id: "expedicao",   rotulo: "Expedição",            colunas: ["aguardando_coleta"] },
  { id: "entregues",   rotulo: "Coletado e Enviado",   colunas: ["enviado"] },
  { id: "cancelados",  rotulo: "Cancelados",           colunas: ["cancelado"] },
] as const;

type AbaId = typeof ABAS[number]["id"];

const colunasDaAba = (id: AbaId) => ABAS.find(a => a.id === id)?.colunas ?? null;
/** As abas de etapa têm sempre 1 coluna só (ver ABAS acima). */
const colunaDaAba = (id: AbaId) => colunasDaAba(id)?.[0] ?? null;

/** Linha ícone + texto da coluna de identificação. */
const Linha = ({
  icone: Icone, children, tom,
}: { icone: typeof CalendarDays; children: React.ReactNode; tom?: string }) => (
  <span className="flex items-center gap-2 min-w-0">
    <Icone className="h-[15px] w-[15px] shrink-0" style={{ color: "var(--gw-text-muted)" }} />
    <span className="text-[13px] truncate" style={{ color: tom || "var(--gw-text)" }}>
      {children}
    </span>
  </span>
);

/** Rótulo pequeno sobre o número, nas colunas de Qtd/Unit./Total do item. */
const Numero = ({ rotulo, children }: { rotulo: string; children: React.ReactNode }) => (
  <span className="flex flex-col items-end gap-0.5">
    <span className="gw-label">{rotulo}</span>
    {children}
  </span>
);

/* ── Component ───────────────────────────────────────────────────────────── */

export default function Pedidos() {
  const navigate = useNavigate();
  const {
    pedidos, pedidosTotal, updatePedido, clientes, vendedores, meiosPagamento, transportadoras,
    refreshPedidos, ensureClientes, currentVendedor,
  } = useSistema();

  useEffect(() => { void ensureClientes(); }, [ensureClientes]);

  const [searchParams] = useSearchParams();
  /* Filtros, página e rolagem sobrevivem a abrir um pedido e voltar. */
  const buscaDaUrl = searchParams.get("busca");
  const [busca, setBusca] = useEstadoPersistente("gw:pedidos:busca", "");
  useEffect(() => { if (buscaDaUrl) setBusca(buscaDaUrl); }, [buscaDaUrl, setBusca]);

  const [aba, setAba] = useEstadoPersistente<AbaId>("gw:pedidos:aba", "todos");
  const [filtroStatus, setFiltroStatus] = useEstadoPersistente<string>("gw:pedidos:status", "todos");
  const [ordenacao, setOrdenacao] = useEstadoPersistente<"recente" | "antigo">("gw:pedidos:ordem", "recente");
  const [dataInicioCampo, setDataInicio] = useEstadoPersistente("gw:pedidos:de", "");
  const [dataFimCampo, setDataFim] = useEstadoPersistente("gw:pedidos:ate", "");
  // Só filtra com data completa (enquanto digita o ano o campo vale "0002-…").
  const dataInicio = dataValida(dataInicioCampo) ?? "";
  const dataFim = dataValida(dataFimCampo) ?? "";
  const [page, setPage] = useEstadoPersistente("gw:pedidos:pagina", 1);
  const [pageSize, setPageSize] = useEstadoPersistente("gw:pedidos:porPagina", 10);
  const [criandoPedido, setCriandoPedido] = useState(false);

  const qc = useQueryClient();

  /* Contagem por aba — já agregada no servidor (sistema_contar_pedidos_por_coluna,
     migration 20260917140000). Antes trazia `select status` de TODOS os
     pedidos e somava na tela: com 44 pedidos era barato, mas crescia sem
     limite — era a única contagem do sistema sem corte nenhum. A RPC
     devolve no máximo 8 linhas (uma por coluna do board), não uma por pedido. */
  /* Cada aba conta pedidos com PELO MENOS UM produto naquela coluna do PCP
     (não o status bruto do pedido) — é a mesma regra que filtra a lista
     logo abaixo, então o número da aba bate com o que ela mostra. Um
     pedido com produtos em duas colunas soma nas duas abas; "Todos" é a
     contagem real e separada (sem duplicar). */
  const { data: contagens = {} } = useQuery<Record<AbaId, number>>({
    queryKey: ["sistema", "pedidos", "contagem-abas"],
    staleTime: 30 * 1000,
    queryFn: async () => {
      const zero = Object.fromEntries(ABAS.map(a => [a.id, 0])) as Record<AbaId, number>;
      const restrito = vendedorRestritoDe(await obterPerfil(qc));
      const [porEtapa, totalReal] = await Promise.all([
        /* 1 vendedor: chamada antiga (funciona mesmo antes da migration de
           vários vendedores); mais de 1: lista. */
        supabase.rpc("sistema_contar_pedidos_por_etapa" as any,
          restrito && restrito.length > 1 ? { p_vendedor_ids: restrito } : { p_vendedor_id: restrito?.[0] ?? null }),
        (() => {
          let q = supabase.from("sistema_pedidos").select("id", { count: "exact", head: true });
          if (restrito) q = q.in("vendedor_id", restrito);
          return q;
        })(),
      ]);
      if (porEtapa.error || !porEtapa.data) return zero;
      const linhas = porEtapa.data as { coluna_pcp: string; total: number }[];
      for (const r of linhas) {
        for (const a of ABAS) {
          if (a.colunas && (a.colunas as readonly string[]).includes(r.coluna_pcp)) zero[a.id] += Number(r.total);
        }
      }
      zero.todos = Number(totalReal.count ?? 0);
      return zero;
    },
  });

  /* Status de produção por item, só dos pedidos da página. */
  const pedidoIds = useMemo(() => pedidos.map(p => p.id).sort(), [pedidos]);
  const producaoKey = useMemo(() => ["sistema", "pedidos", "producao", pedidoIds] as const, [pedidoIds]);

  const { data: producao } = useQuery({
    queryKey: producaoKey,
    enabled: pedidoIds.length > 0,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sistema_producao_itens")
        .select("pedido_id,item_id,status,pagamento_ok,tags")
        .in("pedido_id", pedidoIds);
      const vazio = {
        porItem: {} as Record<string, string>,
        tagsPorItem: {} as Record<string, string[]>,
        statusPorPedido: {} as Record<string, string[]>,
        pagamento: {} as Record<string, { ok: number; total: number }>,
      };
      if (error || !data) return vazio;

      const porItem: Record<string, string> = {};
      const tagsPorItem: Record<string, string[]> = {};
      const statusPorPedido: Record<string, string[]> = {};
      const pagamento: Record<string, { ok: number; total: number }> = {};
      for (const r of data as { pedido_id: string; item_id: string; status: string; pagamento_ok: boolean; tags: string[] | null }[]) {
        porItem[r.item_id] = r.status;
        tagsPorItem[r.item_id] = r.tags ?? [];
        (statusPorPedido[r.pedido_id] ??= []).push(r.status);
        const acc = pagamento[r.pedido_id] ?? { ok: 0, total: 0 };
        acc.total += 1;
        if (r.pagamento_ok) acc.ok += 1;
        pagamento[r.pedido_id] = acc;
      }
      return { porItem, pagamento, tagsPorItem, statusPorPedido };
    },
  });

  const colunaAbaAtual = colunaDaAba(aba);
  const { data: idsDaAba } = useQuery({
    queryKey: ["sistema", "pedidos", "ids-etapa", colunaAbaAtual],
    enabled: !!colunaAbaAtual,
    staleTime: 30 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("sistema_pedidos_ids_por_coluna" as any, { p_coluna: colunaAbaAtual });
      if (error) { toast.error(`Não foi possível filtrar por etapa. ${error.message || ""}`); return []; }
      return (data as string[]) ?? [];
    },
  });

  const statusDoItem = (itemId?: string) => (itemId ? producao?.porItem[itemId] : undefined);

  /* Etapa do pedido = a do produto MAIS ATRASADO no fluxo, lida dos itens
     (é o que o PCP mostra). Sem itens de produção, cai no status gravado. */
  const statusDoPedido = (p: Pedido): string => {
    if (p.status === "cancelado") return p.status;
    const lista = producao?.statusPorPedido?.[p.id];
    if (!lista?.length) return p.status;
    return lista.reduce((pior, atual) => (ordemDaColuna(atual) < ordemDaColuna(pior) ? atual : pior));
  };

  /* Escolher a etapa do pedido leva TODOS os produtos dele para lá. */
  const alterarStatusPedido = async (p: Pedido, slug: string) => {
    updatePedido(p.id, { status: slug as PedidoStatus });
    const { error } = await supabase.from("sistema_producao_itens").update({ status: slug }).eq("pedido_id", p.id);
    if (error) toast.error(`Não foi possível mover os produtos. ${error.message || ""}`);
    qc.invalidateQueries({ queryKey: ["sistema", "pedidos", "producao"] });
    qc.invalidateQueries({ queryKey: ["sistema", "pcp", "rows"] });
  };

  /* "Pago" / "Parcial" não existem como campo no pedido. São derivados do
     gate de pagamento que o PCP já marca por item (pagamento_ok). */
  const situacaoPagamento = (pedidoId: string) => {
    const p = producao?.pagamento[pedidoId];
    if (!p || p.total === 0) return null;
    if (p.ok === 0) return { texto: "Pendente", cor: "var(--gw-text-muted)", pago: false };
    if (p.ok === p.total) return { texto: "Pago", cor: "var(--gw-success)", pago: true };
    return { texto: "Parcial", cor: "var(--gw-warning)", pago: false };
  };

  const alterarStatusItem = async (pedidoId: string, itemId: string, slug: string) => {
    const anterior = producao?.porItem[itemId];
    qc.setQueryData(producaoKey, (old: typeof producao) =>
      old ? { ...old, porItem: { ...old.porItem, [itemId]: slug } } : old);

    const { error } = await supabase
      .from("sistema_producao_itens")
      .update({ status: slug })
      .eq("pedido_id", pedidoId)
      .eq("item_id", itemId);

    if (error) {
      qc.setQueryData(producaoKey, (old: typeof producao) =>
        old ? { ...old, porItem: { ...old.porItem, [itemId]: anterior ?? "" } } : old);
      toast.error(`Não foi possível mudar a etapa do item. ${error.message || ""}`);
    }
  };

  const getClienteNome = (p: Pedido) => {
    const c = clientes.find(cli => cli.id === p.clienteId);
    const nome = clienteDisplay(c);
    if (nome !== "—") return nome;
    return p.clienteSnapshot?.nome || p.contatoNome || "—";
  };

  const getVendedorNome = (p: Pedido) =>
    vendedores.find(v => v.id === p.vendedorId)?.nome || p.calcmeVendedorNome || null;

  const getPagamentoNome = (p: Pedido) =>
    meiosPagamento.find(m => m.id === p.pagamentoId)?.nome || null;

  /* Busca no SERVIDOR: filtros aplicados antes do recorte da página. */
  const [listLoading, setListLoading] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setListLoading(true);
      // Aba de etapa ainda não trouxe a lista de ids: espera, não busca "tudo" à toa.
      if (colunaAbaAtual && idsDaAba === undefined) { setListLoading(false); return; }
      try {
        await refreshPedidos({
          status: filtroStatus, search: busca,
          dataInicio: dataInicio || null, dataFim: dataFim || null,
          page, pageSize,
          ids: colunaAbaAtual ? idsDaAba : undefined,
          ordenacao,
        });
      } catch { /* erro já reportado pelo contexto */ }
      finally { if (!cancelled) setListLoading(false); }
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [busca, filtroStatus, dataInicio, dataFim, page, pageSize, refreshPedidos, colunaAbaAtual, idsDaAba, ordenacao]);

  /* Atualização automática — "tem que ter atualização automática dos
     pedidos, não ter que ficar clicando no atualizar". Mesmo padrão de
     canal do PCP: qualquer INSERT/UPDATE/DELETE em sistema_pedidos (ou
     mudança de etapa de item em sistema_producao_itens, que também
     aparece nesta lista) recarrega a página atual com os filtros de
     agora, sem precisar de clique. Os filtros ficam numa ref pra o canal
     não precisar reabrir toda vez que o usuário muda uma busca. */
  const filtrosAtuaisRef = useRef({ filtroStatus, busca, dataInicio, dataFim, page, pageSize, ordenacao });
  useEffect(() => {
    filtrosAtuaisRef.current = { filtroStatus, busca, dataInicio, dataFim, page, pageSize, ordenacao };
  }, [filtroStatus, busca, dataInicio, dataFim, page, pageSize, ordenacao]);

  useEffect(() => {
    let debounce: number | undefined;
    const recarregar = () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => {
        const f = filtrosAtuaisRef.current;
        void refreshPedidos({
          status: f.filtroStatus, search: f.busca,
          dataInicio: f.dataInicio || null, dataFim: f.dataFim || null,
          page: f.page, pageSize: f.pageSize,
          ordenacao: f.ordenacao,
        });
        void qc.invalidateQueries({ queryKey: ["sistema", "pedidos", "contagem-abas"] });
        void qc.invalidateQueries({ queryKey: ["sistema", "pedidos", "ids-etapa"] });
        void qc.invalidateQueries({ queryKey: ["sistema", "pedidos", "producao"] });
      }, 400);
    };
    const canal: RealtimeChannel = supabase
      .channel("pedidos-ao-vivo")
      .on("postgres_changes", { event: "*", schema: "public", table: "sistema_pedidos" }, recarregar)
      .on("postgres_changes", { event: "*", schema: "public", table: "sistema_producao_itens" }, recarregar)
      .subscribe();
    // Rede de segurança caso o realtime caia: relê a cada 2 min e ao voltar pra aba.
    const intervalo = window.setInterval(() => { if (!document.hidden) recarregar(); }, 120000);
    const aoFocar = () => { if (!document.hidden) recarregar(); };
    document.addEventListener("visibilitychange", aoFocar);
    return () => {
      window.clearTimeout(debounce);
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", aoFocar);
      void supabase.removeChannel(canal);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* O filtro por aba agora é feito no servidor (ids-etapa + refreshPedidos
     acima), então a página já vem certa — não precisa refiltrar aqui. */
  const visiveis = pedidos;

  const totalPages = Math.max(1, Math.ceil(pedidosTotal / pageSize));
  // Volta para a página 1 quando um filtro muda — mas não ao voltar para a tela.
  useAoMudar([busca, filtroStatus, dataInicio, dataFim, pageSize, aba, ordenacao], () => setPage(1));
  const currentPage = Math.min(page, totalPages);
  const pageNumbers = paginasVisiveis(currentPage, totalPages);

  const salvarRolagem = useRestaurarRolagem("gw:pedidos:scroll", "/sistema/pedidos", pedidos.length > 0 && !listLoading);
  const abrirPedido = (id: string) => { salvarRolagem(); navigate(`/sistema/pedidos/${id}`); };
  const irParaPagina = (n: number) => { setPage(n); window.scrollTo({ top: 0 }); };

  const handleNovoPedido = async () => {
    setCriandoPedido(true);
    try {
      const { data: numero, error: errNum } = await supabase.rpc("sistema_next_pedido_numero");
      if (errNum) throw errNum;
      // Já nasce com o vendedor de quem criou; sem isso some da lista do Comercial.
      const perfil = await obterPerfil(qc);
      const vendedorDoPedido = vendedorRestritoDe(perfil)
        ? perfil.vendedorId
        : (currentVendedor?.id ?? perfil.vendedorId ?? null);
      const { data, error } = await supabase
        .from("sistema_pedidos")
        .insert({ numero: numero as unknown as string, itens: [], status: "organizando_anotacoes", vendedor_id: vendedorDoPedido })
        .select("id")
        .single();
      if (error) throw error;
      navigate(`/sistema/pedidos/${data.id}`);
    } catch (e: unknown) {
      toast.error(`Não foi possível criar o pedido. ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setCriandoPedido(false);
    }
  };

  const handlePrintPDF = (p: Pedido) => gerarOrdemProducaoPDF(p, { clientes, vendedores, transportadoras: [] });

  /* Pedido de compra: mesmo layout do orçamento. Lê o pedido completo do
     banco (a lista pode vir sem todos os campos). */
  const handleImprimirPedido = async (p: Pedido) => {
    const { data, error } = await supabase.from("sistema_pedidos").select("*").eq("id", p.id).single();
    if (error || !data) { toast.error("Não foi possível carregar o pedido para imprimir."); return; }
    const completo = mapPedido(data);
    const cliente = clientes.find(c => c.id === completo.clienteId);
    try {
      await gerarPDFPedidoCompra(completo, { clientes, vendedores, meiosPagamento, transportadoras, origens: [] }, cliente?.nome);
    } catch (e) {
      console.error("[Pedidos] imprimir pedido falhou:", e);
      toast.error("Não foi possível gerar o PDF do pedido.");
    }
  };

  /* Duplicar: cria um pedido igual e já abre ele pra editar. */
  const [duplicando, setDuplicando] = useState(false);
  const handleDuplicar = async (p: Pedido) => {
    if (duplicando) return;
    setDuplicando(true);
    try {
      const perfil = await obterPerfil(qc);
      // Vendedor restrito: a cópia fica com ele (senão some da lista dele).
      const novoId = await duplicarPedido(p.id, vendedorRestritoDe(perfil) ? perfil.vendedorId : null);
      toast.success(`Pedido ${p.numero} duplicado. Ajuste o que precisar e informe o "Produzir até".`);
      abrirPedido(novoId);
    } catch (e: unknown) {
      toast.error(`Não foi possível duplicar o pedido. ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setDuplicando(false);
    }
  };

  /* Excluir de vez (só admin/gerente) -- diferente de "Cancelar pedido",
     que mantém o pedido na aba Cancelados. */
  const { isGestor } = useUserRole();
  const [excluirAlvo, setExcluirAlvo] = useState<Pedido | null>(null);
  const [excluindoPedido, setExcluindoPedido] = useState(false);
  const confirmarExclusao = async () => {
    if (!excluirAlvo) return;
    setExcluindoPedido(true);
    const erro = await excluirPedidoDefinitivo({
      id: excluirAlvo.id, numero: excluirAlvo.numero, orcamentoId: excluirAlvo.orcamentoId,
      detalhes: { itens: (excluirAlvo.itens ?? []).map(i => i.nome), total: excluirAlvo.total, origem: "lista de pedidos" },
    });
    setExcluindoPedido(false);
    if (erro) { toast.error(`Não foi possível excluir. ${erro}`); return; }
    toast.success(`Pedido ${excluirAlvo.numero} excluído.`);
    setExcluirAlvo(null);
    void refreshPedidos({
      status: filtroStatus, search: busca,
      dataInicio: dataInicio || null, dataFim: dataFim || null,
      page, pageSize, ids: colunaAbaAtual ? idsDaAba : undefined, ordenacao,
    });
    void qc.invalidateQueries({ queryKey: ["sistema"] });
  };

  const handleCopiarNumero = async (p: Pedido) => {
    try {
      await navigator.clipboard.writeText(String(p.numero));
      toast.success(`Número ${p.numero} copiado.`);
    } catch { toast.error("Não foi possível copiar."); }
  };

  const itemTotal = (i: { total?: number; quantidade?: number; precoUnitario?: number }) =>
    num(i.total) || num(i.quantidade) * num(i.precoUnitario);

  const prazoVencido = (iso: string, status: string) => {
    const coluna = statusInfo(status).colunaPcp;
    if (coluna === "enviado" || coluna === "cancelado") return false;
    return new Date(`${iso.slice(0, 10)}T23:59:59`).getTime() < Date.now();
  };

  const chips: { key: string; label: string; clear: () => void }[] = [
    busca ? { key: "busca", label: `Busca: ${busca}`, clear: () => setBusca("") } : null,
    filtroStatus !== "todos" ? { key: "status", label: `Status: ${statusInfo(filtroStatus).nome}`, clear: () => setFiltroStatus("todos") } : null,
    dataInicio ? { key: "de", label: `De: ${dateBR(dataInicio)}`, clear: () => setDataInicio("") } : null,
    dataFim ? { key: "ate", label: `Até: ${dateBR(dataFim)}`, clear: () => setDataFim("") } : null,
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];

  return (
    <div className="space-y-4">
      {/* Painel de controle — titulo, abas e filtros num cartao branco so,
          para o topo da pagina ter o mesmo peso dos cartoes da lista. */}
      <div
        className="flex flex-col"
        style={{
          background: "var(--gw-surface)",
          border: "1px solid var(--gw-border)",
          borderRadius: "var(--gw-radius-lg)",
          boxShadow: "var(--gw-shadow-sm)",
        }}
      >
      <div className="flex items-start justify-between gap-4 flex-wrap" style={{ padding: "var(--gw-pad-card)", paddingBottom: 12 }}>
        <div>
          <h2 className="gw-display" style={{ fontSize: 28 }}>Pedidos</h2>
          <p className="gw-meta">Pedidos gerados a partir de orçamentos aprovados.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleNovoPedido}
            disabled={criandoPedido}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] text-[14px] font-semibold text-white disabled:opacity-60"
            style={{ background: "var(--gw-blue-vivid)", boxShadow: "0 2px 8px rgba(37,99,235,.28)" }}
          >
            <Plus className="h-4 w-4" />
            {criandoPedido ? "Criando..." : "Novo pedido"}
          </button>
        </div>
      </div>

      {/* Abas por etapa */}
      <div
        className="flex items-center gap-1 overflow-x-auto"
        style={{ paddingLeft: "var(--gw-pad-card)", paddingRight: "var(--gw-pad-card)", borderBottom: "1px solid var(--gw-border)" }}
      >
        {ABAS.map(a => {
          const ativa = aba === a.id;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setAba(a.id)}
              className="inline-flex items-center gap-2 h-10 px-3.5 text-[14px] whitespace-nowrap transition-colors"
              style={{
                color: ativa ? "var(--gw-primary)" : "var(--gw-text-secondary)",
                fontWeight: ativa ? 600 : 500,
                borderBottom: `2px solid ${ativa ? "var(--gw-primary)" : "transparent"}`,
                marginBottom: -1,
              }}
            >
              {a.rotulo}
              <span
                className="gw-contador inline-flex items-center justify-center h-[22px] min-w-[22px] px-2 rounded-full"
                style={{
                  background: ativa ? "var(--gw-primary-soft)" : "var(--gw-surface-alt)",
                  color: ativa ? "var(--gw-primary)" : "var(--gw-text-muted)",
                }}
              >
                {contagens[a.id] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filtros — grade de colunas FIXAS: digitar uma data ou o contador
          trocar para "Atualizando..." não pode empurrar os campos de lugar
          (antes a busca era flex-1 e encolhia/esticava, mexendo nas datas
          no meio do clique). */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[minmax(240px,1fr)_190px_150px_150px_16px_150px_150px] items-center gap-2"
        style={{ padding: "var(--gw-pad-card)", paddingBottom: 8 }}
      >
        <div className="relative min-w-0 sm:col-span-2 xl:col-span-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: "var(--gw-text-muted)" }} />
          <Input
            placeholder="Nº do pedido, nome do cliente ou produto..."
            value={busca}
            onChange={e => setBusca(e.target.value)}
            className="pl-9 h-10"
          />
        </div>
        <Select value={filtroStatus} onValueChange={setFiltroStatus}>
          <SelectTrigger className="h-10 w-full"><SelectValue placeholder="Todos os status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {opcoesEtapasPcp().map(s => (
              <SelectItem key={s.slug} value={s.slug}>
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block h-2 w-2 rounded-full shrink-0" style={{ background: s.cor }} />
                  {s.nome}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={ordenacao} onValueChange={v => setOrdenacao(v as "recente" | "antigo")}>
          <SelectTrigger className="h-10 w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="recente">Mais recente</SelectItem>
            <SelectItem value="antigo">Mais antigo</SelectItem>
          </SelectContent>
        </Select>
        <Input type="date" aria-label="Data inicial" title="De" value={dataInicioCampo} onChange={e => setDataInicio(e.target.value)} className="h-10 w-full" />
        <ArrowRight className="h-4 w-4 hidden xl:block" style={{ color: "var(--gw-text-muted)" }} />
        <Input type="date" aria-label="Data final" title="Até" value={dataFimCampo} onChange={e => setDataFim(e.target.value)} className="h-10 w-full" />

        {/* Limpa tudo de uma vez. Só fica ativo quando há o que limpar —
            um botão "Filtros" que abre um painel vazio seria pior que nada. */}
        <button
          type="button"
          onClick={() => { setBusca(""); setFiltroStatus("todos"); setDataInicio(""); setDataFim(""); setAba("todos"); }}
          disabled={chips.length === 0 && aba === "todos" && !dataInicioCampo && !dataFimCampo}
          className="inline-flex items-center justify-center gap-2 h-10 px-3.5 rounded-[10px] text-[13.5px] font-medium whitespace-nowrap disabled:opacity-40"
          style={{ border: "1px solid var(--gw-border)", color: "var(--gw-text-secondary)" }}
        >
          <SlidersHorizontal className="h-4 w-4" />
          {chips.length > 0 ? "Limpar filtros" : "Filtros"}
        </button>

      </div>
      {/* Contador em linha própria e altura fixa: trocar o texto não mexe nos filtros. */}
      <div className="gw-meta text-right h-5 whitespace-nowrap" style={{ paddingLeft: "var(--gw-pad-card)", paddingRight: "var(--gw-pad-card)", marginBottom: 10 }}>
        {listLoading ? "Atualizando..." : `${pedidosTotal} pedido(s) • página ${currentPage} de ${totalPages}`}
      </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chips.map(c => (
            <button key={c.key} type="button" onClick={c.clear}
              className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-medium"
              style={{ background: "var(--gw-primary-soft)", color: "var(--gw-primary)" }}>
              {c.label}<X className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}

      {/* Lista — altura mínima de uma tela: quando o filtro encolhe a lista,
          a página não "pula" para cima por falta de conteúdo. */}
      <div className="space-y-4" style={{ minHeight: "100vh" }}>
        {visiveis.length === 0 ? (
          <div className="rounded-[12px] p-14 text-center gw-meta" style={{ background: "var(--gw-surface)", border: "1px solid var(--gw-border)" }}>
            <ShoppingCart className="h-10 w-10 mx-auto mb-3" style={{ color: "var(--gw-text-muted)" }} />
            {pedidos.length === 0
              ? "Nenhum pedido ainda. Use “Novo pedido” ou aprove um orçamento."
              : "Nenhum pedido nesta aba para o filtro atual."}
          </div>
        ) : visiveis.map(p => {
          const itens = Array.isArray(p.itens) ? p.itens : [];
          const statusExibido = statusDoPedido(p);
          const info = statusInfo(statusExibido);
          /* Produtos do pedido espalhados por mais de uma coluna do PCP:
             mostra uma etiqueta extra (somente leitura) para cada etapa
             além da principal — mesma ideia do "k/total produtos" do PCP. */
          const etapasExtras = (() => {
            const lista = producao?.statusPorPedido?.[p.id];
            if (!lista?.length) return [];
            const principal = etapaPcpDoStatus(statusExibido);
            const vistas = new Set([principal.slug]);
            const extras: ReturnType<typeof etapaPcpDoStatus>[] = [];
            for (const slug of lista) {
              const st = etapaPcpDoStatus(slug);
              if (vistas.has(st.slug)) continue;
              vistas.add(st.slug);
              extras.push(st);
            }
            return extras;
          })();
          const despachar = p.dataDespacharAte ?? addDays(p.createdAt, p.prazoProducaoDias ?? 15);
          const atrasado = prazoVencido(despachar, p.status);
          const criado = dataHoraBR(p.createdAt);
          const pgto = situacaoPagamento(p.id);
          const meioPgto = getPagamentoNome(p);
          const vendedor = getVendedorNome(p);

          return (
            <div
              key={p.id}
              className="grid grid-cols-[312px_minmax(0,1fr)_262px] overflow-hidden"
              style={{
                background: "var(--gw-surface)",
                border: "1px solid var(--gw-border)",
                borderRadius: "var(--gw-radius-lg)",
                boxShadow: "var(--gw-shadow-sm)",
              }}
            >
              {/* ── Coluna 1: identificação ─────────────────────────────── */}
              <div
                className="relative flex flex-col gap-3"
                style={{ padding: "var(--gw-pad-card)", borderRight: "1px solid var(--gw-hairline)" }}
              >
                {/* Barra da etapa — a cor do status também marca a lateral */}
                <span className="absolute left-0 top-0 bottom-0 w-[4px]" style={{ background: info.cor }} />

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="gw-num text-[15px]" style={{ color: "var(--gw-text)", fontWeight: 700 }}>
                    {p.numero}
                  </span>
                  <StatusBadge
                    status={statusExibido}
                    nivel="pedido"
                    size="sm"
                    variante="contorno"
                    onSelect={slug => alterarStatusPedido(p, slug)}
                  />
                  {etapasExtras.map(st => (
                    <span
                      key={st.slug}
                      className="inline-flex items-center h-[22px] px-2 rounded-full text-[11px] font-semibold whitespace-nowrap"
                      style={{ background: "#FFFFFF", color: "#000000", border: "1px solid #000000" }}
                      title="Parte dos produtos deste pedido está nesta etapa"
                    >
                      {st.nome}
                    </span>
                  ))}
                </div>

                <span className="gw-title text-[17px] leading-tight truncate" style={{ fontWeight: 700 }}>
                  {getClienteNome(p)}
                </span>

                <div className="flex flex-col gap-1.5 mt-0.5">
                  <Linha icone={CalendarDays} tom={atrasado ? "var(--gw-danger)" : undefined}>
                    <span className="gw-tnum" style={{ fontWeight: atrasado ? 700 : 500 }}>{criado.data}</span>
                    <span className="gw-tnum ml-1.5" style={{ color: atrasado ? undefined : "var(--gw-text-muted)" }}>{criado.hora}</span>
                    <span className="ml-1.5 gw-meta">Pedido{atrasado ? " · atrasado" : ""}</span>
                  </Linha>

                  {meioPgto && (
                    <Linha icone={CreditCard}>
                      {meioPgto}
                      {pgto && (
                        <span
                          className="inline-flex items-center gap-1 ml-2 h-[20px] px-2 rounded-full text-[11px] font-semibold align-middle"
                          style={{ background: `color-mix(in srgb, ${pgto.cor} 12%, #FFF)`, color: pgto.cor }}
                        >
                          {pgto.pago ? <CheckCircle2 className="h-3 w-3" /> : <CircleDashed className="h-3 w-3" />}
                          {pgto.texto}
                        </span>
                      )}
                    </Linha>
                  )}

                  {vendedor && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span
                          className="inline-flex items-center justify-center h-7 w-7 rounded-full cursor-default shrink-0 self-start"
                          style={{ background: "var(--gw-blue-soft)", color: "var(--gw-blue-deep)" }}
                          aria-label={`Vendedor: ${vendedor}`}
                        >
                          <UserIcon className="h-[15px] w-[15px]" />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="right">{vendedor}</TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </div>

              {/* ── Coluna 2: itens ─────────────────────────────────────── */}
              <div className="flex flex-col" style={{ background: "var(--gw-surface)" }}>
                {itens.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center py-8 gw-meta">
                    Nenhum item neste pedido. Abra “Editar pedido” para adicionar.
                  </div>
                ) : itens.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="px-4 py-2.5"
                    style={{ borderTop: idx === 0 ? undefined : "2px solid var(--gw-bg)" }}
                  >
                    {/* Colunas numéricas em fr: dividem a largura inteira do
                        cartão com o produto, sem deixar um vão vazio à direita. */}
                    <div className="grid grid-cols-[104px_minmax(0,1.6fr)_minmax(80px,0.6fr)_minmax(120px,0.8fr)_minmax(130px,0.9fr)] items-center gap-4">
                    <Thumb size="lg" className="!h-[104px] !w-[104px] !rounded-[12px]" src={item.mockupImagem || item.imagem} alt={item.nome} />

                    <span className="flex flex-col min-w-0 gap-1">
                      <span className="nome-produto gw-title text-[14.5px] truncate">{nomeProduto(item.nome)}</span>
                      {resumoPersonalizacao(item) && (
                        <span className="text-[12.5px] font-semibold truncate" style={{ color: "var(--gw-primary)" }}>
                          {resumoPersonalizacao(item)}
                        </span>
                      )}
                      {item.observacao && (
                        <span className="text-[12.5px] truncate" style={{ color: "var(--gw-text-secondary)" }}>
                          {item.observacao}
                        </span>
                      )}
                      <span onClick={e => e.stopPropagation()}>
                        <StatusBadge
                          status={statusDoItem(item.id)}
                          nivel="item"
                          size="sm"
                          variante="contorno"
                          onSelect={slug => alterarStatusItem(p.id, item.id, slug)}
                        />
                      </span>
                      {(producao?.tagsPorItem?.[item.id]?.length ?? 0) > 0 && (
                        <span className="flex flex-wrap gap-x-2.5 gap-y-1">
                          {ordenarTagsPorPrioridade(producao!.tagsPorItem[item.id]).map(t => (
                            <span
                              key={t}
                              className="text-[10.5px] leading-none whitespace-nowrap"
                              style={{ color: "var(--gw-primary)", fontWeight: 600 }}
                            >
                              {rotuloTag(t)}
                            </span>
                          ))}
                        </span>
                      )}
                    </span>

                    <Numero rotulo="Qtd">
                      <span className="gw-qtd" style={{ fontSize: 22, fontWeight: 800 }}>{num(item.quantidade)}</span>
                    </Numero>
                    <Numero rotulo="Unit.">
                      <span className="gw-valor-sm" style={{ fontSize: 17, fontWeight: 800, color: "var(--gw-text)" }}>
                        {brl(num(item.precoUnitario))}
                      </span>
                    </Numero>
                    <Numero rotulo="Total">
                      <span className="gw-valor" style={{ fontSize: 19 }}>{brl(itemTotal(item))}</span>
                    </Numero>
                    </div>
                  </div>
                ))}
              </div>

              {/* ── Coluna 3: total e ações ─────────────────────────────── */}
              <div
                className="flex flex-col gap-3"
                style={{ padding: "var(--gw-pad-card)", borderLeft: "1px solid var(--gw-hairline)" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex flex-col gap-0.5 min-w-0">
                    <span className="gw-label">Total do pedido</span>
                    <span className="gw-valor-xl">{brl(num(p.total))}</span>
                  </span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button type="button" aria-label="Mais ações"
                        className="inline-flex items-center justify-center h-7 w-7 rounded-full shrink-0 transition-colors hover:bg-[var(--gw-surface-alt)]"
                        style={{ color: "var(--gw-text-secondary)" }}>
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                      <DropdownMenuItem onClick={() => handleCopiarNumero(p)}>
                        <Copy className="h-3.5 w-3.5 mr-2" /> Copiar número
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => void handleImprimirPedido(p)}>
                        <FileText className="h-3.5 w-3.5 mr-2" /> Imprimir pedido
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handlePrintPDF(p)}>
                        <Printer className="h-3.5 w-3.5 mr-2" /> Ordem de produção
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => void handleDuplicar(p)} disabled={duplicando}>
                        <CopyPlus className="h-3.5 w-3.5 mr-2" /> Duplicar pedido
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => updatePedido(p.id, { status: "cancelado" })} style={{ color: "var(--gw-danger)" }}>
                        <Ban className="h-3.5 w-3.5 mr-2" /> Cancelar pedido
                      </DropdownMenuItem>
                      {isGestor && (
                        <DropdownMenuItem onClick={() => setExcluirAlvo(p)} style={{ color: "var(--gw-danger)" }}>
                          <Trash2 className="h-3.5 w-3.5 mr-2" /> Excluir pedido
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <button
                  type="button"
                  onClick={() => abrirPedido(p.id)}
                  className="inline-flex items-center justify-center gap-2 h-11 rounded-[10px] text-[14px] font-semibold text-white transition-colors"
                  style={{ background: "var(--gw-blue-vivid)" }}
                >
                  Ver detalhes <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => abrirPedido(p.id)}
                  className="inline-flex items-center justify-center gap-2 h-11 rounded-[10px] text-[14px] font-medium transition-colors"
                  style={{ background: "var(--gw-blue-soft)", color: "var(--gw-blue-deep)" }}
                >
                  <Pencil className="h-4 w-4" /> Editar pedido
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Paginação */}
      {pedidos.length > 0 && (
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 pt-1">
          <span />
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => irParaPagina(Math.max(1, currentPage - 1))} disabled={currentPage <= 1}
              className="inline-flex items-center justify-center h-9 w-9 rounded-[8px] disabled:opacity-40"
              style={{ border: "1px solid var(--gw-border)", color: "var(--gw-primary)" }} aria-label="Página anterior">
              <ChevronLeft className="h-4 w-4" />
            </button>
            {pageNumbers.map((n, i) => n === null ? (
              <span key={`gap-${i}`} className="gw-meta px-1">…</span>
            ) : (
              <button key={n} type="button" onClick={() => irParaPagina(n)}
                className="inline-flex items-center justify-center h-9 min-w-9 px-2 rounded-[8px] text-[13px] font-semibold"
                style={n === currentPage
                  ? { background: "var(--gw-primary)", color: "#fff" }
                  : { border: "1px solid var(--gw-border)", color: "var(--gw-text-secondary)" }}>
                {n}
              </button>
            ))}
            <button type="button" onClick={() => irParaPagina(Math.min(totalPages, currentPage + 1))} disabled={currentPage >= totalPages}
              className="inline-flex items-center justify-center h-9 w-9 rounded-[8px] disabled:opacity-40"
              style={{ border: "1px solid var(--gw-border)", color: "var(--gw-primary)" }} aria-label="Próxima página">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center justify-end gap-2">
            <span className="gw-label">Por página</span>
            <Select value={String(pageSize)} onValueChange={v => { setPageSize(Number(v)); setPage(1); }}>
              <SelectTrigger className="h-9 w-[84px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[10, 25, 50, 100].map(n => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
      <AlertDialog open={!!excluirAlvo} onOpenChange={o => { if (!o && !excluindoPedido) setExcluirAlvo(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir pedido {excluirAlvo?.numero}?</AlertDialogTitle>
            <AlertDialogDescription>
              O pedido some do sistema de vez: da lista, do PCP e das reservas de estoque. Se for o único pedido do
              orçamento, o orçamento volta para "aberto". Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={excluindoPedido}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={excluindoPedido}
              onClick={e => { e.preventDefault(); void confirmarExclusao(); }}
              style={{ background: "var(--gw-danger)" }}
            >
              {excluindoPedido ? "Excluindo..." : "Excluir definitivamente"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
