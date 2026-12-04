import { useState } from "react";
import { Check, Copy, Square, Users, X } from "lucide-react";
import { toast } from "sonner";
import { nomesComoTexto, separarNomes } from "@/lib/nomesItem";

/** Copia os nomes, um por linha (pra colar no programa de gravação). */
function BotaoCopiarNomes({ nomes }: { nomes: string[] }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={async e => {
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(nomesComoTexto(nomes));
          setOk(true);
          toast.success(`${nomes.length} nome(s) copiado(s), um por linha.`);
          setTimeout(() => setOk(false), 1500);
        } catch {
          toast.error("Não foi possível copiar os nomes.");
        }
      }}
      className="inline-flex items-center gap-1 h-6 px-2 rounded-[6px] text-[11px] font-bold border transition-colors"
      style={ok
        ? { backgroundColor: "#16A34A", borderColor: "#16A34A", color: "#FFFFFF" }
        : { backgroundColor: "#F0FDF4", borderColor: "#BBF7D0", color: "#15803D" }}
    >
      {ok ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {ok ? "Copiado" : "Copiar nomes"}
    </button>
  );
}

/** Lista em checklist, com rolagem; 2 colunas quando há espaço. */
function ListaNomes({ nomes, onRemover, alturaMax = 180 }: {
  nomes: string[];
  onRemover?: (idx: number) => void;
  alturaMax?: number;
}) {
  return (
    <ul
      className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 overflow-y-auto pr-1"
      style={{ maxHeight: alturaMax }}
    >
      {nomes.map((n, i) => (
        <li key={`${i}-${n}`} className="group flex items-center gap-1.5 min-w-0 text-[12.5px] leading-[1.6]" style={{ color: "var(--gw-text, #0F172A)" }}>
          <Square className="h-3 w-3 shrink-0" style={{ color: "#94A3B8" }} />
          <span className="truncate" title={n}>{n}</span>
          {onRemover && (
            <button
              type="button"
              aria-label={`Remover ${n}`}
              onClick={() => onRemover(i)}
              className="ml-auto shrink-0 opacity-40 group-hover:opacity-100 hover:text-[var(--gw-danger)] transition-opacity"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Editor do pedido: cola (Ctrl+V) e cada linha vira um nome do checklist. */
export function NomesEditor({ nomes, onChange }: { nomes: string[]; onChange: (nomes: string[]) => void }) {
  const [texto, setTexto] = useState("");
  const adicionar = (bruto: string) => {
    const novos = separarNomes(bruto);
    if (novos.length === 0) return;
    onChange([...nomes, ...novos]);
    setTexto("");
  };
  return (
    <div className="rounded-[10px] border border-[#D9DEE5] bg-white p-2.5 space-y-2">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-bold" style={{ color: "var(--gw-text, #0F172A)" }}>
          <Users className="h-3.5 w-3.5" /> Nomes ({nomes.length})
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          {nomes.length > 0 && <BotaoCopiarNomes nomes={nomes} />}
          {nomes.length > 0 && (
            <button
              type="button"
              onClick={() => { if (window.confirm(`Apagar os ${nomes.length} nomes?`)) onChange([]); }}
              className="h-6 px-2 rounded-[6px] text-[11px] font-semibold text-[var(--gw-text-secondary)] hover:text-[var(--gw-danger)]"
            >
              Limpar
            </button>
          )}
        </div>
      </div>
      {nomes.length > 0 && <ListaNomes nomes={nomes} onRemover={i => onChange(nomes.filter((_, j) => j !== i))} />}
      <textarea
        value={texto}
        rows={2}
        onChange={e => setTexto(e.target.value)}
        onPaste={e => {
          const colado = e.clipboardData.getData("text");
          if (!colado) return;
          e.preventDefault();
          adicionar(colado);
        }}
        onKeyDown={e => {
          // Enter adiciona o que foi digitado; Shift+Enter quebra a linha.
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); adicionar(texto); }
        }}
        onBlur={() => adicionar(texto)}
        placeholder="Cole aqui os nomes (Ctrl+V), um por linha — ou digite um nome e Enter"
        className="w-full px-2.5 py-1.5 rounded-[8px] text-[12.5px] bg-[#F8FAFC] border border-dashed border-[#B8C0CC]
                   focus:border-[var(--gw-primary)] focus:outline-none resize-none placeholder:text-[var(--gw-text-muted)]"
      />
    </div>
  );
}

/** Só leitura (PCP e portal da terceirizada): checklist com rolagem + copiar. */
export function NomesLeitura({ nomes, alturaMax = 160 }: { nomes: string[]; alturaMax?: number }) {
  if (nomes.length === 0) return null;
  return (
    <div className="rounded-[10px] border px-3 py-2 space-y-1.5" style={{ background: "var(--gw-surface-alt, #F8FAFC)", borderColor: "var(--gw-border, #E2E8F0)" }}>
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--gw-text-secondary, #475569)" }}>
          <Users className="h-3.5 w-3.5" /> Nomes ({nomes.length})
        </span>
        <span className="ml-auto"><BotaoCopiarNomes nomes={nomes} /></span>
      </div>
      <ListaNomes nomes={nomes} alturaMax={alturaMax} />
    </div>
  );
}
