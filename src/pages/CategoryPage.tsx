import { useEffect, useState, useCallback } from "react";
import { useSearchParams, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/config/site";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CartFab from "@/components/CartFab";
import Breadcrumbs from "@/components/Breadcrumbs";
import ProductCard, { ProductCardSkeleton } from "@/components/ProductCard";
import CatalogFilters from "@/components/CatalogFilters";
import CatalogPagination from "@/components/CatalogPagination";
import { guardarUltimaCategoria, rotuloDoSlug } from "@/data/categoriasSite";

const PAGE_SIZE = 20;

const CategoryPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const category = slug || "";
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parseInt(searchParams.get("page") || "1");
  const urlCor = searchParams.get("cor") || "";
  const urlPrecoMin = searchParams.get("preco_min") || "";
  const urlPrecoMax = searchParams.get("preco_max") || "";
  const [products, setProducts] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [cores, setCores] = useState<string[]>([]);
  // Abre já com o nome certo (menu do site); o banco só confirma depois.
  const [categoryLabel, setCategoryLabel] = useState<string>(() => rotuloDoSlug(category));
  useEffect(() => { setCategoryLabel(rotuloDoSlug(category)); }, [category]);
  // guarda a página/filtro atual: o breadcrumb do produto volta exatamente aqui
  useEffect(() => {
    if (!category) return;
    const qs = searchParams.toString();
    guardarUltimaCategoria(`/categoria/${category}${qs ? `?${qs}` : ""}`, categoryLabel);
  }, [category, categoryLabel, searchParams]);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCor, setSelectedCor] = useState<string | null>(urlCor || null);
  const [apenasEstoque, setApenasEstoque] = useState(false);
  const [sortBy, setSortBy] = useState("relevancia");
  const [collection, setCollection] = useState<{ id: string; nome: string; titulo_destaque: string | null; descricao: string | null; cor_destaque: string | null } | null>(null);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  // Detect if slug is a themed collection
  useEffect(() => {
    if (!category) return;
    supabase
      .from("product_collections")
      .select("id,nome,titulo_destaque,descricao,cor_destaque")
      .eq("slug", category)
      .eq("ativo", true)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setCollection(data as any);
          setCategoryLabel((data as any).nome);
        } else {
          setCollection(null);
        }
      });
  }, [category]);

  // Fetch label from spotlight_categories (only if not a collection)
  useEffect(() => {
    if (!category || collection) return;
    supabase
      .from("spotlight_categories")
      .select("label")
      .eq("slug", category)
      .single()
      .then(({ data }) => {
        if (data) setCategoryLabel(data.label);
      });
  }, [category, collection]);

  useEffect(() => {
    if (urlCor) setSelectedCor(urlCor);
  }, [urlCor]);

  // Fetch available colors via RPC (skip for collections — they are cross-category)
  useEffect(() => {
    if (!category || collection) { return; }
    supabase.rpc("get_category_colors", { p_category_slug: category }).then(({ data }) => {
      if (data && Array.isArray(data)) {
        setCores(data.filter(Boolean).sort());
      }

    });
  }, [category]);

  const fetchProducts = useCallback(async () => {
    if (!category) return;
    setLoading(true);

    const corValues = selectedCor
      ? selectedCor.split(",").map((v) => v.trim().toUpperCase()).filter(Boolean)
      : null;

    const rpcName = collection ? "search_products_by_collection" : "search_products_by_category";
    const params: any = collection
      ? { p_collection_slug: category }
      : { p_category_slug: category };
    Object.assign(params, {
      p_cor: corValues,
      p_search: searchTerm || null,
      p_apenas_estoque: apenasEstoque,
      p_sort: sortBy,
      p_page: page,
      p_page_size: PAGE_SIZE,
      p_preco_min: urlPrecoMin ? Number(urlPrecoMin) : null,
      p_preco_max: urlPrecoMax ? Number(urlPrecoMax) : null,
    });
    const { data, error } = await supabase.rpc(rpcName as any, params);

    if (error) {
      console.error("RPC error:", error);
      setProducts([]);
      setTotal(0);
    } else if (data) {
      const result = data as unknown as { rows: any[]; total_count: number };
      setProducts(result.rows || []);
      setTotal(result.total_count || 0);
    }
    setLoading(false);
  }, [category, collection, page, searchTerm, selectedCor, apenasEstoque, sortBy, urlPrecoMin, urlPrecoMax]);


  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handlePageChange = (p: number) => {
    const params: Record<string, string> = { page: p.toString() };
    if (selectedCor) params.cor = selectedCor;
    setSearchParams(params);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setSelectedCor(null);
    setApenasEstoque(false);
  };

  const canonicalUrl = `${SITE_URL}/categoria/${category}${page > 1 ? `?page=${page}` : ""}`;

  return (
    <>
      <Helmet>
        <title>{collection ? `Brindes para ${collection.nome} | Gift Web Brindes` : `${categoryLabel} Personalizados | Gift Web Brindes`}</title>
        <meta name="description" content={collection ? (collection.descricao ?? `Presentes e brindes personalizados selecionados para ${collection.nome}.`) : `${categoryLabel} personalizados para empresas. Catálogo com preços para atacado.`} />
        <link rel="canonical" href={canonicalUrl} />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: collection ? collection.nome : categoryLabel,
          url: `${SITE_URL}/categoria/${category}`,
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: products.length,
            itemListElement: products.map((p: any, i: number) => ({
              "@type": "ListItem",
              position: (page - 1) * PAGE_SIZE + i + 1,
              name: p.nome,
              url: `${SITE_URL}/produto/${p.slug}`,
            })),
          },
        })}</script>
      </Helmet>

      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <main className="flex-1">
          <div className="container py-6 md:py-8">
            <Breadcrumbs items={[{ label: "Início", href: "/" }, { label: categoryLabel }]} />
            {collection ? (
              <div className="mb-6">
                <h1 className="font-black text-[36px] md:text-[52px] leading-tight text-foreground">
                  Presentes para o{" "}
                  <span style={{ color: `hsl(${collection.cor_destaque ?? "217 91% 60%"})` }}>
                    {collection.titulo_destaque ?? collection.nome}
                  </span>
                </h1>
                {collection.descricao && (
                  <p className="text-muted-foreground mt-2 max-w-2xl">{collection.descricao}</p>
                )}
              </div>
            ) : (
              <h1 className="font-black text-[36px] md:text-[48px] leading-tight text-foreground mb-6">
                <span className="text-highlight">{categoryLabel}</span> Personalizados
              </h1>
            )}


            <CatalogFilters
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              cores={cores}
              selectedCor={selectedCor}
              onCorChange={setSelectedCor}
              precoRange={[0, 100]}
              onPrecoRangeChange={() => {}}
              maxPreco={100}
              apenasEstoque={apenasEstoque}
              onApenasEstoqueChange={setApenasEstoque}
              onClearFilters={clearFilters}
              totalProducts={total}
              sortBy={sortBy}
              onSortChange={setSortBy}
            />

            {loading ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-16">
                <p className="text-muted-foreground text-lg">Nenhum produto encontrado nesta categoria.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {products.map((p: any) => (
                  <ProductCard
                    key={p.id}
                    id={p.id}
                    nome={p.nome}
                    slug={p.slug}
                    image_url={p.image_url}
                    cor={p.cor}
                    preco_base={p.preco_base}
                    codigo_amigavel={p.codigo_amigavel}
                    codigo_prefixo={p.codigo_prefixo}
                    image_urls={p.image_urls}
                    variantes={p.variantes}
                    estoque={p.estoque}
                    estoque_total={p.estoque_total}
                    preco_faixas={p.preco_faixas}
                  />
                ))}
              </div>
            )}

            <CatalogPagination currentPage={page} totalPages={totalPages} onPageChange={handlePageChange} />
          </div>
        </main>
        <Footer />
        <CartFab />
      </div>
    </>
  );
};

export default CategoryPage;
