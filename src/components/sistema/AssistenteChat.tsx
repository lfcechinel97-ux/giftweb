/* Luiz GPT — assistente do sistema. Botão fixo no canto superior
   direito; ao clicar abre uma janela de chat no estilo Messenger/WhatsApp.
   A conversa vai para a função `assistente` (IA via Lovable); as
   ferramentas rodam aqui (src/lib/assistente/ferramentas.ts) e tudo que
   grava passa por um cartão com Confirmar. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, CheckCheck, ChevronUp, Loader2, Paperclip, RotateCcw, Send, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSistema, type Orcamento } from "@/contexts/SistemaContext";
import { useUserRole } from "@/hooks/useUserRole";
import {
  executarFerramenta, executarRascunho, type ContextoAssistente, type LinhaPcp, type Rascunho,
} from "@/lib/assistente/ferramentas";
import { nomeProduto } from "@/utils/nomeProduto";

type MsgApi = {
  role: "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: { id: string; type?: string; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
};

type Bolha =
  | { id: string; tipo: "texto"; de: "eu" | "ia"; texto: string; hora: string; arquivos?: string[] }
  | { id: string; tipo: "cartao"; hora: string; rascunho: Rascunho; estado: "aberto" | "executando" | "feito" | "cancelado" };

const NOME = "Luiz GPT";
const MAX_RODADAS = 5;
const VERDE_WPP = "#25D366";
const BOLHA_MINHA = "#D9FDD3";
const BOLHA_DELA = "#F0F2F5";

/** Mensagens que valem como "Confirmar" quando há um cartão aberto. */
const CONFIRMACAO = /^(confirm(ar|a|o|ado)|pode confirmar|pode gerar|pode fazer|gera(r)?( o pdf)?|ok,? pode|sim,? pode|manda ver)[.!]*$/i;

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const novoId = () => Math.random().toString(36).slice(2);
const agora = () => new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

const ATALHOS = [
  { rotulo: "📝 Novo orçamento", texto: "Quero fazer um orçamento" },
  { rotulo: "✅ Aprovar orçamento", texto: "Aprovar o orçamento " },
  { rotulo: "📸 Anexar teste", texto: "Anexar esta foto como teste do pedido " },
  { rotulo: "📦 Lançar volumes", texto: "Volumes do pedido " },
  { rotulo: "🚚 Coletado e enviado", texto: "Pedido  foi coletado e enviado" },
];

/** Avatar do Luiz GPT: robozinho simpático com o "L" do Luiz no peito. */
export function LuiaAvatar({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id="luia-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2563EB" />
          <stop offset="1" stopColor="#0B2A4A" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="20" fill="url(#luia-bg)" />
      <line x1="20" y1="6.5" x2="20" y2="10" stroke="#BFDBFE" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="20" cy="5.6" r="1.8" fill={VERDE_WPP} />
      <rect x="10" y="10" width="20" height="15" rx="6" fill="#FFFFFF" />
      <circle cx="16" cy="17" r="2.1" fill="#0B2A4A" />
      <circle cx="24" cy="17" r="2.1" fill="#0B2A4A" />
      <circle cx="16.7" cy="16.3" r="0.7" fill="#fff" />
      <circle cx="24.7" cy="16.3" r="0.7" fill="#fff" />
      <path d="M16.5 21.2 Q20 23.6 23.5 21.2" stroke="#0B2A4A" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <rect x="13" y="26.5" width="14" height="9" rx="3.5" fill="#DBEAFE" />
      <text x="20" y="33.6" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#1D4ED8" fontFamily="system-ui, sans-serif">L</text>
    </svg>
  );
}

