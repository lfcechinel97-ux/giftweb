import React, { useEffect, useMemo, useRef, useState } from "react";
import { formatTelefone } from "@/lib/telefone";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, Plus, Trash2, Upload, X, Search, ImageIcon, Package, AlertCircle } from "lucide-react";
import { toast } from "sonner";
// Local formatCurrency helper
const formatCurrency = (value: number) => 
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
import { useSistema, type QuoteItem, type Orcamento } from "@/contexts/SistemaContext";
import ClienteDialog from "./ClienteDialog";
import { buscarProdutosParaOrcamento, useSistemaProducts } from "./useSistemaProducts";
import { getEffectiveUnitPrice, getNormalizedPriceRows } from "@/utils/price";
import { cnpjMask, cpfMask } from "./cnpj";
import { uploadMockup } from "@/lib/uploadMockup";
import RecorteQuadrado from "@/components/sistema/RecorteQuadrado";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OPCOES_PERSONALIZACAO, resumoPersonalizacao, type TipoPersonalizacao } from "@/lib/personalizacao";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Truck } from "lucide-react";
import { semAcento } from "@/utils/semAcento";
import { nomeProduto } from "@/utils/nomeProduto";

// jsPDF (~400 KB) só é baixado quando o PDF é gerado, não ao abrir a tela.
const gerarPDFOrcamento = (...args: Parameters<typeof import("./pdf").gerarPDFOrcamento>) =>
  import("./pdf").then((m) => m.gerarPDFOrcamento(...args));

const FRETE_TIPOS = [
  { value: "CIF", label: "CIF (Frete incluso)" },
  { value: "FOB", label: "FOB" },
] as const;

interface OrcamentoFormData {
  clienteId: string;
  contatoNome: string;
  contatoTelefone: string;
  contatoEmail: string;
  vendedorId: string;
  origemId: string;
  itens: QuoteItem[];
  freteTipo: "CIF" | "FOB" | null;
  freteValor: number;
  transportadoraId: string;
  prazoEntrega: number;
  prazoEntregaAte: number;
  pagamentoId: string;
  observacoes: string;
  anexoUrl: string;
}

