import { OrderNumber, StatusPill, MetaField, Thumb, Money, type GwStage } from "@/components/sistema/ui";
import { nomeProduto } from "@/utils/nomeProduto";
import { formatTelefone } from "@/lib/telefone";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useUserRole } from "@/hooks/useUserRole";
import { resumoPersonalizacao } from "@/lib/personalizacao";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { dataValida, paginasVisiveis, useAoMudar, useEstadoPersistente, useRestaurarRolagem } from "@/lib/listaPersistente";
import {
  Check, Filter, Plus, Search, Trash2, FileText, Package, Printer, X, MoreHorizontal,
  Pencil, ChevronDown, ChevronLeft, ChevronRight, CalendarDays, Truck, Phone, User, CopyPlus,
} from "lucide-react";
import { copiarItens } from "@/lib/duplicarPedido";
import type { QuoteItem } from "@/contexts/SistemaContext";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useSistema, formatBRL, calcSubtotal, calcTotal, clienteDisplay,
  type Orcamento, type OrcamentoStatus
} from "@/contexts/SistemaContext";
import { supabase } from "@/integrations/supabase/client";

// jsPDF (~400 KB) só é baixado quando o PDF é gerado, não ao abrir a tela.
const gerarPDFOrcamento = (...args: Parameters<typeof import("./pdf").gerarPDFOrcamento>) =>
  import("./pdf").then((m) => m.gerarPDFOrcamento(...args));


const brlOrc = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number.isFinite(v) ? v : 0);

const STATUS_OPTS: OrcamentoStatus[] = ["aberto", "aprovado", "cancelado"];

const statusStyles: Record<OrcamentoStatus, { btn: string; dot: string; label: string }> = {
  "aberto":    { btn: "bg-blue-600 hover:bg-blue-700 text-white", dot: "bg-blue-400", label: "Aberto" },
  "aprovado":  { btn: "bg-green-600 hover:bg-green-700 text-white", dot: "bg-green-400", label: "Aprovado" },
  "cancelado": { btn: "bg-red-600 hover:bg-red-700 text-white",   dot: "bg-red-400",   label: "Cancelado" },
};

const STATUS_STAGE: Record<OrcamentoStatus, GwStage> = {
  "aberto": "pronto",
  "aprovado": "enviado",
  "cancelado": "cancelado",
};

const STATUS_SOLID: Record<OrcamentoStatus, string> = {
  "aberto": "var(--gw-indigo)",
  "aprovado": "var(--gw-success)",
  "cancelado": "var(--gw-danger)",
};



/* ─── Modal de confirmação de aprovação ─────────────────────────────────── */

interface AprovarModalProps {
  orcamento: Orcamento;
  onClose: () => void;
  onConfirm: (orcId: string, itens: { itemId: string; quantidade: number }[]) => void;
}

