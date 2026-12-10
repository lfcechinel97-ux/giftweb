import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { useSistemaProducts } from "@/pages/sistema/useSistemaProducts";
import EtapaProduto from "./mockupStudio/EtapaProduto";
import type { ProdutoMockup } from "./mockupStudio/types";
import PersonalizarLogoDialog from "@/components/personalizar/PersonalizarLogoDialog";

/**
 * /mockup2 -- o mesmo simulador do site ("Personalizar com a minha logo"),
 * para o vendedor usar no atendimento: escolhe o produto, envia a logo do
 * cliente e baixa o mockup. Tudo no navegador, sem IA e sem custo.
 */
export default function MockupStudio2() {
  const navigate = useNavigate();
  useSistemaProducts();
  const [produto, setProduto] = useState<ProdutoMockup | null>(null);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--gw-bg)] font-['Inter',system-ui,sans-serif] text-[var(--gw-text)]">
      <header className="shrink-0 bg-gradient-to-r from-[#0B1D42] via-[#0E2450] to-[#1A3A7A] text-white">
        <div className="px-4 py-2.5 flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1 pl-1.5 pr-3 py-1.5 rounded-lg text-sm text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" /> Voltar
          </button>
          <div className="h-6 w-px bg-white/15" />
          <img src="/logos/giftweb-logo.png" alt="Gift Web Brindes" className="h-10 w-10 drop-shadow" />
          <div className="leading-tight">
            <h1 className="font-['Plus_Jakarta_Sans',Inter,sans-serif] font-bold text-base tracking-tight text-white">Simulador de logo</h1>
            <p className="text-[11px] text-white/60">Mockup rápido, sem IA</p>
          </div>
        </div>
      </header>
      <main className="flex-1">
        <EtapaProduto onSelecionar={setProduto} recentes={[]} carregandoRecentes={false} />
      </main>
      {produto && (
        <PersonalizarLogoDialog
          open
          onOpenChange={(v) => { if (!v) setProduto(null); }}
          produto={{ nome: produto.nome, categoria: produto.categoria }}
          fotos={produto.visoes.map((v) => v.fotoUrl)}
        />
      )}
    </div>
  );
}
