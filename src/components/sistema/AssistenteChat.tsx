/* Chat do assistente — balão no canto inferior direito de todas as telas do
   sistema. A conversa vai para a função `assistente` (IA via Lovable); as
   ferramentas rodam aqui (src/lib/assistente/ferramentas.ts) e tudo que
   grava passa por um cartão com botão de confirmar. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, Check, Loader2, Paperclip, Send, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSistema, type Orcamento } from "@/contexts/SistemaContext";
import { useUserRole } from "@/hooks/useUserRole";
import {
  executarFerramenta, executarRascunho, type ContextoAssistente, type Rascunho,
} from "@/lib/assistente/ferramentas";

type MsgApi = {
  role: "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: { id: string; type?: string; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
};

type Bolha =
  | { id: string; tipo: "texto"; de: "eu" | "ia"; texto: string; arquivos?: string[] }
  | { id: string; tipo: "cartao"; rascunho: Rascunho; estado: "aberto" | "executando" | "feito" | "cancelado" };

const MAX_RODADAS = 5;
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const novoId = () => Math.random().toString(36).slice(2);

const EXEMPLOS = [
  "Orçamento para o CNPJ 00.000.000/0001-00: 50 un. do 3422-PRE com laser",
  "Adicionar esta foto como teste do pedido 100394",
  "Volumes do pedido 100432: 1v 32x23x48cm 18kg",
];

export default function AssistenteChat() {
  const sis = useSistema();
  const { nome } = useUserRole();
  const [aberto, setAberto] = useState(false);
  const [bolhas, setBolhas] = useState<Bolha[]>([]);
  const [texto, setTexto] = useState("");
  const [anexos, setAnexos] = useState<File[]>([]);
  const [pensando, setPensando] = useState(false);
  const historico = useRef<MsgApi[]>([]);
  const fimRef = useRef<HTMLDivElement>(null);
  const arquivoRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (aberto) void sis.ensureClientes(); }, [aberto, sis.ensureClientes]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { fimRef.current?.scrollIntoView({ block: "end" }); }, [bolhas, pensando]);

  const ctxRef = useRef<ContextoAssistente | null>(null);
  ctxRef.current = useMemo<ContextoAssistente>(() => ({
    clientes: sis.clientes,
    vendedorId: sis.currentVendedor?.id ?? null,
    usuarioNome: nome || sis.currentVendedor?.nome || "Usuário",
    anexos,
    addCliente: sis.addCliente,
    addOrcamento: sis.addOrcamento,
    baixarPdf: (o: Orcamento, clienteNome?: string) => import("@/pages/sistema/pdf").then(m => m.gerarPDFOrcamento(
      o,
      { clientes: sis.clientes, vendedores: sis.vendedores, meiosPagamento: sis.meiosPagamento, transportadoras: sis.transportadoras, origens: sis.origens },
      clienteNome, { pdf: true },
    )),
  }), [sis, nome, anexos]);

  const adicionar = (b: Bolha) => setBolhas(prev => [...prev, b]);

  const conversar = async () => {
    for (let rodada = 0; rodada < MAX_RODADAS; rodada++) {
      const { data, error } = await supabase.functions.invoke("assistente", { body: { mensagens: historico.current } });
      const falha = (data as { error?: string } | null)?.error;
      if (error || falha) {
        let msg = falha || error?.message || "Falha ao falar com o assistente.";
        // Erros HTTP da função vêm no corpo da resposta.
        const ctxErro = (error as { context?: Response } | null)?.context;
        if (ctxErro && typeof ctxErro.json === "function") {
          const corpo = await ctxErro.json().catch(() => null) as { error?: string } | null;
          if (corpo?.error) msg = corpo.error;
        }
        adicionar({ id: novoId(), tipo: "texto", de: "ia", texto: `⚠️ ${msg}` });
        return;
      }
      const msg = (data as { mensagem: MsgApi }).mensagem;
      historico.current.push(msg);
      if (msg.content?.trim()) adicionar({ id: novoId(), tipo: "texto", de: "ia", texto: msg.content.trim() });
      const chamadas = msg.tool_calls ?? [];
      if (chamadas.length === 0) return;
      for (const c of chamadas) {
        const r = await executarFerramenta(c.function.name, c.function.arguments, ctxRef.current!);
        historico.current.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(r.paraIa) });
        if (r.rascunho) {
          // Cartão novo substitui o anterior ainda aberto (ex.: orçamento alterado).
          setBolhas(prev => [
            ...prev.map(b => (b.tipo === "cartao" && b.estado === "aberto" ? { ...b, estado: "cancelado" as const } : b)),
            { id: novoId(), tipo: "cartao", rascunho: r.rascunho!, estado: "aberto" },
          ]);
        }
      }
    }
  };

  const enviar = async (conteudo?: string) => {
    const t = (conteudo ?? texto).trim();
    if ((!t && anexos.length === 0) || pensando) return;
    const nomesArquivos = anexos.map(a => a.name);
    const textoFinal = t || "Anexei arquivo(s).";
    const comAnexo = anexos.length ? `${textoFinal}\n[${anexos.length} arquivo(s) anexado(s) no chat: ${nomesArquivos.join(", ")}]` : textoFinal;
    adicionar({ id: novoId(), tipo: "texto", de: "eu", texto: textoFinal, arquivos: nomesArquivos });
    historico.current.push({ role: "user", content: comAnexo });
    setTexto("");
    setPensando(true);
    try { await conversar(); } finally { setPensando(false); }
  };

  const confirmar = async (b: Extract<Bolha, { tipo: "cartao" }>) => {
    setBolhas(prev => prev.map(x => (x.id === b.id ? { ...b, estado: "executando" } : x)));
    try {
      const ok = await executarRascunho(b.rascunho, ctxRef.current!);
      setBolhas(prev => prev.map(x => (x.id === b.id ? { ...b, estado: "feito" } : x)));
      adicionar({ id: novoId(), tipo: "texto", de: "ia", texto: `✅ ${ok}` });
      historico.current.push({ role: "user", content: `[Sistema: o usuário confirmou e foi feito: ${ok}]` });
      if (b.rascunho.tipo === "teste") setAnexos([]);
    } catch (e) {
      setBolhas(prev => prev.map(x => (x.id === b.id ? { ...b, estado: "aberto" } : x)));
      toast.error(`Não foi possível concluir. ${e instanceof Error ? e.message : ""}`);
    }
  };

  const cancelar = (b: Extract<Bolha, { tipo: "cartao" }>) => {
    setBolhas(prev => prev.map(x => (x.id === b.id ? { ...b, estado: "cancelado" } : x)));
    historico.current.push({ role: "user", content: "[Sistema: o usuário cancelou o cartão.]" });
  };

  const limpar = () => { historico.current = []; setBolhas([]); setAnexos([]); };

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="fixed bottom-5 right-5 z-50 inline-flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg"
        style={{ background: "var(--gw-blue-vivid, #2563eb)" }}
        aria-label="Abrir assistente"
        title="Assistente"
      >
        <Bot className="h-6 w-6" />
      </button>
    );
  }

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex w-[400px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl shadow-2xl"
      style={{ height: "min(620px, calc(100vh - 40px))", background: "var(--gw-surface, #fff)", border: "1px solid var(--gw-border, #e2e8f0)" }}
    >
      <div className="flex items-center justify-between px-4 py-3 text-white" style={{ background: "var(--gw-primary, #1e3a8a)" }}>
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5" />
          <span className="font-semibold text-[14px]">Assistente</span>
        </div>
        <div className="flex items-center gap-1">
          {bolhas.length > 0 && (
            <button type="button" onClick={limpar} className="rounded px-2 py-1 text-[12px] hover:bg-white/15">Nova conversa</button>
          )}
          <button type="button" onClick={() => setAberto(false)} className="rounded p-1 hover:bg-white/15" aria-label="Fechar">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3 text-[13.5px]">
        {bolhas.length === 0 && (
          <div className="space-y-2">
            <p className="gw-meta">Peça em linguagem normal. Eu monto e você confirma antes de gravar. Exemplos:</p>
            {EXEMPLOS.map(e => (
              <button key={e} type="button" onClick={() => setTexto(e)}
                className="block w-full rounded-lg border px-3 py-2 text-left text-[12.5px] hover:bg-slate-50"
                style={{ borderColor: "var(--gw-border, #e2e8f0)" }}>
                {e}
              </button>
            ))}
          </div>
        )}
        {bolhas.map(b => b.tipo === "texto" ? (
          <div key={b.id} className={`flex ${b.de === "eu" ? "justify-end" : "justify-start"}`}>
            <div
              className="max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2"
              style={b.de === "eu"
                ? { background: "var(--gw-primary, #1e3a8a)", color: "#fff" }
                : { background: "var(--gw-surface-alt, #f1f5f9)", color: "var(--gw-text, #0f172a)" }}
            >
              {b.texto}
              {b.arquivos && b.arquivos.length > 0 && (
                <div className="mt-1 text-[11px] opacity-80">📎 {b.arquivos.join(", ")}</div>
              )}
            </div>
          </div>
        ) : (
          <Cartao key={b.id} bolha={b} onConfirmar={() => void confirmar(b)} onCancelar={() => cancelar(b)} />
        ))}
        {pensando && (
          <div className="flex items-center gap-2 gw-meta"><Loader2 className="h-4 w-4 animate-spin" /> pensando…</div>
        )}
        <div ref={fimRef} />
      </div>

      {anexos.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t px-3 py-2" style={{ borderColor: "var(--gw-border, #e2e8f0)" }}>
          {anexos.map((a, i) => (
            <span key={`${a.name}-${i}`} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11.5px]">
              📎 {a.name}
              <button type="button" onClick={() => setAnexos(prev => prev.filter((_, j) => j !== i))} aria-label="Remover anexo">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <form
        className="flex items-end gap-2 border-t p-2"
        style={{ borderColor: "var(--gw-border, #e2e8f0)" }}
        onSubmit={e => { e.preventDefault(); void enviar(); }}
      >
        <input
          ref={arquivoRef} type="file" multiple accept="image/*,video/*" className="hidden"
          onChange={e => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; setAnexos(prev => [...prev, ...fs]); }}
        />
        <button type="button" onClick={() => arquivoRef.current?.click()}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-slate-100"
          aria-label="Anexar foto ou vídeo" title="Anexar foto ou vídeo">
          <Paperclip className="h-4 w-4" />
        </button>
        <textarea
          value={texto}
          onChange={e => setTexto(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void enviar(); } }}
          onPaste={e => {
            const fs = [...e.clipboardData.files].filter(f => f.type.startsWith("image/") || f.type.startsWith("video/"));
            if (fs.length) { e.preventDefault(); setAnexos(prev => [...prev, ...fs]); }
          }}
          rows={1}
          placeholder="Escreva aqui…"
          className="max-h-28 min-h-9 flex-1 resize-none rounded-lg border px-3 py-2 text-[13.5px] outline-none"
          style={{ borderColor: "var(--gw-border, #e2e8f0)" }}
        />
        <button type="submit" disabled={pensando || (!texto.trim() && anexos.length === 0)}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white disabled:opacity-40"
          style={{ background: "var(--gw-blue-vivid, #2563eb)" }} aria-label="Enviar">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

function Cartao({ bolha, onConfirmar, onCancelar }: {
  bolha: Extract<Bolha, { tipo: "cartao" }>; onConfirmar: () => void; onCancelar: () => void;
}) {
  const r = bolha.rascunho;
  const fechado = bolha.estado === "feito" || bolha.estado === "cancelado";
  const rotuloBotao = r.tipo === "orcamento" ? "Gerar orçamento e baixar PDF" : r.tipo === "teste" ? "Anexar teste" : "Lançar volumes";
  return (
    <div className={`rounded-xl border p-3 space-y-2 ${fechado ? "opacity-60" : ""}`} style={{ borderColor: "var(--gw-border-strong, #cbd5e1)" }}>
      {r.tipo === "orcamento" && (
        <>
          <div className="font-semibold">Orçamento · {r.clienteNome}{r.clienteNovo ? " (cliente novo)" : ""}</div>
          <div className="gw-meta text-[12px]">Contato: {r.contatoNome} · {r.whatsapp}{r.email ? ` · ${r.email}` : ""}</div>
          <ul className="space-y-1 text-[12.5px]">
            {r.resumo.map((i, k) => (
              <li key={k} className="flex justify-between gap-2">
                <span>{i.quantidade} × {i.nome} <span className="gw-meta">({i.personalizacao})</span></span>
                <span className="whitespace-nowrap text-right">
                  {brl(i.unitario)}{i.precoAlterado && <span className="gw-meta"> (site {brl(i.precoSite)})</span>}
                  <br /><b>{brl(i.total)}</b>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t pt-1 font-semibold"><span>Total</span><span>{brl(r.total)}</span></div>
        </>
      )}
      {r.tipo === "teste" && (
        <>
          <div className="font-semibold">Teste · pedido {r.pedido}</div>
          <div className="text-[12.5px]">{r.arquivos.length} arquivo(s) em: {r.alvos.map(a => a.produto_nome).join(", ")}</div>
        </>
      )}
      {r.tipo === "volumes" && (
        <>
          <div className="font-semibold">Volumes · pedido {r.pedido}</div>
          <ul className="text-[12.5px]">
            {r.volumes.map((v, k) => <li key={k}>{v.comprimento} × {v.altura} × {v.largura} cm — {v.peso} kg</li>)}
          </ul>
          <div className="gw-meta text-[12px]">Produtos: {r.alvos.map(a => a.produto_nome).join(", ")} → vão para a Expedição.</div>
        </>
      )}
      {bolha.estado === "aberto" || bolha.estado === "executando" ? (
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onConfirmar} disabled={bolha.estado === "executando"}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-semibold text-white disabled:opacity-60"
            style={{ background: "var(--gw-success, #059669)" }}>
            {bolha.estado === "executando" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {rotuloBotao}
          </button>
          <button type="button" onClick={onCancelar} disabled={bolha.estado === "executando"}
            className="rounded-lg border px-3 py-2 text-[13px]" style={{ borderColor: "var(--gw-border, #e2e8f0)" }}>
            Cancelar
          </button>
        </div>
      ) : (
        <div className="gw-meta text-[12px]">{bolha.estado === "feito" ? "✓ Concluído" : "Substituído / cancelado"}</div>
      )}
    </div>
  );
}