export default function AssistenteChat() {
  const sis = useSistema();
  const { nome } = useUserRole();
  const [aberto, setAberto] = useState(false);
  const [naoLidas, setNaoLidas] = useState(0);
  const [bolhas, setBolhas] = useState<Bolha[]>([]);
  const [texto, setTexto] = useState("");
  const [anexos, setAnexos] = useState<File[]>([]);
  const [pensando, setPensando] = useState(false);
  const historico = useRef<MsgApi[]>([]);
  const fimRef = useRef<HTMLDivElement>(null);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const campoRef = useRef<HTMLTextAreaElement>(null);
  const abertoRef = useRef(aberto);
  abertoRef.current = aberto;

  useEffect(() => { if (aberto) { void sis.ensureClientes(); setNaoLidas(0); campoRef.current?.focus(); } }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { fimRef.current?.scrollIntoView({ block: "end" }); }, [bolhas, pensando, aberto]);

  const ctxRef = useRef<ContextoAssistente | null>(null);
  ctxRef.current = useMemo<ContextoAssistente>(() => ({
    clientes: sis.clientes,
    vendedorId: sis.currentVendedor?.id ?? null,
    usuarioNome: nome || sis.currentVendedor?.nome || "Usuário",
    anexos,
    addCliente: sis.addCliente,
    addOrcamento: sis.addOrcamento,
    aprovarOrcamento: sis.aprovarOrcamento,
    baixarPdf: (o: Orcamento, clienteNome?: string) => import("@/pages/sistema/pdf").then(m => m.gerarPDFOrcamento(
      o,
      { clientes: sis.clientes, vendedores: sis.vendedores, meiosPagamento: sis.meiosPagamento, transportadoras: sis.transportadoras, origens: sis.origens },
      clienteNome, { pdf: true },
    )),
  }), [sis, nome, anexos]);

  const adicionar = (b: Bolha) => {
    setBolhas(prev => [...prev, b]);
    if (!abertoRef.current && (b.tipo === "cartao" || b.de === "ia")) setNaoLidas(n => n + 1);
  };

  const conversar = async () => {
    /* Cartões preparados nesta rodada entram DEPOIS da mensagem de resumo
       do Luiz GPT (primeiro ele explica, depois vem o botão de confirmar). */
    const pendentes: Rascunho[] = [];
    const mostrarCartoes = () => {
      if (pendentes.length === 0) return;
      setBolhas(prev => prev.map(b => (b.tipo === "cartao" && b.estado === "aberto" ? { ...b, estado: "cancelado" as const } : b)));
      // Só o último cartão vale (ex.: orçamento alterado na mesma rodada).
      adicionar({ id: novoId(), tipo: "cartao", hora: agora(), rascunho: pendentes[pendentes.length - 1], estado: "aberto" });
      pendentes.length = 0;
    };
    try {
    for (let rodada = 0; rodada < MAX_RODADAS; rodada++) {
      const { data, error } = await supabase.functions.invoke("assistente", { body: { mensagens: historico.current } });
      const falha = (data as { error?: string } | null)?.error;
      if (error || falha) {
        let msg = falha || error?.message || "Falha ao falar com o Luiz GPT.";
        const resp = (error as { context?: Response } | null)?.context;
        if (resp && typeof resp.json === "function") {
          const corpo = await resp.json().catch(() => null) as { error?: string } | null;
          if (corpo?.error) msg = corpo.error;
        }
        adicionar({ id: novoId(), tipo: "texto", de: "ia", texto: `⚠️ ${msg}`, hora: agora() });
        return;
      }
      const msg = (data as { mensagem: MsgApi }).mensagem;
      historico.current.push(msg);
      if (msg.content?.trim()) adicionar({ id: novoId(), tipo: "texto", de: "ia", texto: msg.content.trim(), hora: agora() });
      const chamadas = msg.tool_calls ?? [];
      if (chamadas.length === 0) return;
      for (const c of chamadas) {
        const r = await executarFerramenta(c.function.name, c.function.arguments, ctxRef.current!);
        historico.current.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(r.paraIa) });
        if (r.rascunho) pendentes.push(r.rascunho);
      }
    }
    } finally {
      mostrarCartoes();
    }
  };

  const enviar = async () => {
    const t = texto.trim();
    if ((!t && anexos.length === 0) || pensando) return;
    /* Digitar "confirmar" com um cartão aberto vale como o clique no botão
       (é o que as pessoas fazem num chat). Sem cartão aberto, segue para a IA. */
    const cartaoAberto = [...bolhas].reverse().find(
      (b): b is Extract<Bolha, { tipo: "cartao" }> => b.tipo === "cartao" && b.estado === "aberto",
    );
    if (cartaoAberto && anexos.length === 0 && CONFIRMACAO.test(t)) {
      adicionar({ id: novoId(), tipo: "texto", de: "eu", texto: t, hora: agora() });
      setTexto("");
      await confirmar(cartaoAberto);
      return;
    }
    const nomesArquivos = anexos.map(a => a.name);
    const textoFinal = t || "📎 Arquivo anexado";
    const paraIa = anexos.length ? `${textoFinal}\n[${anexos.length} arquivo(s) anexado(s) no chat: ${nomesArquivos.join(", ")}]` : textoFinal;
    adicionar({ id: novoId(), tipo: "texto", de: "eu", texto: textoFinal, hora: agora(), arquivos: nomesArquivos });
    historico.current.push({ role: "user", content: paraIa });
    setTexto("");
    setPensando(true);
    try { await conversar(); } finally { setPensando(false); }
  };

  const confirmar = async (b: Extract<Bolha, { tipo: "cartao" }>) => {
    setBolhas(prev => prev.map(x => (x.id === b.id ? { ...b, estado: "executando" } : x)));
    try {
      const ok = await executarRascunho(b.rascunho, ctxRef.current!);
      setBolhas(prev => prev.map(x => (x.id === b.id ? { ...b, estado: "feito" } : x)));
      adicionar({ id: novoId(), tipo: "texto", de: "ia", texto: `✅ Pronto! ${ok}`, hora: agora() });
      historico.current.push({ role: "user", content: `[Sistema: o usuário confirmou e foi feito: ${ok}]` });
      if (b.rascunho.tipo === "teste") setAnexos([]);
    } catch (e) {
      setBolhas(prev => prev.map(x => (x.id === b.id ? { ...b, estado: "aberto" } : x)));
      toast.error(`Não foi possível concluir. ${e instanceof Error ? e.message : ""}`);
    }
  };

  const cancelar = (b: Extract<Bolha, { tipo: "cartao" }>) => {
    setBolhas(prev => prev.map(x => (x.id === b.id ? { ...b, estado: "cancelado" } : x)));
    historico.current.push({ role: "user", content: "[Sistema: o usuário cancelou a ação do cartão.]" });
  };

  const novaConversa = () => { historico.current = []; setBolhas([]); setAnexos([]); };

  const usarAtalho = (t: string) => {
    setTexto(t);
    requestAnimationFrame(() => {
      const el = campoRef.current;
      if (!el) return;
      el.focus();
      // Atalho com espaço para o número: cursor no lugar certo.
      const pos = t.includes("  ") ? t.indexOf("  ") + 1 : t.length;
      el.setSelectionRange(pos, pos);
    });
  };

  return (
    <>
      {/* Botão fixo no canto superior direito */}
      <button
        type="button"
        onClick={() => setAberto(a => !a)}
        className="fixed right-4 top-3 z-[60] inline-flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3.5 shadow-lg ring-1 ring-black/5 transition hover:shadow-xl"
        aria-label={aberto ? `Fechar ${NOME}` : `Falar com o ${NOME}`}
        title={`Falar com o ${NOME}`}
      >
        <span className="relative">
          <LuiaAvatar size={34} />
          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white" style={{ background: VERDE_WPP }} />
          {naoLidas > 0 && !aberto && (
            <span className="absolute -right-1.5 -top-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10.5px] font-bold text-white">
              {naoLidas}
            </span>
          )}
        </span>
        <span className="text-left leading-tight">
          <span className="block text-[13px] font-bold text-slate-800">{NOME}</span>
          <span className="block text-[10.5px] text-slate-500">{pensando ? "digitando…" : "online"}</span>
        </span>
        <ChevronUp className={`h-4 w-4 text-slate-400 transition-transform ${aberto ? "" : "rotate-180"}`} />
      </button>

      {/* Janela do chat */}
      <div
        className={`fixed right-4 top-[62px] z-[60] flex w-[390px] max-w-[calc(100vw-16px)] origin-top-right flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/10 transition-all duration-200 ${aberto ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"}`}
        style={{ height: "min(620px, calc(100vh - 78px))" }}
        role="dialog"
        aria-label={`Conversa com o ${NOME}`}
        aria-hidden={!aberto}
      >
        {/* Cabeçalho estilo WhatsApp */}
        <div className="flex items-center gap-3 border-b border-slate-100 bg-white px-3 py-2.5">
          <LuiaAvatar size={40} />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-[15px] font-bold text-slate-900">{NOME}</div>
            <div className="truncate text-[12px]" style={{ color: pensando ? VERDE_WPP : "#64748B" }}>
              {pensando ? "digitando…" : "online · assistente da Gift Web"}
            </div>
          </div>
          {bolhas.length > 0 && (
            <button type="button" onClick={novaConversa} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" title="Nova conversa" aria-label="Nova conversa">
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={() => setAberto(false)} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Fechar">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mensagens */}
        <div className="flex-1 space-y-1.5 overflow-y-auto bg-white px-3 py-3 text-[14px]">
          {bolhas.length === 0 && (
            <div className="space-y-3 pt-2">
              <BolhaDela hora={agora()}>
                Oi{nome ? `, ${nome.split(" ")[0]}` : ""}! 👋 Eu sou o <b>{NOME}</b>. Me peça em linguagem normal que eu
                preparo tudo e você só confirma. Por exemplo: <i>"orçamento pro CNPJ tal com 50 un. do 3422-PRE em laser"</i>.
              </BolhaDela>
              <div className="flex flex-wrap gap-1.5 pl-1">
                {ATALHOS.map(a => (
                  <button key={a.rotulo} type="button" onClick={() => usarAtalho(a.texto)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] text-slate-700 hover:border-slate-300 hover:bg-slate-50">
                    {a.rotulo}
                  </button>
                ))}
              </div>
            </div>
          )}

          {bolhas.map(b => b.tipo === "texto" ? (
            b.de === "eu"
              ? <BolhaMinha key={b.id} hora={b.hora} arquivos={b.arquivos}>{b.texto}</BolhaMinha>
              : <BolhaDela key={b.id} hora={b.hora}>{b.texto}</BolhaDela>
          ) : (
            <Cartao key={b.id} bolha={b} onConfirmar={() => void confirmar(b)} onCancelar={() => cancelar(b)} />
          ))}

          {pensando && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-tl-sm px-4 py-3" style={{ background: BOLHA_DELA }}>
                <span className="flex gap-1">
                  {[0, 1, 2].map(i => (
                    <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </span>
              </div>
            </div>
          )}
          <div ref={fimRef} />
        </div>

        {/* Anexos pendentes */}
        {anexos.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-t border-slate-100 bg-white px-3 py-2">
            {anexos.map((a, i) => (
              <span key={`${a.name}-${i}`} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11.5px] text-slate-700">
                📎 {a.name.length > 22 ? `${a.name.slice(0, 20)}…` : a.name}
                <button type="button" onClick={() => setAnexos(prev => prev.filter((_, j) => j !== i))} aria-label="Remover anexo">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Campo de mensagem */}
        <form className="flex items-end gap-2 border-t border-slate-100 bg-white p-2" onSubmit={e => { e.preventDefault(); void enviar(); }}>
          <input
            ref={arquivoRef} type="file" multiple accept="image/*,video/*" className="hidden"
            onChange={e => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; setAnexos(prev => [...prev, ...fs]); }}
          />
          <button type="button" onClick={() => arquivoRef.current?.click()}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            aria-label="Anexar foto ou vídeo" title="Anexar foto ou vídeo">
            <Paperclip className="h-5 w-5" />
          </button>
          <textarea
            ref={campoRef}
            value={texto}
            onChange={e => setTexto(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void enviar(); } }}
            onPaste={e => {
              const fs = [...e.clipboardData.files].filter(f => f.type.startsWith("image/") || f.type.startsWith("video/"));
              if (fs.length) { e.preventDefault(); setAnexos(prev => [...prev, ...fs]); }
            }}
            rows={1}
            placeholder="Mensagem"
            className="max-h-28 min-h-10 flex-1 resize-none rounded-3xl border-0 bg-slate-100 px-4 py-2.5 text-[14px] outline-none focus:ring-2 focus:ring-emerald-200"
          />
          <button type="submit" disabled={pensando || (!texto.trim() && anexos.length === 0)}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition disabled:opacity-40"
            style={{ background: VERDE_WPP }} aria-label="Enviar">
            <Send className="h-[18px] w-[18px]" />
          </button>
        </form>
      </div>
    </>
  );
}

/* ── Bolhas ─────────────────────────────────────────────────────────────── */

function BolhaMinha({ children, hora, arquivos }: { children: React.ReactNode; hora: string; arquivos?: string[] }) {
  return (
    <div className="flex justify-end">
      <div className="relative max-w-[82%] rounded-2xl rounded-tr-sm px-3 py-1.5 text-slate-900 shadow-sm" style={{ background: BOLHA_MINHA }}>
        <div className="whitespace-pre-wrap break-words">{children}</div>
        {arquivos && arquivos.length > 0 && <div className="mt-0.5 text-[11.5px] text-slate-600">📎 {arquivos.join(", ")}</div>}
        <div className="mt-0.5 flex items-center justify-end gap-1 text-[10.5px] text-slate-500">
          {hora}<CheckCheck className="h-3.5 w-3.5 text-sky-500" />
        </div>
      </div>
    </div>
  );
}

function BolhaDela({ children, hora }: { children: React.ReactNode; hora: string }) {
  return (
    <div className="flex justify-start">
      <div className="relative max-w-[86%] rounded-2xl rounded-tl-sm px-3 py-1.5 text-slate-900" style={{ background: BOLHA_DELA }}>
        <div className="whitespace-pre-wrap break-words">{children}</div>
        <div className="mt-0.5 text-right text-[10.5px] text-slate-500">{hora}</div>
      </div>
    </div>
  );
}

/* ── Cartão de confirmação ─────────────────────────────────────────────── */

const TITULO: Record<Rascunho["tipo"], string> = {
  orcamento: "📝 Novo orçamento",
  aprovar_orcamento: "✅ Aprovar orçamento",
  teste: "📸 Anexar teste",
  volumes: "📦 Lançar volumes",
  mover: "➡️ Mudar etapa",
  resposta_teste: "🧪 Resposta do teste",
};

const BOTAO: Record<Rascunho["tipo"], string> = {
  orcamento: "Confirmar e baixar PDF",
  aprovar_orcamento: "Confirmar aprovação",
  teste: "Confirmar envio do teste",
  volumes: "Confirmar volumes",
  mover: "Confirmar",
  resposta_teste: "Confirmar",
};

const Linha = ({ rotulo, children }: { rotulo: string; children: React.ReactNode }) => (
  <div className="flex gap-2 text-[13px]">
    <span className="w-[62px] shrink-0 text-slate-500">{rotulo}</span>
    <span className="min-w-0 flex-1 font-medium text-slate-800">{children}</span>
  </div>
);

/** Cabeçalho comum das ações de pedido: nº, cliente, valor e produtos. */
function DadosPedido({ pedido, alvos }: { pedido: string; alvos: LinhaPcp[] }) {
  const a = alvos[0];
  return (
    <>
      <Linha rotulo="Pedido">{pedido}</Linha>
      {a?.cliente && <Linha rotulo="Cliente">{a.cliente}</Linha>}
      {a?.pedido_total ? <Linha rotulo="Valor">{brl(Number(a.pedido_total))}</Linha> : null}
      <Linha rotulo="Produtos">
        <ul className="space-y-0.5">
          {alvos.map(l => <li key={l.producao_id}>{l.quantidade ?? "?"} × <span className="nome-produto">{nomeProduto(l.produto_nome)}</span></li>)}
        </ul>
      </Linha>
    </>
  );
}

function Cartao({ bolha, onConfirmar, onCancelar }: {
  bolha: Extract<Bolha, { tipo: "cartao" }>; onConfirmar: () => void; onCancelar: () => void;
}) {
  const r = bolha.rascunho;
  const ativo = bolha.estado === "aberto" || bolha.estado === "executando";
  return (
    <div className="flex justify-start">
      <div className={`w-[92%] overflow-hidden rounded-2xl rounded-tl-sm border border-slate-200 bg-white shadow-sm ${ativo ? "" : "opacity-60"}`}>
        <div className="border-b border-slate-100 px-3 py-2 text-[13.5px] font-bold text-slate-800" style={{ background: "#F8FAFC" }}>
          {TITULO[r.tipo]}
        </div>
        <div className="space-y-1.5 px-3 py-2.5">
          {r.tipo === "orcamento" && (
            <>
              <Linha rotulo="Cliente">{r.clienteNome}{r.clienteNovo ? " (novo cadastro)" : ""}</Linha>
              <Linha rotulo="Contato">{r.contatoNome} · {r.whatsapp}</Linha>
              <div className="space-y-1 rounded-lg bg-slate-50 p-2">
                {r.resumo.map((i, k) => (
                  <div key={k} className="flex justify-between gap-2 text-[12.5px]">
                    <span className="min-w-0">
                      <b>{i.quantidade} ×</b> <span className="nome-produto">{nomeProduto(i.nome)}</span>
                      <span className="block text-[11.5px] text-slate-500">
                        {i.personalizacao} · {brl(i.unitario)} un.{i.precoAlterado ? ` (site ${brl(i.precoSite)})` : ""}
                      </span>
                    </span>
                    <span className="whitespace-nowrap font-semibold">{brl(i.total)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between pt-0.5 text-[14px] font-bold"><span>Total</span><span>{brl(r.total)}</span></div>
            </>
          )}
          {r.tipo === "aprovar_orcamento" && (
            <>
              <Linha rotulo="Orçamento">{r.numero}</Linha>
              <Linha rotulo="Cliente">{r.clienteNome}</Linha>
              {r.contatoNome && <Linha rotulo="Contato">{r.contatoNome}{r.whatsapp ? ` · ${r.whatsapp}` : ""}</Linha>}
              <Linha rotulo="Valor">{brl(r.total)}</Linha>
              <Linha rotulo="Produtos">
                <ul className="space-y-0.5">{r.resumo.map((i, k) => <li key={k}>{i.quantidade} × <span className="nome-produto">{nomeProduto(i.nome)}</span></li>)}</ul>
              </Linha>
              <div className="rounded-lg bg-emerald-50 px-2 py-1.5 text-[12.5px] text-emerald-800">Vira pedido e entra no PCP.</div>
            </>
          )}
          {r.tipo === "teste" && (
            <>
              <DadosPedido pedido={r.pedido} alvos={r.alvos} />
              <div className="rounded-lg bg-violet-50 px-2 py-1.5 text-[12.5px] text-violet-800">
                {r.arquivos.length} arquivo(s) de teste → vai para Teste Enviado.
              </div>
            </>
          )}
          {r.tipo === "volumes" && (
            <>
              <DadosPedido pedido={r.pedido} alvos={r.alvos} />
              <Linha rotulo="Volumes">
                <ul>{r.volumes.map((v, k) => <li key={k}>{v.comprimento} × {v.altura} × {v.largura} cm — {v.peso} kg</li>)}</ul>
              </Linha>
              <div className="rounded-lg bg-red-50 px-2 py-1.5 text-[12.5px] text-red-800">Vai para a Expedição.</div>
            </>
          )}
          {r.tipo === "mover" && (
            <>
              <DadosPedido pedido={r.pedido} alvos={r.alvos} />
              <div className="rounded-lg bg-sky-50 px-2 py-1.5 text-[12.5px] text-sky-800">Vai para <b>{r.rotuloDestino}</b>.</div>
            </>
          )}
          {r.tipo === "resposta_teste" && (
            <>
              <DadosPedido pedido={r.pedido} alvos={r.alvos} />
              <div className={`rounded-lg px-2 py-1.5 text-[12.5px] ${r.aprovado ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                {r.aprovado ? "Teste APROVADO pelo cliente → vai para A Produzir." : `Teste RECUSADO: ${r.motivo} → volta para Aguardando Teste.`}
              </div>
            </>
          )}
        </div>
        {ativo ? (
          <div className="flex gap-2 border-t border-slate-100 p-2">
            <button type="button" onClick={onConfirmar} disabled={bolha.estado === "executando"}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-semibold text-white disabled:opacity-60"
              style={{ background: VERDE_WPP }}>
              {bolha.estado === "executando" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {BOTAO[r.tipo]}
            </button>
            <button type="button" onClick={onCancelar} disabled={bolha.estado === "executando"}
              className="rounded-full border border-slate-200 px-3.5 py-2 text-[13px] text-slate-600 hover:bg-slate-50">
              Cancelar
            </button>
          </div>
        ) : (
          <div className="border-t border-slate-100 px-3 py-1.5 text-[12px] text-slate-500">
            {bolha.estado === "feito" ? "✓ Feito" : "Cancelado / substituído"}
          </div>
        )}
        <div className="px-3 pb-1 text-right text-[10.5px] text-slate-400">{bolha.hora}</div>
      </div>
    </div>
  );
}
