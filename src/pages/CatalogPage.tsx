import { useEffect, useState, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/config/site";
import { COLUNAS_PRODUTO_PUBLICO } from "@/utils/colunasProdutoPublico";
import CartFab from "@/components/CartFab";
import CatalogHeader from "@/components/catalog/CatalogHeader";
import CatalogFooter from "@/components/catalog/CatalogFooter";
import CatalogStoryCategories from "@/components/catalog/CatalogStoryCategories";
import { MAIS_VENDIDOS_SLUG } from "@/components/catalog/storyCategorias";
import { MAIS_VENDIDOS_LISTA } from "@/data/maisVendidos";
import CatalogPagination from "@/components/CatalogPagination";
import CatalogFilterBar from "@/components/catalog/CatalogFilterBar";
import CatalogMobileFilters from "@/components/catalog/CatalogMobileFilters";
import CatalogProductCard, { CatalogProductCardSkeleton } from "@/components/catalog/CatalogProductCard";
import type { Tables } from "@/integrations/supabase/types";

type Product = Tables<"products_cache">;
const PAGE_SIZE = 24;
const MAX_PRECO = 400;

/**
 * Top 10 do /catalogo-clientes no catálogo do site. A curadoria guarda linhas
 * de catalogo_clientes; o `codigo` delas (às vezes com a letra da cor, ex.
 * 18645L) acha o produto pai em products_cache. Item que não achar fica de fora.
 */
async function buscarMaisVendidos(): Promise<Product[]> {
  const { data: linhas, error } = await supabase
    .from("catalogo_clientes" as never)
    .select("id,codigo")
    .in("id", MAIS_VENDIDOS_LISTA.map((m) => m.id));
  if (error) throw error;
  const codigoPorId = new Map(((linhas ?? []) as { id: string; codigo: string }[]).map((l) => [l.id, l.codigo]));
  const codigos = MAIS_VENDIDOS_LISTA.map((m) => codigoPorId.get(m.id)).filter((c): c is string => !!c);
  if (!codigos.length) return [];
  const prefixo = (c: string) => c.replace(/[A-Za-z]+$/, "");
  const chaves = [...new Set([...codigos, ...codigos.map(prefixo)])];
  const lista = chaves.map((c) => `"${c.replace(/"/g, "")}"`).join(",");
  const { data: rows, error: e2 } = await supabase
    .from("products_cache")
    .select(COLUNAS_PRODUTO_PUBLICO)
    .eq("ativo", true)
    .or("is_hidden.is.null,is_hidden.eq.false")
    .or("is_variante.is.null,is_variante.eq.false")
    .or(`codigo_amigavel.in.(${lista}),codigo_prefixo.in.(${lista})`);
  if (e2) throw e2;
  const todos = (rows ?? []) as unknown as Product[];
  const usados = new Set<string>();
  const out: Product[] = [];
  for (const c of codigos) {
    const p = prefixo(c);
    const achado =
      todos.find((r) => r.codigo_amigavel === c) ??
      todos.find((r) => r.codigo_amigavel === p) ??
      todos.find((r) => r.codigo_prefixo === p);
    if (achado && !usados.has(achado.id)) { usados.add(achado.id); out.push(achado); }
  }
  return out;
}

interface Filters {
  search: string;
  categoria: string | null;
  colecao: string | null;
  corValues: string[];
  precoMin: number;
  precoMax: number;
  apenasEstoque: boolean;
  sort: string;
}

const defaultFilters: Filters = {
  search: "",
  categoria: null,
  colecao: null,
  corValues: [],
  precoMin: 0,
  precoMax: MAX_PRECO,
  apenasEstoque: false,
  sort: "relevancia",
};

const CatalogPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parseInt(searchParams.get("page") || "1");

  const [filters, setFilters] = useState<Filters>(() => ({
    search: searchParams.get("q") || "",
    categoria: searchParams.get("categoria") || null,
    colecao: searchParams.get("colecao") || null,
    corValues: searchParams.get("cor") ? searchParams.get("cor")!.split(",") : [],
    precoMin: Number(searchParams.get("preco_min") || 0),
    precoMax: Number(searchParams.get("preco_max") || MAX_PRECO),
    apenasEstoque: false,
    sort: searchParams.get("sort") || "relevancia",
  }));


  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [cores, setCores] = useState<string[]>([]);
  const requestSeq = useRef(0);
  const totalPages = Math.ceil(total / PAGE_SIZE);

  useEffect(() => {
    let cancelled = false;
    supabase
      .rpc("get_catalog_filter_colors" as any)
      .then(({ data }) => {
        if (!cancelled) setCores(((data as string[] | null) ?? []).sort());
      });
    return () => { cancelled = true; };
  }, []);

  const fetchProducts = useCallback(async () => {
    const requestId = ++requestSeq.current;
    setLoading(true);
    const corValues = filters.corValues.length > 0
      ? filters.corValues.map(v => v.trim().toUpperCase()).filter(Boolean)
      : null;

    if (filters.categoria === MAIS_VENDIDOS_SLUG) {
      try {
        const lista = await buscarMaisVendidos();
        if (requestId !== requestSeq.current) return;
        setProducts(lista);
        setTotal(lista.length);
      } catch (error) {
        if (requestId !== requestSeq.current) return;
        console.error(error); setProducts([]); setTotal(0);
      }
    } else if (filters.colecao) {
      const { data, error } = await supabase.rpc("search_products_by_collection" as any, {
        p_collection_slug: filters.colecao,
        p_cor: corValues,
        p_search: filters.search || null,
        p_apenas_estoque: filters.apenasEstoque,
        p_sort: filters.sort,
        p_page: page,
        p_page_size: PAGE_SIZE,
        p_preco_min: filters.precoMin > 0 ? filters.precoMin : null,
        p_preco_max: filters.precoMax < MAX_PRECO ? filters.precoMax : null,
      } as any);
      if (requestId !== requestSeq.current) return;
      if (error) { console.error(error); setProducts([]); setTotal(0); }
      else if (data) {
        const result = data as unknown as { rows: any[]; total_count: number };
        setProducts((result.rows || []) as Product[]);
        setTotal(result.total_count || 0);
      }
    } else if (filters.categoria) {
      const { data, error } = await supabase.rpc("search_products_by_category", {
        p_category_slug: filters.categoria,
        p_cor: corValues,
        p_search: filters.search || null,
        p_apenas_estoque: filters.apenasEstoque,
        p_sort: filters.sort,
        p_page: page,
        p_page_size: PAGE_SIZE,
        p_preco_min: filters.precoMin > 0 ? filters.precoMin : null,
        p_preco_max: filters.precoMax < MAX_PRECO ? filters.precoMax : null,
      } as any);
      if (requestId !== requestSeq.current) return;
      if (error) { console.error(error); setProducts([]); setTotal(0); }
      else if (data) {
        const result = data as unknown as { rows: any[]; total_count: number };
        setProducts((result.rows || []) as Product[]);
        setTotal(result.total_count || 0);
      }
    } else {
      const { data, error } = await supabase.rpc("search_products_global", {
        p_cor: corValues,
        p_search: filters.search || null,
        p_apenas_estoque: filters.apenasEstoque,
        p_sort: filters.sort,
        p_page: page,
        p_page_size: PAGE_SIZE,
        p_preco_min: filters.precoMin > 0 ? filters.precoMin : null,
        p_preco_max: filters.precoMax < MAX_PRECO ? filters.precoMax : null,
      } as any);
      if (requestId !== requestSeq.current) return;
      if (error) { console.error(error); setProducts([]); setTotal(0); }
      else if (data) {
        const result = data as unknown as { rows: any[]; total_count: number };
        setProducts((result.rows || []) as Product[]);
        setTotal(result.total_count || 0);
      }
    }

    if (requestId === requestSeq.current) setLoading(false);
  }, [page, filters]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) fetchProducts();
    }, filters.search ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [fetchProducts, filters.search]);

  useEffect(() => {
    const params: Record<string, string> = {};
    if (page > 1) params.page = page.toString();
    if (filters.search) params.q = filters.search;
    if (filters.categoria) params.categoria = filters.categoria;
    if (filters.colecao) params.colecao = filters.colecao;

    if (filters.corValues.length) params.cor = filters.corValues.join(",");
    if (filters.precoMin > 0) params.preco_min = filters.precoMin.toString();
    if (filters.precoMax < MAX_PRECO) params.preco_max = filters.precoMax.toString();
    if (filters.sort !== "relevancia") params.sort = filters.sort;
    setSearchParams(params, { replace: true });
  }, [filters, page, setSearchParams]);

  const handleFilterChange = useCallback((partial: Partial<Filters>) => {
    setFilters(prev => ({ ...prev, ...partial }));
    if (Object.keys(partial).some(k => k !== "sort")) {
      setSearchParams(prev => { prev.delete("page"); return prev; }, { replace: true });
    }
  }, [setSearchParams]);

  const handleClear = useCallback(() => {
    setFilters(defaultFilters);
  }, []);

  const handlePageChange = (p: number) => {
    setSearchParams(prev => { prev.set("page", p.toString()); return prev; }, { replace: true });
  };

  const handleCategorySelect = (slug: string) => {
    setFilters(prev => ({
      ...prev,
      categoria: slug || null,
    }));
  };

  return (
    <>
      <Helmet>
        <title>Catálogo Digital de Brindes Personalizados | Gift Web</title>
        <meta name="description" content="Explore nosso catálogo digital de brindes personalizados. Filtre por categoria, preço e cor para encontrar o brinde perfeito para sua marca." />
        <link rel="canonical" href={`${SITE_URL}/catalogo`} />
        {/* só as letras do título: o arquivo da fonte fica com poucos KB */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,700&display=swap&text=Cat%C3%A1logo"
        />
      </Helmet>
      <div className="min-h-screen flex flex-col" style={{ backgroundColor: "#F8FAFC" }}>
        <CatalogHeader />

        <main className="flex-1">
          {/* Compact hero */}
          <section className="bg-[#0B0F1A] py-5 md:py-7">
            <div className="container flex flex-col items-center text-center">
              <h1
                className="text-[44px] md:text-6xl lg:text-[68px] font-bold italic text-white leading-none tracking-[-0.01em]"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Catálogo
              </h1>
              <p className="mt-3 inline-flex items-center gap-2 rounded-2xl sm:rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-[12px] md:text-[13px] text-white/85">
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5 text-green-cta shrink-0" aria-hidden="true">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                <span className="text-left sm:text-center">
                  <span className="block sm:inline">Valores de referência.</span>{" "}<b className="font-semibold text-white">Melhores condições pelo WhatsApp</b>
                </span>
              </p>
            </div>
          </section>


          {/* MOBILE: filters inline → products (no stories) */}
          <div className="lg:hidden container py-3 space-y-3">
            <CatalogMobileFilters
              filters={filters}
              onChange={handleFilterChange}
              onClear={handleClear}
              onApply={() => {}}
              cores={cores}
              maxPreco={MAX_PRECO}
              totalProducts={total}
            />
          </div>

          {/* DESKTOP: stories → filter bar → products */}
          <div className="hidden lg:block">
            <div className="container">
              <CatalogStoryCategories
                selected={filters.categoria}
                onSelect={handleCategorySelect}
              />
            </div>

            <div className="container py-4">
              <CatalogFilterBar
                filters={filters}
                onChange={handleFilterChange}
                onClear={handleClear}
                cores={cores}
                maxPreco={MAX_PRECO}
                totalProducts={total}
              />
            </div>
          </div>

          {/* Product grid */}
          <div className="container pb-6">
            {loading ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                {Array.from({ length: 12 }).map((_, i) => <CatalogProductCardSkeleton key={i} />)}
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-16">
                <p className="text-[#64748B] text-base">Nenhum produto encontrado.</p>
                <p className="text-[#94A3B8] text-sm mt-1">Tente ajustar os filtros.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                {products.map((p, i) => (
                  <CatalogProductCard key={p.id} product={p} priority={i < 4} />
                ))}
              </div>
            )}

            <CatalogPagination currentPage={page} totalPages={totalPages} onPageChange={handlePageChange} />
          </div>
        </main>

        <CatalogFooter />
        <CartFab />
      </div>
    </>
  );
};

export default CatalogPage;
