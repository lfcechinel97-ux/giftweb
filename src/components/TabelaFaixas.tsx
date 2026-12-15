import { formatarBRL, VOLUME_TIERS } from "@/utils/price";
import { linhasDePreco, temPreco, type PrecoVenda } from "@/utils/precoVenda";

interface Props {
  preco: PrecoVenda | null | undefined;
  /** Quantidade escolhida: destaca a faixa em que ela cai. */
  qty?: number;
  /** Tocar numa faixa leva a quantidade junto. */
  onEscolher?: (qty: number) => void;
  className?: string;
  /** Valores centralizados em cada coluna (página do produto). */
  centralizar?: boolean;
}

/**
 * Preço por unidade nas faixas de 20, 50 e 100+ unidades -- a mesma tabela
 * do card da busca, no lugar do "A partir de" (que mostrava o preço de 1000 un.).
 */
export default function TabelaFaixas({ preco, qty, onEscolher, className = "", centralizar = false }: Props) {
  const faixas = temPreco(preco) ? linhasDePreco(preco, VOLUME_TIERS).slice(0, 3) : [];
  if (!faixas.length) return null;
  let ativa = -1;
  if (qty != null) faixas.forEach((f, i) => { if (f.qty <= qty) ativa = i; });

  return (
    <div className={`nome-produto grid grid-cols-3 ${className}`}>
      {faixas.map((f, i) => {
        const marcada = i === ativa;
        return (
          <button
            key={f.qty}
            type="button"
            onClick={onEscolher ? () => onEscolher(f.qty) : undefined}
            disabled={!onEscolher}
            aria-pressed={marcada}
            className={
              centralizar
                ? `text-center leading-tight disabled:cursor-default group px-2 ${i > 0 ? "border-l border-[#DCE3EE]" : ""}`
                : `text-left leading-tight disabled:cursor-default group ${i > 0 ? "border-l border-[#DCE3EE] pl-4" : ""} ${i < faixas.length - 1 ? "pr-3" : ""}`
            }
          >
            <span className={`block text-[13px] whitespace-nowrap transition-colors ${marcada ? "text-[#1E3A6E]" : "text-[#7A8AA8] group-hover:text-[#1E3A6E]"}`}>
              {f.qty} unid.
            </span>
            <span className="block mt-0.5 text-xl md:text-[22px] text-[#0B1F44] whitespace-nowrap">
              {formatarBRL(f.unit)}
            </span>
            <span className={`block mt-1 h-0.5 w-6 rounded-full transition-colors ${centralizar ? "mx-auto" : ""} ${marcada ? "bg-[#0B1F44]" : "bg-transparent"}`} />
          </button>
        );
      })}
    </div>
  );
}
