import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { useSistemaProducts } from "@/pages/sistema/useSistemaProducts";
import EtapaProduto from "./mockupStudio/EtapaProduto";
import type { ProdutoMockup } from "./mockupStudio/types";
import PersonalizarLogoDialog from "@/components/personalizar/PersonalizarLogoDialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useProdutosRecentes } from "./mockupStudio/useProdutosRecentes";

interface Ranking { recentes: string[]; contagem: Record<string, number> }

/**
 * /mockup2 -- o mesmo simulador do site ("Personalizar com a minha logo"),
 * para o vendedor usar no atendimento: escolhe o produto, envia a logo do
 * cliente e baixa o mockup. Tudo no navegador, sem IA e sem custo.
 */
export default function MockupStudio2() {
  const navigate = useNavigate();
  useSistemaProducts();
  const [produto, setProduto] = useState<ProdutoMockup | null>(null);
  const queryClient = useQueryClient();

  // Mockups baixados aqui: os últimos feitos aparecem em cima e, na busca,
  // os produtos com mais mockups vêm primeiro.
  const { data: ranking, isLoading: carregandoRanking } = useQuery({
    queryKey: ["mockup2", "ranking"],
    queryFn: async (): Promise<Ranking> => {
      const { data, error } = await supabase.rpc("mockup_simulador_ranking" as any);
      if (error) return { recentes: [], contagem: {} };
      const r = (data ?? {}) as Partial<Ranking>;
      return { recentes: r.recentes ?? [], contagem: r.contagem ?? {} };
    },
    staleTime: 60 * 1000,
  });
  // Descrição e categoria manual do produto escolhido: o simulador usa as duas
  // (como no site) para detectar o material e sugerir as técnicas.
  const { data: extra } = useQuery({
    queryKey: ["mockup2", "produto-extra", produto?.id],
    enabled: !!produto,
    queryFn: async () => {
      const { data } = await supabase
        .from("products_cache")
        .select("descricao,categoria_manual")
        .eq("id", produto!.id)
        .maybeSingle();
      return data;
    },
    staleTime: 10 * 60 * 1000,
  });

  const { recentes, carregando } = useProdutosRecentes(ranking?.recentes ?? [], carregandoRanking);

  const registrarUso = async () => {
    if (!produto) return;
    const codigo = produto.codigoAmigavel;
    const { error } = await (supabase as any).from("mockup_simulador_usos").insert({
      produto_id: produto.id,
      produto_codigo: codigo,
      codigo_prefixo: codigo.split("-")[0],
      produto_nome: produto.nome,
    });
    if (!error) queryClient.invalidateQueries({ queryKey: ["mockup2", "ranking"] });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--gw-bg)] font-['Manrope',system-ui,sans-serif] text-[var(--gw-text)]">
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
            <h1 className="font-['Manrope',sans-serif] font-bold text-base tracking-tight text-white">Simulador de logo</h1>
            <p className="text-[11px] text-white/60">Mockup rápido, sem IA</p>
          </div>
        </div>
      </header>
      <main className="flex-1">
        <EtapaProduto
          onSelecionar={setProduto}
          recentes={recentes}
          carregandoRecentes={carregando}
          contagem={ranking?.contagem}
          tituloRecentes="Feitos recentemente"
        />
      </main>
      {produto && (
        <PersonalizarLogoDialog
          open
          onOpenChange={(v) => { if (!v) setProduto(null); }}
          produto={{ nome: produto.nome, descricao: extra?.descricao, categoria: extra?.categoria_manual || produto.categoria }}
          fotos={produto.visoes.map((v) => v.fotoUrl)}
          onBaixou={() => void registrarUso()}
        />
      )}
    </div>
  );
}
