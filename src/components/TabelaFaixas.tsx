import { formatarBRL, VOLUME_TIERS } from "@/utils/price";
import { linhasDePreco, temPreco, type PrecoVenda } from "@/utils/precoVenda";

interface Props {
  preco: PrecoVenda | null | undefined;
  /** Quantidade escolhida: destaca a faixa em que ela cai. */
  qty?: number;
  /** Tocar numa faixa leva a quantidade junto. */
  onEscolher?: (qty: number) => void;
  className?: string;
}

/**
 * Preço por unidade nas faixas de 20, 50 e 100+ unidades -- a mesma tabela
 * do card da busca, no lugar do "A partir de" (que mostrava o preço de 1000 un.).
 */
export default function TabelaFaixas({ preco, qty, onEscolher, className = "" }: Props) {
  const faixas = temPreco(preco) ? linhasDePreco(preco, VOLUME_TIERS).slice(0, 3) : [];
  if (!faixas.length) return null;
  let ativa = -1;
  if (qty != null) faixas.forEach((f, i) => { if (f.qty <= qty) ativa = i; });

  return (
    <div className={`grid grid-cols-3 gap-1.5 ${className}`}>
      {faixas.map((f, i) => {
        const ultima = i === faixas.length - 1;
        const estilo = i === ativa
          ? "border-foreground ring-1 ring-foreground bg-card"
          : ultima
            ? "border-green-cta/40 bg-green-cta/10 hover:border-green-cta"
            : "border-border bg-secondary hover:border-muted-foreground";
        return (
          <button
            key={f.qty}
            type="button"
            onClick={onEscolher ? () => onEscolher(f.qty) : undefined}
            disabled={!onEscolher}
            className={`rounded-lg border px-1 py-2 text-center leading-tight transition-colors disabled:cursor-default ${estilo}`}
          >
            <span className="block text-[11px] text-muted-foreground whitespace-nowrap">{f.qty}{ultima ? "+" : ""} un.</span>
            <span className={`block text-sm md:text-base font-semibold whitespace-nowrap ${ultima ? "text-green-cta" : "text-foreground"}`}>
              {formatarBRL(f.unit)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
