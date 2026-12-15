import { NomesLeitura } from "@/components/sistema/NomesItem";
import { nomesDoItem } from "@/lib/nomesItem";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  ChevronDown, ChevronRight, Package, Loader2, RefreshCw, Search, Boxes, Phone, Layers, ShoppingBag, Clock, History,
  Tag, X, MessageSquare, Send, Camera, Video, CheckCircle2, Upload, Download, Paperclip, FileText,
  ArrowUpDown, Eye, EyeOff, Check, User, Copy, CreditCard, ListFilter,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { sizedImage } from "@/lib/imageSize";
import { uploadAnexoPcp, uploadAnexoGenerico, uploadArquivoPedido, MockupUploadError } from "@/lib/uploadMockup";
import { artesDoItem } from "@/lib/artesItem";
import { cn } from "@/lib/utils";
import { dataCurta as dataCurtaSemFuso } from "@/lib/diasUteis";
import { Money } from "@/components/sistema/ui/Money";
import { OrderNumber } from "@/components/sistema/ui/OrderNumber";
import PainelEnvioPedido from "./PainelEnvioPedido";
import ResumoPcp from "./ResumoPcp";
import { COLUNAS_PCP, MOSTRAR_COLUNA_ANOTACOES, corDaColuna, corFundoDaColuna, statusCanonicoDaColuna, colunaDoStatus, statusInfo } from "@/lib/statusPedido";
import { useSistema, type Pedido, type PedidoItem } from "@/contexts/SistemaContext";
import { gerarOrdemProducaoPDF } from "./ordemProducaoPDF";
import { obterPerfil, vendedorRestritoDe, useUserRole } from "@/hooks/useUserRole";
import { resumoPersonalizacao, rotuloPersonalizacao } from "@/lib/personalizacao";
import { formatTelefone } from "@/lib/telefone";
import { copiarImagemParaClipboard } from "@/lib/copiarImagem";
import { registrarAuditoria } from "@/lib/auditoria";
import { ordenarTagsPorPrioridade, rotuloTag, corDaTag, pastelizar, ehTagCompra } from "@/lib/tagsPcp";
import {
  TAG_TESTE_ENVIADO, TAG_TESTE_REFEITO, TAG_TESTE_APROVADO, TAG_TESTE_RECUSADO, TAGS_FLUXO_TESTE, COLUNAS_TESTE,
  TAG_CONFERIR_PAGAMENTO, TAG_PAGO_100_CARTAO, TAG_PAGO_100_PIX, TAG_COBRAR_50_FALTA,
  semAcento, isPagamentoCartao, isPagamentoPix, isPixMetade, isBoletoOuTransferencia, pagoAutomatico,
  tagPagamentoExpedicao, agruparVolumesEmTags,
  TERCEIRIZADA_TRIGGER, TAG_PROD_GALPAO, TAG_TERCEIRIZADA_PREFIXO, TAG_COLETAR_TERCEIRIZADA, TAGS_PENDENCIA_TESTE,
  COLUNAS_PRODUZIR, classificarProducao, type LocalProducao,
} from "@/lib/pcpRegras";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { nomeProduto } from "@/utils/nomeProduto";


/* ── Types ───────────────────────────────────────────────────────────────── */

type PcpStatus =
  | "organizando_comercial" | "organizando_pedido" | "aguardando_mercadoria"
  | "teste_fisico" | "teste_fisico_terceirizada" | "teste_enviado"
  | "em_producao" | "em_producao_terceirizada" | "producao_finalizada" | "inserir_medidas"
  | "aguardando_coleta" | "enviado";


/** Etapas em que o painel do item mostra os dados de envio do cliente. */
const ETAPAS_ENVIO = ["inserir_medidas", "aguardando_coleta", "enviado"];

interface PcpRow {
  producao_id: string;
  pedido_id: string;
  pedido_numero: string;
  pedido_cor: string | null;
  pedido_vendedor_id: string | null;
  cliente: string | null;
  produto_nome: string | null;
  mockup_url: string | null;
  imagem_catalogo_url: string | null;
  quantidade: number | null;
  valor_unitario: number | null;
  status: string;
  coluna_pcp: string | null;
  status_nome: string | null;
  status_cor: string | null;
  local_producao: LocalProducao;
  origem_estoque: "estoque" | "compra_especifica";
  data_entrega_item: string | null;
  tecnica_id: string | null;
  tecnica_nome: string | null;
  terceirizada_id: string | null;
  terceirizada_nome: string | null;
  terceirizada_telefone: string | null;
  enviado_terceiro_em: string | null;
  previsao_retorno: string | null;
  qtd_enviada: number | null;
  qtd_retornada: number | null;
  compra_confirmada_em: string | null;
  fornecedor_compra_id: string | null;
  medidas_ok: boolean | null;
  pagamento_ok: boolean | null;
  etiqueta_ok: boolean | null;
  coleta_solicitada_em: string | null;
  pagamento_cartao_conferido_em: string | null;
  pix_recebido_integral_em: string | null;
  pagamento_nome: string | null;
  pedido_total: number | null;
  etapa_desde: string | null;
  horas_na_etapa: number | null;
  total_itens_pedido: number | null;
  itens_enviados_pedido: number | null;
  item_observacao: string | null;
  pedido_observacoes: string | null;
  tags: string[] | null;
  item_criado_em: string | null;
  terceirizada_nome_livre: string | null;
  teste_anexo_url: string | null;
  teste_enviado_em: string | null;
  producao_anexo_url: string | null;
  producao_anexo_tipo: "foto" | "video" | null;
  producao_anexo_em: string | null;
  itens_expedicao_pedido: number | null;
  pedido_volumes: unknown;
  pedido_volumes_responsavel: string | null;
  pedido_pago_integral: boolean | null;
  pedido_comprovante_pagamento_url: string | null;
  item_volumes: { responsavel: string; itens: { comprimento: number; altura: number; largura: number; peso: number }[] } | null;
  grupo_id: string | null;
  item_personalizacao: string | null;
  item_aplicacoes: number | null;
  pedido_criado_em: string | null;
  pedido_data_despacho: string | null;
  pedido_vendedor_nome: string | null;
  /** Posição do item dentro do pedido (1, 2, 3…), na ordem de lançamento. */
  item_posicao?: number | null;
  arte_anexo_url: string | null;
  /** Todas as artes/logos do item (itens antigos só têm arte_anexo_url). */
  artes_anexos: { url: string; nome: string }[] | null;
  /** Nomes da gravação (lista do item do pedido) -- vw_pcp.item_nomes. */
  item_nomes?: string[] | null;
  pedido_anexos: { url: string; nome: string; criadoEm: string }[] | null;
}

interface ComentarioRow {
  id: string;
  mensagem: string;
  autor_id: string | null;
  autor_email: string | null;
  autor_nome?: string | null;
  mencionados: string[] | null;
  lido_por: string[] | null;
  created_at: string;
}

/** "@Nome Sobrenome" -- varre o texto por "@" seguido de um nome que bate
 *  (prefixo, sem acentuar diferença maiúsc/minúsc) com alguém da lista.
 *  Usado tanto pro autocomplete quanto pra resolver quem foi @mencionado
 *  de fato ao enviar. */
const CHAT_MENTION_REGEX = /@([a-zà-ú]*)$/i;


interface Fornecedor {
  id: string;
  nome: string;
  tipo: string;
  telefone: string | null;
}

interface HistoricoRow {
  id: string;
  producao_item_id: string;
  status_anterior: string | null;
  status_novo: string;
  usuario_id: string | null;
  vendedor_id: string | null;
  observacao: string | null;
  created_at: string;
}

type AnexoCategoria = "logo" | "mockup" | "teste" | "producao" | "etiqueta" | "nota_fiscal" | "outro";

interface AnexoRow {
  id: string;
  producao_item_id: string;
  categoria: AnexoCategoria;
  tipo: "foto" | "video" | "pdf" | "outro";
  url: string;
  nome_arquivo: string | null;
  vendedor_id: string | null;
  created_at: string;
}

const ANEXO_CATEGORIA_LABEL: Record<AnexoCategoria, string> = {
  logo: "Logo",
  mockup: "Mockup",
  teste: "Teste",
  producao: "Produção",
  etiqueta: "Etiqueta",
  nota_fiscal: "Nota fiscal",
  outro: "Outro",
};

/* ── Status columns config ──────────────────────────────────────────────── */

/* Colunas e cores vêm de src/lib/statusPedido.ts — mesma fonte que a lista de
   Pedidos e o Editar Pedido usam. Antes o PCP tinha paleta própria, com três
   colunas repetindo a mesma cor. */
const STATUS_COLS: { value: PcpStatus; label: string; color: string; corFundo: string }[] =
  COLUNAS_PCP.map(c => ({
    value: c.coluna as PcpStatus,
    label: c.rotulo,
    color: corDaColuna(c.coluna),
    corFundo: corFundoDaColuna(c.coluna),
  }));

const STATUS_MAP = Object.fromEntries(STATUS_COLS.map(c => [c.value, c])) as Record<string, typeof STATUS_COLS[number]>;


/* Etiquetas automáticas do fluxo — nomes fixos de propósito (não são texto
   livre do vendedor), o código procura essas strings exatas pra decidir o
   que mostrar/esconder em cada etapa. */
/* Produção Finalizada / Agrupamento: item terceirizado que terminou fica com
   esta tag até sair da coluna -- avisa que já pode buscar na terceirizada. */
/* Pendências do Aguardando Teste Galpão (saem sozinhas quando o card
   sai dessa coluna). */

/** Galpão ou Terceirizada, pelo que já está gravado no item -- usada para
    reenviar o item pra coluna certa em passos automáticos (aprovar/recusar
    teste), não mais para filtrar o quadro (isso virou coluna separada). */

/** As duas colunas de teste, e as duas de produção -- qualquer código que
    trata "a etapa de teste" ou "a etapa de produção" precisa considerar as
    duas, já que Galpão e Terceirizada são só a mesma etapa em colunas
    separadas. */
/* Ordenação por coluna do PCP. "urgente" usa a data "Produzir até" do
   pedido (pedido_data_despacho, vinda de vw_pcp — o campo do pedido grava
   a mesma data em data_despachar_ate; sem ela, pedido + prazo padrão). Itens sem data vão pro final, em qualquer modo. */
type OrdemColuna = "antigo" | "etapa" | "urgente";
const ORDEM_COLUNA_ROTULO: Record<OrdemColuna, string> = {
  antigo: "Pedido mais antigo",
  etapa: "Mais tempo na etapa",
  urgente: "Mais urgente",
};
const chaveOrdenacao = (modo: OrdemColuna, rows: PcpRow[]): number => {
  const valores = rows
    .map(r => {
      const iso = modo === "antigo" ? r.pedido_criado_em : modo === "urgente" ? r.pedido_data_despacho : r.etapa_desde;
      const t = iso ? new Date(iso).getTime() : NaN;
      return Number.isFinite(t) ? t : null;
    })
    .filter((v): v is number => v != null);
  // Sem data em nenhum item do grupo: vai pro final (Infinity).
  return valores.length ? Math.min(...valores) : Infinity;
};


const TAG_COBRAR_RESTANTE = "COBRAR 50% RESTANTE";
const TAG_PAGO_CARTAO = "PAGO CARTÃO";
const TAG_DESPACHAR_PREFIXO = "DESPACHAR";
/* "assim que o card é arrastado p/ expedição já aparece a tag CONFERIR
   PAGAMENTO" — sai quando o vendedor responde "PEDIDO PAGO 100%?" no
   popup de despacho, trocando por PEDIDO 100% PAGO. */
const TAG_PEDIDO_PAGO = "PEDIDO 100% PAGO";
/* Etiqueta de pagamento da Expedição: a expedição bate o olho e sabe se pode
   despachar, sem abrir o pedido.
     Cartão (qualquer parcelamento) .......... PAGO 100% CARTÃO
     PIX Total ............................... PAGO 100% PIX
     PIX 50% + 50% ........................... COBRAR 50% FALTA  -> PAGO 100% PIX
     Boleto 30d (faturado) / Transferência ... PAGO 100% BOLETO / PAGO 100% TRANSFERÊNCIA
     A combinar / sem forma de pagamento ..... CONFERIR PAGAMENTO -> PAGO 100% */

/* Tags do fluxo de teste — todas se excluem mutuamente, nunca coexistem no
   mesmo card (uma etapa por vez). */
/* Tags de pagamento/expedição — também se excluem mutuamente; "todas as
   tags saem" ao confirmar o despacho vira só isso: filtrar essas fora. */
const TAGS_EXPEDICAO = [TAG_COBRAR_RESTANTE, TAG_PAGO_CARTAO, TAG_CONFERIR_PAGAMENTO, TAG_PEDIDO_PAGO, TAG_PAGO_100_CARTAO, TAG_PAGO_100_PIX, TAG_COBRAR_50_FALTA];
/** Tag de pagamento (qualquer versão, antiga ou nova) -- pra trocar sem acumular. */
const ehTagPagamento = (t: string) => TAGS_EXPEDICAO.includes(t) || /^PAGO 100%/i.test(t);

/* "Ele também já coloca a tag de transportadora tipo: Coleta Braspress,
   Coleta Melhor Envio, Envio por Lalamove." — fixas por enquanto (as 3 que
   o usuário deu); o campo de texto livre no popup cobre o que fugir da
   lista sem exigir cadastro prévio, igual ao nome de terceirizada. */
const TRANSPORTADORA_OPCOES = ["Coleta Braspress", "Coleta Melhor Envio", "Envio por Lalamove"];

/* Paleta estável por pedido (faixa de identificação) */
const PEDIDO_PALETTE = [
  "#2563EB", "#F97316", "#14B8A6", "#A855F7", "#EAB308",
  "#EC4899", "#0EA5E9", "#16A34A", "#F43F5E", "#8B5CF6",
];

const corDoPedido = (row: PcpRow) => {
  if (row.pedido_cor) return row.pedido_cor;
  const key = row.pedido_numero || row.pedido_id || "";
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return PEDIDO_PALETTE[h % PEDIDO_PALETTE.length];
};

/* ── Helpers ─────────────────────────────────────────────────────────────── */

const prazoInfo = (dataStr: string | null) => {
  if (!dataStr) return { label: null as string | null, tone: "text-muted-foreground" };
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const data = new Date(`${dataStr}T00:00:00`);
  const diffDias = Math.round((data.getTime() - hoje.getTime()) / 86400000);
  if (diffDias < 0) return { label: `${Math.abs(diffDias)}d atrasado`, tone: "text-red-600" };
  if (diffDias <= 2) return { label: diffDias === 0 ? "Entrega hoje" : `${diffDias}d p/ entrega`, tone: "text-orange-600" };
  return { label: `${diffDias}d p/ entrega`, tone: "text-muted-foreground" };
};

const formatDate = (d: string | null) => d ? new Date(`${d}T00:00:00`).toLocaleDateString("pt-BR") : null;
const formatDateTime = (d: string | null) => d ? new Date(d).toLocaleString("pt-BR") : "—";

const tempoNaEtapa = (horas: number | null) => {
  if (horas == null) return null;
  if (horas < 1) return "menos de 1h nesta etapa";
  if (horas < 24) return `${Math.floor(horas)}h nesta etapa`;
  return `${Math.floor(horas / 24)}d nesta etapa`;
};

/* "2d 18h" -- dias e horas quando passa de 1 dia, senão só horas. */
const tempoNaEtapaCurto = (horas: number | null) => {
  if (horas == null) return null;
  if (horas < 1) return "<1h";
  if (horas < 24) return `${Math.floor(horas)}h`;
  const dias = Math.floor(horas / 24);
  const resto = Math.floor(horas % 24);
  return resto > 0 ? `${dias}d ${resto}h` : `${dias}d`;
};

/** "25/10" -- data de criação, pequena e discreta no card. */
const dataCurta = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
};

/* Resumo compacto dos volumes da expedição — "2 volumes · 12kg" — pra
   caber numa linha do card sem precisar abrir o detalhe. */
const resumoVolumes = (volumes: unknown): string | null => {
  if (!Array.isArray(volumes) || volumes.length === 0) return null;
  const pesoTotal = volumes.reduce((s: number, v: any) => s + (Number(v?.peso) || 0), 0);
  const qtd = volumes.length;
  return `${qtd} ${qtd === 1 ? "volume" : "volumes"}${pesoTotal > 0 ? ` · ${pesoTotal}kg` : ""}`;
};

/* "os volumes que a produção preencheu acaba se tornando cada volume
   uma tag. TAG1 2V 50x40x30 / 7KG TAG2 1V 30x54x84 / 4KG" — agrupa
   volumes com as MESMAS dimensões/peso numa tag só, contando quantos
   são iguais; dimensões diferentes viram tags separadas. */
/* Tag de volume ("1V 40X30X33.5 / 5.7KG") -- em vez de uma tag colorida por
   volume, todas viram UMA caixa branca "Volumes:" com uma medida por linha. */
const ehTagVolume = (t: string) => /^\d+\s*V\s+\d/i.test(t.trim());

const linhaVolume = (t: string) => {
  const m = t.trim().match(/^(\d+)\s*V\s+(.+?)\s*\/\s*([\d.,]+)\s*KG$/i);
  if (!m) return t;
  const [, qtd, medidas, peso] = m;
  return `${qtd}× ${medidas.toUpperCase().split("X").map(x => x.trim()).join(" × ")} cm — ${peso} kg`;
};

/** Volumes do item (gravados na Expedição), no mesmo formato das tags. */
const tagsVolumesDoItem = (r: Pick<PcpRow, "item_volumes" | "pedido_volumes">): string[] => {
  const itens = r.item_volumes?.itens?.length
    ? r.item_volumes.itens
    : Array.isArray(r.pedido_volumes) ? (r.pedido_volumes as any[]) : [];
  return itens.length ? agruparVolumesEmTags(itens.map((v: any) => ({
    comprimento: Number(v?.comprimento) || 0, altura: Number(v?.altura) || 0,
    largura: Number(v?.largura) || 0, peso: Number(v?.peso) || 0,
  }))) : [];
};

function CaixaVolumes({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    <div className="rounded-[6px] border border-[#CBD5E1] bg-white px-2 py-1.5 w-full">
      <p className="text-[10px] font-bold uppercase tracking-wide text-[#475569] leading-none mb-1 flex items-center gap-1">
        <Boxes className="h-[11px] w-[11px]" /> Volumes:
      </p>
      <ul className="space-y-[2px]">
        {tags.map(t => (
          <li key={t} className="gw-num text-[11px] font-semibold text-[#0F172A] leading-tight break-words">{linhaVolume(t)}</li>
        ))}
      </ul>
    </div>
  );
}

/** Forma de pagamento + situação, pra o vendedor não precisar abrir o pedido
    pra conferir (aparece junto da CONFERIR PAGAMENTO, na Expedição). */
function InfoPagamento({ row }: { row: PcpRow }) {
  const nome = row.pagamento_nome;
  const comp = row.pedido_comprovante_pagamento_url;
  const situacao = row.pedido_pago_integral || pagoAutomatico(nome)
    ? "Pago 100%"
    : isPixMetade(nome) ? "Falta cobrar 50%"
    : comp === "confirmado-manualmente" ? "Entrada confirmada manualmente"
    : comp ? "Comprovante anexado"
    : "Sem comprovante";
  return (
    <div className="rounded-[6px] border border-[#CBD5E1] bg-white px-2 py-1.5 w-full text-[11px] leading-tight space-y-[2px]">
      <p className="flex items-start gap-1 font-semibold text-[#0F172A] break-words">
        <CreditCard className="h-[12px] w-[12px] shrink-0 mt-[1px]" />
        <span>{nome || "Forma de pagamento não informada"}</span>
      </p>
      <p className="text-[var(--gw-text-secondary)]">
        {row.pedido_total != null && <><span className="gw-num font-semibold">{Number(row.pedido_total).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span> · </>}
        {situacao}
      </p>
    </div>
  );
}

/* Alerta de tempo — regra ÚNICA pra todas as etapas (pedido explícito do
   usuário, substitui os limites variados por coluna de antes):
     > 72 horas ÚTEIS (só dias de semana contam) na mesma etapa -> texto
       vermelho.
     > 5 dias CORRIDOS na mesma etapa -> fundo vermelho, número branco
       (mais grave, se sobrepõe ao alerta de texto). */
const LIMITE_ATENCAO_HORAS_UTEIS = 72;
const LIMITE_CRITICO_DIAS_CORRIDOS = 5;

/* Conta só as horas de dia útil (seg-sex) entre `desde` e agora —
   aproximação por hora corrida dentro de dias úteis, não por horário
   comercial exato (8h-18h): o que importa é não deixar um fim de semana
   inteiro contar como "tempo parado" igual a um dia de trabalho. */
const horasUteisDesde = (desde: string | null): number => {
  if (!desde) return 0;
  const inicio = new Date(desde).getTime();
  const fim = Date.now();
  if (!Number.isFinite(inicio) || fim <= inicio) return 0;
  const totalHoras = Math.min((fim - inicio) / 3600000, 24 * 60); // corte de segurança: 60 dias
  let horasUteis = 0;
  const cursor = new Date(inicio);
  for (let i = 0; i < totalHoras; i++) {
    const diaSemana = cursor.getDay();
    if (diaSemana !== 0 && diaSemana !== 6) horasUteis++;
    cursor.setTime(cursor.getTime() + 3600000);
  }
  return horasUteis;
};

/* ── Gates de pagamento ──────────────────────────────────────────────────── */

/** Já contam como pagos: cartão e PIX total (conferidos na impressão da
    O.P.) e boleto/transferência (faturado). Só PIX 50% + 50% -- e pedido sem
    forma de pagamento definida ("A combinar") -- pedem confirmação. */
/** Qual etiqueta de pagamento o pedido deve ter agora. */
const ORDEM_STATUS = STATUS_COLS.map(c => c.value);
const idxStatus = (s: PcpStatus) => ORDEM_STATUS.indexOf(s);

const precisaGateCartao = (row: PcpRow) =>
  isPagamentoCartao(row.pagamento_nome) && !row.pagamento_cartao_conferido_em;

const precisaGatePix = (row: PcpRow) =>
  isPagamentoPix(row.pagamento_nome) && !row.pix_recebido_integral_em;

const pagamentoGateOk = (row: PcpRow) => {
  if (isPagamentoCartao(row.pagamento_nome)) return !!row.pagamento_cartao_conferido_em;
  if (isPagamentoPix(row.pagamento_nome)) return !!row.pix_recebido_integral_em;
  return false;
};


/* Bug pré-existente: usava STATUS_MAP, que só conhece as 8 COLUNAS do
   board (organizando_pedido, pronto_producao, ...). Os 3 lugares que
   chamam <StatusPill> sempre passaram um STATUS de verdade (15 valores
   possíveis no catálogo, ex.: "aguardando_mercadoria") — nunca batia com
   STATUS_MAP, então o badge nunca aparecia (renderizava null sem erro
   nenhum, por isso passou despercebido). statusInfo() resolve qualquer
   slug do catálogo, com fallback "Sem status" pro que não reconhecer. */
function StatusPill({ status, className }: { status: string | null; className?: string }) {
  if (!status) return null;
  const info = statusInfo(status);
  return (
    <span
      className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white", className)}
      style={{ backgroundColor: info.cor }}
    >
      {info.nome}
    </span>
  );
}

/* ── Card ────────────────────────────────────────────────────────────────── */
/* Dimensões 1,7x maiores que a versão anterior (268 → 456px). */

/** Iniciais do vendedor pro avatar (sem foto cadastrada ainda no sistema). */
const iniciaisVendedor = (nome: string | null) => {
  if (!nome) return "?";
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? "")).toUpperCase() || "?";
};

