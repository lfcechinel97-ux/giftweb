import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { MAIS_VENDIDOS_SLUG, RECORTE, ordenarStories, type CategoriaStory } from "./storyCategorias";


interface Props {
  selected: string | null;
  onSelect: (slug: string) => void;
}

const CatalogStoryCategories = ({ selected, onSelect }: Props) => {
  const trilhoRef = useRef<HTMLDivElement>(null);
  const { data: categories = [] } = useQuery({
    queryKey: ["catalog-story-categories"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_catalog_story_categories" as any);
      if (error) throw error;
      return ordenarStories((data ?? []) as CategoriaStory[]);
    },
    staleTime: 10 * 60 * 1000,
  });

  if (categories.length === 0) return null;

  // clicar no story já marcado desmarca (volta a mostrar tudo)
  const escolher = (slug: string) => onSelect(selected === slug ? "" : slug);
  const rolar = (dir: number) => trilhoRef.current?.scrollBy({ left: dir * 480, behavior: "smooth" });

  const itens = [
    { slug: MAIS_VENDIDOS_SLUG, label: "Os Mais Vendidos", img: "/catalogo/top10-badge.png", tipo: "top10" as const },
    ...categories.map((c) => {
      const recorte = RECORTE[c.slug];
      return recorte
        ? { slug: c.slug, label: c.label, img: `/catalogo/${recorte}.png`, tipo: "recorte" as const }
        : { slug: c.slug, label: c.label, img: c.image_url, tipo: "foto" as const };
    }),
  ];

  return (
    <div className="relative py-2">
      <button
        type="button"
        onClick={() => rolar(-1)}
        aria-label="Categorias anteriores"
        className="absolute left-0 top-[74px] -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white shadow-md border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900"
      >
        <ChevronLeft size={18} />
      </button>
      <div ref={trilhoRef} className="flex overflow-x-auto gap-3 px-6 pt-5 pb-2 no-scrollbar scroll-smooth">
        {itens.map((it) => {
          const ativo = selected === it.slug;
          return (
            <button
              key={it.slug}
              type="button"
              onClick={() => escolher(it.slug)}
              aria-pressed={ativo}
              className="group flex-none w-[112px] flex flex-col items-center text-center"
            >
              <div className="relative w-[92px] h-[92px] mb-2">
                <div
                  className={`absolute inset-0 rounded-full transition-all duration-200 group-active:scale-95 ${
                    it.tipo === "top10"
                      ? ativo ? "-inset-[3px] shadow-[0_0_0_3px_hsl(var(--green-cta))]" : ""
                      : ativo
                        ? "bg-[#dbe7f5] shadow-[0_0_0_2.5px_hsl(var(--green-cta))]"
                        : "bg-[#eef2f7] group-hover:bg-[#e4ebf3]"
                  }`}
                />
                {it.img ? (
                  <img
                    src={it.img}
                    alt={it.tipo === "top10" ? "Top 10 mais vendidos" : ""}
                    loading="lazy"
                    className={
                      it.tipo === "top10"
                        ? `absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[112%] h-[112%] object-contain transition-transform duration-200 group-hover:scale-105 drop-shadow-[0_3px_7px_rgba(9,36,60,0.22)] ${ativo ? "scale-105" : ""}`
                        : it.tipo === "recorte"
                          ? "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[56%] w-[132%] h-[132%] object-contain transition-transform duration-200 group-hover:-translate-y-[60%] drop-shadow-[0_5px_10px_rgba(9,36,60,0.18)]"
                          // foto com fundo branco: o multiply some com o branco e o produto fica "solto"
                          : "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[54%] w-[118%] h-[118%] object-contain mix-blend-multiply transition-transform duration-200 group-hover:-translate-y-[58%]"
                    }
                  />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center text-[10px] text-slate-500 px-2">{it.label}</span>
                )}
              </div>
              <span
                className={`text-[12px] leading-tight line-clamp-2 ${
                  ativo ? "font-bold text-[#0B0F1A]" : "font-semibold text-[#334155]"
                }`}
              >
                {it.label}
              </span>
            </button>
          );
        })}
      </div>
      <div className="pointer-events-none absolute top-0 bottom-0 right-0 w-10 bg-gradient-to-l from-[#F8FAFC] to-transparent" />
      <button
        type="button"
        onClick={() => rolar(1)}
        aria-label="Próximas categorias"
        className="absolute right-0 top-[74px] -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white shadow-md border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
};

export default CatalogStoryCategories;