export const OrcamentoForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const {
    orcamentos,
    clientes,
    vendedores,
    transportadoras,
    meiosPagamento,
    origens,
    addOrcamento,
    updateOrcamento,
    currentVendedor,
    fetchOrcamentoCompleto,
    ensureClientes,
  } = useSistema();

  /* A lista de clientes carrega sob demanda ao abrir o formulário */
  useEffect(() => { void ensureClientes(); }, [ensureClientes]);

  const sis = { clientes, vendedores, meiosPagamento, transportadoras, origens };


  const { parentProducts, searchParents, getParentWithVariants, isLoading } = useSistemaProducts();

  const orcamentoExistente = useMemo(() => orcamentos.find((o) => o.id === id), [orcamentos, id]);

  const clienteInicial = useMemo(() => {
    if (orcamentoExistente) {
      return clientes.find((c) => c.id === orcamentoExistente.clienteId) || null;
    }
    return null;
  }, [orcamentoExistente, clientes]);

  const [formData, setFormData] = useState<OrcamentoFormData>({
    clienteId: "",
    contatoNome: "",
    contatoTelefone: "",
    contatoEmail: "",
    vendedorId: currentVendedor?.id || "",
    origemId: "",
    itens: [],
    freteTipo: null,
    freteValor: 0,
    transportadoraId: "",
    /* Padrão: 10 a 15 dias úteis -- o vendedor muda na mão se precisar. */
    prazoEntrega: 10,
    prazoEntregaAte: 15,
    pagamentoId: "",
    observacoes: "",
    anexoUrl: "",
  });

  const [clienteSelecionado, setClienteSelecionado] = useState(clienteInicial);
  const [showClienteDialog, setShowClienteDialog] = useState(false);
  const [showItemDialog, setShowItemDialog] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<QuoteItem | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [saving, setSaving] = useState(false);
  const [baixarPdf, setBaixarPdf] = useState(false);
  const [baixarPng, setBaixarPng] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hydratedRef = useRef<string | null>(null);

  // Hidrata o formulário apenas quando o orçamento carregado muda de fato
  // (id ou updatedAt do servidor) — evita que refreshes periódicos do contexto
  // sobrescrevam alterações não salvas do vendedor.
  useEffect(() => {
    if (!orcamentoExistente) return;
    const hasItens = orcamentoExistente.itens && orcamentoExistente.itens.length > 0;
    const key = `${orcamentoExistente.id}::${orcamentoExistente.updatedAt || ""}::${hasItens ? "full" : "light"}`;
    if (hydratedRef.current === key) return;
    // Não hidrata a partir da versão "leve" (sem itens) se já hidratamos a completa
    if (!hasItens && hydratedRef.current?.startsWith(`${orcamentoExistente.id}::`)) return;
    hydratedRef.current = key;
    setFormData({
      clienteId: orcamentoExistente.clienteId,
      contatoNome: orcamentoExistente.contatoNome || "",
      contatoTelefone: formatTelefone(orcamentoExistente.contatoTelefone),
      contatoEmail: orcamentoExistente.contatoEmail || "",
      vendedorId: orcamentoExistente.vendedorId || currentVendedor?.id || "",
      origemId: orcamentoExistente.origemId || "",
      itens: orcamentoExistente.itens,
      freteTipo: orcamentoExistente.freteTipo,
      freteValor: orcamentoExistente.freteValor,
      transportadoraId: orcamentoExistente.transportadoraId || "",
      prazoEntrega: orcamentoExistente.prazoEntrega || 0,
      prazoEntregaAte: orcamentoExistente.prazoEntregaAte || 0,
      pagamentoId: orcamentoExistente.pagamentoId || "",
      observacoes: orcamentoExistente.observacoes || "",
      anexoUrl: orcamentoExistente.anexoUrl || "",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orcamentoExistente?.id, orcamentoExistente?.updatedAt, orcamentoExistente?.itens?.length]);

  // Mantém `clienteSelecionado` em sincronia sem tocar em `formData`
  useEffect(() => {
    if (!formData.clienteId) return;
    const c = clientes.find((cli) => cli.id === formData.clienteId) || null;
    setClienteSelecionado((prev) => (prev?.id === c?.id ? prev : c));
  }, [formData.clienteId, clientes]);

  useEffect(() => {
    if (!isEdit && currentVendedor?.id) {
      setFormData(prev => prev.vendedorId ? prev : { ...prev, vendedorId: currentVendedor.id });
    }
  }, [isEdit, currentVendedor?.id]);

  // Quando o orçamento existe na lista mas veio "leve" (sem itens), buscar a versão completa
  useEffect(() => {
    if (isEdit && id && orcamentoExistente && orcamentoExistente.itens.length === 0) {
      fetchOrcamentoCompleto(id);
    }
  }, [isEdit, id, orcamentoExistente, fetchOrcamentoCompleto]);


  const subtotal = useMemo(() => formData.itens.reduce((sum, it) => sum + it.quantidade * it.precoUnitario, 0), [formData.itens]);
  const freteEfetivo = formData.freteTipo === "CIF" ? 0 : (formData.freteValor || 0);
  const total = subtotal + freteEfetivo;

  // --- Cálculo de frete (Melhor Envio) ---
  // Um volume (caixa) de despacho costuma levar mais de um produto do
  // orçamento misturado. Por isso os volumes não são por item: são uma
  // lista única do pedido inteiro. As dimensões da XBZ aparecem só como
  // referência ao lado do nome de cada produto -- quem decide o que de
  // fato vai cotado é sempre o que o vendedor preenche nos volumes.
  interface Volume { id: string; altura: number; largura: number; comprimento: number; peso: number; quantidade: number }
  interface SugestaoDimensao { altura?: number; largura?: number; comprimento?: number; pesoKg?: number }
  const [showFreteDialog, setShowFreteDialog] = useState(false);
  const [sugestoesPorProduto, setSugestoesPorProduto] = useState<Record<string, SugestaoDimensao>>({});
  const [volumes, setVolumes] = useState<Volume[]>([]);
  const [cepDestinoInput, setCepDestinoInput] = useState("");
  const [carregandoDimensoes, setCarregandoDimensoes] = useState(false);
  const [cotando, setCotando] = useState(false);
  const [opcoesFrete, setOpcoesFrete] = useState<{ id: string; transportadora: string; servico: string; preco: number; prazoDias: number | null }[] | null>(null);
  const [erroFrete, setErroFrete] = useState<string | null>(null);
  const [opcaoSelecionada, setOpcaoSelecionada] = useState<{ transportadora: string; servico: string; preco: number; prazoDias: number | null } | null>(null);
  const [custoAdicionalInput, setCustoAdicionalInput] = useState("");

  const novoVolumeVazio = (): Volume => ({
    id: Math.random().toString(36).slice(2, 10),
    altura: 0,
    largura: 0,
    comprimento: 0,
    peso: 0,
    quantidade: 1,
  });

  const abrirCalculoFrete = async () => {
    setErroFrete(null);
    setOpcoesFrete(null);
    setOpcaoSelecionada(null);
    setCustoAdicionalInput("");
    setCepDestinoInput(clienteSelecionado?.enderecos?.[0]?.cep || "");
    setShowFreteDialog(true);
    setVolumes((prev) => (prev.length > 0 ? prev : [novoVolumeVazio()]));
    const idsProdutos = Array.from(new Set(formData.itens.filter(i => i.produtoId).map(i => i.produtoId as string)));
    if (idsProdutos.length === 0) return;
    setCarregandoDimensoes(true);
    try {
      const { data, error } = await supabase
        .from("products_cache")
        .select("id, altura, largura, profundidade, peso")
        .in("id", idsProdutos);
      if (error) throw error;
      const sugestoes: Record<string, SugestaoDimensao> = {};
      for (const p of data || []) {
        // "peso" vem da XBZ em gramas -- convertido pra kg aqui, que é o
        // que a Melhor Envio espera.
        sugestoes[p.id] = {
          altura: p.altura ?? undefined,
          largura: p.largura ?? undefined,
          comprimento: p.profundidade ?? undefined,
          pesoKg: p.peso != null ? p.peso / 1000 : undefined,
        };
      }
      setSugestoesPorProduto(sugestoes);
    } catch (e: any) {
      setErroFrete(e?.message || "Não foi possível buscar as dimensões sugeridas dos produtos.");
    } finally {
      setCarregandoDimensoes(false);
    }
  };

  const atualizarVolume = (volumeId: string, campo: keyof Omit<Volume, "id">, valor: number) => {
    setVolumes((prev) => prev.map((v) => (v.id === volumeId ? { ...v, [campo]: valor } : v)));
  };

  const adicionarVolume = () => setVolumes((prev) => [...prev, novoVolumeVazio()]);

  const removerVolume = (volumeId: string) => {
    setVolumes((prev) => (prev.length <= 1 ? prev : prev.filter((v) => v.id !== volumeId)));
  };

  const volumeInvalido = (v: Volume) => !v.altura || !v.largura || !v.comprimento || !v.peso || !v.quantidade;

  const calcularFrete = async () => {
    const cep = cepDestinoInput.replace(/\D/g, "");
    if (cep.length !== 8) {
      setErroFrete("Informe um CEP de destino válido.");
      return;
    }
    if (volumes.length === 0 || volumes.some(volumeInvalido)) {
      setErroFrete("Preencha altura, largura, comprimento, peso e quantidade de todos os volumes.");
      return;
    }
    setCotando(true);
    setErroFrete(null);
    setOpcoesFrete(null);
    setOpcaoSelecionada(null);
    setCustoAdicionalInput("");
    try {
      const itens = volumes.map((v) => ({
        altura: v.altura,
        largura: v.largura,
        comprimento: v.comprimento,
        peso: v.peso,
        quantidade: v.quantidade,
      }));
      const { data, error } = await supabase.functions.invoke("calcular-frete", {
        body: { cepDestino: cep, itens },
      });
      if (error) {
        let msg = error.message;
        const ctx = (error as any)?.context;
        if (ctx?.json) {
          try { const body = await ctx.json(); if (body?.error) msg = body.error; } catch { /* mantém a mensagem genérica */ }
        }
        throw new Error(msg);
      }
      if (data?.error) throw new Error(data.error);
      setOpcoesFrete(data?.opcoes || []);
    } catch (e: any) {
      setErroFrete(e?.message || "Não foi possível cotar o frete agora.");
    } finally {
      setCotando(false);
    }
  };

  const custoAdicional = parseFloat(custoAdicionalInput.replace(",", ".")) || 0;
  const totalComAdicional = (opcaoSelecionada?.preco || 0) + custoAdicional;

  const confirmarCotacao = () => {
    if (!opcaoSelecionada) return;
    const transp = transportadoras.find(
      (t) => t.ativo && semAcento(t.nome).includes(semAcento(opcaoSelecionada.transportadora.toLowerCase()))
    );
    setFormData((p) => ({
      ...p,
      freteTipo: p.freteTipo === "CIF" ? p.freteTipo : "FOB",
      freteValor: totalComAdicional,
      transportadoraId: transp?.id || p.transportadoraId,
      // Prazo de entrega não muda com a cotação: é o padrão (10 a 15) ou o que o vendedor digitou.
    }));
    setShowFreteDialog(false);
  };

  const clienteFiltrados = useMemo(() => {
    if (!searchTerm.trim()) return clientes.slice(0, 20);
    const t = searchTerm.toLowerCase();
    return clientes.filter((c) => semAcento(c.nome).includes(semAcento(t)) || c.documento.includes(t)).slice(0, 20);
  }, [clientes, searchTerm]);

  const handleSelecionarCliente = (cliente: typeof clientes[0]) => {
    setClienteSelecionado(cliente);
    // Usa 1º contato cadastrado. PF sem contato: a própria pessoa. PJ sem
    // contato fica em branco — o vendedor precisa informar com quem fala
    // (antes entrava o nome da empresa e o contato nunca era preenchido).
    const contato = cliente.contatos?.[0];
    setFormData((prev) => ({
      ...prev,
      clienteId: cliente.id,
      contatoNome: contato?.nome || (cliente.tipo === "PF" ? cliente.nome : ""),
      contatoTelefone: formatTelefone(contato?.telefone),
      contatoEmail: contato?.email || "",
    }));
    setSearchTerm("");
  };

  const handleNovoCliente = () => setShowClienteDialog(true);

  const handleAddItem = () => {
    setEditingItemId(null);
    setEditingItem(null);
    setShowItemDialog(true);
  };

  const handleEditItem = (item: QuoteItem) => {
    setEditingItemId(item.id);
    setEditingItem({ ...item });
    setShowItemDialog(true);
  };

  const handleRemoveItem = (itemId: string) => {
    setFormData((prev) => ({
      ...prev,
      itens: prev.itens.filter((it) => it.id !== itemId),
    }));
  };

  const handleSalvarItem = (item: QuoteItem) => {
    setFormData((prev) => {
      const exists = prev.itens.find((it) => it.id === item.id);
      if (exists) {
        return { ...prev, itens: prev.itens.map((it) => (it.id === item.id ? item : it)) };
      }
      return { ...prev, itens: [...prev.itens, item] };
    });
    setShowItemDialog(false);
  };

  const baixarArquivos = (orc: Parameters<typeof gerarPDFOrcamento>[0]) => {
    gerarPDFOrcamento(orc, sis, clienteSelecionado?.nome, { pdf: baixarPdf, png: baixarPng }).catch((e) => {
      console.error("[Sistema] download do orçamento falhou:", e);
      toast.error("Orçamento salvo, mas não foi possível gerar o arquivo para download.");
    });
  };

  const handleSalvar = async () => {
    if (saving) return;
    if (!formData.clienteId || formData.itens.length === 0) {
      alert("Selecione um cliente e adicione pelo menos um item.");
      return;
    }
    // Contato e WhatsApp são obrigatórios: é por eles que o orçamento é
    // cruzado com os leads do Meta (relatório de orçamentos).
    if (!formData.contatoNome.trim()) {
      toast.error("Informe o nome do contato.");
      return;
    }
    if (formData.contatoTelefone.replace(/\D/g, "").length < 10) {
      toast.error("Informe o WhatsApp do contato com DDD.");
      return;
    }

    // Snapshot do cliente: garante que o PDF sempre tenha os dados corretos
    // (CNPJ/CPF, endereço, contato), mesmo se o cadastro for editado/removido
    // ou ainda não tiver sincronizado com o banco.
    const cli = clienteSelecionado || clientes.find((c) => c.id === formData.clienteId);
    const clienteSnapshot = cli
      ? {
          nome: cli.nome,
          tipo: cli.tipo,
          documento: cli.documento || "",
          ie: cli.ie || undefined,
          endereco: cli.enderecos?.[0],
          contato: {
            nome: formData.contatoNome || cli.contatos?.[0]?.nome,
            telefone: formData.contatoTelefone || cli.contatos?.[0]?.telefone,
            email: formData.contatoEmail || cli.contatos?.[0]?.email,
          },
        }
      : undefined;

    const orcData: Omit<Orcamento, "id" | "numero" | "createdAt" | "updatedAt" | "aprovadoEm"> = {
      clienteId: formData.clienteId,
      clienteSnapshot,
      contatoNome: formData.contatoNome,
      contatoTelefone: formData.contatoTelefone,
      contatoEmail: formData.contatoEmail,
      vendedorId: formData.vendedorId || currentVendedor?.id,
      origemId: formData.origemId || undefined,
      itens: formData.itens,
      subtotal,
      freteTipo: formData.freteTipo,
      freteValor: freteEfetivo,
      transportadoraId: formData.transportadoraId || undefined,
      prazoEntrega: formData.prazoEntrega || undefined,
      // "até" só vale se for maior que o "de" (senão é prazo único).
      prazoEntregaAte: formData.prazoEntregaAte > formData.prazoEntrega ? formData.prazoEntregaAte : null,
      pagamentoId: formData.pagamentoId || undefined,
      observacoes: formData.observacoes || undefined,
      status: "aberto",
      anexoUrl: formData.anexoUrl || undefined,
    };

    setSaving(true);
    try {
      if (isEdit && id) {
        await updateOrcamento(id, orcData);
        if (baixarPdf || baixarPng) {
          const orc = orcamentos.find((o) => o.id === id);
          if (orc) baixarArquivos({ ...orc, ...orcData });
        }
        toast.success("Orçamento salvo com sucesso.");
        navigate("/sistema/orcamentos");
      } else {
        const novo = await addOrcamento(orcData);
        if (baixarPdf || baixarPng) baixarArquivos(novo);
        toast.success("Orçamento salvo com sucesso.");
        navigate("/sistema/orcamentos");
      }
    } catch (e: any) {
      console.error("[Sistema] salvar orçamento falhou:", e);
      toast.error(`Não foi possível salvar o orçamento. ${e?.message || "Tente novamente."}`);
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData((prev) => ({ ...prev, anexoUrl: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const formatDoc = (doc: string, tipo: string) => {
    const digits = doc.replace(/\D/g, "");
    if (tipo === "PJ" || digits.length > 11) return cnpjMask(digits);
    return cpfMask(digits);
  };

  /* Orçamento aprovado já virou pedido: edição não é permitida. */
  const aprovado = isEdit && orcamentoExistente?.status === "aprovado";
  if (aprovado) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-4 p-6 border-b bg-white">
          <button onClick={() => navigate("/sistema/orcamentos")} className="p-2 hover:bg-gray-100 rounded-lg">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="text-xl font-semibold">Orçamento {orcamentoExistente?.numero}</h1>
        </div>
        <div className="flex-1 p-6">
          <div className="max-w-2xl mx-auto bg-white border rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-500 mt-0.5" />
              <div>
                <p className="font-semibold">Este orçamento já foi aprovado</p>
                <p className="text-sm text-gray-600 mt-1">
                  Ele já virou pedido e não pode mais ser editado. Faça a alteração diretamente no
                  pedido correspondente.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => navigate("/sistema/orcamentos")}
                className="px-4 py-2 rounded-lg border text-gray-700 hover:bg-gray-50"
              >
                Voltar
              </button>
              <button
                onClick={() => navigate("/sistema/pedidos")}
                className="px-4 py-2 rounded-lg bg-primary text-white hover:bg-primary/90"
              >
                Ir para pedidos
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (

    <div className="h-full flex flex-col">
      <div className="flex items-center gap-4 p-6 border-b bg-white">
        <button onClick={() => navigate("/sistema/orcamentos")} className="p-2 hover:bg-gray-100 rounded-lg">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl font-semibold">{isEdit ? `Orçamento ${orcamentoExistente?.numero}` : "Novo Orçamento"}</h1>
          <p className="text-sm text-gray-500">Preencha os dados do orçamento</p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <button onClick={() => navigate("/sistema/orcamentos")} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">
            Cancelar
          </button>
          <button disabled={saving} onClick={handleSalvar} className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-60">
            {saving ? "Salvando..." : "Salvar Orçamento"}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Cliente */}
          <section className="bg-white rounded-lg border p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-medium">Cliente</h3>
              {!clienteSelecionado && (
                <button onClick={handleNovoCliente} className="text-sm text-primary hover:underline flex items-center gap-1">
                  <Plus className="w-4 h-4" /> Novo cliente
                </button>
              )}
            </div>

            {clienteSelecionado ? (
              <div className="flex items-start gap-4 p-3 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <p className="font-medium">{clienteSelecionado.nome}</p>
                  <p className="text-sm text-gray-500">
                    {formatDoc(clienteSelecionado.documento, clienteSelecionado.tipo)} • {clienteSelecionado.tipo}
                  </p>
                  {clienteSelecionado.contatos[0] && (
                    <p className="text-sm text-gray-500">
                      {formatTelefone(clienteSelecionado.contatos[0].telefone)}
                      {clienteSelecionado.contatos[0].email && ` • ${clienteSelecionado.contatos[0].email}`}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setShowClienteDialog(true)}
                  className="p-1 text-xs text-blue-600 hover:bg-blue-50 rounded px-2"
                >
                  Editar
                </button>
                <button onClick={() => setClienteSelecionado(null)} className="p-1 hover:bg-gray-200 rounded">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Buscar cliente por nome ou documento..."
                    className="w-full pl-9 pr-4 py-2 border rounded-lg"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                {searchTerm && clienteFiltrados.length > 0 && (
                  <div className="border rounded-lg max-h-48 overflow-auto">
                    {clienteFiltrados.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => handleSelecionarCliente(c)}
                        className="w-full text-left px-4 py-2 hover:bg-gray-50 border-b last:border-b-0"
                      >
                        <p className="font-medium">{c.nome}</p>
                        <p className="text-sm text-gray-500">{formatDoc(c.documento, c.tipo)}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {clienteSelecionado && (
              <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Contato <span className="text-red-600">*</span></label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border rounded-lg"
                    value={formData.contatoNome}
                    onChange={(e) => setFormData((p) => ({ ...p, contatoNome: e.target.value }))}
                    placeholder="Nome do contato"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">WhatsApp <span className="text-red-600">*</span></label>
                  <input
                    type="text"
                    inputMode="tel"
                    className="w-full px-3 py-2 border rounded-lg"
                    value={formData.contatoTelefone}
                    onChange={(e) => setFormData((p) => ({ ...p, contatoTelefone: formatTelefone(e.target.value) }))}
                    placeholder="(00) 00000-0000"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">E-mail</label>
                  <input
                    type="email"
                    className="w-full px-3 py-2 border rounded-lg"
                    value={formData.contatoEmail}
                    onChange={(e) => setFormData((p) => ({ ...p, contatoEmail: e.target.value }))}
                    placeholder="email@exemplo.com"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Vendedor e Origem */}
          <section className="bg-white rounded-lg border p-4">
            <h3 className="font-medium mb-4">Informações da Venda</h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">Vendedor *</label>
                <select
                  className="w-full px-3 py-2 border rounded-lg"
                  value={formData.vendedorId}
                  onChange={(e) => setFormData((p) => ({ ...p, vendedorId: e.target.value }))}
                  required
                >
                  <option value="">Selecione...</option>
                  {vendedores.filter(v => v.ativo).map((v) => (
                    <option key={v.id} value={v.id}>{v.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Origem</label>
                <select
                  className="w-full px-3 py-2 border rounded-lg"
                  value={formData.origemId}
                  onChange={(e) => setFormData((p) => ({ ...p, origemId: e.target.value }))}
                >
                  <option value="">Selecione...</option>
                  {origens.filter(o => o.ativo).map((o) => (
                    <option key={o.id} value={o.id}>{o.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Meio de Pagamento</label>
                <select
                  className="w-full px-3 py-2 border rounded-lg"
                  value={formData.pagamentoId}
                  onChange={(e) => setFormData((p) => ({ ...p, pagamentoId: e.target.value }))}
                >
                  <option value="">Selecione...</option>
                  {meiosPagamento.filter(p => p.ativo).map((p) => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Itens */}
          <section className="bg-white rounded-lg border p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-medium">Itens ({formData.itens.length})</h3>
              <button onClick={handleAddItem} className="px-3 py-1.5 bg-primary text-white text-sm rounded-lg hover:bg-primary/90 flex items-center gap-1">
                <Plus className="w-4 h-4" /> Adicionar Item
              </button>
            </div>

            {formData.itens.length === 0 ? (
              <div className="text-center py-8 text-gray-500 border-2 border-dashed rounded-lg">
                <Package className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                <p>Nenhum item adicionado</p>
                <button onClick={handleAddItem} className="text-primary hover:underline mt-1">Adicionar primeiro item</button>
              </div>
            ) : (
              <div className="space-y-3">
                {formData.itens.map((item, index) => (
                  <div key={item.id} className="flex gap-3 p-3 border rounded-lg hover:bg-gray-50">
                    <div className="w-16 h-16 bg-gray-100 rounded-lg flex-shrink-0 overflow-hidden">
                      {item.mockupImagem || item.imagem ? (
                        <img src={item.mockupImagem || item.imagem} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="w-full h-full p-4 text-gray-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="nome-produto font-medium truncate">{nomeProduto(item.nome)}</p>
                          <p className="text-sm text-gray-500">{item.codigoComposto}</p>
                          {resumoPersonalizacao(item) ? (
                            <p className="text-xs font-medium text-primary mt-0.5">{resumoPersonalizacao(item)}</p>
                          ) : (
                            <p className="text-xs font-medium text-red-600 mt-0.5">Sem personalização definida — edite o item</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={() => handleEditItem(item)} className="p-1.5 text-gray-500 hover:bg-gray-100 rounded">
                            Editar
                          </button>
                          <button onClick={() => handleRemoveItem(item.id)} className="p-1.5 text-red-500 hover:bg-red-50 rounded">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 mt-2 text-sm">
                        <span>Qtd: <strong>{item.quantidade}</strong></span>
                        <span>Preço: <strong>{formatCurrency(item.precoUnitario)}</strong></span>
                        {item.precoManual && (
                          <span className="text-amber-600 text-xs bg-amber-50 px-2 py-0.5 rounded">Preço manual</span>
                        )}
                        <span className="ml-auto font-medium">{formatCurrency(item.quantidade * item.precoUnitario)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Frete e Negociação */}
          <section className="bg-white rounded-lg border p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-medium">Frete e Prazo</h3>
              <button
                type="button"
                onClick={abrirCalculoFrete}
                disabled={formData.itens.length === 0}
                className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Truck className="w-4 h-4" /> Calcular frete
              </button>
            </div>
            <div className="grid grid-cols-4 gap-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">Tipo de Frete</label>
                <select
                  className="w-full px-3 py-2 border rounded-lg"
                  value={formData.freteTipo || ""}
                  onChange={(e) => {
                    const tipo = e.target.value as "CIF" | "FOB" | null;
                    setFormData((p) => ({ ...p, freteTipo: tipo, freteValor: tipo === "CIF" ? 0 : p.freteValor }));
                  }}
                >
                  <option value="">Selecione...</option>
                  {FRETE_TIPOS.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Transportadora</label>
                <select
                  className="w-full px-3 py-2 border rounded-lg"
                  value={formData.transportadoraId}
                  onChange={(e) => {
                    const transp = transportadoras.find((t) => t.id === e.target.value);
                    setFormData((p) => ({
                      ...p,
                      transportadoraId: e.target.value,
                    }));
                  }}
                >
                  <option value="">Selecione...</option>
                  {transportadoras.filter(t => t.ativo).map((t) => (
                    <option key={t.id} value={t.id}>{t.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Valor do Frete</label>
                {formData.freteTipo === "CIF" ? (
                  <div className="w-full px-3 py-2 border rounded-lg bg-green-50 text-green-700 text-sm font-medium">
                    Frete Grátis
                  </div>
                ) : (
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="w-full px-3 py-2 border rounded-lg"
                    value={formData.freteValor || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, freteValor: parseFloat(e.target.value) || 0 }))}
                    placeholder="0,00"
                  />
                )}
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Prazo Entrega (dias úteis)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    aria-label="Prazo de entrega: de"
                    className="w-full px-3 py-2 border rounded-lg"
                    value={formData.prazoEntrega || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, prazoEntrega: parseInt(e.target.value) || 0 }))}
                    placeholder="10"
                  />
                  <span className="text-sm text-gray-500 shrink-0">a</span>
                  <input
                    type="number"
                    min="0"
                    aria-label="Prazo de entrega: até"
                    className="w-full px-3 py-2 border rounded-lg"
                    value={formData.prazoEntregaAte || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, prazoEntregaAte: parseInt(e.target.value) || 0 }))}
                    placeholder="15"
                  />
                </div>
              </div>
            </div>
          </section>

          {showFreteDialog && (
            <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[85vh] flex flex-col">
                <div className="flex items-center justify-between px-5 py-4 border-b">
                  <h3 className="font-medium flex items-center gap-2"><Truck className="w-4 h-4" /> Cotar frete</h3>
                  <button type="button" onClick={() => setShowFreteDialog(false)} className="text-gray-400 hover:text-gray-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="px-5 py-4 overflow-y-auto space-y-4">
                  <div className="flex items-end gap-3">
                    <p className="text-sm text-gray-500">Origem: Guarulhos/SP (CEP 07111-080)</p>
                    <div className="ml-auto">
                      <label className="block text-[11px] text-gray-500">CEP de destino</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="00000-000"
                        className="w-36 px-2 py-1.5 text-sm border rounded"
                        value={cepDestinoInput}
                        onChange={(e) => setCepDestinoInput(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Itens do orçamento só como referência -- as medidas da XBZ, quando
                      existirem, servem de base pro vendedor, mas não entram sozinhas
                      na cotação porque um volume de despacho pode levar mais de um
                      produto misturado. */}
                  <div>
                    <p className="text-xs font-medium text-gray-500 mb-1.5">Itens do orçamento (referência)</p>
                    {carregandoDimensoes ? (
                      <p className="text-sm text-gray-500">Buscando dimensões sugeridas dos produtos...</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {formData.itens.map((item) => {
                          const sugestao = item.produtoId ? sugestoesPorProduto[item.produtoId] : undefined;
                          const temBase = sugestao && (sugestao.altura || sugestao.largura || sugestao.comprimento || sugestao.pesoKg);
                          return (
                            <div key={item.id} className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs">
                              <span className="nome-produto font-medium">{nomeProduto(item.nome)}</span>{" "}
                              <span className="text-gray-400">x{item.quantidade}</span>
                              {temBase && (
                                <span className="text-gray-400">
                                  {" "}• Base XBZ: {sugestao!.altura ?? "—"}×{sugestao!.largura ?? "—"}×{sugestao!.comprimento ?? "—"}cm • {sugestao!.pesoKg != null ? sugestao!.pesoKg.toFixed(3) : "—"}kg
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="text-xs font-medium text-gray-500">Volumes de envio</p>
                      <button type="button" onClick={adicionarVolume} className="text-xs text-blue-600 hover:underline">
                        + Adicionar volume
                      </button>
                    </div>
                    <div className="space-y-2">
                      {volumes.map((v) => (
                        <div key={v.id} className="grid grid-cols-5 gap-2 items-end border border-gray-200 rounded-lg p-2">
                          {(["altura", "largura", "comprimento", "peso"] as const).map((campo) => (
                            <div key={campo}>
                              <label className="block text-[11px] text-gray-500">{campo === "peso" ? "Peso (kg)" : `${campo[0].toUpperCase()}${campo.slice(1)} (cm)`}</label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                className="w-full px-2 py-1.5 text-sm border rounded"
                                value={v[campo] || ""}
                                onChange={(e) => atualizarVolume(v.id, campo, parseFloat(e.target.value) || 0)}
                              />
                            </div>
                          ))}
                          <div className="flex gap-1 items-end">
                            <div className="flex-1">
                              <label className="block text-[11px] text-gray-500">Qtd. no volume</label>
                              <input
                                type="number"
                                min="1"
                                className="w-full px-2 py-1.5 text-sm border rounded"
                                value={v.quantidade || ""}
                                onChange={(e) => atualizarVolume(v.id, "quantidade", parseInt(e.target.value) || 0)}
                              />
                            </div>
                            {volumes.length > 1 && (
                              <button type="button" onClick={() => removerVolume(v.id)} className="p-1.5 text-gray-400 hover:text-red-600" title="Remover volume">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {erroFrete && (
                    <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{erroFrete}</div>
                  )}

                  {opcoesFrete && (
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Opções encontradas</p>
                      {opcoesFrete.length === 0 ? (
                        <p className="text-sm text-gray-500">Nenhuma transportadora retornou cotação para esse destino/volume.</p>
                      ) : (
                        opcoesFrete.map((op) => {
                          const selecionada = opcaoSelecionada?.transportadora === op.transportadora && opcaoSelecionada?.servico === op.servico && opcaoSelecionada?.preco === op.preco;
                          return (
                            <button
                              key={op.id}
                              type="button"
                              onClick={() => setOpcaoSelecionada({ transportadora: op.transportadora, servico: op.servico, preco: op.preco, prazoDias: op.prazoDias })}
                              className={`w-full flex items-center justify-between border rounded-lg px-3 py-2 text-left hover:border-blue-400 hover:bg-blue-50 ${selecionada ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500" : ""}`}
                            >
                              <span>
                                <span className="font-medium">{op.transportadora}</span>
                                <span className="text-gray-500"> • {op.servico}</span>
                                {op.prazoDias != null && <span className="text-gray-400 text-xs"> • {op.prazoDias} dias</span>}
                              </span>
                              <span className="font-medium text-green-700">{formatCurrency(op.preco)}</span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}

                  {opcaoSelecionada && (
                    <div className="border border-blue-200 bg-blue-50/50 rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium">{opcaoSelecionada.transportadora} • {opcaoSelecionada.servico}</p>
                        <button type="button" onClick={() => setOpcaoSelecionada(null)} className="text-xs text-gray-500 hover:underline">
                          Trocar opção
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-3 items-end">
                        <div>
                          <label className="block text-[11px] text-gray-500">Valor da cotação</label>
                          <p className="px-2 py-1.5 text-sm">{formatCurrency(opcaoSelecionada.preco)}</p>
                        </div>
                        <div>
                          <label className="block text-[11px] text-gray-500">Custo adicional (opcional)</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="0,00"
                            className="w-full px-2 py-1.5 text-sm border rounded bg-white"
                            value={custoAdicionalInput}
                            onChange={(e) => setCustoAdicionalInput(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-gray-500">Total pro orçamento</label>
                          <p className="px-2 py-1.5 text-sm font-semibold text-green-700">{formatCurrency(totalComAdicional)}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <div className="px-5 py-4 border-t flex justify-end gap-2">
                  <button type="button" onClick={() => setShowFreteDialog(false)} className="px-4 py-2 text-sm rounded-lg border">
                    Fechar
                  </button>
                  {opcaoSelecionada ? (
                    <button
                      type="button"
                      onClick={confirmarCotacao}
                      className="px-4 py-2 text-sm rounded-lg bg-green-600 text-white hover:bg-green-700"
                    >
                      Aplicar ao orçamento
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={calcularFrete}
                      disabled={cotando || carregandoDimensoes}
                      className="px-4 py-2 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {cotando ? "Cotando..." : "Cotar frete"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Observações e Anexo */}
          <section className="bg-white rounded-lg border p-4">
            <h3 className="font-medium mb-4">Observações e Anexo</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">Observações</label>
                <textarea
                  rows={3}
                  className="w-full px-3 py-2 border rounded-lg"
                  value={formData.observacoes}
                  onChange={(e) => setFormData((p) => ({ ...p, observacoes: e.target.value }))}
                  placeholder="Observações gerais do orçamento..."
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Anexo</label>
                <div className="flex items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={handleFileUpload}
                    accept=".pdf,.jpg,.jpeg,.png"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 border rounded-lg hover:bg-gray-50 flex items-center gap-2"
                  >
                    <Upload className="w-4 h-4" /> {formData.anexoUrl ? "Trocar arquivo" : "Selecionar arquivo"}
                  </button>
                  {formData.anexoUrl && (
                    <span className="text-sm text-green-600 flex items-center gap-1">
                      <Upload className="w-4 h-4" /> Arquivo anexado
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Resumo + botões inferiores */}
          <section className="bg-gray-50 rounded-lg p-4">
            <div className="flex justify-between items-center">
              <div className="text-sm text-gray-500">
                {formData.itens.length} item(s) • {formData.itens.reduce((s, i) => s + i.quantidade, 0)} unidade(s)
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-500">Subtotal: {formatCurrency(subtotal)}</div>
                {formData.freteTipo === "CIF" && (
                  <div className="text-sm text-green-600">Frete: Grátis (CIF)</div>
                )}
                {formData.freteTipo !== "CIF" && freteEfetivo > 0 && (
                  <div className="text-sm text-gray-500">Frete: {formatCurrency(freteEfetivo)}</div>
                )}
                <div className="text-xl font-bold text-primary">Total: {formatCurrency(total)}</div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 mt-4 pt-4 border-t">
              <div className="flex items-center gap-4 mr-auto text-sm text-gray-700">
                <span className="text-gray-500">Baixar ao salvar:</span>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={baixarPdf}
                    onChange={(e) => setBaixarPdf(e.target.checked)}
                    className="w-4 h-4 accent-primary cursor-pointer"
                  />
                  Orçamento PDF
                </label>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={baixarPng}
                    onChange={(e) => setBaixarPng(e.target.checked)}
                    className="w-4 h-4 accent-primary cursor-pointer"
                  />
                  Orçamento PNG
                </label>
              </div>
              <button
                onClick={() => navigate("/sistema/orcamentos")}
                className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg"
              >
                Cancelar
              </button>
              <button
                disabled={saving}
                onClick={handleSalvar}
                className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 font-medium disabled:opacity-60"
              >
                {saving ? "Salvando..." : "Salvar Orçamento"}
              </button>
            </div>
          </section>
        </div>
      </div>

      {showClienteDialog && (
        <ClienteDialog
          open={showClienteDialog}
          onOpenChange={(v) => setShowClienteDialog(v)}
          cliente={clienteSelecionado || undefined}
          onSaved={(c) => {
            handleSelecionarCliente(c);
            setShowClienteDialog(false);
          }}
        />
      )}

      {showItemDialog && (
        <ItemDialog
          item={editingItem}
          parentProducts={parentProducts}
          isLoading={isLoading}
          searchParents={searchParents}
          getParentWithVariants={getParentWithVariants}
          onClose={() => setShowItemDialog(false)}
          onSave={handleSalvarItem}
        />
      )}
    </div>
  );
};

/** Estoque de uma linha de products_cache: variante usa `estoque`; pai usa
 *  `estoque_total` (soma das cores). null quando o produto não informa. */
function estoqueDoProduto(p: any): number | null {
  if (!p) return null;
  const v = p.is_variante
    ? (p.estoque ?? p.stock ?? p.estoque_total)
    : (p.estoque_total ?? p.estoque ?? p.stock);
  return typeof v === "number" ? Math.max(0, v) : null;
}

interface ItemDialogProps {
  item: QuoteItem | null;
  parentProducts: any[];
  isLoading: boolean;
  searchParents: (term: string, limit?: number) => Promise<any[]>;
  getParentWithVariants: (codigoAmigavel: string) => Promise<any>;
  onClose: () => void;
  onSave: (item: QuoteItem) => void;
}

export const ItemDialog: React.FC<ItemDialogProps> = ({
  item,
  parentProducts,
  isLoading,
  searchParents,
  getParentWithVariants,
  onClose,
  onSave,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [selectedVariant, setSelectedVariant] = useState<any>(null);
  const [quantidade, setQuantidade] = useState(1);
  const [quantidadeInput, setQuantidadeInput] = useState("1");
  const [precoUnitario, setPrecoUnitario] = useState(0);
  const [precoInput, setPrecoInput] = useState("");
  const [precoOriginal, setPrecoOriginal] = useState(0);
  const [precoManual, setPrecoManual] = useState(false);
  const [mockupImagem, setMockupImagem] = useState<string | undefined>(undefined);
  const [observacao, setObservacao] = useState<string>("");
  const [personalizacao, setPersonalizacao] = useState<TipoPersonalizacao | "">("");
  const [aplicacoes, setAplicacoes] = useState(1);
  const [showPriceRows, setShowPriceRows] = useState(false);
  const [produtoVariantes, setProdutoVariantes] = useState<any[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<any[]>(() => parentProducts.slice(0, 10));
  const [isSearchingProducts, setIsSearchingProducts] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const vazio = !searchTerm.trim();
    if (vazio) setFilteredProducts((atual) => (atual.length ? atual : parentProducts.slice(0, 10)));

    let cancelled = false;
    setIsSearchingProducts(!vazio);
    const timer = window.setTimeout(() => {
      // Recentes do vendedor + mais orçados primeiro. A lista mostra 10;
      // pedir só 10 deixa a resposta do banco menor.
      buscarProdutosParaOrcamento(searchTerm, 10)
        .then((rows) => {
          if (!cancelled) setFilteredProducts(rows.slice(0, 10));
        })
        .catch((error) => {
          console.error("Erro ao buscar produtos", error);
          if (!cancelled) setFilteredProducts([]);
        })
        .finally(() => {
          if (!cancelled) setIsSearchingProducts(false);
        });
    }, vazio ? 0 : 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchTerm, parentProducts]);

  useEffect(() => {
    if (item) {
      setQuantidade(item.quantidade);
      setQuantidadeInput(String(item.quantidade));
      setPrecoUnitario(item.precoUnitario);
      setPrecoInput(item.precoUnitario > 0 ? item.precoUnitario.toFixed(2) : "");
      setPrecoOriginal(item.precoOriginal);
      setPrecoManual(item.precoManual);
      setMockupImagem(item.mockupImagem);
      setObservacao(item.observacao || "");
      setPersonalizacao(item.personalizacao ?? "");
      setAplicacoes(item.aplicacoes && item.aplicacoes > 0 ? item.aplicacoes : 1);
      if (item.produtoId) {
        let cancelled = false;
        getParentWithVariants(item.codigoComposto?.split("-")[0] || item.produtoId)
          .then((prod) => {
            if (cancelled || !prod) return;
            setSelectedProduct(prod.parent);
            const v = prod.variants.find((vv: any) => vv.slug === item.varianteSlug || vv.codigo_amigavel === item.codigoComposto);
            setSelectedVariant(v || null);
          })
          .catch((error) => console.error("Erro ao carregar produto do item", error));
        return () => { cancelled = true; };
      }
    }
  }, [item, getParentWithVariants]);

  // Busca variantes reais do banco ao selecionar produto
  useEffect(() => {
    if (!selectedProduct) { setProdutoVariantes([]); return; }
    let cancelled = false;
    getParentWithVariants(selectedProduct.codigo_amigavel)
      .then((result) => {
        if (!cancelled) setProdutoVariantes(result?.variants ?? []);
      })
      .catch((error) => {
        console.error("Erro ao carregar variantes", error);
        if (!cancelled) setProdutoVariantes([]);
      });
    return () => { cancelled = true; };
  }, [selectedProduct, getParentWithVariants]);

  const variantes = produtoVariantes;

  // Estoque do fornecedor (products_cache, gravado pelo sync da XBZ). Com cor
  // escolhida vale o da cor; sem cor, o total do grupo.
  const estoqueSelecionado: number | null = useMemo(() => {
    if (!selectedProduct || selectedProduct.is_custom) return null;
    if (selectedVariant) return estoqueDoProduto(selectedVariant);
    if (variantes.length > 0) {
      const soma = variantes.reduce((t, v) => t + (estoqueDoProduto(v) ?? 0), 0);
      return Math.max(soma, estoqueDoProduto(selectedProduct) ?? 0);
    }
    return estoqueDoProduto(selectedProduct);
  }, [selectedProduct, selectedVariant, variantes]);

  const { data: ultimaSync } = useQuery({
    queryKey: ["sistema", "ultima-sync-estoque"],
    queryFn: async () => {
      const { data } = await supabase
        .from("products_cache")
        .select("ultima_sync")
        .not("ultima_sync", "is", null)
        .order("ultima_sync", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!data?.ultima_sync) return null;
      return new Date(data.ultima_sync).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    },
    staleTime: 10 * 60 * 1000,
  });

  const priceRows = useMemo(() => {
    if (!selectedProduct) return null;
    return getNormalizedPriceRows(selectedProduct.tabela_precos, selectedProduct.preco_custo);
  }, [selectedProduct]);

  const calcularPrecoAutomatico = (qtd: number, prod?: any) => {
    const p = prod || selectedProduct;
    if (!p || !p.preco_custo) return 0;
    return getEffectiveUnitPrice(p.tabela_precos, p.preco_custo, qtd);
  };

  const handleSelectProduct = (prod: any) => {
    setSelectedProduct(prod);
    setSelectedVariant(null);
    setProdutoVariantes([]);
    const preco = calcularPrecoAutomatico(quantidade, prod);
    setPrecoOriginal(preco);
    if (!precoManual) {
      setPrecoUnitario(preco);
      setPrecoInput(preco > 0 ? preco.toFixed(2) : "");
    }
    setSearchTerm("");
  };

  const handleSelectVariant = (variant: any) => {
    setSelectedVariant(variant);
    const preco = calcularPrecoAutomatico(quantidade);
    setPrecoOriginal(preco);
    if (!precoManual) {
      setPrecoUnitario(preco);
      setPrecoInput(preco > 0 ? preco.toFixed(2) : "");
    }
  };

  const handleQuantidadeChange = (qtd: number) => {
    setQuantidade(qtd);
    if (!precoManual) {
      const preco = calcularPrecoAutomatico(qtd);
      setPrecoOriginal(preco);
      setPrecoUnitario(preco);
      setPrecoInput(preco > 0 ? preco.toFixed(2) : "");
    }
  };

  const handlePrecoChange = (raw: string) => {
    // Aceita digitação livre (vírgula ou ponto) sem reformatar enquanto o usuário digita
    const normalized = raw.replace(",", ".");
    setPrecoInput(raw);
    const num = parseFloat(normalized);
    if (!isNaN(num) && num >= 0) {
      setPrecoUnitario(num);
      setPrecoManual(true);
    } else if (raw.trim() === "") {
      setPrecoUnitario(0);
      setPrecoManual(true);
    }
  };

  const handlePrecoBlur = () => {
    // Ao sair do campo, normaliza para 2 casas
    if (precoUnitario > 0) setPrecoInput(precoUnitario.toFixed(2));
    else setPrecoInput("");
  };

  const handleResetPreco = () => {
    const preco = calcularPrecoAutomatico(quantidade);
    setPrecoOriginal(preco);
    setPrecoUnitario(preco);
    setPrecoInput(preco > 0 ? preco.toFixed(2) : "");
    setPrecoManual(false);
  };

  /* Vai para o bucket `mockups` e guarda só a URL. Gravar base64 no jsonb
     inchava cada pedido em megabytes — ver src/lib/uploadMockup.ts.
     Sobe a imagem INTEIRA por padrão; o recorte quadrado (RecorteQuadrado)
     é opcional, só se o vendedor clicar em "Recortar" -- "eu não quero que
     recorte, quero que apareça inteira, apenas se o vendedor quiser". */
  const [enviandoMockup, setEnviandoMockup] = useState(false);
  const [arquivoParaRecortar, setArquivoParaRecortar] = useState<File | null>(null);
  const handleMockupUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setEnviandoMockup(true);
    try {
      setMockupImagem(await uploadMockup(file));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao enviar a imagem.");
    } finally {
      setEnviandoMockup(false);
    }
  };
  /* "Recortar" (opcional) -- baixa o mockup já publicado de volta como
     arquivo, abre o recorte por cima dele, e sobe o resultado no lugar. */
  const abrirRecorte = async () => {
    if (!mockupImagem) return;
    try {
      const resp = await fetch(mockupImagem);
      const blob = await resp.blob();
      setArquivoParaRecortar(new File([blob], "mockup.jpg", { type: blob.type || "image/jpeg" }));
    } catch {
      toast.error("Não foi possível carregar a imagem para recortar.");
    }
  };
  const handleMockupRecortado = async (arquivo: File) => {
    setArquivoParaRecortar(null);
    setEnviandoMockup(true);
    try {
      setMockupImagem(await uploadMockup(arquivo));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao enviar a imagem.");
    } finally {
      setEnviandoMockup(false);
    }
  };

  const podeSalvar = !!selectedProduct && quantidade > 0 && !!personalizacao
    && (personalizacao === "sem" || aplicacoes >= 1);

  const handleSalvar = () => {
    if (!podeSalvar) return;
    const variant = selectedVariant;
    // codigoComposto: se há variante usa o código dela (já contém o composto, ex: 08114-VD),
    // caso contrário usa o código do pai.
    const codigoComposto = variant
      ? (variant.codigo_amigavel || `${selectedProduct.codigo_amigavel}-${variant.cor || variant.slug}`)
      : (selectedProduct.codigo_amigavel || selectedProduct.slug);
    // Nome sem caps lock (a XBZ manda tudo em maiúsculas): sai assim no PDF.
    const nome = variant
      ? `${nomeProduto(selectedProduct.nome)} - ${nomeProduto(variant.cor || variant.codigo_amigavel || variant.slug)}`
      : nomeProduto(selectedProduct.nome);
    const imagem = mockupImagem || variant?.image_url || variant?.image || selectedProduct.image_url;

    const newItem: QuoteItem = {
      id: item?.id || crypto.randomUUID(),
      tipo: "produto",
      produtoId: selectedProduct.id,
      codigoComposto,
      varianteSlug: variant?.slug,
      nome,
      quantidade,
      precoUnitario,
      precoOriginal,
      precoManual,
      precoCusto: selectedProduct.preco_custo,
      tabelaPrecos: selectedProduct.tabela_precos,
      imagem,
      mockupImagem,
      altura: selectedProduct.altura,
      observacao: observacao.trim() || undefined,
      personalizacao: personalizacao || undefined,
      aplicacoes: personalizacao === "sem" ? 0 : aplicacoes,
    };
    onSave(newItem);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">{item ? "Editar Item" : "Adicionar Item"}</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4">
          <div className="grid grid-cols-2 gap-6">
            {/* Esquerda: Produto */}
            <div className="space-y-4">
              {!selectedProduct ? (
                <div>
                  <label className="block text-sm font-medium mb-2">Buscar Produto</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Digite nome, código ou categoria..."
                      className="w-full pl-9 pr-4 py-2 border rounded-lg"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      autoFocus
                    />
                  </div>
                  {/* A carga inicial só importa com o campo vazio; ao digitar, a
                      busca roda sozinha, sem esperar a lista inicial. */}
                  {(searchTerm.trim() ? isSearchingProducts : isLoading) ? (
                    <div className="text-center py-8 text-gray-500">Carregando produtos...</div>
                  ) : filteredProducts.length > 0 ? (
                    <>
                    {!searchTerm.trim() && (
                      <p className="mt-2 text-xs text-gray-500">Recentes e mais orçados</p>
                    )}
                    <div className="border rounded-lg mt-2 max-h-64 overflow-auto">
                      {filteredProducts.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => handleSelectProduct(p)}
                          className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b last:border-b-0 flex gap-3"
                        >
                          <div className="w-12 h-12 bg-gray-100 rounded flex-shrink-0 overflow-hidden">
                            {p.image_url ? (
                              <img src={p.image_url} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <ImageIcon className="w-full h-full p-2 text-gray-300" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="nome-produto font-medium text-sm truncate">
                              {nomeProduto(p.nome)}
                              {p.is_custom && <span className="ml-2 inline-block text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-normal align-middle">Personalizado</span>}
                            {p.recente && <span className="ml-2 inline-block text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-normal align-middle">Recente</span>}
                            {(p.vezes_orcado ?? 0) > 0 && <span className="ml-2 inline-block text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-normal align-middle">Orçado {p.vezes_orcado}×</span>}
                            </p>
                            <p className="text-xs text-gray-500">{p.codigo_amigavel || p.slug}</p>
                            <p className="text-xs text-primary">
                              {formatCurrency(p.preco_custo ? getEffectiveUnitPrice(p.tabela_precos, p.preco_custo, 1) : 0)}
                              {!p.is_custom && (() => {
                                const est = estoqueDoProduto(p);
                                if (est === null) return null;
                                return (
                                  <span className={`ml-2 ${est > 0 ? "text-gray-500" : "text-red-600 font-medium"}`}>
                                    · {est > 0 ? `${est.toLocaleString("pt-BR")} em estoque` : "Sem estoque"}
                                  </span>
                                );
                              })()}
                            </p>
                          </div>

                        </button>
                      ))}
                    </div>
                    </>
                  ) : searchTerm ? (
                    <div className="text-center py-4 text-gray-500">Nenhum produto encontrado</div>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                    <div className="w-16 h-16 bg-white rounded-lg overflow-hidden flex-shrink-0">
                      {(mockupImagem || selectedVariant?.image_url || selectedVariant?.image || selectedProduct.image_url) ? (
                        <img
                          src={mockupImagem || selectedVariant?.image_url || selectedVariant?.image || selectedProduct.image_url}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-full h-full p-4 text-gray-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="nome-produto font-medium">{nomeProduto(selectedProduct.nome)}</p>
                      <p className="text-sm text-gray-500">{selectedProduct.codigo_amigavel || selectedProduct.slug}</p>
                      <button
                        onClick={() => { setSelectedProduct(null); setSelectedVariant(null); }}
                        className="text-xs text-red-600 hover:underline mt-1"
                      >
                        Trocar produto
                      </button>
                    </div>
                  </div>

                  {/* Variant Selection */}
                  {variantes.length > 0 && (
                    <div>
                      <label className="block text-sm font-medium mb-2">Variante</label>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => handleSelectVariant(null)}
                          className={`px-3 py-1.5 text-sm rounded-lg border ${!selectedVariant ? "bg-primary text-white border-primary" : "hover:bg-gray-50"}`}
                        >
                          Padrão
                        </button>
                        {variantes.map((v) => {
                          const estoque = typeof v.stock === "number" ? v.stock : (typeof v.estoque === "number" ? v.estoque : null);
                          return (
                            <button
                              key={v.slug || v.codigo_amigavel}
                              onClick={() => handleSelectVariant(v)}
                              className={`px-3 py-1.5 text-sm rounded-lg border flex flex-col items-center leading-tight ${
                                selectedVariant?.slug === v.slug ? "bg-primary text-white border-primary" : "hover:bg-gray-50"
                              }`}
                            >
                              <span>{v.cor || v.codigo_amigavel || v.slug}</span>
                              {estoque !== null && (
                                <span className={`text-[10px] font-normal ${
                                  selectedVariant?.slug === v.slug
                                    ? "text-white/70"
                                    : estoque > 0 ? "text-gray-400" : "text-red-600 font-medium"
                                }`}>
                                  {estoque > 0 ? `${estoque.toLocaleString("pt-BR")} em estoque` : "Sem estoque"}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Mockup Upload */}
                  <div>
                    <label className="block text-sm font-medium mb-2">Imagem Mockup (opcional)</label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      accept="image/*"
                      onChange={handleMockupUpload}
                    />
                    <RecorteQuadrado
                      arquivo={arquivoParaRecortar}
                      onCancelar={() => setArquivoParaRecortar(null)}
                      onConfirmar={arq => void handleMockupRecortado(arq)}
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={enviandoMockup}
                        className="px-3 py-1.5 border rounded-lg text-sm hover:bg-gray-50 flex items-center gap-1 disabled:opacity-60"
                      >
                        <Upload className="w-4 h-4" />
                        {enviandoMockup ? "Enviando..." : mockupImagem ? "Trocar" : "Enviar mockup"}
                      </button>
                      {mockupImagem && (
                        <>
                          <button
                            onClick={() => void abrirRecorte()}
                            className="text-xs text-primary hover:underline"
                          >
                            Recortar
                          </button>
                          <button
                            onClick={() => setMockupImagem(undefined)}
                            className="text-xs text-red-600 hover:underline"
                          >
                            Remover
                          </button>
                        </>
                      )}
                    </div>
                    {mockupImagem && (
                      <p className="text-xs text-green-600 mt-1">Mockup será usado no PDF</p>
                    )}
                  </div>

                  {/* Observação: campo grande, sem limite de caracteres -- é onde o
                      vendedor lista nome por nome a ser gravado, um por linha. Na
                      ordem de produção cada linha sai separada; na proposta as
                      linhas viram " / " para não ocupar espaço demais. */}
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Observação <span className="text-gray-400 font-normal">(opcional)</span>
                    </label>
                    <textarea
                      value={observacao}
                      onChange={(e) => setObservacao(e.target.value)}
                      placeholder={["Ex.: um nome por linha", "João Silva", "Maria Souza", "Pedro Lima"].join(String.fromCharCode(10))}
                      rows={10}
                      className="w-full px-3 py-2 border rounded-lg text-sm resize-y focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                    <p className="text-xs text-gray-400 mt-1">
                      Aparece na ordem de produção linha por linha, e na proposta com " / " entre as linhas.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Direita: Quantidade e Preço */}
            <div className="space-y-4">
              {selectedProduct && (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-2">Quantidade</label>
                    <input
                      type="number"
                      min="1"
                      className="w-full px-3 py-2 border rounded-lg"
                      value={quantidadeInput}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setQuantidadeInput(raw);
                        if (raw === "") return;
                        const n = parseInt(raw, 10);
                        if (!isNaN(n)) handleQuantidadeChange(n);
                      }}
                      onBlur={() => {
                        if (quantidadeInput === "" || parseInt(quantidadeInput, 10) < 1) {
                          setQuantidadeInput("1");
                          handleQuantidadeChange(1);
                        }
                      }}
                    />
                    {estoqueSelecionado !== null && (
                      <div className={`mt-2 rounded-lg px-3 py-2 text-xs ${
                        quantidade > estoqueSelecionado
                          ? "bg-red-50 text-red-700 border border-red-200"
                          : "bg-gray-50 text-gray-600"
                      }`}>
                        <p>
                          Estoque {selectedVariant ? (selectedVariant.cor || selectedVariant.codigo_amigavel) : variantes.length > 0 ? "(todas as cores)" : ""}:{" "}
                          <strong>{estoqueSelecionado.toLocaleString("pt-BR")} un.</strong>
                        </p>
                        {quantidade > estoqueSelecionado && (
                          <p className="mt-0.5 font-medium">
                            {estoqueSelecionado > 0
                              ? `Quantidade acima do estoque — faltam ${(quantidade - estoqueSelecionado).toLocaleString("pt-BR")} un.`
                              : "Produto sem estoque no fornecedor."}
                          </p>
                        )}
                        {ultimaSync && (
                          <p className="mt-0.5 text-[10px] text-gray-400">Atualizado em {ultimaSync}</p>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-medium">Preço Unitário</label>
                      {precoManual && (
                        <button
                          onClick={handleResetPreco}
                          className="text-xs text-primary hover:underline"
                        >
                          Resetar para automático
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">R$</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        className={`w-full pl-9 pr-3 py-2 border rounded-lg ${precoManual ? "border-amber-400 bg-amber-50" : ""}`}
                        value={precoInput}
                        onChange={(e) => handlePrecoChange(e.target.value)}
                        onBlur={handlePrecoBlur}
                        placeholder="0,00"
                      />
                    </div>
                    {precoManual && (
                      <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Preço alterado manualmente
                      </p>
                    )}
                  </div>

                  {priceRows && priceRows.length > 0 && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <button
                        onClick={() => setShowPriceRows(!showPriceRows)}
                        className="text-sm text-gray-600 hover:text-gray-800 flex items-center gap-1"
                      >
                        Tabela de Preços {showPriceRows ? "▲" : "▼"}
                      </button>
                      {showPriceRows && (
                        <div className="mt-2 space-y-1 text-sm">
                          {priceRows.map((row: any) => (
                            <div
                              key={row.qty}
                              className={`flex justify-between px-2 py-1 rounded ${row.qty <= quantidade ? "bg-primary/10 text-primary" : ""}`}
                            >
                              <span>{row.qty}+ un</span>
                              <span>{formatCurrency(row.unit)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="border-t pt-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Preço Original (automático):</span>
                      <span>{formatCurrency(precoOriginal)}</span>
                    </div>
                    <div className="flex justify-between text-lg font-bold mt-2">
                      <span>Total do Item:</span>
                      <span className="text-primary">{formatCurrency(quantidade * precoUnitario)}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-[1fr_120px] gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Personalização <span className="text-red-600">*</span>
                      </label>
                      <Select
                        value={personalizacao || undefined}
                        onValueChange={(v) => setPersonalizacao(v as TipoPersonalizacao)}
                      >
                        <SelectTrigger className="h-[42px] rounded-xl bg-white">
                          <SelectValue placeholder="Selecione…" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl p-1">
                          {OPCOES_PERSONALIZACAO.map(o => (
                            <SelectItem key={o.valor} value={o.valor} className="rounded-lg py-2">
                              {o.rotulo}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {personalizacao && personalizacao !== "sem" && (
                      <div>
                        <label className="block text-sm font-medium mb-2">Aplicações</label>
                        <input
                          type="number"
                          min={1}
                          value={aplicacoes}
                          onChange={(e) => setAplicacoes(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-full h-[42px] px-3 border rounded-xl"
                        />
                      </div>
                    )}
                  </div>

                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 p-4 border-t bg-gray-50">
          <button onClick={onClose} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">
            Cancelar
          </button>
          <button
            onClick={handleSalvar}
            disabled={!podeSalvar}
            className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50"
          >
            {item ? "Salvar Alterações" : "Adicionar item"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default OrcamentoForm;