function VendedorAvatar({ nome }: { nome: string | null }) {
  if (!nome) return null;
  return (
    <span
      className="group/av relative shrink-0 h-[24px] w-[24px] rounded-full flex items-center justify-center text-[10px] font-bold select-none bg-[var(--gw-surface-alt)] text-[var(--gw-text-secondary)]"
    >
      {iniciaisVendedor(nome)}
      <span
        className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[6px] bg-[#0F172A] text-white text-[11px] font-medium px-2 py-1 opacity-0 group-hover/av:opacity-100 transition-opacity z-10"
      >
        Vendedor / {nome}
      </span>
    </span>
  );
}

/** Ícone de pessoa (estilo "boneco" neutro, cinza) com o nome do vendedor
 *  em tooltip -- ao contrário do VendedorAvatar (iniciais), esse sempre
 *  aparece, mesmo sem vendedor ("Sem vendedor"). Funciona em hover (mouse)
 *  e em toque (o clique alterna `aberto`, cobre touch sem precisar de
 *  biblioteca de gestos). className posiciona (inline no topo do card, ou
 *  absoluto no canto da foto). */
function VendedorIcone({ nome, className }: { nome: string | null; className?: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <span
      className={cn("group/vi relative shrink-0 flex items-center justify-center select-none", className)}
      onClick={e => { e.stopPropagation(); setAberto(v => !v); }}
      onMouseLeave={() => setAberto(false)}
    >
      <span className="h-[18px] w-[18px] rounded-full bg-[rgba(15,23,42,.55)] flex items-center justify-center text-white text-[8px] font-bold">
        {nome ? iniciaisVendedor(nome) : <User className="h-2.5 w-2.5" />}
      </span>
      {/* Abre pra BAIXO, não pra cima -- quando o ícone fica no canto de
          cima da foto (overflow-hidden), um tooltip pra cima é cortado e
          nunca aparece. */}
      <span
        className={cn(
          "pointer-events-none absolute top-6 right-0 whitespace-nowrap rounded-[6px] bg-[#0F172A] text-white text-[11px] font-medium px-2 py-1 z-10 transition-opacity",
          aberto ? "opacity-100" : "opacity-0 group-hover/vi:opacity-100",
        )}
      >
        {nome ? `Vendedor / ${nome}` : "Sem vendedor"}
      </span>
    </span>
  );
}

/** Combobox de etiquetas — busca no catálogo mestre; só oferece "criar
    nova" quando o texto digitado não bate com nenhuma existente
    (case-insensitive), pra não nascer duplicidade tipo "XBZ"/"xbz". */
function EtiquetaCombobox({ opcoes, onSelect }: { opcoes: string[]; onSelect: (nome: string) => void }) {
  const [open, setOpen] = useState(false);
  const [busca, setBusca] = useState("");
  const buscaLimpa = busca.trim();
  const existeExata = opcoes.some(o => o.toLowerCase() === buscaLimpa.toLowerCase());
  const filtradas = opcoes.filter(o => semAcento(o).includes(semAcento(buscaLimpa.toLowerCase())));

  const escolher = (nome: string) => {
    onSelect(nome);
    setBusca("");
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-9">
          <Tag className="h-3.5 w-3.5 mr-1.5" /> Adicionar etiqueta
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Buscar ou criar etiqueta…"
            value={busca}
            onValueChange={setBusca}
          />
          <CommandList>
            {filtradas.length === 0 && !buscaLimpa && (
              <CommandEmpty>Nenhuma etiqueta ainda.</CommandEmpty>
            )}
            <CommandGroup>
              {filtradas.map(o => (
                <CommandItem key={o} value={o} onSelect={() => escolher(o)}>
                  {o}
                </CommandItem>
              ))}
              {buscaLimpa && !existeExata && (
                <CommandItem value={`__criar__${buscaLimpa}`} onSelect={() => escolher(buscaLimpa)}>
                  Criar etiqueta "{buscaLimpa}"
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** Card único do pedido numa coluna (modo "Agrupado"). Só o cabeçalho é
    arrastável: arrastar o card move todos os produtos do pedido que estão
    nesta coluna; os cards individuais (expandidos) se arrastam sozinhos. */
const COLUNAS_AGRUPAVEIS = ["organizando_comercial", "organizando_pedido", "aguardando_mercadoria", "producao_finalizada", "inserir_medidas", "aguardando_coleta"];

function PcpPedidoCard({
  rows, coluna, totalPedido, faltamExpedicao = 0, cor, comFotos, vendedorNome, contato, expandido, dragging, highlight, atrasado, critico, imprimindoOP,
  onAlternar, onImprimirOP, onDespachar, onHover, onDragStart, onDragEnd,
}: {
  rows: PcpRow[];
  coluna: string;
  totalPedido: number;
  /** Só Expedição: produtos do pedido que ainda não chegaram nela. */
  faltamExpedicao?: number;
  cor: string;
  comFotos: boolean;
  vendedorNome: string | null;
  contato?: { nome: string | null; telefone: string | null };
  expandido: boolean;
  dragging: boolean;
  highlight: boolean;
  atrasado: boolean;
  critico: boolean;
  imprimindoOP: boolean;
  onAlternar: () => void;
  onImprimirOP: () => void;
  onDespachar?: (row: PcpRow) => void;
  onHover: (pedidoId: string | null) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  const primeiro = rows[0];
  const naExpedicao = coluna === "aguardando_coleta";
  /* Expedição: as tags dos produtos viram as tags do pedido (volumes,
     pagamento, despacho) — sem repetir a mesma tag de cada produto. */
  const tagsPedido = naExpedicao
    ? ordenarTagsPorPrioridade([...new Set(rows.flatMap(r => r.tags ?? []))])
    : [];
  const despachado = rows.every(r => (r.tags ?? []).some(t => t.toUpperCase().startsWith(TAG_DESPACHAR_PREFIXO)));
  const parcial = rows.length < totalPedido;
  const qtd = rows.reduce((s, r) => s + Number(r.quantidade ?? 0), 0);
  const maxHoras = Math.max(...rows.map(r => r.horas_na_etapa ?? 0));

  return (
    <div
      onMouseEnter={() => onHover(primeiro.pedido_id)}
      onMouseLeave={() => onHover(null)}
      className={cn(
        "w-[300px] rounded-[10px] overflow-hidden bg-white border border-[var(--gw-border)] select-none",
        dragging && "opacity-40",
      )}
      style={{
        boxShadow: atrasado ? "0 0 0 2px var(--gw-danger)" : highlight ? `0 0 0 2px ${cor}` : undefined,
      }}
    >
      <div
        draggable
        onDragStart={e => {
          e.dataTransfer.setData("text/plain", `pedido:${primeiro.pedido_id}:${coluna}`);
          e.dataTransfer.effectAllowed = "move";
          onDragStart();
        }}
        onDragEnd={onDragEnd}
        onClick={onAlternar}
        className="cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-1.5 pl-3 pr-2.5 pt-2.5 pb-1.5">
          <span className="h-[7px] w-[7px] rounded-full shrink-0" style={{ backgroundColor: cor }} />
          <OrderNumber value={primeiro.pedido_numero} className="text-[13px] shrink-0" />
          <span
            className="gw-body text-[11px] font-bold rounded-full px-2 py-[2px] shrink-0"
            style={parcial ? { backgroundColor: "#EA580C", color: "#FFFFFF" } : { backgroundColor: "var(--gw-surface-alt)", color: "var(--gw-text-secondary)" }}
            title={parcial ? "Parte dos produtos deste pedido está em outras colunas" : undefined}
          >
            {rows.length}/{totalPedido} produtos
          </span>
          <span className="flex-1" />
          <VendedorAvatar nome={vendedorNome} />
          {expandido ? <ChevronDown className="h-4 w-4 text-[var(--gw-text-muted)]" /> : <ChevronRight className="h-4 w-4 text-[var(--gw-text-muted)]" />}
        </div>

        <div className="px-3 pb-2.5 space-y-1.5">
          <div>
            <p className="gw-body text-[13px] font-semibold text-[#0F172A] truncate">{primeiro.cliente || "—"}</p>
            {contato && <div className="-ml-[13px]"><ContatoPedido nome={contato.nome} telefone={contato.telefone} /></div>}
          </div>

          {comFotos ? (
            <div className="flex gap-1.5">
              {rows.slice(0, 4).map(r => {
                const u = r.mockup_url || r.imagem_catalogo_url;
                return u ? (
                  <img key={r.producao_id} src={sizedImage(u, 160)} alt="" loading="lazy" decoding="async" className="h-[54px] w-[54px] rounded-[6px] object-cover bg-[var(--gw-surface-alt)]" />
                ) : (
                  <div key={r.producao_id} className="h-[54px] w-[54px] rounded-[6px] bg-[var(--gw-surface-alt)] border border-dashed border-[var(--gw-border)] flex flex-col items-center justify-center gap-0.5 px-0.5">
                    <Package className="h-4 w-4 text-[var(--gw-text-muted)]" />
                    <span className="text-[7.5px] leading-[1.05] font-semibold text-center text-[var(--gw-text-muted)] uppercase">Sem foto cadastrada</span>
                  </div>
                );
              })}
              {rows.length > 4 && (
                <div className="h-[54px] w-[54px] rounded-[6px] bg-[var(--gw-surface-alt)] flex items-center justify-center text-[12px] font-bold text-[var(--gw-text-secondary)]">
                  +{rows.length - 4}
                </div>
              )}
            </div>
          ) : (
            <ul className="gw-body text-[12px] text-[var(--gw-text-secondary)] space-y-0.5">
              {rows.slice(0, 3).map(r => (
                <li key={r.producao_id} className="truncate">• <span className="nome-produto">{nomeProduto(r.produto_nome) || "—"}</span></li>
              ))}
              {rows.length > 3 && <li className="font-semibold">+{rows.length - 3} produto(s)</li>}
            </ul>
          )}

          {naExpedicao && faltamExpedicao > 0 && (
            <p
              className="gw-body text-[12px] font-bold rounded-[6px] px-2 py-1 w-fit text-white"
              style={{ backgroundColor: "#EA580C" }}
              title="O vendedor gera a etiqueta do pedido todo — espere os outros produtos chegarem na Expedição"
            >
              FALTA {faltamExpedicao} {faltamExpedicao === 1 ? "PRODUTO" : "PRODUTOS"}
            </p>
          )}

          {naExpedicao && tagsPedido.filter(t => !ehTagVolume(t)).length > 0 && (
            <div className="flex flex-wrap gap-1">
              {tagsPedido.filter(t => !ehTagVolume(t)).map(t => (
                <span
                  key={t}
                  className="text-[10px] rounded-[4px] px-[6px] py-[3px] font-bold break-words"
                  style={{ backgroundColor: corDaTag(t), color: "#FFFFFF" }}
                >
                  {rotuloTag(t)}
                </span>
              ))}
            </div>
          )}
          {naExpedicao && (tagsPedido.includes(TAG_CONFERIR_PAGAMENTO) || tagsPedido.includes(TAG_COBRAR_50_FALTA)) && <InfoPagamento row={primeiro} />}
          {naExpedicao && <CaixaVolumes tags={tagsPedido.filter(ehTagVolume)} />}

          {coluna === "aguardando_mercadoria" && (() => {
            const compradas = rows.filter(r => (r.tags ?? []).some(t => /^comprado/i.test(t.trim())));
            const tudo = compradas.length === rows.length;
            if (tudo) {
              const fornecedores = [...new Set(compradas.map(r => {
                const tag = (r.tags ?? []).find(t => /^comprado/i.test(t.trim()))!;
                return tag.trim().replace(/^comprado\s*/i, "").toUpperCase() || "—";
              }))];
              const cor = corDaTag(`COMPRADO ${fornecedores[0]}`);
              return (
                <p
                  className="gw-body text-[12px] font-bold rounded-[6px] px-2 py-1 w-fit"
                  style={{ backgroundColor: pastelizar(cor), color: cor }}
                >
                  COMPRADO {fornecedores.join("/")}
                </p>
              );
            }
            return (
              <p
                className="gw-body text-[12px] font-bold rounded-[6px] px-2 py-1 w-fit"
                style={{ backgroundColor: pastelizar("#EA580C"), color: "#EA580C" }}
              >
                {compradas.length}/{rows.length} PRODUTOS COMPRADOS
              </p>
            );
          })()}

          <div className="flex items-center gap-2 pt-0.5">
            <span className="gw-body text-[15px] font-bold text-[#0F172A]">
              {qtd} <span className="text-[12px] font-medium text-[var(--gw-text-secondary)]">un.</span>
            </span>
            <span className="flex-1" />
            <span
              className="gw-body text-[11px] font-semibold flex items-center gap-1"
              style={{ color: critico ? "var(--gw-danger)" : atrasado ? "#EA580C" : "var(--gw-text-secondary)" }}
            >
              <Clock className="h-3 w-3" /> {tempoNaEtapaCurto(maxHoras)}
            </span>
          </div>
        </div>
      </div>

      {coluna === "organizando_pedido" && (
        <div className="px-3 pb-2.5">
          <Button
            size="sm"
            className="w-full h-8"
            disabled={imprimindoOP}
            onClick={e => { e.stopPropagation(); onImprimirOP(); }}
          >
            {imprimindoOP ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <FileText className="h-3.5 w-3.5 mr-1.5" />}
            Imprimir O.P.
          </Button>
        </div>
      )}

      {/* Despacho é do pedido todo (a etiqueta sai do pedido inteiro), por
          isso o botão só aparece quando todos os produtos estão aqui. */}
      {naExpedicao && onDespachar && !despachado && faltamExpedicao === 0 && (
        <div className="px-3 pb-2.5">
          <Button
            size="sm"
            className="w-full h-8 text-white"
            style={{ backgroundColor: "#0EA5E9" }}
            onClick={e => { e.stopPropagation(); onDespachar(primeiro); }}
          >
            Confirmar despacho
          </Button>
        </div>
      )}
    </div>
  );
}

/** Contato do pedido (nome + WhatsApp) no card de "Teste Enviado" -- o
 *  vendedor copia o número pra chamar o cliente no CRM (Datacrazy). */
function ContatoPedido({ nome, telefone }: { nome: string | null; telefone: string | null }) {
  const [copiado, setCopiado] = useState(false);
  const fone = formatTelefone(telefone);
  if (!nome && !fone) return null;
  const copiar = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(fone);
      setCopiado(true);
      toast.success(`Telefone copiado: ${fone}`);
      setTimeout(() => setCopiado(false), 1500);
    } catch {
      toast.error("Não foi possível copiar o telefone");
    }
  };
  return (
    <div className="flex items-center gap-1 pl-[13px] mt-[3px] min-w-0" onClick={e => e.stopPropagation()}>
      <Phone className="h-[10px] w-[10px] shrink-0 text-[#16A34A]" />
      <span className="text-[10px] leading-none text-[var(--gw-text-secondary)] truncate" title={[nome, fone].filter(Boolean).join(" · ")}>
        {nome && <span className="font-semibold">{nome}</span>}
        {nome && fone && " · "}
        {fone && <span className="gw-num">{fone}</span>}
      </span>
      {fone && (
        <button
          type="button"
          draggable={false}
          onMouseDown={e => e.stopPropagation()}
          onClick={copiar}
          title="Copiar telefone"
          className="shrink-0 flex items-center gap-0.5 rounded-[4px] px-[5px] py-[2px] text-[9px] font-bold border transition-colors"
          style={copiado
            ? { backgroundColor: "#16A34A", borderColor: "#16A34A", color: "#FFFFFF" }
            : { backgroundColor: "#F0FDF4", borderColor: "#BBF7D0", color: "#15803D" }}
        >
          {copiado ? <Check className="h-[9px] w-[9px]" /> : <Copy className="h-[9px] w-[9px]" />}
          {copiado ? "Copiado" : "Copiar"}
        </button>
      )}
    </div>
  );
}

/** Botão "Copiar" com confirmação visual (fica verde por 1,5s). Não abre o
 *  card nem inicia arraste ao clicar. */
function BotaoCopiar({ rotulo, icone, onCopiar, titulo, grande }: {
  rotulo: string;
  icone: React.ReactNode;
  onCopiar: () => Promise<void>;
  titulo?: string;
  grande?: boolean;
}) {
  const [estado, setEstado] = useState<"ok" | "copiando" | null>(null);
  const clicar = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (estado === "copiando") return;
    setEstado("copiando");
    try {
      await onCopiar();
      setEstado("ok");
      setTimeout(() => setEstado(null), 1500);
    } catch {
      setEstado(null);
    }
  };
  return (
    <button
      type="button"
      draggable={false}
      onMouseDown={e => e.stopPropagation()}
      onClick={clicar}
      title={titulo}
      className={cn(
        "inline-flex items-center justify-center gap-1 rounded-[6px] border font-bold transition-colors",
        grande ? "px-2.5 py-1.5 text-[12px]" : "flex-1 min-w-0 px-2 py-[5px] text-[11px]",
      )}
      style={estado === "ok"
        ? { backgroundColor: "#16A34A", borderColor: "#16A34A", color: "#FFFFFF" }
        : { backgroundColor: "#F0FDF4", borderColor: "#BBF7D0", color: "#15803D" }}
    >
      {estado === "copiando" ? <Loader2 className="h-3 w-3 animate-spin shrink-0" />
        : estado === "ok" ? <Check className="h-3 w-3 shrink-0" /> : icone}
      <span className="truncate">{estado === "ok" ? "Copiado" : rotulo}</span>
    </button>
  );
}

/** Copia a foto do teste para colar no WhatsApp do cliente. */
const copiarFotoTeste = async (url: string) => {
  try {
    await copiarImagemParaClipboard(url);
    toast.success("Foto do teste copiada. É só colar (Ctrl+V) no WhatsApp.");
  } catch (e) {
    console.error("[PCP] copiar foto do teste falhou:", e);
    toast.error("Não foi possível copiar a imagem. Use \"Baixar\".");
    throw e;
  }
};

/** Copia o WhatsApp do contato. */
const copiarTelefone = async (telefone: string | null) => {
  const fone = formatTelefone(telefone);
  if (!fone) { toast.error("Pedido sem WhatsApp do contato"); throw new Error("sem telefone"); }
  try {
    await navigator.clipboard.writeText(fone);
    toast.success(`WhatsApp copiado: ${fone}`);
  } catch (e) {
    toast.error("Não foi possível copiar o telefone");
    throw e;
  }
};

function PcpCard({
  row, indice, total, primeiroDoPedido, dragging, saving, atrasado, critico, highlight, comFotos,
  imprimindoOP, chat, mencoes, contato,
  onDragStart, onDragEnd, onOpen, onHover, onComprado, onDespachar, onImprimirOP, onAgrupar, onDesagrupar, onInserirMedidas,
}: {
  row: PcpRow;
  indice: number;
  total: number;
  /** Primeiro card deste pedido na coluna (é nele que fica "Imprimir O.P."). */
  primeiroDoPedido: boolean;
  dragging: boolean;
  saving: boolean;
  atrasado: boolean;
  critico: boolean;
  highlight: boolean;
  comFotos: boolean;
  imprimindoOP: boolean;
  /** Mensagens não lidas no chat do produto -- undefined = nenhuma. */
  chat?: { nao_lidas: number; mencionado: boolean };
  /** Nomes @mencionados que ainda não viram -- visível pra qualquer um até a
   *  pessoa marcada abrir o chat, não só pra ela. */
  mencoes: string[];
  /** Contato do pedido (nome + telefone) pra chamar no WhatsApp/CRM. */
  contato?: { nome: string | null; telefone: string | null };
  onDragStart: () => void;
  onDragEnd: () => void;
  onOpen: () => void;
  onHover: (pedidoId: string | null) => void;
  onComprado: (row: PcpRow, origem: "XBZ" | "SP") => void;
  onDespachar: (row: PcpRow) => void;
  onImprimirOP: (row: PcpRow) => void;
  onAgrupar: (row: PcpRow) => void;
  onDesagrupar: (row: PcpRow) => void;
  onInserirMedidas: (row: PcpRow) => void;
}) {
  const foto = row.mockup_url || row.imagem_catalogo_url;
  const produzirAte = dataCurtaSemFuso(row.pedido_data_despacho);
  const cor = corDoPedido(row);
  const tempo = tempoNaEtapaCurto(row.horas_na_etapa);
  const dataCriacao = dataCurta(row.item_criado_em);
  const tecnica = resumoPersonalizacao({ personalizacao: row.item_personalizacao, aplicacoes: row.item_aplicacoes });
  /* Sem o número de aplicações -- só a técnica (Laser, DTF UV...), pro
     selo caber no canto da foto. */
  const tecnicaCurta = rotuloPersonalizacao(row.item_personalizacao);
  /* As tags do item (quem faz é a produção/vendedor -- "TERCEIRIZADA - nome"
     diz qual terceirizada de verdade, isso não tem por que repetir o nome
     da coluna). Pastel, mesma cor determinística de sempre (corDaTag), só
     clareada em vez de sólida. Prioridade + "+N" com popover, igual já era. */
  const naColetaEnviado = colunaDoStatus(row) === "enviado";
  const [verVolumes, setVerVolumes] = useState(false);
  const tagsVolume = (row.tags ?? []).filter(ehTagVolume);
  /* Coletado e Enviado: as tags de volume saíram no despacho -- mostra os
     volumes gravados na Expedição quando clica no card. */
  const volumesEnviado = naColetaEnviado ? tagsVolumesDoItem(row) : [];
  /* Teste Enviado: TESTE ENVIADO e COMPRADO não dizem nada ali -- no lugar
     entram os botões de copiar foto do teste e WhatsApp. */
  const naColunaTesteEnviado = colunaDoStatus(row) === "teste_enviado";
  const tagsOrdenadas = ordenarTagsPorPrioridade((row.tags ?? []).filter(t =>
    !ehTagVolume(t) && !(naColunaTesteEnviado && (t === TAG_TESTE_ENVIADO || /^comprado/i.test(t.trim())))));
  const tagsVisiveis = tagsOrdenadas.slice(0, 3);
  const tagsOcultas = tagsOrdenadas.slice(3);

  /* Tag nunca aparece cortada: quebra pra linha de baixo (e o texto quebra
     dentro da própria tag se for maior que o card). */
  const Etiquetas = tagsOrdenadas.length === 0 ? null : (
    <div className="flex flex-wrap items-center gap-1 max-w-full">
      {tagsVisiveis.map(t => (
        <span
          key={t}
          className="gw-body text-[10px] leading-[1.15] rounded-[5px] px-[7px] py-[4px] font-bold max-w-full break-words"
          style={{ backgroundColor: pastelizar(corDaTag(t)), color: corDaTag(t) }}
        >
          {rotuloTag(t)}
        </span>
      ))}
      {tagsOcultas.length > 0 && (
        <span
          className="group/tags relative gw-body text-[10px] leading-none rounded-[5px] px-[6px] py-[4px] font-bold shrink-0"
          style={{ backgroundColor: "var(--gw-surface-alt)", color: "var(--gw-text-secondary)" }}
        >
          +{tagsOcultas.length}
          <span className="pointer-events-none absolute right-0 bottom-full mb-1 hidden group-hover/tags:flex flex-col gap-1 rounded-[6px] bg-[#0F172A] p-1.5 z-10 w-max max-w-[220px]">
            {tagsOcultas.map(t => (
              <span
                key={t}
                className="text-[10px] rounded-[4px] px-[6px] py-[3px] font-bold"
                style={{ backgroundColor: corDaTag(t), color: "#FFFFFF" }}
              >
                {rotuloTag(t)}
              </span>
            ))}
          </span>
        </span>
      )}
    </div>
  );

  return (
    <div
      draggable={!saving}
      onDragStart={e => {
        e.dataTransfer.setData("text/plain", row.producao_id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onClick={naColetaEnviado && volumesEnviado.length > 0 ? () => setVerVolumes(v => !v) : onOpen}
      onMouseEnter={() => onHover(row.pedido_id)}
      onMouseLeave={() => onHover(null)}
      className={cn(
        "w-[300px] rounded-[16px] overflow-hidden cursor-pointer select-none bg-white",
        "border border-[var(--gw-border)] transition-shadow hover:shadow-[var(--gw-shadow-md)]",
        dragging && "opacity-40",
        saving && "opacity-60 pointer-events-none"
      )}
      style={{
        boxShadow: atrasado
          ? "0 0 0 2px var(--gw-danger)"
          : highlight
            ? `0 0 0 2px ${cor}`
            : undefined,
      }}
    >
      {/* Topo — pedido/item à esquerda; tempo na etapa + data de criação à
          direita, com o vendedor entre os dois. */}
      <div className="flex items-start justify-between gap-2 pl-3 pr-2.5 pt-2.5 pb-1.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="h-[7px] w-[7px] rounded-full shrink-0" style={{ backgroundColor: cor }} />
            <OrderNumber value={row.pedido_numero} className="text-[13px] shrink-0" />
            <span className="gw-body text-[12px] font-medium text-[var(--gw-text-secondary)] shrink-0">
              Item {indice}/{total}
            </span>
          </div>
          {row.cliente && (
            <p className="text-[10px] leading-none text-[var(--gw-text-muted)] truncate pl-[13px] mt-[2px]" title={row.cliente}>
              {row.cliente}
            </p>
          )}
          {contato && <ContatoPedido nome={contato.nome} telefone={contato.telefone} />}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {!comFotos && <VendedorIcone nome={row.pedido_vendedor_nome} />}
          <div className="flex flex-col items-end leading-tight">
            <span
              className="gw-body flex items-center gap-1 text-[11px] font-bold"
              style={
                critico
                  ? { color: "#FFFFFF", backgroundColor: "var(--gw-danger)", borderRadius: 5, padding: "1px 5px" }
                  : { color: atrasado ? "var(--gw-danger)" : "var(--gw-text-secondary)" }
              }
            >
              <Clock className="h-[11px] w-[11px]" /> {tempo || "—"}
            </span>
            {dataCriacao && (
              <span className="text-[10px] text-[var(--gw-text-muted)] mt-0.5">{dataCriacao}</span>
            )}
          </div>
        </div>
      </div>

      {/* Corpo — foto quadrada GRANDE (contain, não corta o produto),
          ocupando a largura do card; técnica e quantidade ficam dentro do
          retângulo de fundo, cantos inferiores (não precisam estar em cima
          do produto em si). Nome fica embaixo, fora da foto. */}
      {comFotos && (
        <div className="px-3 pb-2">
          <div className="relative h-[168px] w-full rounded-[10px] bg-[var(--gw-surface-alt)] border border-[var(--gw-border)] overflow-hidden">
            {foto ? (
              <img
                src={sizedImage(foto, 480)}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <Package className="h-10 w-10 text-[var(--gw-text-muted)]" />
              </div>
            )}
            <VendedorIcone nome={row.pedido_vendedor_nome} className="absolute right-1.5 top-1.5" />
            {/* Data limite de produção do pedido — a produção se guia por ela
                (mesma data que o "Mais urgente" usa pra ordenar). */}
            {/* Sem data: o vendedor ainda não escolheu (não é mais estimada). */}
            <span
              className={cn(
                "absolute left-1/2 top-1.5 -translate-x-1/2 flex flex-col items-center leading-none rounded-[5px] px-[7px] py-[3px] border",
                produzirAte ? "bg-white text-black border-[var(--gw-border)]" : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
              )}
              title={produzirAte ? "Data limite de produção" : "O vendedor ainda não informou o Produzir até"}
            >
              <span className="text-[8px] font-semibold tracking-wide">PRODUZIR ATÉ</span>
              <span className="text-[13px] font-extrabold gw-num mt-[2px]">{produzirAte || "SEM DATA"}</span>
            </span>
            {(chat?.nao_lidas || mencoes.length > 0) && (
              <div className="absolute left-1.5 top-1.5 flex flex-col items-start gap-1">
                {!!chat?.nao_lidas && (
                  <span
                    className="flex items-center gap-0.5 text-[10px] font-bold rounded-full px-[6px] py-[2px] text-white"
                    style={{ backgroundColor: chat.mencionado ? "var(--gw-danger)" : "var(--gw-primary)" }}
                    title={chat.mencionado ? "Você foi mencionado no chat" : "Mensagem nova no chat"}
                  >
                    <MessageSquare className="h-[10px] w-[10px]" /> {chat.nao_lidas}
                  </span>
                )}
                {mencoes.map(nome => (
                  <span
                    key={nome}
                    className="text-[10px] font-bold rounded-full px-[6px] py-[2px] text-white"
                    style={{ backgroundColor: "var(--gw-danger)" }}
                    title={`${nome} foi mencionado e ainda não viu`}
                  >
                    @{nome}
                  </span>
                ))}
              </div>
            )}
            {tecnicaCurta && (
              <span
                className="absolute left-1.5 bottom-1.5 gw-body text-[10px] font-bold leading-none rounded-[5px] px-[7px] py-[4px] text-black bg-white border border-[var(--gw-border)]"
              >
                {tecnicaCurta}
              </span>
            )}
            <span
              className="absolute right-1.5 bottom-1.5 gw-num leading-none rounded-[5px] px-[7px] py-[4px] text-white"
              style={{ backgroundColor: "rgba(0,0,0,.78)" }}
            >
              <span className="text-[16px] font-extrabold">{row.quantidade ?? 0}</span>{" "}
              <span className="text-[9px] font-medium">un.</span>
            </span>
          </div>
        </div>
      )}
      <div className="px-3 pb-2 flex flex-col gap-0.5">
        <p
          className="nome-produto gw-body text-[13px] font-semibold text-[#0F172A] leading-tight"
          style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
          title={row.produto_nome || undefined}
        >
          {nomeProduto(row.produto_nome) || "—"}
        </p>
        {!comFotos && (
          <div className="flex items-center gap-2">
            <span className="gw-num text-[15px] leading-none text-[#0F172A]" style={{ fontWeight: 700 }}>
              {row.quantidade ?? 0} <span className="text-[11px] font-medium text-[var(--gw-text-secondary)]">un.</span>
            </span>
            {tecnica && (
              <span className="text-[11px] text-[var(--gw-text-secondary)] truncate">{tecnica}</span>
            )}
            <span className={cn("ml-auto shrink-0 text-[10px] font-bold", produzirAte ? "text-black" : "text-[#B91C1C]")}>
              Produzir até {produzirAte || "sem data"}
            </span>
          </div>
        )}
      </div>

      {/* Rodapé — tag da etapa (pastel) + demais tags, 1 linha só. */}
      <div className="px-3 pb-2 space-y-1.5">
        {naColunaTesteEnviado && (row.teste_anexo_url || formatTelefone(contato?.telefone ?? null)) && (
          <div className="flex items-center gap-1.5">
            {row.teste_anexo_url && (
              <BotaoCopiar
                rotulo="Foto Teste"
                icone={<Camera className="h-3 w-3 shrink-0" />}
                titulo="Copiar a foto do teste para colar no WhatsApp"
                onCopiar={() => copiarFotoTeste(row.teste_anexo_url!)}
              />
            )}
            {formatTelefone(contato?.telefone ?? null) && (
              <BotaoCopiar
                rotulo="WhatsApp"
                icone={<Phone className="h-3 w-3 shrink-0" />}
                titulo={`Copiar WhatsApp: ${formatTelefone(contato?.telefone ?? null)}`}
                onCopiar={() => copiarTelefone(contato?.telefone ?? null)}
              />
            )}
          </div>
        )}
        {Etiquetas}
        {colunaDoStatus(row) === "aguardando_coleta" && ((row.tags ?? []).includes(TAG_CONFERIR_PAGAMENTO) || (row.tags ?? []).includes(TAG_COBRAR_50_FALTA)) && <InfoPagamento row={row} />}
        <CaixaVolumes tags={tagsVolume} />
        {naColetaEnviado && volumesEnviado.length > 0 && (
          verVolumes ? (
            <div className="space-y-1">
              <CaixaVolumes tags={volumesEnviado} />
              <button
                type="button"
                onClick={e => { e.stopPropagation(); onOpen(); }}
                className="text-[11px] font-semibold text-[var(--gw-primary)] hover:underline"
              >
                Abrir detalhes do item
              </button>
            </div>
          ) : (
            <p className="text-[11px] font-medium text-[var(--gw-text-secondary)] flex items-center gap-1">
              <Boxes className="h-[12px] w-[12px]" /> Clique para ver os volumes
            </p>
          )
        )}
      </div>

      <div className="px-3 pb-2.5 space-y-1.5">
        {/* Volumes da expedição — já aparecem como tag também (pedido do
            usuário), essa linha só reforça o peso total de forma curta. */}
        {colunaDoStatus(row) === "aguardando_coleta" && tagsVolume.length === 0 && resumoVolumes(row.item_volumes?.itens) && (
          <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--gw-text-secondary)]">
            <Boxes className="h-[12px] w-[12px]" /> {resumoVolumes(row.item_volumes?.itens)}
          </div>
        )}

        {/* "IMPRIMIR O.P." — só o item 1 do pedido, só na 1a coluna. Baixa
            o PDF e já move pra Aguardando Mercadoria (o grupo inteiro,
            se tiver). "Agrupar" fica ao lado, também só aqui. */}
        {colunaDoStatus(row) === "organizando_pedido" && (
          <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
            {primeiroDoPedido && (
              <button
                type="button"
                onClick={() => onImprimirOP(row)}
                disabled={imprimindoOP}
                className="flex-1 h-6 rounded-[5px] text-white text-[10px] font-bold"
                style={{ backgroundColor: "#0B7CAF" }}
              >
                {imprimindoOP ? "Gerando…" : "Imprimir O.P."}
              </button>
            )}
            {row.grupo_id ? (
              <button
                type="button"
                onClick={() => onDesagrupar(row)}
                className="h-6 px-2 rounded-[5px] text-white text-[10px] font-bold"
                style={{ backgroundColor: "#7C3AED" }}
              >
                Agrupado ✕
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAgrupar(row)}
                className="h-6 px-2 rounded-[5px] text-white text-[10px] font-bold"
                style={{ backgroundColor: "var(--gw-text-muted)" }}
              >
                Agrupar
              </button>
            )}
          </div>
        )}

        {colunaDoStatus(row) === "inserir_medidas" && (
          <button
            type="button"
            onClick={e => { e.stopPropagation(); onInserirMedidas(row); }}
            className="h-6 rounded-[5px] text-white text-[10px] font-bold"
            style={{ backgroundColor: "#0B8177" }}
          >
            Inserir medidas
          </button>
        )}

        {/* "Confirmar despacho" — só na Expedição, só até a tag DESPACHAR
            já existir (ação feita uma vez por item). */}
        {colunaDoStatus(row) === "aguardando_coleta" &&
          !(row.tags ?? []).some(t => t.toUpperCase().startsWith(TAG_DESPACHAR_PREFIXO)) && (
            <button
              type="button"
              onClick={e => { e.stopPropagation(); onDespachar(row); }}
              className="h-6 rounded-[5px] text-white text-[10px] font-bold"
              style={{ backgroundColor: "#0EA5E9" }}
            >
              Confirmar despacho
            </button>
          )}

        {/* Registrar compra — só na etapa "Aguardando mercadoria", só até
            existir uma das duas tags (registrado uma vez, some da tela). */}
        {row.status === "aguardando_mercadoria" &&
          !(row.tags ?? []).some(t => t.toUpperCase() === "COMPRADO XBZ" || t.toUpperCase() === "COMPRADO SP") && (
            <div className="flex items-center gap-1.5 pt-1" onClick={e => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => onComprado(row, "XBZ")}
                className="flex-1 h-6 rounded-[5px] text-white text-[10px] font-bold"
                style={{ backgroundColor: "#2563EB" }}
              >
                Comprado XBZ
              </button>
              <button
                type="button"
                onClick={() => onComprado(row, "SP")}
                className="flex-1 h-6 rounded-[5px] text-white text-[10px] font-bold"
                style={{ backgroundColor: "#7C3AED" }}
              >
                Comprado SP
              </button>
            </div>
          )}
      </div>
    </div>
  );
}



/* ── Página ──────────────────────────────────────────────────────────────── */

export default function PCP() {
  /* "Vendedor selecionado" é a única identidade individual que existe hoje
     — o sistema roda com um único login compartilhado (ver migration
     20260917130000). É essa identidade que carimba o histórico, não
     auth.uid(), que é sempre a mesma pessoa fisicamente logada. */
  const { vendedores, currentVendedor, clientes, transportadoras: transportadorasCadastro } = useSistema();
  const vendedorNome = (id: string | null) => vendedores.find(v => v.id === id)?.nome || null;
  const { email: emailUsuario, nome: nomeCadastro, vendedorId: vendedorDoUsuario, userId: meuUserId, papel: meuPapel } = useUserRole();
  const nomeUsuario = nomeCadastro || vendedorNome(vendedorDoUsuario);
  const queryClient = useQueryClient();

  const [rows, setRows] = useState<PcpRow[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<PcpStatus | null>(null);
  const [hoverPedido, setHoverPedido] = useState<string | null>(null);
  const [tagsFiltro, setTagsFiltro] = useState<string[]>([]);
  const [buscaPedido, setBuscaPedido] = useState("");
  /* "Pedidos no PCP": operador escolhe um ou mais pedidos e o quadro mostra
     só os cards deles. */
  const [pedidosFiltro, setPedidosFiltro] = useState<string[]>([]);
  /* Filtro "Produzir até" (data de despacho do pedido). "De" começa em
     hoje; o filtro só passa a valer quando o "Até" é preenchido. */
  const hojeIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const [produzirDe, setProduzirDe] = useState<string>(hojeIso);
  const [produzirAte, setProduzirAte] = useState<string>("");
  /* "Com fotos / Sem fotos" — preferência por usuário, local ao navegador
     (não é dado do pedido, é jeito de olhar o quadro). */
  const [comFotos, setComFotos] = useState<boolean>(() => {
    try { return localStorage.getItem("pcp_com_fotos") !== "0"; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem("pcp_com_fotos", comFotos ? "1" : "0"); } catch { /* noop */ }
  }, [comFotos]);
  /* "Agrupado / Desagrupado": agrupado = um card por pedido em cada coluna
     (expande para os produtos); desagrupado = um card por produto. */
  const [agrupado, setAgrupado] = useState<boolean>(() => {
    try { return localStorage.getItem("pcp_agrupado") !== "0"; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem("pcp_agrupado", agrupado ? "1" : "0"); } catch { /* noop */ }
  }, [agrupado]);
  const [expandidos, setExpandidos] = useState<Set<string>>(new Set());
  /* Ordenação por coluna — estado local (useState), não vai pro Supabase e
     não afeta outros usuários; volta ao padrão ("etapa") ao recarregar a
     página. O quadro não pagina no servidor hoje (carrega tudo de uma vez
     em `rows`), então a ordenação também é client-side. */
  const [ordemColuna, setOrdemColuna] = useState<Record<string, OrdemColuna>>({});
  /* "Olho" — modo foco numa coluna só, também local ao navegador de quem
     clicou. */
  const [colunaFoco, setColunaFoco] = useState<string | null>(null);
  const alternarExpandido = (chave: string) =>
    setExpandidos(prev => { const n = new Set(prev); if (n.has(chave)) n.delete(chave); else n.add(chave); return n; });
  const [comentarios, setComentarios] = useState<ComentarioRow[]>([]);
  const [novoComentario, setNovoComentario] = useState("");
  const [enviandoComentario, setEnviandoComentario] = useState(false);
  const [mencaoAberta, setMencaoAberta] = useState(false);
  const [historicoAberto, setHistoricoAberto] = useState(false);
  const boardRef = useRef<HTMLDivElement | null>(null);


  /* Shift+scroll e arrastar-para-rolar (botão do meio ou esquerdo em área vazia) */
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.shiftKey && e.deltaY !== 0) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    let panning = false;
    let startX = 0;
    let startScroll = 0;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      /* Botão esquerdo só rola quando o clique NÃO é em um card (o card tem drag-and-drop próprio) */
      const emCard = !!target?.closest("[draggable='true']");
      if (e.button !== 1 && !(e.button === 0 && !emCard)) return;
      if (e.button === 1) e.preventDefault();
      panning = true;
      startX = e.clientX;
      startScroll = el.scrollLeft;
      el.style.cursor = "grabbing";
    };
    const onMove = (e: MouseEvent) => {
      if (!panning) return;
      el.scrollLeft = startScroll - (e.clientX - startX);
    };
    const onUp = () => { panning = false; el.style.cursor = ""; };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("mousedown", onDown);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("mousedown", onDown);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [rows.length]);



  const [detalheId, setDetalheId] = useState<string | null>(null);
  const navigate = useNavigate();
  const [historico, setHistorico] = useState<HistoricoRow[]>([]);

  /* Popup obrigatório ao sair de "Organizando Anotações" pra "Aguardando
     Mercadoria": comprovante de pagamento anexado OU confirmação manual
     ("CONFIRMADO MARLON") — vale pro PEDIDO inteiro, não item por item. */
  const [pagamentoPedidoModal, setPagamentoPedidoModal] = useState<{ row: PcpRow; target: PcpStatus; grupo?: PcpRow[] } | null>(null);
  const [pagamentoPedidoSaving, setPagamentoPedidoSaving] = useState(false);
  const comprovanteInputRef = useRef<HTMLInputElement | null>(null);
  const [enviandoComprovante, setEnviandoComprovante] = useState(false);

  /* Popup obrigatório ao entrar em "Aguardando Teste": produção no galpão
     ou terceirizada (com nome, se terceirizada) — a resposta vira tag,
     não muda mais a coluna (galpão/terceirizada não são mais colunas
     separadas). */
  const [galpaoTerceirizadaModal, setGalpaoTerceirizadaModal] = useState<{ row: PcpRow; target: PcpStatus; grupo?: PcpRow[] } | null>(null);
  const [modalFornecedorId, setModalFornecedorId] = useState("");
  const [modalTerceirizadaLivre, setModalTerceirizadaLivre] = useState("");
  const [modalSaving, setModalSaving] = useState(false);

  // A lista de terceirizadas fica em cache por 5min (staleTime); quem acabou
  // de cadastrar uma em Configurações e volta pro PCP sem recarregar a
  // página via de outra forma continuaria vendo a lista velha neste popup.
  useEffect(() => {
    if (galpaoTerceirizadaModal) void refetchFornecedores();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [galpaoTerceirizadaModal]);

  /* Popup de Expedição — abre quando o item arrastado fecha o conjunto
     (todos os itens do pedido chegam na coluna "aguardando_coleta" de uma
     vez). Volumes ficam no PEDIDO (sistema_pedidos.volumes), não no item:
     é a caixa física que carrega o pedido inteiro, não uma peça sozinha.
     Só pede volumes + responsável -- pagamento e transportadora saíram
     daqui (pagamento agora é tag automática; transportadora é perguntada
     só no "Confirmar despacho", junto da nota fiscal/etiqueta). */
  const [expedicaoModal, setExpedicaoModal] = useState<{ row: PcpRow; target: PcpStatus; grupo?: PcpRow[] } | null>(null);
  const [expedicaoVolumes, setExpedicaoVolumes] = useState<
    { comprimento: string; altura: string; largura: string; peso: string }[]
  >([{ comprimento: "", altura: "", largura: "", peso: "" }]);
  const [expedicaoResponsavel, setExpedicaoResponsavel] = useState("");
  const [expedicaoSaving, setExpedicaoSaving] = useState(false);

  /* "Confirmar despacho" — ação separada dentro de Expedição: nota fiscal +
     etiqueta anexadas + transportadora informada. Ao confirmar, TODAS as
     tags do item saem e só fica "DESPACHAR + transportadora". */
  const [despachoModal, setDespachoModal] = useState<{ row: PcpRow } | null>(null);
  const [despachoTransportadora, setDespachoTransportadora] = useState("");
  const [despachoTransportadoraLivre, setDespachoTransportadoraLivre] = useState("");
  const [despachoNotaFiscalUrl, setDespachoNotaFiscalUrl] = useState<string | null>(null);
  const [despachoEtiquetaUrl, setDespachoEtiquetaUrl] = useState<string | null>(null);
  const [despachoSaving, setDespachoSaving] = useState(false);
  const [pagoIntegralSaving, setPagoIntegralSaving] = useState(false);
  const [enviandoDespachoArquivo, setEnviandoDespachoArquivo] = useState<"nota_fiscal" | "etiqueta" | null>(null);
  const despachoNotaFiscalInputRef = useRef<HTMLInputElement | null>(null);
  const despachoEtiquetaInputRef = useRef<HTMLInputElement | null>(null);

  /* Anexos do PCP (teste físico + produção concluída) */
  const testeInputRef = useRef<HTMLInputElement | null>(null);
  const producaoAnexoInputRef = useRef<HTMLInputElement | null>(null);
  const testeAlvoRef = useRef<PcpRow | null>(null);
  const producaoAnexoAlvoRef = useRef<PcpRow | null>(null);
  const [enviandoTeste, setEnviandoTeste] = useState(false);
  const [enviandoProducaoAnexo, setEnviandoProducaoAnexo] = useState(false);
  const [recusaModal, setRecusaModal] = useState<PcpRow | null>(null);
  const [recusaMotivo, setRecusaMotivo] = useState("");
  const [recusaSaving, setRecusaSaving] = useState(false);

  /* Anexos genéricos (seção "Anexos") — categoria escolhida antes do
     arquivo, guardada em ref pro handler do <input type=file> saber
     onde categorizar quando o navegador dispara o onChange. */
  const anexoGenericoInputRef = useRef<HTMLInputElement | null>(null);
  const anexoGenericoAlvoRef = useRef<{ row: PcpRow; categoria: AnexoCategoria } | null>(null);
  const [enviandoAnexoGenerico, setEnviandoAnexoGenerico] = useState(false);

  /* Dados cacheados (60s): voltar ao PCP mostra o quadro na hora e revalida em 2º plano */
  const pcpQuery = useQuery<PcpRow[]>({
    queryKey: ["sistema", "pcp", "rows"],
    staleTime: 60 * 1000,
    /* Rede de segurança caso o realtime caia. Espaçada de propósito: cada
       releitura é a vw_pcp inteira, e com várias abas abertas um intervalo
       curto pesava no banco (sessões caindo nos picos). */
    refetchInterval: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      /* Sem filtro, o board carrega TODO item de produção que já existiu,
         pra sempre — inclusive o que já foi "Coletado e enviado" há meses.
         Hoje são só 88 linhas (não dói), mas é a única query do sistema
         sem paginação nem corte, e cresce sem limite. Corta o que já saiu
         há mais de 14 dias: continua tudo visível enquanto for recente
         (times ainda quer ver o que "acabou de sair"), sem acumular pra
         sempre. Itens em qualquer OUTRA coluna sempre aparecem — só quem
         já terminou o fluxo é que expira do board. */
      const cortaEnviadoAntes = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
      const restrito = vendedorRestritoDe(await obterPerfil(queryClient));
      let q = supabase
        .from("vw_pcp" as any)
        .select("*")
        .or(`coluna_pcp.neq.enviado,etapa_desde.gte.${cortaEnviadoAntes}`);
      if (restrito) q = q.in("pedido_vendedor_id", restrito);
      const { data, error } = await q.order("data_entrega_item", { ascending: true, nullsFirst: false });
      if (error) {
        console.error("[PCP] carregar itens falhou:", error);
        toast.error(`Não foi possível carregar o PCP. ${error.message || ""}`);
        throw error;
      }
      const linhas = (data as any as PcpRow[]) ?? [];
      /* A view traz também "Organizando Pedido" (etapa do comercial); a
         produção só o vê enquanto a coluna temporária estiver ligada. */
      return MOSTRAR_COLUNA_ANOTACOES ? linhas : linhas.filter(r => r.coluna_pcp !== "organizando_comercial");
    },
  });

  /* Nome de quem fez cada mudança no histórico quando não há vendedor_id
     (gravado pelo gatilho automático do banco, que só sabe o usuario_id de
     quem estava logado -- edição de quantidade/preço do item e a transição
     inicial do pedido nunca passam pelo RPC que preenche vendedor_id). */
  const { data: nomesUsuarios = [] } = useQuery<{ user_id: string; nome: string }[]>({
    queryKey: ["sistema", "pcp", "nomes-usuarios"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("sistema_nomes_usuarios");
      if (error) { console.error("[PCP] carregar nomes de usuários falhou:", error); return []; }
      return (data ?? []) as { user_id: string; nome: string }[];
    },
  });
  const nomePorUsuarioId = (id: string | null) => nomesUsuarios.find(u => u.user_id === id)?.nome || null;

  const { data: fornecedores = [], refetch: refetchFornecedores } = useQuery<Fornecedor[]>({
    queryKey: ["sistema", "pcp", "fornecedores"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sistema_fornecedores")
        .select("id, nome, tipo, telefone")
        .eq("ativo", true)
        .order("nome");
      if (error) {
        console.error("[PCP] carregar fornecedores falhou:", error);
        return [];
      }
      return (data ?? []) as Fornecedor[];
    },
  });

  /* Catálogo mestre de etiquetas (sistema_etiquetas) — se a migration
     ainda não rodou no banco, a tabela não existe: cai no catch e o
     combobox simplesmente nasce vazio (comportamento normal de "sem
     etiquetas ainda"), sem quebrar o resto da página. */
  const { data: etiquetasMestre = [] } = useQuery<{ nome: string }[]>({
    queryKey: ["sistema", "pcp", "etiquetas-mestre"],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("sistema_etiquetas")
        .select("nome")
        .eq("ativo", true)
        .order("nome");
      if (error) return [];
      return (data ?? []) as { nome: string }[];
    },
  });

  useEffect(() => {
    if (pcpQuery.data) setRows(pcpQuery.data);
  }, [pcpQuery.data]);

  const loadItems = async () => {
    const res = await pcpQuery.refetch();
    if (res.data) setRows(res.data);
  };

  // Loading só quando não há nada em cache para mostrar
  const loading = pcpQuery.isLoading && rows.length === 0;

  /* ── Realtime ──────────────────────────────────────────────────────────
     Sem isto, mudar a etapa de um item numa aba só aparecia para outras
     abas/pessoas depois de um refresh manual (staleTime de 60s do React
     Query). Agora: mudança no banco -> todo mundo vê na hora, sem recarregar
     a página -- inclusive o próprio timer da nova etapa já nasce zerado.

     `sistema_producao_itens` é a tabela CRUA, não a view `vw_pcp`: o
     payload não traz produto_nome/mockup_url/cliente (esses só existem na
     view, calculados a partir do jsonb do pedido). Por isso o merge só
     atualiza os campos que existem em ambas — o resto da linha (foto, nome
     do produto, cliente) não muda quando o status muda, então não precisa
     vir de novo. */
  const detalheIdRef = useRef<string | null>(null);
  useEffect(() => { detalheIdRef.current = detalheId; }, [detalheId]);

  useEffect(() => {
    // O merge abaixo é instantâneo mas parcial (a tabela crua não tem os
    // campos calculados da view); a releitura debounced traz o resto.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const recarregar = () => {
      clearTimeout(timer);
      // Agrupa rajadas (mover um pedido inteiro gera um evento por item).
      timer = setTimeout(() => { void loadItems(); }, 1500);
    };
    const canal: RealtimeChannel = supabase
      .channel("pcp-ao-vivo")
      .on("postgres_changes", { event: "*", schema: "public", table: "sistema_pedidos" }, recarregar)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sistema_producao_itens" },
        (payload) => {
          recarregar();
          if (payload.eventType === "DELETE") {
            const idRemovido = (payload.old as { id?: string })?.id;
            if (idRemovido) setRows(prev => prev.filter(r => r.producao_id !== idRemovido));
            return;
          }
          const novo = payload.new as Record<string, unknown>;
          const id = novo.id as string;
          setRows(prev => {
            const existe = prev.some(r => r.producao_id === id);
            if (!existe) return prev;
            const statusNovo = String(novo.status ?? "");
            const info = statusInfo(statusNovo);
            return prev.map(r => (r.producao_id !== id ? r : {
              ...r,
              status: statusNovo,
              status_nome: info.nome,
              status_cor: info.cor,
              coluna_pcp: info.colunaPcp,
              local_producao: (novo.local_producao as PcpRow["local_producao"]) ?? r.local_producao,
              tags: (novo.tags as string[] | null) ?? r.tags,
              medidas_ok: (novo.medidas_ok as boolean | null) ?? r.medidas_ok,
              pagamento_ok: (novo.pagamento_ok as boolean | null) ?? r.pagamento_ok,
              etiqueta_ok: (novo.etiqueta_ok as boolean | null) ?? r.etiqueta_ok,
              terceirizada_id: (novo.terceirizada_id as string | null) ?? r.terceirizada_id,
              terceirizada_nome_livre: (novo.terceirizada_nome_livre as string | null) ?? r.terceirizada_nome_livre,
              qtd_enviada: (novo.qtd_enviada as number | null) ?? r.qtd_enviada,
              previsao_retorno: (novo.previsao_retorno as string | null) ?? r.previsao_retorno,
              teste_anexo_url: (novo.teste_anexo_url as string | null) ?? r.teste_anexo_url,
              teste_enviado_em: (novo.teste_enviado_em as string | null) ?? r.teste_enviado_em,
              producao_anexo_url: (novo.producao_anexo_url as string | null) ?? r.producao_anexo_url,
              producao_anexo_tipo: (novo.producao_anexo_tipo as PcpRow["producao_anexo_tipo"]) ?? r.producao_anexo_tipo,
              etapa_desde: statusNovo === r.status ? r.etapa_desde : new Date().toISOString(),
              horas_na_etapa: statusNovo === r.status ? r.horas_na_etapa : 0,
            }));
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "sistema_producao_historico" },
        (payload) => {
          const linha = payload.new as HistoricoRow;
          if (linha.producao_item_id !== detalheIdRef.current) return;
          // A própria tela já pode ter inserido essa linha (registrarNotaHistorico).
          setHistorico(prev => (prev.some(h => h.id === linha.id) ? prev : [linha, ...prev]));
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sistema_producao_comentarios" },
        (payload) => {
          queryClient.invalidateQueries({ queryKey: ["sistema", "pcp", "chat-resumo"] });
          queryClient.invalidateQueries({ queryKey: ["sistema", "pcp", "mencoes-pendentes"] });
          const itemId = (payload.new as { producao_item_id?: string } | null)?.producao_item_id
            ?? (payload.old as { producao_item_id?: string } | null)?.producao_item_id;
          if (itemId && itemId === detalheIdRef.current) void carregarComentarios(itemId);
        },
      )
      .subscribe();
    return () => { clearTimeout(timer); void supabase.removeChannel(canal); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Filtro do board = catálogo mestre + qualquer etiqueta que ainda não
     tenha sido migrada pra lá (ex.: banco sem a migration aplicada
     ainda) — nunca menos completo que a versão só-dos-cards-carregados
     que existia antes. */
  const todasTags = useMemo(() => {
    const set = new Set<string>();
    for (const e of etiquetasMestre) set.add(e.nome);
    for (const t of [...TAGS_PENDENCIA_TESTE, TAG_COLETAR_TERCEIRIZADA]) set.add(t);
    for (const r of rows) for (const t of r.tags ?? []) set.add(t);
    return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [rows, etiquetasMestre]);

  const rowsFiltradas = useMemo(() => {
    let out = rows;
    if (tagsFiltro.length > 0) out = out.filter(r => tagsFiltro.every(t => (r.tags ?? []).includes(t)));
    if (pedidosFiltro.length > 0) out = out.filter(r => pedidosFiltro.includes(r.pedido_id));
    const termo = buscaPedido.trim();
    if (termo) {
      const t = termo.toLocaleLowerCase("pt-BR");
      out = out.filter(r =>
        String(r.pedido_numero ?? "").includes(termo) || (r.cliente ?? "").toLocaleLowerCase("pt-BR").includes(t),
      );
    }
    if (produzirAte) {
      const de = produzirDe || "0000-01-01";
      out = out.filter(r => {
        const d = r.pedido_data_despacho?.slice(0, 10);
        return !!d && d >= de && d <= produzirAte;
      });
    }
    return out;
  }, [rows, tagsFiltro, pedidosFiltro, buscaPedido, produzirDe, produzirAte]);

  /* Pedidos que estão em qualquer coluna, menos Coletado e Enviado. */
  const pedidosNoPcp = useMemo(() => {
    const map = new Map<string, { id: string; numero: string; cliente: string; itens: number; colunas: Set<string>; produzirAte: string | null }>();
    for (const r of rows) {
      const col = colunaDoStatus(r);
      if (col === "enviado") continue;
      const p = map.get(r.pedido_id) ?? { id: r.pedido_id, numero: String(r.pedido_numero ?? ""), cliente: r.cliente ?? "—", itens: 0, colunas: new Set<string>(), produzirAte: null };
      p.itens += 1;
      p.colunas.add(STATUS_MAP[col]?.label ?? col);
      const d = r.pedido_data_despacho?.slice(0, 10) ?? null;
      if (d && (!p.produzirAte || d < p.produzirAte)) p.produzirAte = d;
      map.set(r.pedido_id, p);
    }
    /* Ordem de prioridade: "Produzir até" mais próximo primeiro; sem data
       vai pro fim. Empate (mesma data) → nº do pedido mais antigo primeiro. */
    return [...map.values()].sort((a, b) => {
      if (a.produzirAte !== b.produzirAte) {
        if (!a.produzirAte) return 1;
        if (!b.produzirAte) return -1;
        return a.produzirAte < b.produzirAte ? -1 : 1;
      }
      return a.numero.localeCompare(b.numero, "pt-BR", { numeric: true });
    });
  }, [rows]);

  const byStatus = useMemo(() => {
    const map: Record<string, PcpRow[]> = {};
    for (const col of STATUS_COLS) map[col.value] = [];
    /* Agrupa por COLUNA, não por status: status e coluna são vocabulários
       diferentes desde o catálogo editável. "conferir_pagamentos" é status e
       cai na coluna "produzido" — agrupar por status faria o card
       sumir do quadro. */
    for (const row of rowsFiltradas) (map[colunaDoStatus(row)] ??= []).push(row);
    /* "é importante que os produtos do mesmo pedido, se estiverem na
       mesma coluna, sempre fiquem juntos" — agrupa por pedido_id; a
       ORDEM DOS GRUPOS segue o modo escolhido no header da coluna
       (padrão: mais tempo na etapa). Dentro do mesmo pedido, sempre
       Item 1, 2, 3… na ordem em que os produtos foram lançados —
       isso não muda com a ordenação. */
    for (const col of Object.keys(map)) {
      const modo = ordemColuna[col] ?? "etapa";
      const grupos = new Map<string, PcpRow[]>();
      const primeiraAparicao = new Map<string, number>();
      map[col].forEach((r, i) => {
        if (!grupos.has(r.pedido_id)) { grupos.set(r.pedido_id, []); primeiraAparicao.set(r.pedido_id, i); }
        grupos.get(r.pedido_id)!.push(r);
      });
      const ordemPedidos = [...grupos.keys()].sort((idA, idB) => {
        const ca = chaveOrdenacao(modo, grupos.get(idA)!);
        const cb = chaveOrdenacao(modo, grupos.get(idB)!);
        if (ca !== cb) return ca - cb;
        // Empate (ou ambos sem data): mantém a ordem de chegada original.
        return primeiraAparicao.get(idA)! - primeiraAparicao.get(idB)!;
      });
      map[col] = ordemPedidos.flatMap(pid =>
        [...grupos.get(pid)!].sort((a, b) => (a.item_posicao ?? 0) - (b.item_posicao ?? 0)));
    }
    return map;
  }, [rowsFiltradas, ordemColuna]);


  /* Índice do item dentro do pedido (Item n/total) */
  const indices = useMemo(() => {
    /* Posição real do item no pedido (item_posicao, vinda da view). Sem ela
       — banco ainda sem a migration — cai na ordem antiga, por UUID. */
    const grupos: Record<string, string[]> = {};
    for (const r of [...rows].sort((a, b) => a.producao_id.localeCompare(b.producao_id))) {
      (grupos[r.pedido_id] ??= []).push(r.producao_id);
    }
    const map: Record<string, { i: number; total: number }> = {};
    for (const r of rows) {
      const lista = grupos[r.pedido_id] || [];
      map[r.producao_id] = {
        i: r.item_posicao ?? lista.indexOf(r.producao_id) + 1,
        total: r.total_itens_pedido ?? lista.length,
      };
    }
    return map;
  }, [rows]);

  const terceirizadas = useMemo(
    () => fornecedores.filter(f => f.tipo === "terceirizada" || f.tipo === "ambos"),
    [fornecedores]
  );

  const detalhe = useMemo(
    () => rows.find(r => r.producao_id === detalheId) ?? null,
    [rows, detalheId]
  );

  useEffect(() => {
    if (!detalheId) { setHistorico([]); return; }
    (async () => {
      const { data } = await supabase
        .from("sistema_producao_historico")
        .select("id, producao_item_id, status_anterior, status_novo, usuario_id, vendedor_id, observacao, created_at")
        .eq("producao_item_id", detalheId)
        .order("created_at", { ascending: false });
      setHistorico((data as any as HistoricoRow[]) ?? []);
    })();
  }, [detalheId]);

  /* Anexos genéricos do item — se a migration ainda não rodou, a query
     falha e a lista fica vazia (mesma degradação graciosa das etiquetas). */
  const [anexos, setAnexos] = useState<AnexoRow[]>([]);
  const carregarAnexos = async (producaoId: string) => {
    const { data, error } = await (supabase as any)
      .from("sistema_producao_anexos")
      .select("id, producao_item_id, categoria, tipo, url, nome_arquivo, vendedor_id, created_at")
      .eq("producao_item_id", producaoId)
      .order("created_at", { ascending: false });
    if (error) { setAnexos([]); return; }
    setAnexos((data as AnexoRow[]) ?? []);
  };
  useEffect(() => {
    if (!detalheId) { setAnexos([]); return; }
    carregarAnexos(detalheId);
  }, [detalheId]);

  /* ── O.P. terceirizada: link público temporário com mockup + medida da
     logo + arte para baixar (página /op-terceirizada/:token). ─────────── */
  const [opLink, setOpLink] = useState<{ id: string; expira_em: string; dimensao_tipo: string; dimensao_cm: number } | null>(null);
  const [opDimTipo, setOpDimTipo] = useState<"largura" | "altura">("largura");
  const [opDimCm, setOpDimCm] = useState("");
  const [opGerando, setOpGerando] = useState(false);

  useEffect(() => {
    setOpLink(null);
    setOpDimCm("");
    if (!detalheId) return;
    (async () => {
      const { data } = await (supabase as any)
        .from("sistema_op_terceirizada_links")
        .select("id, expira_em, dimensao_tipo, dimensao_cm")
        .eq("producao_item_id", detalheId)
        .order("criado_em", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data && new Date(data.expira_em) > new Date()) setOpLink(data);
    })();
  }, [detalheId]);

  const urlOpTerceirizada = (id: string) => `${window.location.origin}/op-terceirizada/${id}`;

  /* Mesma regra da página pública: logo anexada no PCP (a mais recente)
     vence a arte que veio do pedido. `anexos` já vem do mais novo pro mais
     velho. */
  const logoDoItem = (row: PcpRow) =>
    anexos.find(a => a.categoria === "logo" && a.producao_item_id === row.producao_id)?.url
      ?? row.arte_anexo_url ?? null;

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [enviandoLogo, setEnviandoLogo] = useState(false);
  const handleTrocarLogo = async (e: React.ChangeEvent<HTMLInputElement>, row: PcpRow) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setEnviandoLogo(true);
    try {
      const { url } = await uploadArquivoPedido(file, row.pedido_id);
      const tipo: AnexoRow["tipo"] = /\.(jpe?g|png|webp|gif|heic|svg)$/i.test(file.name) ? "foto"
        : /\.pdf$/i.test(file.name) ? "pdf" : "outro";
      const ok = await registrarAnexoGenerico(row, "logo", tipo, url, file.name);
      if (!ok) throw new Error("não foi possível registrar o anexo");
      await registrarNotaHistorico(row, `Logo substituída: ${file.name}`);
      toast.success(opLink ? "Logo trocada. O link já enviado passa a mostrar a nova." : "Logo anexada.");
    } catch (err) {
      toast.error(err instanceof MockupUploadError ? err.message : "Não foi possível enviar a logo.");
    } finally {
      setEnviandoLogo(false);
    }
  };

  const gerarOpTerceirizada = async (row: PcpRow) => {
    const cm = Number(opDimCm.replace(",", "."));
    if (!cm || cm <= 0) { toast.error("Informe a medida da logo em cm."); return; }
    setOpGerando(true);
    try {
      // Personalização e observação moram no item do pedido (jsonb), não na view.
      const { data: prod } = await supabase
        .from("sistema_producao_itens" as any).select("item_id").eq("id", row.producao_id).single();
      const { data: ped } = await supabase
        .from("sistema_pedidos").select("itens").eq("id", row.pedido_id).single();
      const item = (((ped as any)?.itens ?? []) as PedidoItem[]).find(i => i.id === (prod as any)?.item_id);

      const conteudo = {
        pedido_numero: row.pedido_numero,
        produto_nome: row.produto_nome,
        quantidade: row.quantidade,
        mockup_url: row.mockup_url || row.imagem_catalogo_url,
        arte_url: logoDoItem(row),
        personalizacao: item ? resumoPersonalizacao(item) : "",
        observacao: item?.observacao ?? row.item_observacao ?? "",
        terceirizada_nome: row.terceirizada_nome || row.terceirizada_nome_livre || "",
      };
      const { data, error } = await (supabase as any)
        .from("sistema_op_terceirizada_links")
        .insert({ producao_item_id: row.producao_id, dimensao_tipo: opDimTipo, dimensao_cm: cm, conteudo })
        .select("id, expira_em, dimensao_tipo, dimensao_cm")
        .single();
      if (error) throw error;
      setOpLink(data);
      await registrarNotaHistorico(row, `O.P. terceirizada gerada (logo com ${cm} cm de ${opDimTipo})`);
      try { await navigator.clipboard.writeText(urlOpTerceirizada(data.id)); toast.success("Link gerado e copiado."); }
      catch { toast.success("Link gerado."); }
    } catch (err: any) {
      toast.error(`Não foi possível gerar o link. ${err?.message ?? ""}`);
    } finally {
      setOpGerando(false);
    }
  };

  /** Só busca e atualiza a lista -- usado depois de mandar mensagem, onde
   *  marcar como lido de novo seria trabalho à toa (a própria mensagem já
   *  nasce lida por mim). */
  const buscarComentarios = async (producaoId: string) => {
    const { data } = await supabase
      .from("sistema_producao_comentarios" as any)
      .select("*")
      .eq("producao_item_id", producaoId)
      .order("created_at", { ascending: true });
    setComentarios((data as any as ComentarioRow[]) ?? []);
  };

  /** Busca + marca como lido -- só precisa rodar quando o chat ABRE, não
   *  a cada mensagem enviada (era o que deixava o envio lento). */
  const carregarComentarios = async (producaoId: string) => {
    await buscarComentarios(producaoId);
    if (!meuUserId) return;
    setComentarios(atual => {
      const naoLidas = atual.filter(c => !(c.lido_por ?? []).includes(meuUserId));
      if (naoLidas.length > 0) {
        void Promise.all(naoLidas.map(c =>
          supabase.from("sistema_producao_comentarios" as any)
            .update({ lido_por: [...(c.lido_por ?? []), meuUserId] })
            .eq("id", c.id),
        )).then(() => {
          queryClient.invalidateQueries({ queryKey: ["sistema", "pcp", "chat-resumo"] });
          queryClient.invalidateQueries({ queryKey: ["sistema", "pcp", "mencoes-pendentes"] });
        });
      }
      return atual;
    });
  };

  useEffect(() => {
    setNovoComentario("");
    setMencaoAberta(false);
    setHistoricoAberto(false);
    if (!detalheId) { setComentarios([]); return; }
    carregarComentarios(detalheId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detalheId]);

  /** Resolve "@Nome Sobrenome" do texto pra lista de user_id -- confere
   *  contra os nomes conhecidos (mesma lista do autocomplete). */
  const resolverMencoes = (texto: string): string[] => {
    const ids = new Set<string>();
    for (const u of nomesUsuarios) {
      if (!u.nome) continue;
      if (new RegExp(`@${u.nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(texto)) ids.add(u.user_id);
    }
    return [...ids];
  };

  const enviarComentario = async () => {
    if (!detalhe) return;
    const texto = novoComentario.trim();
    if (!texto) return;
    setEnviandoComentario(true);
    // Usa a identidade já carregada (useUserRole) em vez de
    // supabase.auth.getUser() -- esse faz uma chamada de rede extra toda
    // vez, é o que deixava "aperta Enter e demora" pra mandar.
    const mencionados = resolverMencoes(texto);
    const { error } = await supabase.from("sistema_producao_comentarios" as any).insert({
      producao_item_id: detalhe.producao_id,
      pedido_id: detalhe.pedido_id,
      mensagem: texto,
      autor_id: meuUserId,
      autor_email: emailUsuario ?? null,
      mencionados,
      lido_por: meuUserId ? [meuUserId] : [],
    });
    setEnviandoComentario(false);
    if (error) {
      console.error("[PCP] comentário falhou:", error);
      toast.error(`Não foi possível enviar. ${error.message || ""}`);
      return;
    }
    setNovoComentario("");
    setMencaoAberta(false);
    await buscarComentarios(detalhe.producao_id);
  };

  /** Lista de pessoas pro @autocomplete, filtrada pelo que já foi digitado
   *  depois do "@". */
  const opcoesMencao = useMemo(() => {
    const m = novoComentario.match(CHAT_MENTION_REGEX);
    if (!m) return [];
    const termo = m[1].toLowerCase();
    return nomesUsuarios.filter(u => semAcento(u.nome).includes(semAcento(termo))).slice(0, 6);
  }, [novoComentario, nomesUsuarios]);

  /** Histórico + chat mesclados numa linha do tempo só, mais recente primeiro. */
  type EventoAtividade =
    | { tipo: "status"; created_at: string; h: HistoricoRow }
    | { tipo: "chat"; created_at: string; c: ComentarioRow };
  const atividade = useMemo<EventoAtividade[]>(() => {
    const itens: EventoAtividade[] = [
      ...historico.map(h => ({ tipo: "status" as const, created_at: h.created_at, h })),
      ...comentarios.map(c => ({ tipo: "chat" as const, created_at: c.created_at, c })),
    ];
    return itens.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [historico, comentarios]);

  const inserirMencao = (nome: string) => {
    setNovoComentario(prev => prev.replace(CHAT_MENTION_REGEX, `@${nome} `));
    setMencaoAberta(false);
  };

  /* Notificação de chat no card do quadro -- não-lidas + @menção, por
     item. Debounced junto com o resto via o canal realtime do PCP
     (recarregar() já dispara loadItems, aqui só precisa dele mesmo). */
  const { data: chatResumo = [] } = useQuery<{ producao_item_id: string; nao_lidas: number; mencionado: boolean }[]>({
    queryKey: ["sistema", "pcp", "chat-resumo"],
    staleTime: 20 * 1000,
    refetchInterval: 30 * 1000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("sistema_chat_resumo");
      if (error) { console.error("[PCP] resumo do chat falhou:", error); return []; }
      return (data ?? []) as { producao_item_id: string; nao_lidas: number; mencionado: boolean }[];
    },
  });
  const chatResumoPorItem = useMemo(
    () => new Map(chatResumo.map(r => [r.producao_item_id, r])),
    [chatResumo],
  );
  /** Igual chatResumo, mas só os itens onde EU fui @mencionado -- contador
   *  distinto de "tem mensagem não lida" (mensagem ≠ menção). */
  const mencoesParaMim = useMemo(() => chatResumo.filter(r => r.mencionado), [chatResumo]);

  /* Tudo que está em "Teste Enviado" agora, sem filtro de tempo -- vendedor
     e produção precisam ver na hora que algo entra ali, não só depois de
     dias parado esperando o cliente. */
  const testeEnviadoPendentes = useMemo(
    () => rows.filter(r => colunaDoStatus(r) === "teste_enviado"),
    [rows],
  );

  /* Contato (nome + telefone) do pedido em TODOS os cards -- o vendedor copia
     o número e chama o cliente no CRM. Busca em sistema_pedidos só os pedidos
     que ainda não estão no cache (sem pesar a vw_pcp). */
  const [contatosPedido, setContatosPedido] = useState<Map<string, { nome: string | null; telefone: string | null }>>(new Map());
  const buscandoContatos = useRef<Set<string>>(new Set());
  useEffect(() => {
    const faltam = [...new Set(rows.map(r => r.pedido_id))]
      .filter(id => id && !contatosPedido.has(id) && !buscandoContatos.current.has(id));
    if (faltam.length === 0) return;
    faltam.forEach(id => buscandoContatos.current.add(id));
    void (async () => {
      const novos = new Map<string, { nome: string | null; telefone: string | null }>();
      for (let k = 0; k < faltam.length; k += 100) {
        const lote = faltam.slice(k, k + 100);
        const { data, error } = await supabase
          .from("sistema_pedidos")
          .select("id, contato_nome, contato_telefone")
          .in("id", lote);
        if (error) { console.error("[PCP] carregar contatos falhou:", error); lote.forEach(id => buscandoContatos.current.delete(id)); continue; }
        for (const p of (data ?? []) as any[]) novos.set(p.id, { nome: p.contato_nome ?? null, telefone: p.contato_telefone ?? null });
        // pedido sem linha (excluído) não fica tentando de novo
        lote.forEach(id => { if (!novos.has(id)) novos.set(id, { nome: null, telefone: null }); });
      }
      if (novos.size) setContatosPedido(prev => new Map([...prev, ...novos]));
    })();
  }, [rows, contatosPedido]);

  /* "@Fulano" no card -- pública (qualquer um com acesso ao item vê),
     diferente de chatResumo (que é "o que EU não li"): some quando o
     PRÓPRIO Fulano abre o chat, não quando eu abro. */
  const { data: mencoesPendentes = [] } = useQuery<{ producao_item_id: string; mencionado_nome: string }[]>({
    queryKey: ["sistema", "pcp", "mencoes-pendentes"],
    staleTime: 20 * 1000,
    refetchInterval: 30 * 1000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("sistema_mencoes_pendentes");
      if (error) { console.error("[PCP] menções pendentes falhou:", error); return []; }
      return (data ?? []) as { producao_item_id: string; mencionado_nome: string }[];
    },
  });
  const mencoesPorItem = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const r of mencoesPendentes) (m.get(r.producao_item_id) ?? m.set(r.producao_item_id, []).get(r.producao_item_id)!).push(r.mencionado_nome);
    return m;
  }, [mencoesPendentes]);

  /* Etiquetas do item */
  const salvarTags = async (row: PcpRow, tags: string[]) => {
    setRows(prev => prev.map(r => (r.producao_id === row.producao_id ? { ...r, tags } : r)));
    const { error } = await supabase
      .from("sistema_producao_itens" as any)
      .update({ tags })
      .eq("id", row.producao_id);
    if (error) {
      console.error("[PCP] salvar etiquetas falhou:", error);
      toast.error(`Não foi possível salvar as etiquetas. ${error.message || ""}`);
      await loadItems();
    }
  };
  /* Cards que já estavam na Expedição antes da etiqueta por forma de
     pagamento (ou cujo pagamento mudou no pedido): acerta a etiqueta uma vez
     por sessão -- troca CONFERIR PAGAMENTO por PAGO 100% CARTÃO / PIX ou
     COBRAR 50% FALTA conforme o pedido. */
  const pagamentoAcertado = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const r of rows) {
      if (colunaDoStatus(r) !== "aguardando_coleta" || pagamentoAcertado.current.has(r.producao_id)) continue;
      pagamentoAcertado.current.add(r.producao_id);
      const atuais = r.tags ?? [];
      const esperada = tagPagamentoExpedicao(r.pagamento_nome, r.pedido_pago_integral);
      const pagamentoAtual = atuais.filter(ehTagPagamento);
      if (pagamentoAtual.length === 1 && pagamentoAtual[0] === esperada) continue;
      void salvarTags(r, [...atuais.filter(t => !ehTagPagamento(t)), esperada]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);


  /* Resolve contra o catálogo mestre (sistema_etiquetas) antes de criar
     etiqueta nova — é isso que impede "Comprado XBZ" e "comprado xbz"
     virarem duas etiquetas diferentes. Se já existe (mesmo nome, sem
     diferenciar maiúsc/minúsc), reusa a grafia canônica do catálogo; só
     cria uma linha nova se realmente não existir ainda. */
  const resolverOuCriarEtiquetaMestre = async (texto: string): Promise<string> => {
    const existente = etiquetasMestre.find(e => e.nome.toLowerCase() === texto.toLowerCase());
    if (existente) return existente.nome;
    const { data, error } = await (supabase as any)
      .from("sistema_etiquetas")
      .insert({ nome: texto })
      .select("nome")
      .single();
    if (!error && data) {
      queryClient.invalidateQueries({ queryKey: ["sistema", "pcp", "etiquetas-mestre"] });
      return (data as { nome: string }).nome;
    }
    // Conflito (outra aba criou ao mesmo tempo) ou tabela ainda não migrada
    // no banco — segue com o texto digitado, sem travar a ação do usuário.
    return texto;
  };

  const adicionarTag = async (row: PcpRow, valor: string) => {
    const bruto = valor.trim();
    if (!bruto) return;
    const t = await resolverOuCriarEtiquetaMestre(bruto);
    const atuais = row.tags ?? [];
    if (atuais.some(x => x.toLowerCase() === t.toLowerCase())) return;
    await salvarTags(row, [...atuais, t]);
  };

  const removerTag = async (row: PcpRow, valor: string) => {
    await salvarTags(row, (row.tags ?? []).filter(t => t !== valor));
  };

  /* "poder registrar a compra: comprado xbz / comprado china... cria
     automaticamente uma tag sobre a imagem" — ação de um clique, sem popup:
     é só marcar que a compra já foi feita e qual fornecedor. */
  const registrarCompra = async (row: PcpRow, origem: "XBZ" | "SP") => {
    await adicionarTag(row, origem === "XBZ" ? "COMPRADO XBZ" : "COMPRADO SP");
    await applyUpdate(row.producao_id, { compra_confirmada_em: new Date().toISOString() });
    await registrarNotaHistorico(row, `Compra registrada: ${origem === "XBZ" ? "Comprado XBZ" : "Comprado SP"}`);
  };

  /* ── "IMPRIMIR O.P." — só no item 1 do pedido, na 1a coluna. Baixa o
     PDF da ordem de produção e já move (o item e o grupo dele, se
     tiver) pra Aguardando Mercadoria, sem precisar arrastar. ────────── */
  const [imprimindoOP, setImprimindoOP] = useState<string | null>(null);
  const imprimirOP = async (row: PcpRow) => {
    setImprimindoOP(row.producao_id);
    try {
      const { data: p, error } = await supabase.from("sistema_pedidos").select("*").eq("id", row.pedido_id).maybeSingle();
      if (error || !p) throw error ?? new Error("Pedido não encontrado");
      const pedidoMapeado: Pedido = {
        id: p.id, numero: p.numero, orcamentoId: p.orcamento_id ?? "", clienteId: p.cliente_id ?? "",
        clienteSnapshot: (p.cliente_snapshot as never) ?? undefined,
        contatoNome: p.contato_nome ?? undefined, contatoTelefone: p.contato_telefone ?? undefined,
        contatoEmail: p.contato_email ?? undefined, vendedorId: p.vendedor_id ?? undefined,
        itens: (p.itens as unknown as PedidoItem[]) ?? [], subtotal: Number(p.subtotal) || 0,
        freteTipo: (p.frete_tipo as "CIF" | "FOB" | null) ?? null, freteValor: Number(p.frete_valor) || 0,
        total: Number(p.total) || 0, transportadoraId: p.transportadora_id ?? undefined,
        prazoEntrega: p.prazo_entrega ?? undefined, pagamentoId: p.pagamento_id ?? undefined,
        observacoes: p.observacoes ?? undefined, status: p.status as Pedido["status"],
        createdAt: p.created_at, updatedAt: p.updated_at,
        prazoProducaoDias: p.prazo_producao_dias ?? undefined,
        dataProduzirAte: p.data_produzir_ate ?? undefined,
        dataDespacharAte: p.data_despachar_ate ?? undefined,
      };
      await gerarOrdemProducaoPDF(pedidoMapeado, { clientes, vendedores, transportadoras: transportadorasCadastro });
      /* A O.P. é do PEDIDO inteiro (lista todos os produtos), então quem
         avança é o pedido inteiro — não só o item do botão. */
      const doPedido = rows.filter(
        r => r.pedido_id === row.pedido_id && colunaDoStatus(r) === "organizando_pedido",
      );
      for (const irmao of doPedido) {
        await mudarStatus(
          irmao.producao_id, statusCanonicoDaColuna("aguardando_mercadoria"), "Ordem de produção impressa",
        );
      }
      toast.success(
        doPedido.length > 1
          ? `Ordem de produção baixada. ${doPedido.length} itens do pedido foram para Aguardando Mercadoria.`
          : "Ordem de produção baixada. Item movido para Aguardando Mercadoria.",
      );
    } catch (err) {
      console.error("[PCP] imprimir O.P. falhou:", err);
      toast.error("Não foi possível gerar a ordem de produção.");
    } finally {
      setImprimindoOP(null);
    }
  };

  /* ── Agrupar produtos do mesmo pedido — só na 1a coluna. Itens no
     mesmo grupo se movem juntos pelo resto do fluxo (ver moverItem). */
  const [agrupamentoModal, setAgrupamentoModal] = useState<{ row: PcpRow } | null>(null);
  const [itensSelecionados, setItensSelecionados] = useState<Set<string>>(new Set());

  const abrirAgrupamento = (row: PcpRow) => {
    setAgrupamentoModal({ row });
    setItensSelecionados(new Set(row.grupo_id ? rows.filter(r => r.grupo_id === row.grupo_id).map(r => r.producao_id) : [row.producao_id]));
  };

  const confirmarAgrupamento = async () => {
    if (!agrupamentoModal) return;
    const grupoId = agrupamentoModal.row.grupo_id ?? crypto.randomUUID();
    for (const id of itensSelecionados) await applyUpdate(id, { grupo_id: grupoId });
    setAgrupamentoModal(null);
    toast.success(`${itensSelecionados.size} itens agrupados — vão seguir o fluxo juntos.`);
  };

  const desfazerAgrupamento = async (row: PcpRow) => {
    if (!row.grupo_id) return;
    const irmaos = rows.filter(r => r.grupo_id === row.grupo_id);
    for (const irmao of irmaos) await applyUpdate(irmao.producao_id, { grupo_id: null });
    toast.success("Agrupamento desfeito.");
  };

  /* ── Anexo de teste físico ────────────────────────────────────────────
     "vai ter um campo no produto escrito 'teste' onde a produção anexa a
     foto p/ vendedor baixar e mandar p cliente. nesse mesmo tempo,
     automaticamente se a produção adiciona o anexo, já adiciona a tag
     TESTE ENVIADO". Reenviar um teste novo LIMPA a aprovação anterior — faz
     sentido: se a foto mudou, a aprovação antiga não vale mais pra essa. */
  /* Grava na tabela de anexos genéricos, além do campo automatizado
     (teste_anexo_url/producao_anexo_url) — não substitui a automação de
     tags, só espelha pra a seção "Anexos" mostrar tudo num lugar só.
     Se a migration ainda não rodou, falha em silêncio (não bloqueia o
     upload real, que já foi salvo no campo automatizado). */
  const registrarAnexoGenerico = async (
    row: PcpRow, categoria: AnexoCategoria, tipo: AnexoRow["tipo"], url: string, nomeArquivo?: string,
  ): Promise<boolean> => {
    const { error } = await (supabase as any).from("sistema_producao_anexos").insert({
      producao_item_id: row.producao_id,
      pedido_id: row.pedido_id,
      categoria, tipo, url,
      nome_arquivo: nomeArquivo ?? null,
      vendedor_id: currentVendedor?.id ?? null,
    });
    if (detalheIdRef.current === row.producao_id) await carregarAnexos(row.producao_id);
    return !error;
  };

  const abrirSeletorTeste = (row: PcpRow) => {
    testeAlvoRef.current = row;
    testeInputRef.current?.click();
  };

  const handleAnexoTeste = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    const row = testeAlvoRef.current;
    e.target.value = "";
    if (files.length === 0 || !row) return;
    setEnviandoTeste(true);
    try {
      // Vários arquivos de uma vez (foto e vídeo misturados); a capa que
      // aparece pequena no card é a primeira FOTO do lote (nunca vídeo).
      const enviados = await Promise.all(files.map(f => uploadAnexoPcp(f, row.producao_id, "teste")));
      const capa = enviados.find(a => a.tipo === "foto") ?? enviados[0];
      await applyUpdate(row.producao_id, { teste_anexo_url: capa.url, teste_enviado_em: new Date().toISOString() });
      /* "caso anexem um novo teste depois, sai a tag TESTE RECUSADO pra
         TESTE REFEITO" — se já tinha sido recusado, essa é a segunda (ou
         mais) tentativa; senão é a primeira, TESTE ENVIADO mesmo. */
      const jaFoiRecusado = (row.tags ?? []).includes(TAG_TESTE_RECUSADO);
      const semFluxoTeste = (row.tags ?? []).filter(t => !TAGS_FLUXO_TESTE.includes(t));
      await salvarTags(row, [...new Set([...semFluxoTeste, jaFoiRecusado ? TAG_TESTE_REFEITO : TAG_TESTE_ENVIADO])]);
      await Promise.all(enviados.map((a, i) => registrarAnexoGenerico(row, "teste", a.tipo, a.url, files[i].name)));
      /* Anexar o teste move o card de "Aguardando Teste" pra "Teste
         Enviado" -- as duas colunas existem justamente pra separar
         quem ainda não tem teste feito de quem já mandou e espera
         resposta do cliente. Só avança se ainda estava em Aguardando
         Teste (reenviar um teste novo mais adiante no fluxo não deve
         voltar o card pra trás). */
      if (COLUNAS_TESTE.includes(colunaDoStatus(row))) {
        await mudarStatus(row.producao_id, statusCanonicoDaColuna("teste_enviado"), `${enviados.length} arquivo(s) de teste físico anexado(s)`);
      }
      toast.success(`${enviados.length > 1 ? `${enviados.length} arquivos anexados` : "Teste anexado"}. Baixe e mande para o cliente aprovar.`);
    } catch (err) {
      toast.error(err instanceof MockupUploadError ? err.message : "Não foi possível enviar o anexo.");
    } finally {
      setEnviandoTeste(false);
    }
  };

  /* "se aprovar ele vai para a coluna A PRODUZIR e continua com a tag
     (galpão ou terceirizada) e adiciona também TESTE APROVADO" — ação do
     vendedor, não da produção (é ele quem sabe se o cliente aprovou). */
  const aprovarTeste = async (row: PcpRow) => {
    const semFluxoTeste = (row.tags ?? []).filter(t => !TAGS_FLUXO_TESTE.includes(t));
    await salvarTags(row, [...new Set([...semFluxoTeste, TAG_TESTE_APROVADO])]);
    const colunaDestino = classificarProducao(row) === "terceirizada" ? "em_producao_terceirizada" : "em_producao";
    await mudarStatus(row.producao_id, statusCanonicoDaColuna(colunaDestino), "Teste aprovado pelo cliente");
    toast.success(`Teste aprovado. Item movido para ${colunaDestino === "em_producao_terceirizada" ? "A Produzir Terceirizada" : "A Produzir Galpão"}.`);
  };

  /* "se reprovado, volta para a coluna Aguardando Teste e adiciona a tag
     TESTE RECUSADO" — mantém a tag de galpão/terceirizada, só troca o
     status do teste. */
  const reprovarTeste = async () => {
    if (!recusaModal) return;
    const row = recusaModal;
    const motivo = recusaMotivo.trim();
    if (!motivo) { toast.error("Descreva o motivo da recusa."); return; }
    setRecusaSaving(true);

    // O motivo vira observação do produto no pedido, para ficar registrado junto do item.
    const { data: prod } = await supabase
      .from("sistema_producao_itens" as any).select("item_id").eq("id", row.producao_id).single();
    const { data: ped } = await supabase
      .from("sistema_pedidos").select("itens").eq("id", row.pedido_id).single();
    const itemId = (prod as any)?.item_id as string | undefined;
    const itens = ((ped as any)?.itens ?? []) as Record<string, any>[];
    if (itemId && itens.some(i => i.id === itemId)) {
      const nota = `TESTE RECUSADO (${new Date().toLocaleDateString("pt-BR")}): ${motivo}`;
      const novosItens = itens.map(i => i.id !== itemId ? i : {
        ...i, observacao: i.observacao ? `${i.observacao}\n${nota}` : nota,
      });
      const { error } = await supabase.from("sistema_pedidos").update({ itens: novosItens } as any).eq("id", row.pedido_id);
      if (error) {
        toast.error(`Não foi possível gravar o motivo no pedido. ${error.message || ""}`);
        setRecusaSaving(false);
        return;
      }
    }

    const semFluxoTeste = (row.tags ?? []).filter(t => !TAGS_FLUXO_TESTE.includes(t));
    await salvarTags(row, [...new Set([...semFluxoTeste, TAG_TESTE_RECUSADO])]);
    const colunaVolta = classificarProducao(row) === "terceirizada" ? "teste_fisico_terceirizada" : "teste_fisico";
    await mudarStatus(row.producao_id, statusCanonicoDaColuna(colunaVolta), `Teste recusado pelo cliente: ${motivo}`);
    setRecusaSaving(false);
    setRecusaModal(null);
    void loadItems();
    toast.success("Teste recusado. Motivo registrado no pedido e item voltou para Aguardando Teste.");
  };

  /* ── Anexo de produção concluída (foto ou vídeo) ──────────────────────
     "Quando está no processo de produzir, abre um novo campo p/ anexo que
     suporte foto ou vídeo que a produção anexa do pedido 100% feito". */
  const abrirSeletorProducaoAnexo = (row: PcpRow) => {
    producaoAnexoAlvoRef.current = row;
    producaoAnexoInputRef.current?.click();
  };

  const handleAnexoProducao = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    const row = producaoAnexoAlvoRef.current;
    e.target.value = "";
    if (files.length === 0 || !row) return;
    setEnviandoProducaoAnexo(true);
    try {
      // Vários arquivos de uma vez; a capa que aparece pequena no card é a
      // primeira FOTO do lote (nunca vídeo, pra não mostrar frame preto).
      const enviados = await Promise.all(files.map(f => uploadAnexoPcp(f, row.producao_id, "producao")));
      const capa = enviados.find(a => a.tipo === "foto") ?? enviados[0];
      await applyUpdate(row.producao_id, {
        producao_anexo_url: capa.url,
        producao_anexo_tipo: capa.tipo,
        producao_anexo_em: new Date().toISOString(),
      });
      await Promise.all(enviados.map((a, i) => registrarAnexoGenerico(row, "producao", a.tipo, a.url, files[i].name)));
      /* "assim que adicionado automaticamente ele já vai para a coluna de
         Expedição" — mantém a tag de galpão/terceirizada e TESTE APROVADO
         (histórico de como chegou até aqui), só limpa o que já não serve
         mais (ENVIADO/REFEITO, caso sobrado). Usa uma cópia local do row
         (com a mídia já "anexada" nela) em vez de reler `rows` do estado —
         o state ainda não tinha sido commitado quando esse código roda
         logo após o applyUpdate, o que faria os gates abaixo verem o item
         como se a mídia não existisse. */
      /* A mídia sai antes de a caixa ser fechada e medida, então o item vai
         pra "Inserir Medidas" sem popup; os volumes são preenchidos lá. O
         pagamento vira tag aqui, que é quando o vendedor precisa cobrar. */
      const tagPagamento = tagPagamentoDoPedido(row.pagamento_nome);
      const movido = COLUNAS_PRODUZIR.includes(colunaDoStatus(row));
      /* Produção concluída vai pra "Produção Finalizada / Agrupamento" (as
         medidas ficam pra quando o pedido for embalado). */
      const tagsFinais = [...new Set([
        ...(row.tags ?? []).filter(t => t !== TAG_TESTE_ENVIADO && t !== TAG_TESTE_REFEITO),
        ...(tagPagamento ? [tagPagamento] : []),
        ...(movido && ehItemTerceirizado(row) ? [TAG_COLETAR_TERCEIRIZADA] : []),
      ])];
      await salvarTags(row, tagsFinais);

      if (movido) moverItem(row, "producao_finalizada", `${enviados.length} arquivo(s) da produção concluída anexado(s)`);
      toast.success(`${enviados.length > 1 ? `${enviados.length} arquivos anexados` : "Anexado"}.${movido ? " Item foi para Produção Finalizada." : ""}`);
    } catch (err) {
      toast.error(err instanceof MockupUploadError ? err.message : "Não foi possível enviar o anexo.");
    } finally {
      setEnviandoProducaoAnexo(false);
    }
  };

  const removerAnexo = async (anexo: AnexoRow) => {
    setAnexos(prev => prev.filter(a => a.id !== anexo.id));
    const { error } = await (supabase as any).from("sistema_producao_anexos").delete().eq("id", anexo.id);
    if (error) {
      toast.error(`Não foi possível remover o anexo. ${error.message || ""}`);
      await carregarAnexos(anexo.producao_item_id);
    }
  };

  const abrirSeletorAnexoGenerico = (row: PcpRow, categoria: AnexoCategoria) => {
    anexoGenericoAlvoRef.current = { row, categoria };
    anexoGenericoInputRef.current?.click();
  };

  const handleAnexoGenerico = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const alvo = anexoGenericoAlvoRef.current;
    e.target.value = "";
    if (!file || !alvo) return;
    setEnviandoAnexoGenerico(true);
    try {
      const { url, tipo } = await uploadAnexoGenerico(file, alvo.row.producao_id, alvo.categoria);
      const ok = await registrarAnexoGenerico(alvo.row, alvo.categoria, tipo, url, file.name);
      if (ok) toast.success("Anexo adicionado.");
      else toast.error("O arquivo foi enviado, mas o catálogo de anexos ainda não existe no banco (rode a migration).");
    } catch (err) {
      toast.error(err instanceof MockupUploadError ? err.message : "Não foi possível enviar o anexo.");
    } finally {
      setEnviandoAnexoGenerico(false);
    }
  };

  const applyUpdate = async (producaoId: string, patch: Record<string, any>) => {
    setSavingId(producaoId);
    setRows(prev => prev.map(r => (r.producao_id === producaoId ? { ...r, ...patch } : r)));
    const { error } = await supabase.from("sistema_producao_itens" as any).update(patch).eq("id", producaoId);
    setSavingId(null);
    if (error) {
      console.error("[PCP] atualizar item falhou:", error);
      toast.error(`Não foi possível salvar. ${error.message || ""}`);
      await loadItems();
    }
  };

  /** A coluna-alvo já diz Galpão ou Terceirizada -- é ela que decide o
      valor inicial do popup, não mais o que o item já tinha gravado (senão
      arrastar pra "A Produzir Terceirizada" abriria marcado como Galpão). */
  const openGalpaoTerceirizadaModal = (row: PcpRow, target: PcpStatus) => {
    setGalpaoTerceirizadaModal({ row, target });
    setModalFornecedorId(row.terceirizada_id || "");
    setModalTerceirizadaLivre(row.terceirizada_nome_livre || "");
  };

  /* Grava o gate de pagamento para todos os itens do pedido */
  /* Muda o status via RPC (não `.update()` direto): o servidor carimba o
     vendedor selecionado na MESMA linha de histórico que o gatilho acabou
     de criar, num único round-trip — sem isso haveria uma corrida entre
     "salvar o status" e "salvar quem mudou", e a mudança que já sai
     otimista na tela podia registrar o responsável errado se duas pessoas
     mexessem em itens diferentes ao mesmo tempo. */
  const mudarStatus = async (producaoId: string, status: string, observacao?: string) => {
    setSavingId(producaoId);
    setRows(prev => prev.map(r => (r.producao_id === producaoId ? { ...r, status } : r)));
    const { error } = await supabase.rpc("sistema_mudar_status_producao" as any, {
      p_producao_id: producaoId,
      p_status: status,
      p_vendedor_id: currentVendedor?.id ?? null,
      p_observacao: observacao ?? null,
    });
    setSavingId(null);
    /* Banco ainda sem o status "producao_finalizada" (migration pendente):
       segue o fluxo antigo, direto pra Inserir Medidas, em vez de travar. */
    if (error && status === "producao_finalizada") {
      console.warn("[PCP] status producao_finalizada indisponível; usando inserir_medidas", error);
      return mudarStatus(producaoId, "inserir_medidas", observacao);
    }
    if (error) {
      console.error("[PCP] mudar status falhou:", error);
      toast.error(`Não foi possível salvar. ${error.message || ""}`);
      await loadItems();
    }
  };

  /* "quero que o histórico seja bem detalhado" — para ações que não mudam
     de coluna (registrar compra, confirmar despacho, anexar arquivo) o
     RPC de mudar status não serve (não há status novo pra gravar); grava
     uma linha de histórico direto, sem mudar nada além do registro. */
  /* "Produzir até" editável no detalhe do item: grava no PEDIDO (vale pra
     todos os itens dele, e aparece na tela do pedido) e registra no
     histórico de cada item quem mudou, de qual data pra qual. */
  const [produzirAteEdit, setProduzirAteEdit] = useState("");
  const [salvandoProduzirAte, setSalvandoProduzirAte] = useState(false);
  useEffect(() => { setProduzirAteEdit(""); }, [detalheId]);

  /* Teste Enviado: abre o item já rolado até o teste físico (foto, copiar
     imagem/WhatsApp, aprovar/recusar), sem o vendedor ter que rolar. */
  const rolagemTopoDetalheRef = useRef<HTMLDivElement | null>(null);
  const secaoTesteRef = useRef<HTMLDivElement | null>(null);
  const detalheNoTesteEnviado = !!detalhe && colunaDoStatus(detalhe) === "teste_enviado";
  useEffect(() => {
    if (!detalheId || !detalheNoTesteEnviado) return;
    // Espera o modal montar (abre com animação, em portal).
    const timer = window.setTimeout(() => {
      const cont = rolagemTopoDetalheRef.current;
      const secao = secaoTesteRef.current;
      if (!cont || !secao) return;
      cont.scrollTop += secao.getBoundingClientRect().top - cont.getBoundingClientRect().top;
    }, 80);
    return () => window.clearTimeout(timer);
  }, [detalheId, detalheNoTesteEnviado]);
  const salvarProduzirAte = async (row: PcpRow, novaData: string) => {
    const anterior = row.pedido_data_despacho?.slice(0, 10) ?? "";
    if (!novaData || novaData === anterior) return;
    setSalvandoProduzirAte(true);
    const { error } = await supabase
      .from("sistema_pedidos")
      .update({ data_produzir_ate: novaData, data_despachar_ate: novaData } as any)
      .eq("id", row.pedido_id);
    if (error) {
      setSalvandoProduzirAte(false);
      toast.error(`Não foi possível alterar a data. ${error.message}`);
      return;
    }
    const br = (d: string) => (d ? d.split("-").reverse().join("/") : "sem data");
    const quem = nomeCadastro || emailUsuario || "Alguém";
    const texto = `${quem} alterou "Produzir até" de ${br(anterior)} para ${br(novaData)}`;
    const doPedido = rows.filter(r => r.pedido_id === row.pedido_id);
    setRows(prev => prev.map(r => r.pedido_id === row.pedido_id ? { ...r, pedido_data_despacho: novaData } : r));
    await Promise.all(doPedido.map(r => registrarNotaHistorico(r, texto)));
    void registrarAuditoria({
      entidade: "pedido", entidadeId: row.pedido_id, entidadeNumero: String(row.pedido_numero ?? ""),
      acao: "produzir_ate_alterado", detalhes: { de: anterior || null, para: novaData, por: quem, origem: "PCP" },
    });
    setSalvandoProduzirAte(false);
    toast.success(texto);
  };

  const registrarNotaHistorico = async (row: PcpRow, texto: string) => {
    const { data, error } = await supabase.from("sistema_producao_historico").insert({
      producao_item_id: row.producao_id,
      status_anterior: null,
      status_novo: row.status,
      vendedor_id: currentVendedor?.id ?? null,
      observacao: texto,
    } as any).select("id").single();
    if (!error && detalheIdRef.current === row.producao_id && data) {
      setHistorico(prev => prev.some(h => h.id === (data as any).id) ? prev : [{
        id: (data as any).id, producao_item_id: row.producao_id, status_anterior: null,
        status_novo: row.status, usuario_id: null, vendedor_id: currentVendedor?.id ?? null,
        observacao: texto, created_at: new Date().toISOString(),
      }, ...prev]);
    }
  };

  const moverItem = (row: PcpRow, targetStatus: PcpStatus, observacao?: string) => {
    /* Grava o STATUS canônico da coluna. targetStatus é nome de coluna
       ("em_producao"); o banco espera slug de status ("a_produzir"). */
    mudarStatus(row.producao_id, statusCanonicoDaColuna(targetStatus), observacao);
    /* "se a produção quiser, ela pode agrupar os produtos... pra eles
       seguirem as etapas do pcp juntos" — item com grupo_id arrasta os
       irmãos do mesmo grupo junto, sem passar pelos gates de novo (a
       validação já foi feita no item que a produção arrastou). */
    if (row.grupo_id) {
      const irmaos = rows.filter(r => r.grupo_id === row.grupo_id && r.producao_id !== row.producao_id);
      for (const irmao of irmaos) mudarStatus(irmao.producao_id, statusCanonicoDaColuna(targetStatus), "Movido junto com o grupo");
    }
  };

  const ehItemTerceirizado = (r: PcpRow) =>
    TERCEIRIZADA_TRIGGER.includes(r.local_producao)
    || colunaDoStatus(r) === "em_producao_terceirizada"
    || (r.tags ?? []).some(t => t.toUpperCase().startsWith(TAG_TERCEIRIZADA_PREFIXO));

  /** Ajusta as tags automáticas ao mudar de coluna:
      - entrou em Produção Finalizada sendo terceirizado: põe COLETAR TERCEIRIZADA;
      - saiu de lá: tira (na Expedição todas as tags já são trocadas);
      - saiu do Aguardando Teste Galpão: tira AGUARDANDO VETORIZAÇÃO / CARTELA. */
  const ajustarTagColeta = (r: PcpRow, destino: string) => {
    const orig = r.tags ?? [];
    let tags = orig;
    if (colunaDoStatus(r) === "teste_fisico" && destino !== "teste_fisico") {
      tags = tags.filter(t => !TAGS_PENDENCIA_TESTE.includes(t));
    }
    if (destino === "producao_finalizada") {
      if (ehItemTerceirizado(r) && !tags.includes(TAG_COLETAR_TERCEIRIZADA)) tags = [...tags, TAG_COLETAR_TERCEIRIZADA];
    } else if (destino !== "aguardando_coleta") {
      tags = tags.filter(t => t !== TAG_COLETAR_TERCEIRIZADA);
    }
    if (tags.length !== orig.length || tags.some((t, k) => t !== orig[k])) void salvarTags(r, tags);
  };

  /* Trajeto com pendência (falta anexo/medidas): em vez de bloquear, pergunta
     se quer anexar agora ou seguir assim mesmo. Produção e vendas têm liberdade
     de pular etapas quando o produto já está adiantado. */
  const liberadoRef = useRef(false);
  const [avisoFalta, setAvisoFalta] = useState<{ mensagem: string; retry: () => void; itemId: string } | null>(null);
  const bloquear = (mensagem: string, retry: () => void, itemId: string) => setAvisoFalta({ mensagem, retry, itemId });
  const continuarAssimMesmo = () => {
    if (!avisoFalta) return;
    const { retry } = avisoFalta;
    setAvisoFalta(null);
    liberadoRef.current = true;
    try { retry(); } finally { liberadoRef.current = false; }
  };

  const handleDrop = (targetStatus: PcpStatus, id: string) => {
    setDragOverStatus(null);
    setDraggingId(null);
    if (!id) return;
    const row = rows.find(r => r.producao_id === id);
    if (!row || colunaDoStatus(row) === targetStatus) return;

    /* "para ir p/ aguardando mercadoria abre um popup e o vendedor tem
       que anexar o comprovante de pagamento ou clicar em CONFIRMADO
       MARLON" — vale pro pedido inteiro, não item por item. */
    if (colunaDoStatus(row) === "organizando_comercial" && targetStatus === "organizando_pedido") {
      setPagamentoPedidoModal({ row, target: targetStatus });
      return;
    }

    /* "assim que a produção arrasta o produto para aguardando teste,
       automaticamente já abre um popup perguntando se o teste vai ser
       feito no galpão ou na terceirizada" — agora a coluna já diz qual é;
       o popup só sobra pra escolher QUAL terceirizada. Terceirizada: pede
       sempre (menos voltando de Teste Enviado, que é reenvio de teste
       recusado -- não precisa reclassificar). Galpão: marca sem popup. */
    const alvoTerceirizada = targetStatus === "teste_fisico_terceirizada" || targetStatus === "em_producao_terceirizada";
    const origemTesteEnviado = colunaDoStatus(row) === "teste_enviado";
    if (alvoTerceirizada && !origemTesteEnviado) {
      openGalpaoTerceirizadaModal(row, targetStatus);
      return;
    }
    if (targetStatus === "teste_fisico" || targetStatus === "em_producao") {
      const origemJaClassificada = COLUNAS_TESTE.includes(colunaDoStatus(row))
        || COLUNAS_PRODUZIR.includes(colunaDoStatus(row)) || origemTesteEnviado;
      if (!origemJaClassificada) {
        void applyUpdate(row.producao_id, { local_producao: "interna", terceirizada_id: null, terceirizada_nome_livre: null });
        const semTerc = (row.tags ?? []).filter(t => !t.toUpperCase().startsWith(TAG_TERCEIRIZADA_PREFIXO));
        if (!semTerc.some(t => t.toUpperCase() === TAG_PROD_GALPAO)) void salvarTags(row, [...semTerc, TAG_PROD_GALPAO]);
      }
    }

    /* A mídia de produção é o que garante que o item terminou antes de ir
       pra Expedição — arrastar direto de "A Produzir" sem anexo não pode
       pular essa checagem (o caminho normal é anexar a mídia, que já move
       sozinho). */
    if ((targetStatus === "producao_finalizada" || targetStatus === "inserir_medidas" || targetStatus === "aguardando_coleta")
      && COLUNAS_PRODUZIR.includes(colunaDoStatus(row)) && !row.producao_anexo_url && !liberadoRef.current) {
      bloquear("FALTA ANEXAR A FOTO/VÍDEO DA PRODUÇÃO CONCLUÍDA DO PRODUTO.", () => handleDrop(targetStatus, id), row.producao_id);
      return;
    }

    /* "só sai do Aguardando Teste e vai pra Teste Enviado se anexar o
       teste" — sem o anexo, arrastar manualmente pra qualquer coluna
       seguinte fica bloqueado; só avança com a foto/vídeo do teste. */
    if (COLUNAS_TESTE.includes(colunaDoStatus(row)) && !COLUNAS_TESTE.includes(targetStatus) && !row.teste_anexo_url && !liberadoRef.current) {
      bloquear("FALTA ANEXAR A FOTO DE TESTE DO PRODUTO.", () => handleDrop(targetStatus, id), row.producao_id);
      return;
    }

    /* Cada item abre seu próprio popup de volumes/expedição — não espera
       mais o pedido inteiro chegar junto (uma caixa pode não levar todos
       os itens do pedido). */
    /* "Continuar assim mesmo" só pula o aviso de produto faltando — o popup
       de volumes abre do mesmo jeito (é nele que entram as tags de volume e
       a CONFERIR PAGAMENTO). */
    if (targetStatus === "aguardando_coleta") {
      const faltam = liberadoRef.current ? 0 : faltamNaExpedicao(row.pedido_id);
      if (faltam > 0) {
        bloquear(`${faltam} PRODUTO(S) DO PEDIDO AINDA NÃO ESTÃO EM INSERIR MEDIDAS.`, () => handleDrop(targetStatus, id), row.producao_id);
        return;
      }
      setExpedicaoModal({ row, target: targetStatus });
      return;
    }

    /* "depois que a mercadoria já está aguardando teste, a tag comprado
       xbz já pode sair automaticamente" — cumpriu o propósito (avisar que
       a compra foi feita), não precisa mais poluir o card daqui em diante. */
    if (colunaDoStatus(row) === "aguardando_mercadoria" && targetStatus !== "aguardando_mercadoria") {
      const semCompra = (row.tags ?? []).filter(
        t => !ehTagCompra(t),
      );
      if (semCompra.length !== (row.tags ?? []).length) void salvarTags(row, semCompra);
    }

    ajustarTagColeta(row, targetStatus);
    moverItem(row, targetStatus);
  };

  /* ── Arrastar o CARD DO PEDIDO (modo agrupado) ────────────────────────
     Leva todos os produtos do pedido que estão naquela coluna. Passa pelas
     mesmas regras do arrasto individual, aplicadas item a item; o que pede
     dado por produto (medidas da expedição) obriga a expandir e mover um a
     um. */
  /* Produtos do pedido que ainda não chegaram em Inserir Medidas (ou além):
     os produtos vão juntos na caixa, então só há medida quando o pedido
     inteiro está pronto. */
  const faltamNaExpedicao = (pedidoId: string) =>
    rows.filter(r => r.pedido_id === pedidoId
      && !["inserir_medidas", "aguardando_coleta", "enviado"].includes(colunaDoStatus(r))).length;

  /* Produtos do pedido que ainda não chegaram na Expedição (nem já saíram
     dela) — é o "FALTA X PRODUTOS" do card do pedido. */
  const faltamChegarNaExpedicao = (pedidoId: string) =>
    rows.filter(r => r.pedido_id === pedidoId
      && !["aguardando_coleta", "enviado", "cancelado"].includes(colunaDoStatus(r))).length;

  const handleDropPedido = (targetStatus: PcpStatus, pedidoId: string, colunaOrigem: string) => {
    setDragOverStatus(null);
    setDraggingId(null);
    if (colunaOrigem === targetStatus) return;
    const grupo = rows.filter(r => r.pedido_id === pedidoId && colunaDoStatus(r) === colunaOrigem);
    if (grupo.length === 0) return;
    const row = grupo[0];

    if (colunaOrigem === "organizando_comercial" && targetStatus === "organizando_pedido") {
      setPagamentoPedidoModal({ row, target: targetStatus, grupo });
      return;
    }
    const alvoTerceirizadaGrupo = targetStatus === "teste_fisico_terceirizada" || targetStatus === "em_producao_terceirizada";
    if (alvoTerceirizadaGrupo && colunaOrigem !== "teste_enviado") {
      openGalpaoTerceirizadaModal(row, targetStatus);
      setGalpaoTerceirizadaModal({ row, target: targetStatus, grupo });
      return;
    }
    if (targetStatus === "teste_fisico" || targetStatus === "em_producao") {
      const origemJaClassificada = COLUNAS_TESTE.includes(colunaOrigem) || COLUNAS_PRODUZIR.includes(colunaOrigem) || colunaOrigem === "teste_enviado";
      if (!origemJaClassificada) {
        for (const r of grupo) {
          void applyUpdate(r.producao_id, { local_producao: "interna", terceirizada_id: null, terceirizada_nome_livre: null });
          const semTerc = (r.tags ?? []).filter(t => !t.toUpperCase().startsWith(TAG_TERCEIRIZADA_PREFIXO));
          if (!semTerc.some(t => t.toUpperCase() === TAG_PROD_GALPAO)) void salvarTags(r, [...semTerc, TAG_PROD_GALPAO]);
        }
      }
    }
    const retry = () => handleDropPedido(targetStatus, pedidoId, colunaOrigem);
    if (COLUNAS_TESTE.includes(colunaOrigem) && !COLUNAS_TESTE.includes(targetStatus) && !liberadoRef.current) {
      const faltam = grupo.filter(r => !r.teste_anexo_url).length;
      if (faltam > 0) {
        bloquear(`FALTA ANEXAR A FOTO DE TESTE EM ${faltam} PRODUTO(S).`, retry, (grupo.find(r => !r.teste_anexo_url) ?? row).producao_id);
        return;
      }
    }
    if ((targetStatus === "producao_finalizada" || targetStatus === "inserir_medidas" || targetStatus === "aguardando_coleta") && COLUNAS_PRODUZIR.includes(colunaOrigem) && !liberadoRef.current) {
      const faltam = grupo.filter(r => !r.producao_anexo_url).length;
      if (faltam > 0) {
        bloquear(`FALTA ANEXAR A FOTO/VÍDEO DA PRODUÇÃO EM ${faltam} PRODUTO(S).`, retry, (grupo.find(r => !r.producao_anexo_url) ?? row).producao_id);
        return;
      }
    }
    if (targetStatus === "aguardando_coleta") {
      const faltam = liberadoRef.current ? 0 : faltamNaExpedicao(pedidoId);
      if (faltam > 0) {
        bloquear(`${faltam} PRODUTO(S) DO PEDIDO AINDA NÃO ESTÃO EM INSERIR MEDIDAS.`, retry, row.producao_id);
        return;
      }
      // Uma caixa só para o pedido: as medidas valem para todos os produtos.
      setExpedicaoModal({ row, target: targetStatus, grupo });
      return;
    }

    if (colunaOrigem === "aguardando_mercadoria") {
      for (const r of grupo) {
        const semCompra = (r.tags ?? []).filter(
          t => !ehTagCompra(t),
        );
        if (semCompra.length !== (r.tags ?? []).length) void salvarTags(r, semCompra);
      }
    }
    for (const r of grupo) {
      ajustarTagColeta(r, targetStatus);
      void mudarStatus(r.producao_id, statusCanonicoDaColuna(targetStatus), grupo.length > 1 ? "Movido junto com o pedido" : undefined);
    }
  };

  /* "resposta se torna uma tag como TERCEIRIZADA + nome ou PROD. GALPÃO.
     e a tag COMPRADO já sai automaticamente" — confirma o local de
     produção e move pra Aguardando Teste. */
  /* Este popup só abre para colunas Terceirizada (Galpão já vira card sem
     perguntar nada -- ver handleDrop/handleDropPedido); é só "qual
     terceirizada", não mais "galpão ou terceirizada". */
  const confirmarGalpaoTerceirizada = async () => {
    if (!galpaoTerceirizadaModal) return;
    const { row, target, grupo } = galpaoTerceirizadaModal;
    const fornecedor = terceirizadas.find(f => f.id === modalFornecedorId);
    const nomeLivre = modalTerceirizadaLivre.trim();
    if (!modalFornecedorId && !nomeLivre) {
      toast.error("Selecione uma terceirizada cadastrada ou digite o nome dela");
      return;
    }
    setModalSaving(true);

    const nomeTerceirizada = fornecedor?.nome || nomeLivre;
    const novaTag = `${TAG_TERCEIRIZADA_PREFIXO} - ${nomeTerceirizada}`;
    const colunaFinal: PcpStatus = target.startsWith("teste_fisico") ? "teste_fisico_terceirizada"
      : target.startsWith("em_producao") ? "em_producao_terceirizada"
      : target;

    /* Arrastou o pedido inteiro: a mesma resposta vale para todos os
       produtos dele que estavam na coluna. */
    for (const alvo of (grupo ?? [row])) {
      await applyUpdate(alvo.producao_id, {
        local_producao: "terceirizada",
        terceirizada_id: modalFornecedorId || null,
        terceirizada_nome_livre: fornecedor ? null : (nomeLivre || null),
      });
      const semCompra = (alvo.tags ?? []).filter(
        t => !ehTagCompra(t),
      );
      await salvarTags(alvo, [...new Set([...semCompra, novaTag])]);
      await mudarStatus(alvo.producao_id, statusCanonicoDaColuna(colunaFinal), `Produção definida: ${novaTag}`);
    }

    setModalSaving(false);
    setGalpaoTerceirizadaModal(null);
  };

  /* ── Popup de pagamento (Aguardando Anotações -> Imprimir O.P.) */
  const handleComprovanteUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !pagamentoPedidoModal) return;
    setEnviandoComprovante(true);
    try {
      const { url } = await uploadArquivoPedido(file, pagamentoPedidoModal.row.pedido_id);
      await confirmarPagamentoPedido(url);
    } catch (err) {
      toast.error(err instanceof MockupUploadError ? err.message : "Não foi possível enviar o comprovante.");
    } finally {
      setEnviandoComprovante(false);
    }
  };

  const confirmarPagamentoPedido = async (comprovanteUrl?: string, quemConfirmou?: string) => {
    if (!pagamentoPedidoModal) return;
    const { row, target, grupo } = pagamentoPedidoModal;
    setPagamentoPedidoSaving(true);

    const { error } = await supabase
      .from("sistema_pedidos")
      .update({ comprovante_pagamento_url: comprovanteUrl ?? "confirmado-manualmente" } as any)
      .eq("id", row.pedido_id);
    if (error) {
      console.error("[PCP] gravar comprovante falhou:", error);
      toast.error(`Não foi possível salvar. ${error.message || ""}`);
      setPagamentoPedidoSaving(false);
      return;
    }

    for (const alvo of (grupo ?? [row])) {
      await mudarStatus(
        alvo.producao_id, statusCanonicoDaColuna(target),
        comprovanteUrl ? "Comprovante de pagamento anexado"
          : quemConfirmou ? `Pagamento confirmado manualmente — ${quemConfirmou}`
          : "Pagamento confirmado manualmente",
      );
    }
    setPagamentoPedidoSaving(false);
    setPagamentoPedidoModal(null);
    toast.success("Pagamento confirmado. Movido para Imprimir Ordem de Produção.");
  };

  /* ── Popup de Expedição ────────────────────────────────────────────── */
  const addVolume = () =>
    setExpedicaoVolumes(prev => [...prev, { comprimento: "", altura: "", largura: "", peso: "" }]);

  const removerVolume = (idx: number) =>
    setExpedicaoVolumes(prev => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));

  const setVolumeCampo = (idx: number, campo: "comprimento" | "altura" | "largura" | "peso", valor: string) =>
    setExpedicaoVolumes(prev => prev.map((v, i) => (i === idx ? { ...v, [campo]: valor } : v)));

  /* Tag de pagamento automática — PIX 50%+50% cobra o restante, cartão
     (qualquer parcelamento) já está pago. Não pergunta mais nada pro
     vendedor, só lê a condição de pagamento que já está no pedido. */
  const tagPagamentoDoPedido = (nome: string | null) =>
    pagoAutomatico(nome) || isPixMetade(nome) ? tagPagamentoExpedicao(nome, false) : null;

  /* "na transferência do a produzir para expedição, todas as tags são
     excluídas" — troca completa, não acumula com o que o item tinha
     (galpão/terceirizada, teste aprovado etc.): só o que interessa pra
     quem vai embalar/despachar. */
  const aplicarVolumesNoItem = async (
    row: PcpRow, target: PcpStatus,
    volumesPayload: { responsavel: string; itens: { comprimento: number; altura: number; largura: number; peso: number }[] },
    observacaoHistorico: string,
    alvos: PcpRow[] = [row],
  ) => {
    setExpedicaoSaving(true);
    for (const alvo of alvos) {
      const { error } = await supabase
        .from("sistema_producao_itens" as any)
        .update({ volumes: volumesPayload })
        .eq("id", alvo.producao_id);
      if (error) {
        console.error("[PCP] gravar volumes falhou:", error);
        toast.error(`Não foi possível salvar a expedição. ${error.message || ""}`);
        setExpedicaoSaving(false);
        return;
      }

      // Entrou na Expedição: volumes + CONFERIR PAGAMENTO (ou PEDIDO 100%
      // PAGO, se o vendedor já confirmou antes).
      await salvarTags(alvo, [
        ...agruparVolumesEmTags(volumesPayload.itens),
        tagPagamentoExpedicao(alvo.pagamento_nome, alvo.pedido_pago_integral),
      ]);

      await mudarStatus(alvo.producao_id, statusCanonicoDaColuna(target), observacaoHistorico);
    }

    setExpedicaoSaving(false);
    setExpedicaoModal(null);
    toast.success("Expedição registrada.");
  };

  const confirmarExpedicao = async () => {
    if (!expedicaoModal) return;
    if (!expedicaoResponsavel.trim()) {
      toast.error("Informe o nome do responsável pela medição.");
      return;
    }
    const volumesNumericos = expedicaoVolumes.map(v => ({
      comprimento: Number(v.comprimento) || 0,
      altura: Number(v.altura) || 0,
      largura: Number(v.largura) || 0,
      peso: Number(v.peso) || 0,
    }));
    if (volumesNumericos.some(v => !v.comprimento || !v.altura || !v.largura || !v.peso)) {
      toast.error("Preencha comprimento, altura, largura e peso de cada volume.");
      return;
    }

    const { row, target, grupo } = expedicaoModal;
    await aplicarVolumesNoItem(
      row, target,
      { responsavel: expedicaoResponsavel.trim(), itens: volumesNumericos },
      `Expedição registrada por ${expedicaoResponsavel.trim()}`,
      grupo ?? [row],
    );
  };

  /* "se um produto já está com as informações o restante pode clicar em
     algo tipo JÁ PREENCHIDO" — reaproveita o volume de um item-irmão do
     mesmo pedido (mesma caixa), sem digitar tudo de novo. */
  const usarVolumeDeItemIrmao = async (origem: PcpRow) => {
    if (!expedicaoModal || !origem.item_volumes) return;
    const { row, target } = expedicaoModal;
    await aplicarVolumesNoItem(
      row, target, origem.item_volumes,
      `Expedição: mesma caixa do item "${origem.produto_nome}"`,
    );
  };

  /* Reseta o formulário sempre que o popup abre para um pedido novo —
     senão os volumes digitados no pedido anterior vazariam para este. */
  useEffect(() => {
    if (!expedicaoModal) return;
    setExpedicaoVolumes([{ comprimento: "", altura: "", largura: "", peso: "" }]);
    setExpedicaoResponsavel(currentVendedor?.nome ?? "");
  }, [expedicaoModal, currentVendedor]);

  /* ── "Confirmar despacho" — nota fiscal + etiqueta + transportadora.
     Ao confirmar, TODAS as tags do item saem e só fica "DESPACHAR + nome
     da transportadora" — é a última coisa que o vendedor precisa ver no
     card antes da coleta de verdade acontecer (que aí sim move pra
     "Coletado e Enviado", arrastando manualmente). ────────────────────── */
  const abrirDespachoModal = (row: PcpRow) => {
    setDespachoModal({ row });
    setDespachoTransportadora("");
    setDespachoTransportadoraLivre("");
    setDespachoNotaFiscalUrl(null);
    setDespachoEtiquetaUrl(null);
  };

  const handleDespachoArquivo = async (e: React.ChangeEvent<HTMLInputElement>, tipo: "nota_fiscal" | "etiqueta") => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !despachoModal) return;
    setEnviandoDespachoArquivo(tipo);
    try {
      const { url } = await uploadArquivoPedido(file, despachoModal.row.pedido_id);
      if (tipo === "nota_fiscal") setDespachoNotaFiscalUrl(url); else setDespachoEtiquetaUrl(url);
      await registrarAnexoGenerico(despachoModal.row, tipo, "pdf", url, file.name);
    } catch (err) {
      toast.error(err instanceof MockupUploadError ? err.message : "Não foi possível enviar o arquivo.");
    } finally {
      setEnviandoDespachoArquivo(null);
    }
  };

  /* O despacho é do PEDIDO: a etiqueta gerada pelo vendedor é do pedido
     todo, então vale pra todos os produtos dele que estão na Expedição. */
  const itensDespacho = despachoModal
    ? rows.filter(r => r.pedido_id === despachoModal.row.pedido_id && colunaDoStatus(r) === "aguardando_coleta")
    : [];
  const despachoPedidoPago = despachoModal
    ? pagoAutomatico(despachoModal.row.pagamento_nome)
      || rows.some(r => r.pedido_id === despachoModal.row.pedido_id && r.pedido_pago_integral)
    : false;

  /* "PEDIDO PAGO 100%?" — grava no pedido e troca a tag CONFERIR PAGAMENTO
     por PEDIDO 100% PAGO em todos os produtos dele na Expedição. */
  const confirmarPedidoPagoIntegral = async () => {
    if (!despachoModal) return;
    const { row } = despachoModal;
    setPagoIntegralSaving(true);
    const { error } = await supabase
      .from("sistema_pedidos")
      .update({
        pago_integral: true,
        pago_integral_em: new Date().toISOString(),
        pago_integral_por: currentVendedor?.id ?? null,
      })
      .eq("id", row.pedido_id);
    if (error) {
      console.error("[PCP] gravar pago integral falhou:", error);
      toast.error(`Não foi possível salvar. ${error.message || ""}`);
      setPagoIntegralSaving(false);
      return;
    }
    setRows(prev => prev.map(r => (r.pedido_id === row.pedido_id ? { ...r, pedido_pago_integral: true } : r)));
    for (const item of itensDespacho) {
      const semPagamento = (item.tags ?? []).filter(t => !ehTagPagamento(t));
      await salvarTags(item, [...semPagamento, tagPagamentoExpedicao(item.pagamento_nome, true)]);
    }
    await registrarNotaHistorico(row, `Pagamento conferido: pedido 100% pago${row.pagamento_nome ? ` (${row.pagamento_nome})` : ""}`);
    setPagoIntegralSaving(false);
    toast.success("Pedido marcado como 100% pago.");
  };

  const confirmarDespacho = async () => {
    if (!despachoModal) return;
    if (!despachoPedidoPago) { toast.error("Confirme que o pedido está 100% pago antes de despachar."); return; }
    const transp = despachoTransportadoraLivre.trim() || despachoTransportadora;
    if (!transp) { toast.error("Informe a transportadora."); return; }
    // Nota fiscal e etiqueta são opcionais — o vendedor anexa se quiser.
    const anexados = [
      despachoNotaFiscalUrl ? "nota fiscal" : null,
      despachoEtiquetaUrl ? "etiqueta" : null,
    ].filter(Boolean) as string[];
    const resumoAnexos = anexados.length === 2
      ? "nota fiscal e etiqueta anexadas"
      : anexados.length === 1
        ? `${anexados[0]} anexada`
        : "sem anexos";

    setDespachoSaving(true);
    const { row } = despachoModal;
    const alvos = itensDespacho.length ? itensDespacho : [row];
    for (const item of alvos) {
      await salvarTags(item, [`${TAG_DESPACHAR_PREFIXO} ${transp}`, TAG_PEDIDO_PAGO]);
      await registrarNotaHistorico(item, `Despacho confirmado: ${resumoAnexos}, transportadora ${transp}`);
    }
    setDespachoSaving(false);
    setDespachoModal(null);
    toast.success(alvos.length > 1 ? `Despacho confirmado para os ${alvos.length} produtos do pedido.` : "Despacho confirmado.");
  };

  const totalItens = rowsFiltradas.length;

  return (
    <div className="space-y-4 min-w-0">
      {/* Inputs de arquivo escondidos — acionados pelos botões de anexo do
          modal de detalhe. Ficam montados sempre (não só quando o modal está
          aberto) pra não perder a seleção do usuário entre o clique e o
          re-render. */}
      <input ref={testeInputRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={handleAnexoTeste} />
      <input ref={producaoAnexoInputRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={handleAnexoProducao} />
      <input ref={anexoGenericoInputRef} type="file" accept="image/*,video/*,application/pdf" className="hidden" onChange={handleAnexoGenerico} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="gw-display">PCP — Produção</h1>
          <p className="gw-meta">
            Acompanhe cada item de pedido pelo fluxo de produção. Arraste os cards entre as colunas.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          {/* Mensagem e menção são contadores DISTINTOS -- mensagem é
              qualquer coisa não lida no chat; menção é só quando alguém
              usou @. Cada botão abre o primeiro item da própria lista; ao
              marcar como lido, o próximo clique já leva pro seguinte. */}
          {chatResumo.length > 0 && (
            <button
              type="button"
              onClick={() => setDetalheId(chatResumo[0].producao_item_id)}
              className="flex items-center gap-1.5 h-9 px-3 rounded-[8px] text-[13px] font-bold text-white shrink-0"
              style={{ backgroundColor: "var(--gw-primary)" }}
              title="Produtos com mensagem não lida"
            >
              <MessageSquare className="h-4 w-4" /> {chatResumo.length}
            </button>
          )}
          {mencoesParaMim.length > 0 && (
            <button
              type="button"
              onClick={() => setDetalheId(mencoesParaMim[0].producao_item_id)}
              className="flex items-center gap-1.5 h-9 px-3 rounded-[8px] text-[13px] font-bold text-white shrink-0"
              style={{ backgroundColor: "var(--gw-danger)" }}
              title="Produtos onde você foi @mencionado"
            >
              @ {mencoesParaMim.length}
            </button>
          )}
          {/* Teste Enviado conta TUDO que está na coluna agora, sem limite
              de tempo -- é aprovação de cliente, precisa ser visto rápido,
              não só depois de dias parado. Clica e vai pro primeiro. */}
          {testeEnviadoPendentes.length > 0 && (
            <button
              type="button"
              onClick={() => setDetalheId(testeEnviadoPendentes[0].producao_id)}
              className="flex items-center gap-1.5 h-9 px-3 rounded-[8px] text-[13px] font-bold text-white shrink-0"
              style={{ backgroundColor: "#BE185D" }}
              title="Ver próximo item em Teste Enviado"
            >
              <Clock className="h-4 w-4" /> {testeEnviadoPendentes.length} em Teste Enviado
            </button>
          )}
          <div
            className={cn(
              "flex items-center gap-1.5 h-9 px-2.5 rounded-[8px] border text-[12px] shrink-0",
              produzirAte ? "border-[var(--gw-primary)] bg-[var(--gw-primary-soft)]" : "border-[var(--gw-border)] bg-white",
            )}
            title="Filtra os pedidos pela data “Produzir até”"
          >
            <span className="font-semibold text-[var(--gw-text-secondary)] whitespace-nowrap">Produzir até</span>
            <span className="text-[var(--gw-text-muted)]">de</span>
            <input
              type="date"
              value={produzirDe}
              onChange={e => setProduzirDe(e.target.value)}
              className="h-7 rounded border border-[var(--gw-border)] px-1 text-[12px] bg-white"
            />
            <span className="text-[var(--gw-text-muted)]">até</span>
            <input
              type="date"
              value={produzirAte}
              min={produzirDe || undefined}
              onChange={e => setProduzirAte(e.target.value)}
              className="h-7 rounded border border-[var(--gw-border)] px-1 text-[12px] bg-white"
            />
            {produzirAte && (
              <button
                type="button"
                onClick={() => { setProduzirAte(""); setProduzirDe(hojeIso()); }}
                className="text-[var(--gw-text-muted)] hover:text-[var(--gw-text)]"
                title="Limpar filtro"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cn(
                  "h-9 inline-flex items-center gap-1.5 rounded-[8px] border px-3 text-[12px] font-semibold transition-colors",
                  pedidosFiltro.length ? "text-white border-transparent" : "bg-white border-[var(--gw-border)] text-[var(--gw-text-secondary)]",
                )}
                style={pedidosFiltro.length ? { backgroundColor: "var(--gw-primary)" } : undefined}
              >
                <ListFilter className="h-3.5 w-3.5" />
                {pedidosFiltro.length === 0 ? `Pedidos no PCP (${pedidosNoPcp.length})`
                  : pedidosFiltro.length === 1 ? `Pedido ${pedidosNoPcp.find(p => p.id === pedidosFiltro[0])?.numero ?? ""}`
                  : `${pedidosFiltro.length} pedidos`}
                {pedidosFiltro.length > 0 && (
                  <span
                    role="button"
                    title="Mostrar todos"
                    onClick={e => { e.stopPropagation(); setPedidosFiltro([]); }}
                    className="ml-0.5 rounded-full hover:bg-white/20 p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </span>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-[340px] p-0" align="start">
              <Command>
                <CommandInput placeholder="Buscar nº do pedido ou cliente..." />
                <CommandList className="max-h-[360px]">
                  <CommandEmpty>Nenhum pedido.</CommandEmpty>
                  <CommandGroup heading={`${pedidosNoPcp.length} pedidos no PCP (sem Coletado e Enviado)`}>
                    {pedidosNoPcp.map(p => {
                      const marcado = pedidosFiltro.includes(p.id);
                      return (
                        <CommandItem
                          key={p.id}
                          value={`${p.numero} ${p.cliente}`}
                          onSelect={() => setPedidosFiltro(prev => marcado ? prev.filter(x => x !== p.id) : [...prev, p.id])}
                          className="flex items-start gap-2"
                        >
                          <span className={cn(
                            "mt-0.5 h-4 w-4 shrink-0 rounded-[4px] border flex items-center justify-center",
                            marcado ? "bg-[var(--gw-primary)] border-[var(--gw-primary)] text-white" : "border-[var(--gw-border)]",
                          )}>
                            {marcado && <Check className="h-3 w-3" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px]"><span className="gw-num font-bold">{p.numero}</span> · {p.cliente}</span>
                            <span className="block text-[11px] text-muted-foreground">
                              <span className={p.produzirAte ? "font-semibold text-foreground" : "font-semibold text-[#B91C1C]"}>Produzir até {p.produzirAte ? dataCurtaSemFuso(p.produzirAte) : "sem data"} · </span>
                              {p.itens} {p.itens === 1 ? "item" : "itens"} · {[...p.colunas].join(", ")}
                            </span>
                          </span>
                        </CommandItem>
                      );
                    })}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <div className="relative">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--gw-text-muted)]" />
            <Input
              value={buscaPedido}
              onChange={e => setBuscaPedido(e.target.value)}
              placeholder="Nº do pedido ou cliente"
              className="pl-8 h-9 w-[200px] text-[13px]"
            />
          </div>
          <div className="flex items-center rounded-[8px] border border-[var(--gw-border)] overflow-hidden text-[12px] font-semibold">
            <button
              type="button"
              onClick={() => setComFotos(true)}
              className={cn("px-3 py-1.5 transition-colors", comFotos ? "text-white" : "bg-white text-[var(--gw-text-secondary)]")}
              style={comFotos ? { backgroundColor: "var(--gw-primary)" } : undefined}
            >
              Com fotos
            </button>
            <button
              type="button"
              onClick={() => setComFotos(false)}
              className={cn("px-3 py-1.5 transition-colors", !comFotos ? "text-white" : "bg-white text-[var(--gw-text-secondary)]")}
              style={!comFotos ? { backgroundColor: "var(--gw-primary)" } : undefined}
            >
              Sem fotos
            </button>
          </div>
          <div className="flex items-center rounded-[8px] border border-[var(--gw-border)] overflow-hidden text-[12px] font-semibold">
            <button
              type="button"
              onClick={() => setAgrupado(true)}
              className={cn("px-3 py-1.5 transition-colors", agrupado ? "text-white" : "bg-white text-[var(--gw-text-secondary)]")}
              style={agrupado ? { backgroundColor: "var(--gw-primary)" } : undefined}
            >
              Agrupado
            </button>
            <button
              type="button"
              onClick={() => setAgrupado(false)}
              className={cn("px-3 py-1.5 transition-colors", !agrupado ? "text-white" : "bg-white text-[var(--gw-text-secondary)]")}
              style={!agrupado ? { backgroundColor: "var(--gw-primary)" } : undefined}
            >
              Desagrupado
            </button>
          </div>
          <span className="gw-meta">{totalItens} item(ns)</span>
          <Button variant="outline" size="sm" onClick={() => loadItems()} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} />
            Atualizar
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex gap-4 overflow-hidden">
          {[0, 1, 2, 3].map(c => (
            <div key={c} className="w-[328px] shrink-0 space-y-3">
              <div className="animate-pulse h-8 rounded-lg bg-muted" />
              {[0, 1].map(i => (
                <div key={i} className="animate-pulse rounded-xl bg-muted" style={{ height: 230 }} />
              ))}
            </div>
          ))}

        </div>
      ) : totalItens === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center shadow-sm">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
            <Boxes className="h-7 w-7 text-muted-foreground/50" />
          </div>
          <p className="text-muted-foreground">Nenhum item de produção encontrado.</p>
        </div>
      ) : (
        <div
          ref={boardRef}
          className="w-full pcp-scroll"
          style={{
            overflowX: "auto",
            overflowY: "hidden",
            width: "100%",
            paddingBottom: 12,
            /* Altura fixa do quadro: as colunas nunca empurram a barra para fora da tela */
            height: "calc(100vh - 220px)",
            minHeight: 480,
          }}
        >
          <div
            style={{
              display: "flex",
              gap: 16,
              alignItems: "stretch",
              width: "max-content",
              height: "100%",
            }}
          >

            {STATUS_COLS.map(col => {
              const items = byStatus[col.value] || [];
              const somaQtd = items.reduce((s, r) => s + Number(r.quantidade ?? 0), 0);
              const isOver = dragOverStatus === col.value;
              const emFoco = colunaFoco === col.value;
              const modoOrdem: OrdemColuna = ordemColuna[col.value] ?? "etapa";
              return (
                <div
                  key={col.value}
                  onDragOver={e => { e.preventDefault(); setDragOverStatus(col.value); }}
                  onDragLeave={() => setDragOverStatus(prev => (prev === col.value ? null : prev))}
                  onDrop={e => {
                    e.preventDefault();
                    const dado = e.dataTransfer.getData("text/plain");
                    if (dado.startsWith("pedido:")) {
                      const [, pedidoId, origem] = dado.split(":");
                      handleDropPedido(col.value, pedidoId, origem);
                    } else {
                      handleDrop(col.value, dado);
                    }
                  }}
                  style={{ width: 328, flexShrink: 0, height: "100%", ...(emFoco ? ({ "--tw-ring-color": col.color } as React.CSSProperties) : {}) }}
                  className={cn(
                    "rounded-xl border transition-colors flex flex-col overflow-hidden",
                    emFoco && "ring-2 ring-offset-1",
                    isOver ? "border-[#2563EB] bg-[#2563EB]/5" : "border-[var(--gw-border)] bg-white/60"
                  )}
                >
                  <div
                    className="flex items-center justify-between gap-2 px-4 py-2.5 shrink-0"
                    style={{ backgroundColor: col.corFundo }}
                  >
                    {/* Fundo pastel, texto/badge na cor forte da coluna --
                        nome inteiro sempre, quebra em duas linhas em vez de
                        virar "Aguardando Me…". A cor vai inline porque é
                        por-coluna, não dá pra vir de classe fixa. */}
                    <span className="gw-title text-[14px] leading-tight" style={{ fontWeight: 700, color: col.color }}>{col.label}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className="gw-body text-[11px] rounded-full px-2 py-0.5 whitespace-nowrap"
                        style={{ backgroundColor: "rgba(255,255,255,.6)", color: col.color, fontWeight: 700 }}
                      >
                        {items.length} · {somaQtd} un.
                      </span>
                      {/* Ordenação — só desta coluna; padrão "mais tempo na
                          etapa". Estado local (useState), não é gravado em
                          lugar nenhum. */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            title={`Ordenar por: ${ORDEM_COLUNA_ROTULO[modoOrdem]}`}
                            className="h-6 w-6 rounded-full flex items-center justify-center hover:bg-white/60 transition-colors"
                            style={{ color: col.color }}
                          >
                            <ArrowUpDown className="h-3.5 w-3.5" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          {(Object.keys(ORDEM_COLUNA_ROTULO) as OrdemColuna[]).map(modo => (
                            <DropdownMenuItem
                              key={modo}
                              onClick={() => setOrdemColuna(prev => ({ ...prev, [col.value]: modo }))}
                              className={cn("gap-2", modo === modoOrdem && "font-semibold")}
                            >
                              {modo === modoOrdem && <Check className="h-3.5 w-3.5" />}
                              <span className={modo === modoOrdem ? "" : "ml-[22px]"}>{ORDEM_COLUNA_ROTULO[modo]}</span>
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      {/* "Olho" — modo foco: some com as outras colunas, só
                          local a quem clicou (não afeta outros usuários). */}
                      <button
                        type="button"
                        title={emFoco ? "Mostrar todas as colunas" : "Ver só esta coluna"}
                        onClick={() => setColunaFoco(prev => (prev === col.value ? null : col.value))}
                        className="h-6 w-6 rounded-full flex items-center justify-center hover:bg-white/60 transition-colors"
                        style={{ color: col.color, backgroundColor: emFoco ? "rgba(255,255,255,.6)" : undefined }}
                      >
                        {emFoco ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                  {/* Rolagem vertical acontece por coluna. No modo foco, as
                      OUTRAS colunas continuam existindo (cabeçalho, contagem,
                      drop-target) -- só os cards somem, porque a produção
                      ainda precisa arrastar item pra elas ("é para
                      desaparecer apenas os pedidos/produtos das outras
                      etapas, mas a coluna permanece"). */}
                  <div className="p-2 space-y-2 flex-1 min-h-0 overflow-y-auto pcp-col-scroll">

                    {colunaFoco && !emFoco ? (
                      <div className="h-[96px] rounded-lg border border-dashed border-[var(--gw-border)] flex flex-col items-center justify-center gap-1 gw-meta text-[11px] text-[var(--gw-text-muted)]">
                        <span>{items.length} {items.length === 1 ? "item oculto" : "itens ocultos"}</span>
                        <span>Solte aqui para mover</span>
                      </div>
                    ) : items.length === 0 ? (
                      <div className="h-[96px] rounded-lg border border-dashed border-[var(--gw-border)] flex items-center justify-center gw-meta text-[11px] text-[var(--gw-text-muted)]">
                        Sem itens nesta etapa
                      </div>
                    ) : (() => {
                      const renderCard = (row: PcpRow) => (
                        <PcpCard
                          key={row.producao_id}
                          row={row}
                          indice={indices[row.producao_id]?.i ?? 1}
                          total={indices[row.producao_id]?.total ?? 1}
                          primeiroDoPedido={items.find(x => x.pedido_id === row.pedido_id)?.producao_id === row.producao_id}
                          dragging={draggingId === row.producao_id}
                          saving={savingId === row.producao_id}
                          atrasado={horasUteisDesde(row.etapa_desde) > LIMITE_ATENCAO_HORAS_UTEIS}
                          critico={(row.horas_na_etapa ?? 0) / 24 > LIMITE_CRITICO_DIAS_CORRIDOS}
                          highlight={!!hoverPedido && hoverPedido === row.pedido_id}
                          comFotos={comFotos}
                          onHover={setHoverPedido}
                          onComprado={registrarCompra}
                          onDespachar={abrirDespachoModal}
                          onImprimirOP={imprimirOP}
                          onAgrupar={abrirAgrupamento}
                          onDesagrupar={desfazerAgrupamento}
                          onInserirMedidas={r => setExpedicaoModal({ row: r, target: "aguardando_coleta" })}
                          imprimindoOP={imprimindoOP === row.producao_id}
                          chat={chatResumoPorItem.get(row.producao_id)}
                          mencoes={mencoesPorItem.get(row.producao_id) ?? []}
                          contato={contatosPedido.get(row.pedido_id)}
                          onDragStart={() => setDraggingId(row.producao_id)}
                          onDragEnd={() => setDraggingId(null)}
                          onOpen={() => setDetalheId(row.producao_id)}
                        />
                      );
                      // Só as primeiras colunas agrupam: dali em diante cada produto
                      // tem suas próprias etiquetas (galpão/terceirizada, volumes).
                      if (!agrupado || !COLUNAS_AGRUPAVEIS.includes(col.value)) return items.map(renderCard);

                      // Modo agrupado: um card por pedido nesta coluna (as linhas do
                      // mesmo pedido já saem juntas e em ordem de byStatus).
                      const grupos: { pedidoId: string; rows: PcpRow[] }[] = [];
                      for (const r of items) {
                        const g = grupos[grupos.length - 1];
                        if (g && g.pedidoId === r.pedido_id) g.rows.push(r);
                        else grupos.push({ pedidoId: r.pedido_id, rows: [r] });
                      }
                      return grupos.flatMap(g => {
                        const chave = `${col.value}:${g.pedidoId}`;
                        const aberto = expandidos.has(chave);
                        const primeiro = g.rows[0];
                        // Pedido já separado em etapas diferentes: some o card do
                        // pedido e ficam só os produtos avulsos. Voltam a se agrupar
                        // quando todos estiverem de novo na mesma coluna.
                        // Em Inserir Medidas os produtos do mesmo pedido sempre se agrupam
                        // (o pedido segue junto para a Expedição), mesmo que parte dele
                        // ainda esteja em etapas anteriores.
                        // Na Expedição o pedido sempre vira um card só (mesmo com parte
                        // dos produtos ainda faltando — aí o card mostra "FALTA X
                        // PRODUTOS"): o vendedor gera a etiqueta do pedido todo.
                        const totalPedido = indices[primeiro.producao_id]?.total ?? g.rows.length;
                        const faltamExp = col.value === "aguardando_coleta" ? faltamChegarNaExpedicao(g.pedidoId) : 0;
                        const soltos = (col.value === "inserir_medidas" || col.value === "producao_finalizada")
                          ? g.rows.length < 2
                          : col.value === "aguardando_coleta"
                            ? g.rows.length + faltamExp < 2
                            : g.rows.length < totalPedido;
                        if (soltos) {
                          return g.rows.map(renderCard);
                        }
                        return (
                          <div key={chave}>
                            <PcpPedidoCard
                              rows={g.rows}
                              coluna={col.value}
                              totalPedido={totalPedido}
                              faltamExpedicao={faltamExp}
                              onDespachar={abrirDespachoModal}
                              cor={corDoPedido(primeiro)}
                              comFotos={comFotos}
                              vendedorNome={primeiro.pedido_vendedor_nome}
                              contato={contatosPedido.get(g.pedidoId)}
                              expandido={aberto}
                              onAlternar={() => alternarExpandido(chave)}
                              dragging={draggingId === `pedido:${g.pedidoId}:${col.value}`}
                              highlight={!!hoverPedido && hoverPedido === g.pedidoId}
                              atrasado={g.rows.some(r => horasUteisDesde(r.etapa_desde) > LIMITE_ATENCAO_HORAS_UTEIS)}
                              critico={g.rows.some(r => (r.horas_na_etapa ?? 0) / 24 > LIMITE_CRITICO_DIAS_CORRIDOS)}
                              imprimindoOP={imprimindoOP === primeiro.producao_id}
                              onImprimirOP={() => imprimirOP(primeiro)}
                              onHover={setHoverPedido}
                              onDragStart={() => setDraggingId(`pedido:${g.pedidoId}:${col.value}`)}
                              onDragEnd={() => setDraggingId(null)}
                            />
                            {aberto && (
                              <div className="mt-1.5 ml-2.5 pl-2 space-y-2 border-l-2" style={{ borderColor: corDoPedido(primeiro) }}>
                                {g.rows.map(renderCard)}
                              </div>
                            )}
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>


      )}

      {/* Painel de detalhe do item — popup centralizado, largo (landscape),
          3 colunas pra caber bastante informação sem precisar rolar tanto. */}
      <Dialog open={!!detalhe} onOpenChange={open => !open && setDetalheId(null)}>
        <DialogContent
          className="p-0 gap-0 overflow-hidden rounded-[12px] border-[var(--gw-border)] bg-white"
          style={{ maxWidth: 1400, width: "96vw", maxHeight: "92vh", boxShadow: "var(--gw-shadow-lg)" }}
        >
          {detalhe && (
            <div className="grid grid-rows-[auto_1fr] max-h-[88vh]">
              <DialogHeader className="px-4 md:px-6 py-3 md:py-4 border-b border-[var(--gw-border)] text-left">
                {/* Celular: o X do canto fica embaixo do assistente flutuante -- botão de voltar visível. */}
                <button
                  type="button"
                  onClick={() => setDetalheId(null)}
                  className="md:hidden -ml-1 mb-2 self-start inline-flex items-center gap-1 rounded-lg border border-[var(--gw-border)] bg-white px-2.5 py-1.5 text-[13px] font-semibold text-[var(--gw-primary)] active:bg-[var(--gw-surface-alt)]"
                >
                  <ArrowLeft className="h-4 w-4" /> Voltar
                </button>
                <DialogTitle className="flex items-center gap-3 pr-8 text-left">
                  {/* Número clicável: abre a página do pedido deste item. */}
                  <a
                    href={`/sistema/pedidos/${detalhe.pedido_id}`}
                    onClick={e => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // nova aba: deixa o navegador
                      e.preventDefault();
                      setDetalheId(null);
                      navigate(`/sistema/pedidos/${detalhe.pedido_id}`);
                    }}
                    title="Abrir o pedido"
                    className="rounded-[4px] hover:underline decoration-[var(--gw-primary)] underline-offset-4 hover:text-[var(--gw-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--gw-primary)]"
                  >
                    <OrderNumber value={detalhe.pedido_numero} />
                  </a>
                  <span className="gw-title text-[15px] truncate">{detalhe.cliente || "—"}</span>
                  <StatusPill status={detalhe.status} />
                  <span className="flex-1" />
                  <VendedorAvatar nome={detalhe.pedido_vendedor_nome} />
                </DialogTitle>
              </DialogHeader>

              <div className="grid md:grid-cols-[360px_1fr_260px] min-h-0 overflow-hidden">
                {/* Coluna 1 — imagem */}
                <div className="bg-[var(--gw-surface-alt)] p-4 overflow-y-auto border-r border-[var(--gw-border)]">
                  {detalhe.mockup_url || detalhe.imagem_catalogo_url ? (
                    <>
                      <img
                        src={sizedImage(detalhe.mockup_url || detalhe.imagem_catalogo_url!, 640)}
                        alt={detalhe.produto_nome || ""}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-[260px] object-contain bg-white rounded-lg border border-[var(--gw-border)]"
                      />
                      <a
                        href={detalhe.mockup_url || detalhe.imagem_catalogo_url!}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block text-[12px] font-medium text-[var(--gw-primary)] hover:underline"
                      >
                        Abrir imagem em tamanho original
                      </a>
                    </>
                  ) : (
                    <div className="w-full h-[260px] rounded-lg bg-white border border-[var(--gw-border)] flex items-center justify-center">
                      <Package className="h-10 w-10 text-[var(--gw-text-muted)]" />
                    </div>
                  )}

                  {detalhe.mockup_url && detalhe.imagem_catalogo_url &&
                    detalhe.imagem_catalogo_url !== detalhe.mockup_url && (
                      <div className="mt-4">
                        <p className="gw-meta text-[10px] font-bold uppercase text-[var(--gw-text-muted)] mb-1">
                          Foto de catálogo
                        </p>
                        <img
                          src={sizedImage(detalhe.imagem_catalogo_url, 320)}
                          alt=""
                          width={96}
                          height={96}
                          loading="lazy"
                          decoding="async"
                          className="w-[96px] h-[96px] object-contain bg-white rounded-lg border border-[var(--gw-border)]"
                        />
                      </div>
                    )}

                  <div className="mt-4 space-y-3">
                    <p className="nome-produto gw-title text-[15px]">{nomeProduto(detalhe.produto_nome) || "—"}</p>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        ["Quantidade", `${detalhe.quantidade ?? 0} un`],
                        ["Técnica", detalhe.tecnica_nome || "—"],
                      ].map(([k, v]) => (
                        <div key={k as string}>
                          <p className="gw-label">{k}</p>
                          <p className="gw-body text-[13px] text-[var(--gw-text)] capitalize truncate">{String(v)}</p>
                        </div>
                      ))}
                    </div>
                    {/* Produzir até -- do pedido inteiro; muda aqui e no pedido. */}
                    {(() => {
                      const atual = detalhe.pedido_data_despacho?.slice(0, 10) ?? "";
                      const valor = produzirAteEdit || atual;
                      const mudou = !!produzirAteEdit && produzirAteEdit !== atual;
                      return (
                        <div>
                          <p className="gw-label">Produzir até</p>
                          <div className="flex items-center gap-2 mt-1">
                            <Input
                              type="date"
                              value={valor}
                              onChange={e => setProduzirAteEdit(e.target.value)}
                              className="h-9 w-[160px] text-[13px] bg-white"
                              disabled={salvandoProduzirAte}
                            />
                            {mudou && (
                              <>
                                <Button
                                  size="sm"
                                  className="h-9"
                                  disabled={salvandoProduzirAte}
                                  onClick={async () => { await salvarProduzirAte(detalhe, produzirAteEdit); setProduzirAteEdit(""); }}
                                >
                                  {salvandoProduzirAte ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salvar"}
                                </Button>
                                <Button size="sm" variant="ghost" className="h-9 px-2" disabled={salvandoProduzirAte} onClick={() => setProduzirAteEdit("")}>
                                  <X className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--gw-text-muted)] mt-1">Vale para o pedido inteiro e fica no histórico.</p>
                        </div>
                      );
                    })()}
                    {TERCEIRIZADA_TRIGGER.includes(detalhe.local_producao) && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => { setDetalheId(null); openGalpaoTerceirizadaModal(detalhe, colunaDoStatus(detalhe) as PcpStatus); }}
                      >
                        <ShoppingBag className="h-4 w-4 mr-2" /> Dados da terceirizada
                      </Button>
                    )}
                  </div>
                </div>

                {/* Coluna 2 — etiquetas, teste, produção, observação, GiftChat.
                    Flex-col em vez de overflow-y-auto solto: o topo (etiquetas
                    até produção) ocupa só o espaço que precisa, sem rolagem
                    própria, e o GiftChat preenche TODO o resto -- só ele rola,
                    em vez da coluna inteira rolar junto com ele. */}
                <div className="flex flex-col min-h-0 overflow-hidden border-r border-[var(--gw-border)]">
                <div ref={rolagemTopoDetalheRef} className={cn(
                  "shrink-0 overflow-y-auto",
                  ETAPAS_ENVIO.includes(colunaDoStatus(detalhe)) ? "max-h-[58vh]" : "max-h-[38vh]",
                )}>
                  {ETAPAS_ENVIO.includes(colunaDoStatus(detalhe)) && (
                    <PainelEnvioPedido pedidoId={detalhe.pedido_id} />
                  )}
                  {/* Etiquetas */}
                  <div className="px-5 py-2.5 border-b border-[var(--gw-border)] space-y-1.5">
                    <Label className="gw-label flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5" /> Etiquetas
                    </Label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(detalhe.tags ?? []).map(t => (
                        <span
                          key={t}
                          className="gw-body inline-flex items-center gap-1 text-[13px] rounded-full pl-3 pr-1.5 py-1"
                          style={{ backgroundColor: corDaTag(t), color: "#FFFFFF", fontWeight: 700 }}
                        >
                          {rotuloTag(t)}
                          <button
                            type="button"
                            onClick={() => removerTag(detalhe, t)}
                            className="rounded-full p-0.5 hover:bg-white/20"
                            aria-label={`Remover etiqueta ${t}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      {(detalhe.tags ?? []).length === 0 && (
                        <span className="gw-body text-[13px] text-[var(--gw-text-muted)]">Nenhuma etiqueta</span>
                      )}
                    </div>
                    {/* Aguardando Teste Galpão: atalhos das pendências mais comuns. */}
                    {colunaDoStatus(detalhe) === "teste_fisico" && (
                      <div className="flex flex-wrap gap-1.5">
                        {TAGS_PENDENCIA_TESTE.map(t => {
                          const tem = (detalhe.tags ?? []).includes(t);
                          return (
                            <button
                              key={t}
                              type="button"
                              onClick={() => (tem
                                ? salvarTags(detalhe, (detalhe.tags ?? []).filter(x => x !== t))
                                : adicionarTag(detalhe, t))}
                              className="h-8 rounded-[6px] border px-2.5 text-[11px] font-bold transition-colors"
                              style={tem
                                ? { backgroundColor: corDaTag(t), borderColor: corDaTag(t), color: "#FFFFFF" }
                                : { backgroundColor: "#FFFFFF", borderColor: corDaTag(t), color: corDaTag(t) }}
                            >
                              {tem ? "✓ " : "+ "}{t}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <EtiquetaCombobox
                      opcoes={todasTags}
                      onSelect={nome => adicionarTag(detalhe, nome)}
                    />
                  </div>

                  {/* O.P. terceirizada — só quando o item vai pra terceirizada. */}
                  {(detalhe.local_producao === "terceirizada"
                    || (detalhe.tags ?? []).some(t => t.toUpperCase().startsWith(TAG_TERCEIRIZADA_PREFIXO))) && (
                    <div className="px-5 py-4 border-b border-[var(--gw-border)] space-y-2.5">
                      <p className="gw-label flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5" /> Ordem de produção terceirizada
                      </p>
                      {opLink && (
                        <div className="rounded-lg border border-[var(--gw-border)] bg-[var(--gw-surface-alt)] p-2.5 space-y-1.5">
                          <p className="text-[12px] text-[var(--gw-text-secondary)]">
                            Logo com <strong>{Number(opLink.dimensao_cm).toLocaleString("pt-BR")} cm</strong> de {opLink.dimensao_tipo} ·
                            válido até {new Date(opLink.expira_em).toLocaleDateString("pt-BR")}
                          </p>
                          <div className="flex items-center gap-2">
                            <Input readOnly value={urlOpTerceirizada(opLink.id)} className="h-8 text-[12px]" onFocus={e => e.currentTarget.select()} />
                            <Button
                              size="sm" variant="outline" className="h-8 shrink-0"
                              onClick={async () => {
                                try { await navigator.clipboard.writeText(urlOpTerceirizada(opLink.id)); toast.success("Link copiado."); }
                                catch { toast.error("Não foi possível copiar."); }
                              }}
                            >
                              Copiar
                            </Button>
                            <Button size="sm" variant="outline" className="h-8 shrink-0" asChild>
                              <a href={urlOpTerceirizada(opLink.id)} target="_blank" rel="noreferrer">Abrir</a>
                            </Button>
                          </div>
                        </div>
                      )}
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*,application/pdf,.ai,.cdr,.eps,.svg"
                        className="hidden"
                        onChange={e => void handleTrocarLogo(e, detalhe)}
                      />
                      <div className="flex items-center gap-3 rounded-lg border border-[var(--gw-border)] p-2.5">
                        {logoDoItem(detalhe) && /\.(jpe?g|png|webp|gif|svg)(\?|$)/i.test(logoDoItem(detalhe)!) ? (
                          <img src={logoDoItem(detalhe)!} alt="Logo" className="h-12 w-12 rounded object-contain bg-white border border-[var(--gw-border)] shrink-0" />
                        ) : (
                          <span className="h-12 w-12 rounded border border-dashed border-[var(--gw-border)] flex items-center justify-center shrink-0">
                            <FileText className="h-5 w-5 text-[var(--gw-text-muted)]" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] font-semibold">Logo do cliente</p>
                          <p className="text-[11.5px] truncate" style={{ color: logoDoItem(detalhe) ? "var(--gw-text-secondary)" : "var(--gw-warning)" }}>
                            {logoDoItem(detalhe)
                              ? decodeURIComponent(logoDoItem(detalhe)!.split("/").pop() || "arquivo")
                              : "Nenhuma logo — anexe aqui para ela ir no link"}
                          </p>
                        </div>
                        <Button size="sm" variant="outline" className="h-8 shrink-0" onClick={() => logoInputRef.current?.click()} disabled={enviandoLogo}>
                          {enviandoLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : logoDoItem(detalhe) ? "Trocar logo" : "Anexar logo"}
                        </Button>
                      </div>
                      <div className="flex items-end gap-2">
                        <div className="space-y-1">
                          <Label className="text-[11px]">Medida da logo</Label>
                          <Select value={opDimTipo} onValueChange={v => setOpDimTipo(v as "largura" | "altura")}>
                            <SelectTrigger className="h-9 w-[120px]"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="largura">Largura</SelectItem>
                              <SelectItem value="altura">Altura</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px]">cm</Label>
                          <Input
                            inputMode="decimal"
                            value={opDimCm}
                            onChange={e => setOpDimCm(e.target.value)}
                            placeholder="Ex.: 5"
                            className="h-9 w-[80px]"
                          />
                        </div>
                        <Button size="sm" className="h-9" onClick={() => void gerarOpTerceirizada(detalhe)} disabled={opGerando}>
                          {opGerando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                          {opLink ? "Gerar novo link" : "Gerar link"}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Observação fixa do vendedor -- nomes a personalizar etc.
                      Segue o pedido por todas as etapas, separada do chat
                      (que é conversa; isto é instrução que não pode rolar
                      pra fora de vista). */}
                  {(detalhe.pedido_observacoes || detalhe.item_observacao || nomesDoItem({ nomes: detalhe.item_nomes }).length > 0) && (
                    <div className="px-5 py-4 border-b border-[var(--gw-border)] space-y-1.5">
                      <p className="gw-label flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5" /> Observação
                      </p>
                      <div className="max-h-[160px] overflow-y-auto space-y-1.5 pr-1">
                      {detalhe.pedido_observacoes && (
                        <div className="rounded-[10px] bg-[var(--gw-surface-alt)] border border-[var(--gw-border)] px-3 py-2">
                          <p className="gw-label mb-0.5">Observação do pedido</p>
                          <p className="gw-body text-[13px] text-[var(--gw-text)] whitespace-pre-wrap">
                            {detalhe.pedido_observacoes}
                          </p>
                        </div>
                      )}
                      {detalhe.item_observacao && (
                        <div className="rounded-[10px] bg-[var(--gw-surface-alt)] border border-[var(--gw-border)] px-3 py-2">
                          <p className="gw-label mb-0.5">Observação do item</p>
                          <p className="gw-body text-[13px] text-[var(--gw-text)] whitespace-pre-wrap">
                            {detalhe.item_observacao}
                          </p>
                        </div>
                      )}
                      </div>
                      <NomesLeitura nomes={nomesDoItem({ nomes: detalhe.item_nomes })} />
                    </div>
                  )}

                  {/* Teste físico — só aparece na etapa certa, ou depois de já
                      ter anexo (pra continuar visível como registro). */}
                  {(detalhe.coluna_pcp === "teste_fisico" || detalhe.coluna_pcp === "teste_fisico_terceirizada"
                    || detalhe.coluna_pcp === "teste_enviado" || detalhe.teste_anexo_url) && (
                    <div ref={secaoTesteRef} className="px-5 py-4 border-b border-[var(--gw-border)] space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <p className="gw-label flex items-center gap-1.5">
                          <Camera className="h-3.5 w-3.5" /> Teste físico
                        </p>
                        {(() => {
                          const ct = contatosPedido.get(detalhe.pedido_id);
                          const fone = formatTelefone(ct?.telefone ?? null);
                          if (!fone) return null;
                          return (
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="flex items-center gap-1 text-[12px] text-[var(--gw-text-secondary)] min-w-0">
                                <Phone className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                                <span className="truncate">
                                  {ct?.nome && <span className="font-semibold">{ct.nome} · </span>}
                                  <span className="gw-num">{fone}</span>
                                </span>
                              </span>
                              <BotaoCopiar
                                grande
                                rotulo="Copiar WhatsApp"
                                icone={<Copy className="h-3 w-3 shrink-0" />}
                                onCopiar={() => copiarTelefone(ct?.telefone ?? null)}
                              />
                            </div>
                          );
                        })()}
                      </div>
                      {detalhe.teste_anexo_url ? (
                        <div className="flex items-center gap-3">
                          <img
                            src={sizedImage(detalhe.teste_anexo_url, 96)}
                            alt="Foto do teste"
                            className="w-16 h-16 rounded-lg object-cover border border-[var(--gw-border)] shrink-0"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-[12px] text-[var(--gw-text-muted)]">
                              Enviado {formatDateTime(detalhe.teste_enviado_em)}
                            </p>
                            <div className="flex items-center gap-2 flex-wrap">
                              <a
                                href={detalhe.teste_anexo_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--gw-primary)] hover:underline"
                              >
                                <Download className="h-3 w-3" /> Baixar para enviar ao cliente
                              </a>
                              <BotaoCopiar
                                grande
                                rotulo="Copiar imagem"
                                icone={<Copy className="h-3 w-3 shrink-0" />}
                                titulo="Copia a foto: é só colar (Ctrl+V) no WhatsApp do cliente"
                                onCopiar={() => copiarFotoTeste(detalhe.teste_anexo_url!)}
                              />
                              <button
                                type="button"
                                onClick={() => abrirSeletorTeste(detalhe)}
                                disabled={enviandoTeste}
                                className="text-[12px] font-medium text-[var(--gw-text-secondary)] hover:underline disabled:opacity-50"
                              >
                                Trocar foto
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => abrirSeletorTeste(detalhe)} disabled={enviandoTeste}>
                          {enviandoTeste ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                          Anexar foto do teste
                        </Button>
                      )}

                      {/* Aprovação/recusa é ação do VENDEDOR (ele que sabe se o
                          cliente aprovou), não da produção. */}
                      {(detalhe.tags ?? []).includes(TAG_TESTE_APROVADO) ? (
                        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "var(--gw-success)" }}>
                          <CheckCircle2 className="h-4 w-4" /> Teste aprovado pelo cliente
                        </span>
                      ) : (detalhe.tags ?? []).includes(TAG_TESTE_RECUSADO) ? (
                        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "var(--gw-danger)" }}>
                          <X className="h-4 w-4" /> Teste recusado — anexe um novo teste quando refeito
                        </span>
                      ) : (detalhe.coluna_pcp === "teste_enviado" || (detalhe.tags ?? []).includes(TAG_TESTE_ENVIADO) || (detalhe.tags ?? []).includes(TAG_TESTE_REFEITO)) && (
                        <div className="flex items-center gap-2">
                          <Button size="sm" onClick={() => aprovarTeste(detalhe)} style={{ backgroundColor: "var(--gw-success)" }}>
                            <CheckCircle2 className="h-4 w-4 mr-2" /> Cliente aprovou
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => { setRecusaMotivo(""); setRecusaModal(detalhe); }} style={{ color: "var(--gw-danger)", borderColor: "var(--gw-danger)" }}>
                            <X className="h-4 w-4 mr-2" /> Cliente recusou
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Produção concluída — foto ou vídeo do pedido 100% pronto.
                      Aparece nas duas colunas de produção (galpão e
                      terceirizada) e também em Produzido, pra poder trocar o
                      anexo depois se precisar. */}
                  {(detalhe.coluna_pcp === "em_producao" || detalhe.coluna_pcp === "em_producao_terceirizada" ||
                    detalhe.coluna_pcp === "produzido" || detalhe.producao_anexo_url) && (
                    <div className="px-5 py-4 border-b border-[var(--gw-border)] space-y-2.5">
                      <p className="gw-label flex items-center gap-1.5">
                        <Video className="h-3.5 w-3.5" /> Produção concluída (foto ou vídeo)
                      </p>
                      {detalhe.producao_anexo_url ? (
                        <div className="flex items-center gap-3">
                          {detalhe.producao_anexo_tipo === "video" ? (
                            <video
                              src={detalhe.producao_anexo_url}
                              className="w-16 h-16 rounded-lg object-cover border border-[var(--gw-border)] shrink-0 bg-black"
                              muted
                            />
                          ) : (
                            <img
                              src={sizedImage(detalhe.producao_anexo_url, 96)}
                              alt="Produto pronto"
                              className="w-16 h-16 rounded-lg object-cover border border-[var(--gw-border)] shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-[12px] text-[var(--gw-text-muted)]">
                              Enviado {formatDateTime(detalhe.producao_anexo_em)}
                            </p>
                            <div className="flex items-center gap-2 flex-wrap">
                              <a
                                href={detalhe.producao_anexo_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--gw-primary)] hover:underline"
                              >
                                <Download className="h-3 w-3" /> Baixar para enviar ao cliente
                              </a>
                              <button
                                type="button"
                                onClick={() => abrirSeletorProducaoAnexo(detalhe)}
                                disabled={enviandoProducaoAnexo}
                                className="text-[12px] font-medium text-[var(--gw-text-secondary)] hover:underline disabled:opacity-50"
                              >
                                Trocar
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => abrirSeletorProducaoAnexo(detalhe)} disabled={enviandoProducaoAnexo}>
                          {enviandoProducaoAnexo ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                          Anexar foto ou vídeo
                        </Button>
                      )}
                    </div>
                  )}

                </div>

                  {/* GiftChat -- chat de verdade, separado da observação
                      fixa (que mora logo acima, embaixo dos dados da
                      terceirizada). Fundo no tom clássico do WhatsApp pra
                      ficar claro que é conversa, não é mais um campo de
                      formulário. flex-1: preenche todo o resto da coluna,
                      é a única parte que rola. */}
                  <div className="px-5 py-3 flex flex-col gap-2 flex-1 min-h-[140px]">
                    <p className="gw-label flex items-center gap-1.5 shrink-0">
                      <MessageSquare className="h-3.5 w-3.5" /> GiftChat
                    </p>

                    <div
                      className="space-y-1.5 flex-1 min-h-0 overflow-y-auto rounded-[10px] p-2.5"
                      style={{ backgroundColor: "#E5DDD5" }}
                    >
                      {comentarios.length === 0 ? (
                        <p className="gw-body text-[13px] text-[var(--gw-text-muted)] text-center py-6">
                          Nenhuma mensagem ainda. Escreva a primeira abaixo.
                        </p>
                      ) : (
                        comentarios.map(c => {
                          const minha = !!meuUserId && c.autor_id === meuUserId;
                          const nome = c.autor_nome
                            || (c.autor_email && c.autor_email.toLowerCase() === (emailUsuario ?? "").toLowerCase() ? nomeUsuario : null)
                            || (c.autor_email ? c.autor_email.split("@")[0] : "Sistema");
                          return (
                            <div key={c.id} className={cn("flex", minha ? "justify-end" : "justify-start")}>
                              <div
                                className={cn(
                                  "max-w-[82%] rounded-[12px] px-3 py-1.5 shadow-sm",
                                  minha ? "bg-[var(--gw-primary)] text-white rounded-br-[3px]" : "bg-white border border-[var(--gw-border)] rounded-bl-[3px]",
                                )}
                              >
                                {!minha && (
                                  <p className="text-[11.5px] font-bold text-[var(--gw-primary)]">{nome}</p>
                                )}
                                <p className={cn("text-[13.5px] whitespace-pre-wrap leading-snug", minha ? "text-white" : "text-[var(--gw-text)]")}>
                                  {c.mensagem}
                                </p>
                                <p className={cn("text-[10px] mt-0.5 text-right", minha ? "text-white/70" : "text-[var(--gw-text-muted)]")}>
                                  {new Date(c.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                                </p>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="relative shrink-0">
                      {mencaoAberta && opcoesMencao.length > 0 && (
                        <div className="absolute bottom-full left-0 right-0 mb-1 rounded-[8px] border border-[var(--gw-border)] bg-white shadow-lg overflow-hidden z-10">
                          {opcoesMencao.map(u => (
                            <button
                              key={u.user_id}
                              type="button"
                              onClick={() => inserirMencao(u.nome)}
                              className="w-full text-left px-3 py-1.5 text-[13px] hover:bg-[var(--gw-surface-alt)]"
                            >
                              @{u.nome}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="flex items-end gap-2">
                        <Textarea
                          value={novoComentario}
                          onChange={e => { setNovoComentario(e.target.value); setMencaoAberta(CHAT_MENTION_REGEX.test(e.target.value)); }}
                          onKeyDown={e => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              enviarComentario();
                            }
                          }}
                          placeholder="Escreva uma mensagem… use @ pra marcar alguém"
                          rows={2}
                          className="text-[13px] resize-none"
                        />
                        <Button
                          size="sm"
                          onClick={enviarComentario}
                          disabled={enviandoComentario || !novoComentario.trim()}
                        >
                          {enviandoComentario
                            ? <Loader2 className="h-4 w-4 animate-spin" />
                            : <Send className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Coluna 3 — anexos (unificados) + histórico */}
                <div className="overflow-y-auto">
                  {/* Anexos do pedido — o que já foi anexado na tela de criar/
                      editar pedido (arte de personalização do item + anexos
                      gerais do pedido). Só leitura aqui: pra trocar, edita no
                      pedido — é de lá que vem. */}
                  {(artesDoItem({ arteAnexoUrl: detalhe.arte_anexo_url ?? undefined, artesAnexos: detalhe.artes_anexos ?? undefined }).length > 0
                    || (detalhe.pedido_anexos?.length ?? 0) > 0) && (
                    <div className="px-5 py-4 border-b border-[var(--gw-border)] space-y-2">
                      <p className="gw-label flex items-center gap-1.5">
                        <Paperclip className="h-3.5 w-3.5" /> Anexos do pedido
                      </p>
                      <div className="space-y-1.5">
                        {artesDoItem({ arteAnexoUrl: detalhe.arte_anexo_url ?? undefined, artesAnexos: detalhe.artes_anexos ?? undefined }).map(a => (
                          <a
                            key={a.url}
                            href={a.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-2.5 rounded-[8px] border border-[var(--gw-border)] px-2.5 py-2 hover:border-[var(--gw-border-strong)]"
                          >
                            <FileText className="h-8 w-8 p-1.5 rounded bg-[var(--gw-surface-alt)] text-[var(--gw-text-secondary)] shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-[12px] font-semibold text-[var(--gw-text)] truncate">{a.nome || "Arte de personalização"}</p>
                              <p className="text-[11px] text-[var(--gw-text-muted)]">Arte anexada no item do pedido</p>
                            </div>
                            <Download className="h-4 w-4 shrink-0 text-[var(--gw-primary)]" />
                          </a>
                        ))}
                        {(detalhe.pedido_anexos ?? []).map(a => (
                          <a
                            key={a.url}
                            href={a.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-2.5 rounded-[8px] border border-[var(--gw-border)] px-2.5 py-2 hover:border-[var(--gw-border-strong)]"
                          >
                            <FileText className="h-8 w-8 p-1.5 rounded bg-[var(--gw-surface-alt)] text-[var(--gw-text-secondary)] shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-[12px] font-semibold text-[var(--gw-text)] truncate">{a.nome}</p>
                              <p className="text-[11px] text-[var(--gw-text-muted)]">Anexo geral do pedido</p>
                            </div>
                            <Download className="h-4 w-4 shrink-0 text-[var(--gw-primary)]" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Despacho — nota fiscal + etiqueta de envio + transportadora.
                      Mesma ação do botão no card, só que acessível também
                      por quem já está com o painel aberto (não só arrastando
                      no quadro). */}
                  {detalhe.coluna_pcp === "inserir_medidas" && (
                    <div className="px-5 py-4 border-b border-[var(--gw-border)] space-y-2">
                      <p className="gw-label flex items-center gap-1.5">
                        <Boxes className="h-3.5 w-3.5" /> Medidas da caixa
                      </p>
                      <Button size="sm" onClick={() => { setDetalheId(null); setExpedicaoModal({ row: detalhe, target: "aguardando_coleta" }); }} style={{ backgroundColor: "#0B8177" }}>
                        <Boxes className="h-4 w-4 mr-2" /> Inserir medidas
                      </Button>
                    </div>
                  )}

                  {detalhe.coluna_pcp === "aguardando_coleta" && (
                    <div className="px-5 py-4 border-b border-[var(--gw-border)] space-y-2">
                      <p className="gw-label flex items-center gap-1.5">
                        <Boxes className="h-3.5 w-3.5" /> Despacho
                      </p>
                      {(detalhe.tags ?? []).some(t => t.toUpperCase().startsWith(TAG_DESPACHAR_PREFIXO)) ? (
                        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "var(--gw-success)" }}>
                          <CheckCircle2 className="h-4 w-4" /> Despacho confirmado
                        </span>
                      ) : (
                        <Button size="sm" onClick={() => { setDetalheId(null); abrirDespachoModal(detalhe); }} style={{ backgroundColor: "#0EA5E9" }}>
                          <Upload className="h-4 w-4 mr-2" /> Confirmar despacho
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Anexos do PCP — logo, mockup, etiqueta, nota fiscal e
                      qualquer outro arquivo adicionado aqui (independente da
                      automação de teste/produção, que continua funcionando
                      do jeito que já funcionava). */}
                  <div className="px-5 py-4 border-b border-[var(--gw-border)] space-y-2.5">
                    <p className="gw-label flex items-center gap-1.5">
                      <Paperclip className="h-3.5 w-3.5" /> Anexos do PCP
                    </p>
                    {anexos.length === 0 ? (
                      <p className="gw-body text-[13px] text-[var(--gw-text-muted)]">Nenhum anexo ainda.</p>
                    ) : (
                      <div className="grid grid-cols-4 gap-1.5">
                        {anexos.map(a => (
                          <div key={a.id} className="group/anexo relative aspect-square rounded-[8px] border border-[var(--gw-border)] overflow-hidden">
                            <a
                              href={a.url} target="_blank" rel="noreferrer"
                              title={`${ANEXO_CATEGORIA_LABEL[a.categoria]} · ${vendedorNome(a.vendedor_id) || "não identificado"} · ${formatDateTime(a.created_at)}`}
                              className="block h-full w-full"
                            >
                              {a.tipo === "foto" ? (
                                <img src={sizedImage(a.url, 120)} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <div className="h-full w-full flex items-center justify-center bg-[var(--gw-surface-alt)] text-[var(--gw-text-secondary)]">
                                  {a.tipo === "video" ? <Video className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                                </div>
                              )}
                            </a>
                            <button
                              type="button"
                              onClick={() => removerAnexo(a)}
                              className="absolute top-0.5 right-0.5 h-4 w-4 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover/anexo:opacity-100"
                              aria-label="Remover anexo"
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" disabled={enviandoAnexoGenerico}>
                          {enviandoAnexoGenerico ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                          Adicionar anexo
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        {(Object.keys(ANEXO_CATEGORIA_LABEL) as AnexoCategoria[]).map(cat => (
                          <DropdownMenuItem key={cat} onClick={() => abrirSeletorAnexoGenerico(detalhe, cat)}>
                            {ANEXO_CATEGORIA_LABEL[cat]}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {/* Checklist */}
                  {detalhe.status === "embalagem_pagamento" && (
                    <div className="px-5 py-4 border-b border-[var(--gw-border)] space-y-2">
                      <p className="gw-meta text-[10px] font-bold uppercase text-[var(--gw-text-muted)]">Checklist</p>
                      <div className="flex flex-wrap gap-4">
                        {([
                          ["medidas_ok", "Medidas"],
                          ["pagamento_ok", "Pagamento"],
                          ["etiqueta_ok", "Etiqueta"],
                        ] as const).map(([key, label]) => {
                          const auto = key === "pagamento_ok" && pagamentoGateOk(detalhe);
                          return (
                            <label key={key} className="flex items-center gap-2 text-[13px]">
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-[#2563EB]"
                                checked={!!detalhe[key] || auto}
                                disabled={auto}
                                onChange={e => applyUpdate(detalhe.producao_id, { [key]: e.target.checked })}
                              />
                              {label}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Histórico agora é popup separado (abre por cima deste) --
                      não precisa mais reservar espaço nenhum aqui dentro. */}
                  <div className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => setHistoricoAberto(true)}
                      className="gw-meta text-[10px] font-bold uppercase text-[var(--gw-text-muted)] flex items-center gap-2 w-full"
                    >
                      <History className="h-3.5 w-3.5" /> Histórico
                      <ChevronRight className="h-3.5 w-3.5 ml-auto" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Popup de Histórico -- separado, abre por cima do painel de detalhe. */}
      <Dialog open={historicoAberto} onOpenChange={setHistoricoAberto}>
        <DialogContent style={{ maxWidth: 480, maxHeight: "80vh" }} className="flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-4 w-4" /> Histórico
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto">
            {atividade.length === 0 ? (
              <p className="text-[12px] text-[var(--gw-text-muted)]">Sem histórico registrado.</p>
            ) : (
              <ul className="space-y-3 border-l border-[var(--gw-border)] pl-4">
                {atividade.map(ev => ev.tipo === "chat" ? (
                  <li key={`c-${ev.c.id}`} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-[var(--gw-text-muted)]" />
                    <p className="text-[12px] text-[var(--gw-text)]">
                      <strong>{ev.c.autor_nome || ev.c.autor_email?.split("@")[0] || "Alguém"}</strong> respondeu no chat
                      <span className="text-[11px] text-[var(--gw-text-secondary)]"> · {formatDateTime(ev.c.created_at)}</span>
                    </p>
                  </li>
                ) : (
                  <li key={`h-${ev.h.id}`} className="relative">
                    <span
                      className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full"
                      style={{ backgroundColor: statusInfo(ev.h.status_novo).cor }}
                    />
                    <div className="flex items-center gap-2 flex-wrap">
                      {ev.h.status_anterior && (
                        <>
                          <StatusPill status={ev.h.status_anterior} className="opacity-60" />
                          <span className="text-[11px] text-[var(--gw-text-muted)]">→</span>
                        </>
                      )}
                      <StatusPill status={ev.h.status_novo} />
                      <span className="text-[11px] text-[var(--gw-text-secondary)]">
                        {formatDateTime(ev.h.created_at)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--gw-text-muted)] mt-0.5">
                      Alterado por: {vendedorNome(ev.h.vendedor_id) || nomePorUsuarioId(ev.h.usuario_id) || "não identificado"}
                      {ev.h.observacao ? ` · ${ev.h.observacao}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: agrupar itens do mesmo pedido (só na 1a coluna) */}
      <Dialog open={!!agrupamentoModal} onOpenChange={open => !open && setAgrupamentoModal(null)}>
        <DialogContent style={{ maxWidth: 420 }}>
          <DialogHeader>
            <DialogTitle>Agrupar produtos do pedido</DialogTitle>
          </DialogHeader>
          {agrupamentoModal && (
            <div className="space-y-2 py-1">
              <p className="text-[12px] text-[var(--gw-text-muted)]">
                Itens marcados seguem as etapas do PCP juntos — mover um move todos.
              </p>
              {rows.filter(r => r.pedido_id === agrupamentoModal.row.pedido_id
                && colunaDoStatus(r) === "organizando_pedido").map(item => (
                <label key={item.producao_id} className="flex items-center gap-2.5 rounded-lg border border-[var(--gw-border)] px-3 py-2 text-[13px]">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#2563EB]"
                    checked={itensSelecionados.has(item.producao_id)}
                    onChange={e => setItensSelecionados(prev => {
                      const novo = new Set(prev);
                      if (e.target.checked) novo.add(item.producao_id); else novo.delete(item.producao_id);
                      return novo;
                    })}
                  />
                  <span className="nome-produto">{nomeProduto(item.produto_nome)}</span> — {item.quantidade} un.
                </label>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAgrupamentoModal(null)}>Cancelar</Button>
            <Button onClick={confirmarAgrupamento} disabled={itensSelecionados.size < 2}>Agrupar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: galpão ou terceirizada (obrigatório ao entrar em "Aguardando Teste") */}
      <Dialog open={!!galpaoTerceirizadaModal} onOpenChange={open => !open && setGalpaoTerceirizadaModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-primary" />
              Qual terceirizada?
            </DialogTitle>
          </DialogHeader>

          {galpaoTerceirizadaModal && (
            <div className="space-y-4 py-2">
              <div className="flex items-center gap-2 bg-muted rounded-lg px-3 py-2">
                <Layers className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <p className="nome-produto text-sm font-medium text-foreground truncate">{nomeProduto(galpaoTerceirizadaModal.row.produto_nome)}</p>
                  <p className="text-xs text-muted-foreground">
                    Pedido {galpaoTerceirizadaModal.row.pedido_numero} · {galpaoTerceirizadaModal.row.cliente}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Terceirizada</Label>
                <Select value={modalFornecedorId} onValueChange={v => { setModalFornecedorId(v); setModalTerceirizadaLivre(""); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a terceirizada" />
                  </SelectTrigger>
                  <SelectContent>
                    {terceirizadas.length === 0 ? (
                      <div className="px-3 py-2 text-sm text-muted-foreground">
                        Nenhuma terceirizada cadastrada
                      </div>
                    ) : terceirizadas.map(f => (
                      <SelectItem key={f.id} value={f.id}>
                        <span className="flex items-center gap-2">
                          {f.nome}
                          {f.telefone && (
                            <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                              <Phone className="h-3 w-3" /> {f.telefone}
                            </span>
                          )}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Ou digite o nome (se não estiver cadastrada)</Label>
                <Input
                  value={modalTerceirizadaLivre}
                  onChange={e => { setModalTerceirizadaLivre(e.target.value); if (e.target.value) setModalFornecedorId(""); }}
                  placeholder="Ex.: Gráfica São Jorge"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setGalpaoTerceirizadaModal(null)} disabled={modalSaving}>
              Cancelar
            </Button>
            <Button onClick={confirmarGalpaoTerceirizada} disabled={modalSaving}>
              {modalSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: pagamento (obrigatório ao sair de "Organizando Anotações" pra "Aguardando Mercadoria") */}
      <Dialog open={!!avisoFalta} onOpenChange={open => !open && setAvisoFalta(null)}>
        <DialogContent className="max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Falta uma informação</DialogTitle>
          </DialogHeader>
          <p className="gw-body text-[14px] font-bold text-[#B91C1C]">{avisoFalta?.mensagem}</p>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={continuarAssimMesmo}>Continuar assim mesmo</Button>
            <Button
              onClick={() => { const id = avisoFalta?.itemId; setAvisoFalta(null); if (id) setDetalheId(id); }}
            >
              Anexar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!pagamentoPedidoModal} onOpenChange={open => !open && !pagamentoPedidoSaving && setPagamentoPedidoModal(null)}>
        <DialogContent style={{ maxWidth: 460 }}>
          <DialogHeader>
            <DialogTitle>Confirmar pagamento do pedido</DialogTitle>
          </DialogHeader>
          {pagamentoPedidoModal && (
            <div className="space-y-3 py-1">
              <p className="text-[13px] text-[var(--gw-text-secondary)]">
                Pedido {pagamentoPedidoModal.row.pedido_numero} — anexe o comprovante de pagamento ou confirme manualmente.
              </p>
              <input ref={comprovanteInputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={handleComprovanteUpload} />
              <Button
                variant="outline"
                className="w-full"
                onClick={() => comprovanteInputRef.current?.click()}
                disabled={enviandoComprovante || pagamentoPedidoSaving}
              >
                {enviandoComprovante ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                Anexar comprovante de pagamento
              </Button>
              <div className="flex items-center gap-2">
                <div className="h-px flex-1 bg-border" /><span className="text-[11px] text-muted-foreground">ou</span><div className="h-px flex-1 bg-border" />
              </div>
              {/* Cartão de crédito -> quem confere é a Stone; PIX -> Marlon.
                  Forma de pagamento não identificada: mostra as duas opções. */}
              {(() => {
                const nomePag = pagamentoPedidoModal.row.pagamento_nome;
                const cartao = isPagamentoCartao(nomePag);
                const pix = isPagamentoPix(nomePag);
                const opcoes = cartao
                  ? [{ rotulo: "CONFIRMADO STONE", quem: "Stone (cartão)" }]
                  : pix
                    ? [{ rotulo: "CONFIRMADO MARLON", quem: "Marlon (PIX)" }]
                    : [{ rotulo: "CONFIRMADO STONE", quem: "Stone (cartão)" }, { rotulo: "CONFIRMADO MARLON", quem: "Marlon (PIX)" }];
                return (
                  <>
                    {nomePag && (
                      <p className="text-[12px] text-center text-[var(--gw-text-secondary)]">
                        Forma de pagamento: <span className="font-semibold">{nomePag}</span>
                      </p>
                    )}
                    {opcoes.map(o => (
                      <Button
                        key={o.rotulo}
                        className="w-full"
                        style={{ backgroundColor: "var(--gw-success)" }}
                        onClick={() => confirmarPagamentoPedido(undefined, o.quem)}
                        disabled={pagamentoPedidoSaving}
                      >
                        {pagamentoPedidoSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        {o.rotulo}
                      </Button>
                    ))}
                  </>
                );
              })()}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal: confirmar despacho (nota fiscal + etiqueta + transportadora, dentro de Expedição) */}
      <Dialog open={!!despachoModal} onOpenChange={open => !open && !despachoSaving && setDespachoModal(null)}>
        <DialogContent style={{ maxWidth: 480 }}>
          <DialogHeader>
            <DialogTitle>Confirmar despacho — Pedido {despachoModal?.row.pedido_numero}</DialogTitle>
          </DialogHeader>
          {despachoModal && (
            <div className="space-y-3 py-1">
              {/* Pergunta obrigatória — cartão normalmente já está todo pago;
                  PIX 50% + 50% precisa cobrar o restante antes de despachar. */}
              {(() => {
                const pag = despachoModal.row.pagamento_nome;
                const total = Number(despachoModal.row.pedido_total ?? 0);
                const cartao = isPagamentoCartao(pag);
                const pix = isPagamentoPix(pag);
                const pixMetade = pix && semAcento(pag ?? "").includes("50");
                const dica = cartao
                  ? "Cartão de crédito — normalmente já está 100% pago."
                  : pixMetade
                    ? `PIX 50% + 50% — cobrar os 50% restantes${total > 0 ? ` (${(total / 2).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })})` : ""} antes de despachar.`
                    : pix
                      ? "PIX — conferir se o valor total entrou."
                      : "Conferir se o pedido foi pago por completo.";
                return (
                  <div
                    className="rounded-[8px] border-2 p-3 space-y-2"
                    style={despachoPedidoPago
                      ? { borderColor: "#15803D", backgroundColor: pastelizar("#15803D", 0.9) }
                      : { borderColor: "#DC2626", backgroundColor: pastelizar("#DC2626", 0.92) }}
                  >
                    <p className="text-[13px] font-extrabold" style={{ color: despachoPedidoPago ? "#15803D" : "#DC2626" }}>
                      PEDIDO PAGO 100%? <span className="text-[var(--gw-danger)]">*</span>
                    </p>
                    <div className="text-[12px] space-y-0.5">
                      <p>
                        <span className="text-[var(--gw-text-muted)]">Pagamento: </span>
                        <span className="font-semibold">{pag || "Não informado no pedido"}</span>
                      </p>
                      {total > 0 && (
                        <p>
                          <span className="text-[var(--gw-text-muted)]">Total do pedido: </span>
                          <Money value={total} bold className="text-[12px]" />
                        </p>
                      )}
                      <p className="font-medium" style={{ color: pixMetade && !despachoPedidoPago ? "#DC2626" : "var(--gw-text-secondary)" }}>{dica}</p>
                    </div>
                    {despachoPedidoPago ? (
                      <p className="flex items-center gap-1.5 text-[12px] font-bold" style={{ color: "#15803D" }}>
                        <CheckCircle2 className="h-4 w-4" /> {tagPagamentoExpedicao(pag, true)}
                      </p>
                    ) : (
                      <Button
                        size="sm"
                        className="w-full text-white"
                        style={{ backgroundColor: "#15803D" }}
                        onClick={confirmarPedidoPagoIntegral}
                        disabled={pagoIntegralSaving}
                      >
                        {pagoIntegralSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                        Pago 100%
                      </Button>
                    )}
                  </div>
                );
              })()}

              {itensDespacho.length > 1 && (
                <p className="text-[12px] text-[var(--gw-text-secondary)]">
                  O despacho vale para os {itensDespacho.length} produtos deste pedido na Expedição.
                </p>
              )}
              {faltamChegarNaExpedicao(despachoModal.row.pedido_id) > 0 && (
                <p className="text-[12px] font-semibold" style={{ color: "#EA580C" }}>
                  Atenção: falta {faltamChegarNaExpedicao(despachoModal.row.pedido_id)} produto(s) deste pedido chegar na Expedição.
                </p>
              )}

              <input
                ref={despachoNotaFiscalInputRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={e => handleDespachoArquivo(e, "nota_fiscal")}
              />
              <input
                ref={despachoEtiquetaInputRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={e => handleDespachoArquivo(e, "etiqueta")}
              />
              <Button
                variant="outline"
                className="w-full"
                onClick={() => despachoNotaFiscalInputRef.current?.click()}
                disabled={enviandoDespachoArquivo === "nota_fiscal"}
              >
                {enviandoDespachoArquivo === "nota_fiscal" ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                {despachoNotaFiscalUrl ? "Nota fiscal anexada ✓" : "Anexar nota fiscal (opcional)"}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => despachoEtiquetaInputRef.current?.click()}
                disabled={enviandoDespachoArquivo === "etiqueta"}
              >
                {enviandoDespachoArquivo === "etiqueta" ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                {despachoEtiquetaUrl ? "Etiqueta anexada ✓" : "Anexar etiqueta de envio (opcional)"}
              </Button>

              <div className="space-y-1.5">
                <Label>Transportadora</Label>
                <div className="flex flex-wrap gap-1.5">
                  {TRANSPORTADORA_OPCOES.map(op => (
                    <button
                      key={op}
                      type="button"
                      onClick={() => { setDespachoTransportadora(op); setDespachoTransportadoraLivre(""); }}
                      className={cn(
                        "h-8 px-3 rounded-full text-[12px] font-semibold border transition-colors",
                        despachoTransportadora === op ? "text-white border-transparent" : "bg-white text-foreground border-border",
                      )}
                      style={despachoTransportadora === op ? { backgroundColor: corDaTag(op) } : undefined}
                    >
                      {op}
                    </button>
                  ))}
                </div>
                <Input
                  value={despachoTransportadoraLivre}
                  onChange={e => { setDespachoTransportadoraLivre(e.target.value); if (e.target.value) setDespachoTransportadora(""); }}
                  placeholder="Ou digite outra transportadora"
                  className="h-9"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDespachoModal(null)} disabled={despachoSaving}>Cancelar</Button>
            <Button onClick={confirmarDespacho} disabled={despachoSaving || !despachoPedidoPago} title={!despachoPedidoPago ? "Confirme antes que o pedido está 100% pago" : undefined}>
              {despachoSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirmar despacho
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Popup de Expedição — abre por item (uma caixa pode não levar
          o pedido inteiro). Volumes (L/A/P/peso) + responsável; se um
          item-irmão do mesmo pedido já tiver volume preenchido, oferece
          "Já preenchido" pra reaproveitar sem digitar de novo. */}
      <Dialog open={!!recusaModal} onOpenChange={open => !open && !recusaSaving && setRecusaModal(null)}>
        <DialogContent style={{ maxWidth: 520 }}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <X className="h-5 w-5" style={{ color: "var(--gw-danger)" }} />
              Teste recusado — Pedido {recusaModal?.pedido_numero}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-1">
            <p className="text-[12px] text-[var(--gw-text-muted)]">
              <span className="nome-produto">{nomeProduto(recusaModal?.produto_nome)}</span> — o motivo fica registrado como observação deste produto no pedido.
            </p>
            <Label>Motivo da recusa <span className="text-[var(--gw-danger)]">*</span></Label>
            <Textarea
              autoFocus
              rows={4}
              value={recusaMotivo}
              onChange={e => setRecusaMotivo(e.target.value)}
              placeholder="Ex.: cliente pediu a logo 1 cm maior e mais centralizada"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRecusaModal(null)} disabled={recusaSaving}>Cancelar</Button>
            <Button onClick={reprovarTeste} disabled={recusaSaving || !recusaMotivo.trim()} style={{ backgroundColor: "var(--gw-danger)" }}>
              {recusaSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirmar recusa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!expedicaoModal} onOpenChange={open => !open && !expedicaoSaving && setExpedicaoModal(null)}>
        <DialogContent style={{ maxWidth: 560 }}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Boxes className="h-5 w-5 text-primary" />
              Inserir medidas — Pedido {expedicaoModal?.row.pedido_numero}
            </DialogTitle>
          </DialogHeader>

          {expedicaoModal && (
            <div className="space-y-4 py-1 max-h-[65vh] overflow-y-auto pr-1">
              <p className="text-[12px] text-[var(--gw-text-muted)]">
                Registre os volumes deste item. Ao confirmar, ele vai para Expedição e as etiquetas anteriores são trocadas pelas medidas de cada volume.
              </p>

              {/* Itens-irmãos do mesmo pedido que já têm volume — "foi na
                  mesma caixa" sem preencher tudo de novo. */}
              {rows.filter(r => r.pedido_id === expedicaoModal.row.pedido_id
                && r.producao_id !== expedicaoModal.row.producao_id && r.item_volumes).length > 0 && (
                <div className="rounded-lg border border-[var(--gw-primary)] bg-[var(--gw-primary-soft)]/40 p-3 space-y-2">
                  <p className="text-[12px] font-semibold text-[var(--gw-text)]">
                    Foi na mesma caixa de outro item deste pedido?
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {rows.filter(r => r.pedido_id === expedicaoModal.row.pedido_id
                      && r.producao_id !== expedicaoModal.row.producao_id && r.item_volumes).map(irmao => (
                      <Button
                        key={irmao.producao_id}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="justify-start"
                        onClick={() => usarVolumeDeItemIrmao(irmao)}
                        disabled={expedicaoSaving}
                      >
                        Já preenchido — mesma caixa de "<span className="nome-produto">{nomeProduto(irmao.produto_nome)}</span>"
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {/* Volumes */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label>Volumes ({expedicaoVolumes.length})</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addVolume}>
                    + Adicionar volume
                  </Button>
                </div>
                {expedicaoVolumes.map((v, idx) => (
                  <div key={idx} className="rounded-lg border border-[var(--gw-border)] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-[var(--gw-text-secondary)]">
                        Volume {idx + 1}
                      </span>
                      {expedicaoVolumes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removerVolume(idx)}
                          className="text-[11px] text-[var(--gw-danger)] hover:underline"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {([
                        ["comprimento", "Compr. (cm)"],
                        ["altura", "Altura (cm)"],
                        ["largura", "Largura (cm)"],
                        ["peso", "Peso (kg)"],
                      ] as const).map(([campo, label]) => (
                        <div key={campo} className="space-y-1">
                          <Label className="text-[11px]">{label}</Label>
                          <Input
                            type="number"
                            min={0}
                            step="0.1"
                            value={v[campo]}
                            onChange={e => setVolumeCampo(idx, campo, e.target.value)}
                            className="h-8 text-[13px]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Responsável pela medição */}
              <div className="space-y-1.5">
                <Label>Responsável pela medição <span className="text-[var(--gw-danger)]">*</span></Label>
                <Input
                  value={expedicaoResponsavel}
                  onChange={e => setExpedicaoResponsavel(e.target.value)}
                  placeholder="Nome de quem mediu/embalou"
                  className="h-9"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setExpedicaoModal(null)} disabled={expedicaoSaving}>
              Cancelar
            </Button>
            <Button onClick={confirmarExpedicao} disabled={expedicaoSaving}>
              {expedicaoSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirmar medidas
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Resumo: vendedor recebe só os próprios pedidos (rows já vem filtrado
          por vendedorRestritoDe); admin/gerente/produção, a visão geral.
          Usa as linhas filtradas, então o filtro "Produzir até" vale aqui. */}
      <ResumoPcp
        rows={rowsFiltradas}
        geral={meuPapel !== "vendedor"}
        nomeUsuario={nomePorUsuarioId}
        periodo={produzirAte ? `Produzir até: de ${dataCurtaSemFuso(produzirDe) || "início"} até ${dataCurtaSemFuso(produzirAte)}` : null}
      />
    </div>
  );
}