function AprovarModal({ orcamento, onClose, onConfirm }: AprovarModalProps) {
  const [selecionados, setSelecionados] = useState<Record<string, boolean>>(
    () => Object.fromEntries(orcamento.itens.map(it => [it.id, true]))
  );
  const [quantidades, setQuantidades] = useState<Record<string, number>>(
    () => Object.fromEntries(orcamento.itens.map(it => [it.id, it.quantidade]))
  );

  const toggleItem = (id: string) =>
    setSelecionados(prev => ({ ...prev, [id]: !prev[id] }));

  const setQtd = (id: string, val: number) =>
    setQuantidades(prev => ({ ...prev, [id]: Math.max(1, val) }));

  const itensSel = orcamento.itens.filter(it => selecionados[it.id]);
  const podeConfirmar = itensSel.length > 0;

  const handleConfirm = () => {
    onConfirm(
      orcamento.id,
      itensSel.map(it => ({ itemId: it.id, quantidade: quantidades[it.id] }))
    );
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b">
          <div>
            <h2 className="text-lg font-semibold">Confirmar Aprovação</h2>
            <p className="text-sm text-gray-500">Orçamento {orcamento.numero} — selecione os itens e ajuste quantidades</p>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4 space-y-2">
          {orcamento.itens.map(it => (
            <div
              key={it.id}
              className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                selecionados[it.id] ? "border-green-400 bg-green-50" : "border-gray-200 bg-gray-50 opacity-60"
              }`}
            >
              <input
                type="checkbox"
                checked={!!selecionados[it.id]}
                onChange={() => toggleItem(it.id)}
                className="w-4 h-4 accent-green-600 cursor-pointer flex-shrink-0"
              />
              {(it.mockupImagem || it.imagem) ? (
                <img src={it.mockupImagem || it.imagem} alt="" width={40} height={40} loading="lazy" decoding="async" className="w-10 h-10 rounded object-cover flex-shrink-0" />
              ) : (
                <Package className="w-10 h-10 p-2 text-gray-300 flex-shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="nome-produto text-sm font-medium truncate">{nomeProduto(it.nome)}</p>
                {it.codigoComposto && (
                  <p className="text-xs text-gray-400 font-mono">{it.codigoComposto}</p>
                )}
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button type="button" disabled={!selecionados[it.id]} onClick={() => setQtd(it.id, quantidades[it.id] - 1)}
                  className="w-6 h-6 rounded border flex items-center justify-center text-gray-600 hover:bg-gray-100 disabled:opacity-30">−</button>
                <input
                  type="number" min="1" disabled={!selecionados[it.id]}
                  value={quantidades[it.id]}
                  onChange={e => setQtd(it.id, parseInt(e.target.value) || 1)}
                  className="w-14 text-center border rounded px-1 py-0.5 text-sm disabled:opacity-30"
                />
                <button type="button" disabled={!selecionados[it.id]} onClick={() => setQtd(it.id, quantidades[it.id] + 1)}
                  className="w-6 h-6 rounded border flex items-center justify-center text-gray-600 hover:bg-gray-100 disabled:opacity-30">+</button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between p-4 border-t bg-gray-50 rounded-b-xl">
          <p className="text-sm text-gray-500">{itensSel.length} de {orcamento.itens.length} item(s) selecionado(s)</p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg text-sm">Cancelar</button>
            <button type="button" disabled={!podeConfirmar} onClick={handleConfirm}
              className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50">
              <Check className="w-4 h-4 inline mr-1" /> Confirmar Aprovação
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Skeletons localizados — preservam a altura final e evitam salto de layout */
const ItensSkeleton = () => (
  <>
    {[0, 1].map(i => (
      <div
        key={i}
        className="grid grid-cols-[176px_1fr_80px_110px_130px] items-center gap-3 px-3 py-4"
        style={{ background: i % 2 === 1 ? "color-mix(in srgb, var(--gw-surface-alt) 40%, var(--gw-surface))" : "var(--gw-surface)" }}
      >
        <div className="animate-pulse rounded-[12px]" style={{ width: 160, height: 160, background: "var(--gw-surface-alt)" }} />
        <div className="space-y-2">
          <div className="animate-pulse h-3 rounded w-3/5" style={{ background: "var(--gw-surface-alt)" }} />
          <div className="animate-pulse h-3 rounded w-2/5" style={{ background: "var(--gw-surface-alt)" }} />
        </div>
        <div className="animate-pulse h-3 rounded" style={{ background: "var(--gw-surface-alt)" }} />
        <div className="animate-pulse h-3 rounded" style={{ background: "var(--gw-surface-alt)" }} />
        <div className="animate-pulse h-3 rounded" style={{ background: "var(--gw-surface-alt)" }} />
      </div>
    ))}
  </>
);

const ListSkeleton = () => (
  <>
    {[0, 1, 2].map(i => (
      <div
        key={i}
        className="rounded-[12px] overflow-hidden"
        style={{ background: "var(--gw-surface)", border: "1px solid var(--gw-border-strong)" }}
      >
        <div className="grid grid-cols-[88px_1fr_100px_140px_120px_140px] items-center gap-3 px-4 h-[56px]">
          {[0, 1, 2, 3, 4, 5].map(c => (
            <div key={c} className="animate-pulse h-3.5 rounded" style={{ background: "var(--gw-surface-alt)" }} />
          ))}
        </div>
        <div className="px-4 pb-4 pt-3">
          <div className="animate-pulse rounded-lg" style={{ height: 200, background: "var(--gw-surface-alt)" }} />
        </div>
      </div>
    ))}
  </>
);

export default function Orcamentos() {
  const {
    orcamentos,
    removeOrcamento,
    updateOrcamento,
    aprovarOrcamento,
    addOrcamento,
    clientes,
    vendedores,
    transportadoras,
    meiosPagamento,
    origens,
    currentVendedor,
    loading,
    refreshOrcamentos,
    orcamentosTotal,
    ensureClientes,
    fetchOrcamentoCompleto,
    fetchOrcamentosItens,
  } = useSistema();
  const navigate = useNavigate();
  const { vendedorRestrito } = useUserRole();
  /* Filtros, página e rolagem sobrevivem a abrir um orçamento e voltar.
     Busca única: nº do orçamento, nome do cliente (ou contato) e produto. */
  const [filtroBusca, setFiltroBusca] = useEstadoPersistente("gw:orcamentos:busca", "");
  const [filtroStatus, setFiltroStatus] = useEstadoPersistente<string>("gw:orcamentos:status", "todos");
  /* Vendedor: começa em "Todos" (admin/gerente veem tudo; quem é vinculado a
     vários vê os dele). Antes começava travado no vendedor do usuário, e a
     busca do admin só achava os orçamentos dele. */
  const [filtroVendedor, setFiltroVendedor] = useEstadoPersistente<string>("gw:orcamentos:vendedor", "todos");
  const [dataInicioCampo, setDataInicio] = useEstadoPersistente("gw:orcamentos:de", "");
  const [dataFimCampo, setDataFim] = useEstadoPersistente("gw:orcamentos:ate", "");
  // Só filtra com data completa: enquanto o ano é digitado o campo vale
  // "0002-11-05", que ia para o banco e quebrava a busca.
  const dataInicio = dataValida(dataInicioCampo) ?? "";
  const dataFim = dataValida(dataFimCampo) ?? "";
  const [listLoading, setListLoading] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [aprovarOrc, setAprovarOrc] = useState<Orcamento | null>(null);
  const [page, setPage] = useEstadoPersistente("gw:orcamentos:pagina", 1);
  const [pageSize, setPageSize] = useEstadoPersistente("gw:orcamentos:porPagina", 10);
  /* Orçamento aprovado não é editável: já virou pedido. */
  const [bloqueado, setBloqueado] = useState<
    { orc: Orcamento; pedido?: { id: string; numero: string } | null } | null
  >(null);

  const abrirEdicao = async (o: Orcamento) => {
    if (o.status !== "aprovado") {
      salvarRolagem();
      navigate(`/sistema/orcamentos/${o.id}`);
      return;
    }
    setBloqueado({ orc: o, pedido: undefined });
    const { data } = await supabase
      .from("sistema_pedidos")
      .select("id,numero")
      .eq("orcamento_id", o.id)
      .maybeSingle();
    setBloqueado({ orc: o, pedido: data ? { id: data.id, numero: data.numero } : null });
  };


  /* Clientes são carregados sob demanda: esta tela resolve nome de cliente. */
  useEffect(() => { void ensureClientes(); }, [ensureClientes]);


  /* Volta para a página 1 sempre que um filtro muda (não ao voltar para a tela). */
  useAoMudar([filtroBusca, filtroStatus, filtroVendedor, dataInicio, dataFim, pageSize], () => setPage(1));

  useEffect(() => {
    let cancelled = false;
    // Voltar para a rota com os mesmos filtros/página é servido do cache do
    // React Query (60s, dentro de refreshOrcamentos) — sem nova requisição.
    const timer = window.setTimeout(async () => {
      setListLoading(true);
      try {
        // Todos os filtros são aplicados no SERVIDOR, antes do recorte da página.
        await refreshOrcamentos({
          vendedorId: filtroVendedor === "todos" ? null : filtroVendedor,
          status: filtroStatus,
          search: filtroBusca.trim(),
          cliente: "",
          dataInicio: dataInicio || null,
          dataFim: dataFim || null,
          page,
          pageSize,
        });
      } catch {
        // Erro já exibido pelo contexto; mantém a lista anterior na tela.
      } finally {
        if (!cancelled) setListLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [filtroVendedor, filtroStatus, filtroBusca, dataInicio, dataFim, page, pageSize, refreshOrcamentos]);

  // A lista do contexto já é exatamente a página atual devolvida pelo servidor.
  const filtered = orcamentos;

  // Usa o subtotal armazenado (a listagem leve não traz os itens em detalhe)
  const calcOrcTotal = (o: Orcamento) =>
    (o.itens.length > 0 ? calcSubtotal(o) : Number(o.subtotal || 0)) + (Number(o.freteValor) || 0);

  

  const totalPages = Math.max(1, Math.ceil(orcamentosTotal / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered;
  const salvarRolagem = useRestaurarRolagem("gw:orcamentos:scroll", "/sistema/orcamentos", filtered.length > 0 && !listLoading);


  /* Todos os orçamentos ficam abertos: carrega itens dos que estão na página */
  const fetchedItensRef = useRef<Set<string>>(new Set());
  const pendingIds = pageItems
    .filter(o => o.itens.length === 0 && !fetchedItensRef.current.has(o.id))
    .map(o => o.id);
  const pendingKey = pendingIds.join(",");
  useEffect(() => {
    if (!pendingKey) return;
    const ids = pendingKey.split(",");
    ids.forEach(id => fetchedItensRef.current.add(id));
    // 1 requisição em lote para todos os itens da página (antes: 1 por orçamento)
    fetchOrcamentosItens(ids);
  }, [pendingKey, fetchOrcamentosItens]);

  const pageNumbers = paginasVisiveis(currentPage, totalPages);
  const irParaPagina = (n: number) => { setPage(n); window.scrollTo({ top: 0 }); };

  const handleStatusChange = async (o: Orcamento, novo: OrcamentoStatus) => {
    if (novo === o.status) return;
    if (novo === "aprovado") { handleAprovar(o.id); return; }
    await updateOrcamento(o.id, { status: novo });
  };

  const ensureItens = async (o: Orcamento): Promise<Orcamento> => {
    if (o.itens.length > 0) return o;
    const full = await fetchOrcamentoCompleto(o.id);
    return full ?? o;
  };

  const handleAprovar = async (id: string) => {
    const orc = orcamentos.find(o => o.id === id);
    if (!orc) return;
    const full = await ensureItens(orc);
    setAprovarOrc(full);
  };

  const handleConfirmarAprovacao = (orcId: string, itensSelecionados: { itemId: string; quantidade: number }[]) => {
    const orc = orcamentos.find(o => o.id === orcId);
    if (!orc) return;
    const itensAprovados = orc.itens
      .filter(it => itensSelecionados.some(s => s.itemId === it.id))
      .map(it => {
        const sel = itensSelecionados.find(s => s.itemId === it.id)!;
        return { ...it, quantidade: sel.quantidade };
      });
    const orcModificado = { ...orc, itens: itensAprovados };
    aprovarOrcamento(orcModificado.id).then((p) => {
      if (!p) return;
      toast.success(`Orçamento aprovado! Pedido ${p.numero} criado — informe o "Produzir até".`);
      /* Já abre o pedido criado: o vendedor completa os dados (o "Produzir
         até" vem vazio e é obrigatório). */
      salvarRolagem();
      navigate(`/sistema/pedidos/${p.id}`);
    });
    setAprovarOrc(null);
  };

  /* Duplicar: orçamento novo (aberto) com os mesmos dados, já aberto pra
     editar. Itens ganham id novo; datas de produção não são copiadas. */
  const [duplicando, setDuplicando] = useState(false);
  const handleDuplicar = async (o: Orcamento) => {
    if (duplicando) return;
    setDuplicando(true);
    try {
      const full = (await fetchOrcamentoCompleto(o.id)) ?? o;
      if (full.itens.length === 0) { toast.error("Não foi possível carregar os itens do orçamento."); return; }
      const novo = await addOrcamento({
        clienteId: full.clienteId,
        clienteSnapshot: full.clienteSnapshot,
        contatoNome: full.contatoNome,
        contatoTelefone: full.contatoTelefone,
        contatoEmail: full.contatoEmail,
        vendedorId: full.vendedorId,
        origemId: full.origemId,
        itens: copiarItens(full.itens) as unknown as QuoteItem[],
        subtotal: full.subtotal,
        freteTipo: full.freteTipo,
        freteValor: full.freteValor,
        transportadoraId: full.transportadoraId,
        prazoEntrega: full.prazoEntrega,
        prazoEntregaAte: full.prazoEntregaAte,
        pagamentoId: full.pagamentoId,
        observacoes: full.observacoes,
        anexoUrl: full.anexoUrl,
        prazoProducaoDias: full.prazoProducaoDias,
        status: "aberto",
      });
      toast.success(`Orçamento ${o.numero} duplicado como ${novo.numero}.`);
      salvarRolagem();
      navigate(`/sistema/orcamentos/${novo.id}`);
    } catch (e: unknown) {
      toast.error(`Não foi possível duplicar o orçamento. ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setDuplicando(false);
    }
  };

  const handleDelete = (id: string) => {
    removeOrcamento(id);
    toast.success("Orçamento removido.");
    setDeleteId(null);
  };

  const handleImprimir = async (o: Orcamento) => {
    const full = await ensureItens(o);
    const cliente = clientes.find(c => c.id === full.clienteId);
    gerarPDFOrcamento(full, { clientes, vendedores, meiosPagamento, transportadoras, origens }, cliente?.nome);
  };

  const getClienteNome = (o: Orcamento) => {
    const c = clientes.find(cli => cli.id === o.clienteId);
    const nome = clienteDisplay(c);
    if (nome !== "—") return nome;
    return o.clienteSnapshot?.nome || "—";
  };

  const getVendedorNome = (vendedorId?: string) => {
    if (!vendedorId) return "—";
    const v = vendedores.find(v => v.id === vendedorId);
    return v?.nome || "—";
  };

  const getTransportadoraNome = (transportadoraId?: string) => {
    if (!transportadoraId) return "—";
    const t = transportadoras.find(tr => tr.id === transportadoraId);
    return t?.nome || "—";
  };

  const dateBR = (v?: string | null) => (v ? new Date(`${String(v).slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR") : "—");

  const addDays = (iso: string, days: number) => {
    const d = new Date(iso);
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const getDatas = (o: Orcamento) => {
    const prazo = o.prazoProducaoDias ?? 15;
    const despachar = o.dataDespacharAte ?? addDays(o.createdAt, prazo);
    const produzir = o.dataProduzirAte ?? addDays(despachar, -2);
    return { produzir, despachar };
  };

  const dateTone = (iso: string, status: OrcamentoStatus): "default" | "warning" | "danger" => {
    if (status === "aprovado" || status === "cancelado") return "default";
    const target = new Date(`${iso.slice(0, 10)}T23:59:59`).getTime();
    const diff = Math.ceil((target - Date.now()) / 86400000);
    if (diff < 0) return "danger";
    if (diff <= 2) return "warning";
    return "default";
  };

  const chips: { key: string; label: string; clear: () => void }[] = [
    filtroBusca ? { key: "busca", label: `Busca: ${filtroBusca}`, clear: () => setFiltroBusca("") } : null,
    filtroStatus !== "todos" ? { key: "status", label: `Status: ${statusStyles[filtroStatus as OrcamentoStatus].label}`, clear: () => setFiltroStatus("todos") } : null,
    filtroVendedor !== "todos" && (!vendedorRestrito || vendedorRestrito.length > 1) ? { key: "vendedor", label: `Vendedor: ${getVendedorNome(filtroVendedor)}`, clear: () => setFiltroVendedor("todos") } : null,
    dataInicio ? { key: "de", label: `De: ${dateBR(dataInicio)}`, clear: () => setDataInicio("") } : null,
    dataFim ? { key: "ate", label: `Até: ${dateBR(dataFim)}`, clear: () => setDataFim("") } : null,
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="gw-display">Orçamentos</h2>
          <p className="gw-meta">Gerencie orçamentos e aprovações.</p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/sistema/orcamentos/novo")}
          className="inline-flex items-center h-9 px-4 rounded-md text-sm font-semibold text-white transition-colors"
          style={{ background: "var(--gw-primary)" }}
          onMouseEnter={e => (e.currentTarget.style.background = "var(--gw-primary-hover)")}
          onMouseLeave={e => (e.currentTarget.style.background = "var(--gw-primary)")}
        >
          <Plus className="h-4 w-4 mr-2" /> Novo Orçamento
        </button>
      </div>

      {/* Filtros — grade de colunas FIXAS: digitar uma data não empurra os
          outros campos de lugar no meio do clique. Busca única por nº do
          orçamento, nome do cliente/contato ou produto. */}
      <div
        className="rounded-[10px] p-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[minmax(240px,1fr)_150px_190px_150px_150px_auto] items-center gap-2"
        style={{ background: "var(--gw-surface)", border: "1px solid var(--gw-border)", boxShadow: "var(--gw-shadow-sm)" }}
      >
        <div className="relative min-w-0 sm:col-span-2 xl:col-span-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: "var(--gw-text-muted)" }} />
          <Input
            placeholder="Nº do orçamento, nome do cliente ou produto..."
            value={filtroBusca}
            onChange={e => setFiltroBusca(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Select value={filtroStatus} onValueChange={setFiltroStatus}>
          <SelectTrigger className="h-9 w-full">
            <Filter className="h-4 w-4 mr-2" style={{ color: "var(--gw-text-muted)" }} />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            {STATUS_OPTS.map(s => (
              <SelectItem key={s} value={s}>{statusStyles[s].label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(!vendedorRestrito || vendedorRestrito.length > 1) ? (
          <Select value={filtroVendedor} onValueChange={setFiltroVendedor}>
            <SelectTrigger className="h-9 w-full">
              <SelectValue placeholder="Vendedor" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os vendedores</SelectItem>
              {vendedores.filter(v => !vendedorRestrito || vendedorRestrito.includes(v.id)).map(v => (
                <SelectItem key={v.id} value={v.id}>{v.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : <span className="hidden xl:block" />}
        <Input type="date" aria-label="Data inicial" title="De" value={dataInicioCampo} onChange={e => setDataInicio(e.target.value)} className="h-9 w-full" />
        <Input type="date" aria-label="Data final" title="Até" value={dataFimCampo} onChange={e => setDataFim(e.target.value)} className="h-9 w-full" />
        <button
          type="button"
          onClick={() => { setFiltroBusca(""); setFiltroStatus("todos"); setFiltroVendedor("todos"); setDataInicio(""); setDataFim(""); }}
          disabled={chips.length === 0 && !dataInicioCampo && !dataFimCampo}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md text-[13px] font-medium whitespace-nowrap disabled:opacity-40"
          style={{ border: "1px solid var(--gw-border)", color: "var(--gw-text-secondary)" }}
        >
          <X className="h-3.5 w-3.5" /> Limpar
        </button>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chips.map(c => (
            <button
              key={c.key}
              type="button"
              onClick={c.clear}
              className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-medium"
              style={{ background: "var(--gw-primary-soft)", color: "var(--gw-primary)" }}
            >
              {c.label}
              <X className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}
      {/* Lista — altura mínima de uma tela: quando o filtro encolhe a lista,
          a página não "pula" para cima e o painel de filtros fica parado. */}
      <div className="space-y-5" style={{ minHeight: "100vh" }}>
        {(loading || listLoading) && filtered.length === 0 ? (
          <ListSkeleton />
        ) : filtered.length === 0 ? (
          <div className="rounded-[10px] p-12 text-center gw-meta" style={{ background: "var(--gw-surface)", border: "1px solid var(--gw-border)" }}>
            Nenhum orçamento. Clique em "Novo Orçamento".
          </div>
        ) : pageItems.map(o => {
          const totalOrc = calcOrcTotal(o);
          const vendedor = getVendedorNome(o.vendedorId);
          const criado = new Date(o.createdAt);
          return (
            <div
              key={o.id}
              className="grid grid-cols-[312px_minmax(0,1fr)_262px] overflow-hidden"
              style={{
                background: "var(--gw-surface)",
                border: "1px solid var(--gw-border)",
                borderRadius: "var(--gw-radius-lg)",
                boxShadow: "var(--gw-shadow-sm)",
              }}
            >
              {/* Coluna 1: identificacao */}
              <div
                className="relative flex flex-col gap-3"
                style={{ padding: "var(--gw-pad-card)", borderRight: "1px solid var(--gw-hairline)" }}
              >
                <span className="absolute left-0 top-0 bottom-0 w-[4px]" style={{ background: STATUS_SOLID[o.status] }} />

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="gw-num text-[15px]" style={{ color: "var(--gw-text)", fontWeight: 700 }}>
                    {o.numero}
                  </span>
                  <div onClick={e => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 h-[22px] px-2.5 rounded-full text-[11px] whitespace-nowrap"
                          style={{
                            background: `color-mix(in srgb, ${STATUS_SOLID[o.status]} 12%, #FFFFFF)`,
                            color: `color-mix(in srgb, ${STATUS_SOLID[o.status]} 72%, #0B1220)`,
                            border: `1px solid color-mix(in srgb, ${STATUS_SOLID[o.status]} 28%, #FFFFFF)`,
                            fontWeight: 600,
                          }}
                        >
                          <span className="inline-block h-[6px] w-[6px] rounded-full" style={{ background: STATUS_SOLID[o.status] }} />
                          {statusStyles[o.status].label}
                          <ChevronDown className="h-3 w-3 opacity-60" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-44">
                        {STATUS_OPTS.map(st => (
                          <DropdownMenuItem key={st} onClick={() => handleStatusChange(o, st)} className="gap-2">
                            <span className="inline-block h-2 w-2 rounded-full" style={{ background: STATUS_SOLID[st] }} />
                            {statusStyles[st].label}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                <span className="gw-title text-[17px] leading-tight truncate" style={{ fontWeight: 700 }}>
                  {getClienteNome(o)}
                </span>

                <div className="flex flex-col gap-1.5 mt-0.5">
                  <span className="flex items-center gap-2 min-w-0">
                    <CalendarDays className="h-[15px] w-[15px] shrink-0" style={{ color: "var(--gw-text-muted)" }} />
                    <span className="text-[13px] truncate" style={{ color: "var(--gw-text)" }}>
                      <span className="gw-tnum">{criado.toLocaleDateString("pt-BR")}</span>
                      <span className="gw-tnum ml-1.5" style={{ color: "var(--gw-text-muted)" }}>
                        {criado.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      <span className="ml-1.5 gw-meta">Criado</span>
                    </span>
                  </span>

                  {o.transportadoraId && (
                    <span className="flex items-center gap-2 min-w-0">
                      <Truck className="h-[15px] w-[15px] shrink-0" style={{ color: "var(--gw-text-muted)" }} />
                      <span className="text-[13px] truncate" style={{ color: "var(--gw-text)" }}>
                        {getTransportadoraNome(o.transportadoraId)}
                      </span>
                    </span>
                  )}

                  {(o.contatoNome || o.contatoTelefone) && (
                    <span className="flex items-center gap-2 min-w-0">
                      <Phone className="h-[15px] w-[15px] shrink-0" style={{ color: "var(--gw-text-muted)" }} />
                      <span className="text-[13px] truncate" style={{ color: "var(--gw-text)" }}>
                        {o.contatoNome || formatTelefone(o.contatoTelefone)}
                      </span>
                    </span>
                  )}

                  {vendedor && vendedor !== "\u2014" && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span
                          className="inline-flex items-center justify-center h-7 w-7 rounded-full cursor-default shrink-0 self-start"
                          style={{ background: "var(--gw-blue-soft)", color: "var(--gw-blue-deep)" }}
                          aria-label={`Vendedor: ${vendedor}`}
                        >
                          <User className="h-[15px] w-[15px]" />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="right">{vendedor}</TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </div>

              {/* Coluna 2: itens */}
              <div className="flex flex-col" style={{ background: "var(--gw-surface)" }}>
                {o.itens.length === 0 ? (
                  <ItensSkeleton />
                ) : o.itens.map((item, idx) => (
                  <div
                    key={idx}
                    className="px-4 py-2.5"
                    style={{ borderTop: idx === 0 ? undefined : "2px solid var(--gw-bg)" }}
                  >
                    {/* max-w puxa o bloco numérico para perto do produto. Sem
                        ele, o nome ocupa toda a sobra e os números vão parar na
                        borda do cartão, longe do que descrevem. A régua acima
                        continua na largura cheia. */}
                    <div className="grid grid-cols-[104px_minmax(0,1fr)_84px_116px_140px] items-center gap-3 max-w-[790px]">
                    <Thumb size="lg" className="!h-[104px] !w-[104px] !rounded-[12px]" src={item.mockupImagem || item.imagem} alt={item.nome} />
                    <span className="flex flex-col min-w-0 gap-0.5">
                      <span className="nome-produto gw-title text-[14.5px] truncate">{nomeProduto(item.nome)}</span>
                      {resumoPersonalizacao(item) && (
                        <span className="text-[12.5px] font-semibold truncate" style={{ color: "var(--gw-primary)" }}>
                          {resumoPersonalizacao(item)}
                        </span>
                      )}
                      {item.observacao && (
                        <span className="text-[12.5px] truncate" style={{ color: "var(--gw-text-secondary)" }}>{item.observacao}</span>
                      )}
                      {item.codigoComposto && (
                        <span className="gw-tnum text-[11px]" style={{ color: "var(--gw-text-muted)" }}>{item.codigoComposto}</span>
                      )}
                    </span>
                    <span className="flex flex-col items-end gap-0.5">
                      <span className="gw-label">Qtd</span>
                      <span className="gw-qtd">{item.quantidade}</span>
                    </span>
                    <span className="flex flex-col items-end gap-0.5">
                      <span className="gw-label">Unit.</span>
                      <span className="gw-valor-sm">{brlOrc(item.precoUnitario)}</span>
                    </span>
                    <span className="flex flex-col items-end gap-0.5">
                      <span className="gw-label">Total</span>
                      <span className="gw-valor">{brlOrc(item.precoUnitario * item.quantidade)}</span>
                    </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Coluna 3: total e acoes */}
              <div
                className="flex flex-col gap-3"
                style={{ padding: "var(--gw-pad-card)", borderLeft: "1px solid var(--gw-hairline)" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex flex-col gap-0.5 min-w-0">
                    <span className="gw-label">Total do orçamento</span>
                    <span className="gw-valor-xl">{brlOrc(totalOrc)}</span>
                    {Number(o.freteValor) > 0 && (
                      <span className="gw-meta mt-0.5">
                        Frete{o.freteTipo ? ` (${o.freteTipo})` : ""} {brlOrc(Number(o.freteValor))}
                      </span>
                    )}
                  </span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button type="button" aria-label="Mais ações"
                        className="inline-flex items-center justify-center h-7 w-7 rounded-full shrink-0 transition-colors hover:bg-[var(--gw-surface-alt)]"
                        style={{ color: "var(--gw-text-secondary)" }}>
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuItem onClick={() => void abrirEdicao(o)}>
                        <FileText className="h-3.5 w-3.5 mr-2" /> Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleImprimir(o)}>
                        <Printer className="h-3.5 w-3.5 mr-2" /> Imprimir
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => void handleDuplicar(o)} disabled={duplicando}>
                        <CopyPlus className="h-3.5 w-3.5 mr-2" /> Duplicar
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setDeleteId(o.id)} style={{ color: "var(--gw-danger)" }}>
                        <Trash2 className="h-3.5 w-3.5 mr-2" /> Excluir
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {o.status === "aberto" && (
                  <button
                    type="button"
                    onClick={() => handleAprovar(o.id)}
                    className="inline-flex items-center justify-center gap-2 h-11 rounded-[10px] text-[14px] font-semibold text-white transition-colors"
                    style={{ background: "var(--gw-success)" }}
                  >
                    <Check className="h-4 w-4" /> Aprovar orçamento
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void abrirEdicao(o)}
                  className="inline-flex items-center justify-center gap-2 h-11 rounded-[10px] text-[14px] font-semibold transition-colors"
                  style={o.status === "aberto"
                    ? { background: "var(--gw-blue-soft)", color: "var(--gw-blue-deep)" }
                    : { background: "var(--gw-blue-vivid)", color: "#fff" }}
                >
                  <Pencil className="h-4 w-4" /> Editar orçamento
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Paginação */}
      {filtered.length > 0 && (
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 pt-1">
          <span className="gw-meta">
            {listLoading ? "Atualizando..." : `${orcamentosTotal} orçamento(s) • página ${currentPage} de ${totalPages}`}
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => irParaPagina(Math.max(1, currentPage - 1))}
              disabled={currentPage <= 1}
              className="inline-flex items-center justify-center h-8 w-8 rounded-md disabled:opacity-40"
              style={{ border: "1px solid var(--gw-border)", color: "var(--gw-primary)" }}
              aria-label="Página anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {pageNumbers.map((n, i) =>
              n === null ? (
                <span key={`gap-${i}`} className="gw-meta px-1">…</span>
              ) : (
                <button
                  key={n}
                  type="button"
                  onClick={() => irParaPagina(n)}
                  className="inline-flex items-center justify-center h-8 min-w-8 px-2 rounded-md text-[13px] font-semibold"
                  style={
                    n === currentPage
                      ? { background: "var(--gw-primary)", color: "#fff" }
                      : { border: "1px solid var(--gw-border)", color: "var(--gw-text-secondary)" }
                  }
                >
                  {n}
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => irParaPagina(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage >= totalPages}
              className="inline-flex items-center justify-center h-8 w-8 rounded-md disabled:opacity-40"
              style={{ border: "1px solid var(--gw-border)", color: "var(--gw-primary)" }}
              aria-label="Próxima página"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center justify-end gap-2">
            <span className="gw-label">Por página</span>
            <Select value={String(pageSize)} onValueChange={v => { setPageSize(Number(v)); setPage(1); }}>
              <SelectTrigger className="h-9 w-[84px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[10, 25, 50, 100].map(n => (
                  <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}



      {/* Modal Aprovação */}
      {aprovarOrc && (
        <AprovarModal
          orcamento={aprovarOrc}
          onClose={() => setAprovarOrc(null)}
          onConfirm={handleConfirmarAprovacao}
        />
      )}

      {/* Orçamento aprovado — edição bloqueada */}
      <AlertDialog open={!!bloqueado} onOpenChange={open => !open && setBloqueado(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Este orçamento já foi aprovado</AlertDialogTitle>
            <AlertDialogDescription>
              O orçamento {bloqueado?.orc.numero} já virou pedido, por isso não pode mais ser editado.
              Qualquer alteração deve ser feita diretamente no pedido correspondente.
              {bloqueado?.pedido === null && " Não encontramos o pedido vinculado a ele."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setBloqueado(null)}>Fechar</AlertDialogCancel>
            {bloqueado?.pedido && (
              <AlertDialogAction
                onClick={() => {
                  setBloqueado(null);
                  navigate(`/sistema/pedidos?busca=${encodeURIComponent(bloqueado.pedido!.numero)}`);
                }}
              >
                Abrir pedido {bloqueado.pedido.numero}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Dialog */}

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>Tem certeza que deseja excluir este orçamento?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteId(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={() => deleteId && handleDelete(deleteId)}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

