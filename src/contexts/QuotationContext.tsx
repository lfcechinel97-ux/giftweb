import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { precoUnitario, temPreco } from "@/utils/precoVenda";

export interface QuotationItem {
  id: string;
  name: string;
  image: string;
  /** Preço unitário de venda sem desconto (products_cache.preco_base). */
  precoBase: number | null;
  /** Tabela de faixas do produto (products_cache.preco_faixas), quando houver.
      Com ela o unitário do carrinho bate com o da página do produto. */
  precoFaixas?: unknown;
  quantity: number;
  codigo_amigavel: string;
  /** Cor escolhida (quando o produto tem variantes de cor). */
  cor?: string;
  /** Item com a logo do cliente: `image` é a amostra virtual (URL pública,
      ou data URL quando o envio falhou e ela ficou só no aparelho). */
  personalizada?: boolean;
  /** Link curto da amostra (www.giftwebbrindes.com.br/amostra/<id>, vale 72h). */
  linkAmostra?: string;
  /** Foto do produto sem logo: aparece quando a amostra expira. */
  imagemProduto?: string;
}

interface QuotationContextType {
  items: QuotationItem[];
  totalItems: number;
  addItem: (item: Omit<QuotationItem, "quantity">, qty?: number) => void;
  removeItem: (id: string) => void;
  updateQty: (id: string, qty: number) => void;
  clearAll: () => void;
  isOpen: boolean;
  setIsOpen: (v: boolean) => void;
}

const QuotationContext = createContext<QuotationContextType | null>(null);

const STORAGE_KEY = "giftweb_quotation";

// Carrinhos salvos antes guardavam o custo em `price`; o custo não é mais
// usado no site, então esses itens têm o preço de venda buscado de novo.
type ItemSalvo = Omit<QuotationItem, "precoBase"> & { precoBase?: number | null; price?: number | null };

function loadItems(): ItemSalvo[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function QuotationProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<QuotationItem[]>(() =>
    loadItems().map(({ price: _legado, ...i }) => ({ ...i, precoBase: i.precoBase ?? null })),
  );
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const legados = loadItems().filter((i) => i.precoBase === undefined && i.price).map((i) => i.id);
    if (!legados.length) return;
    supabase
      .from("products_cache")
      .select("id,preco_base")
      .in("id", legados)
      .then(({ data }) => {
        if (!data?.length) return;
        const porId = new Map(data.map((d) => [d.id, d.preco_base]));
        setItems((prev) => prev.map((i) => (porId.has(i.id) ? { ...i, precoBase: porId.get(i.id) ?? null } : i)));
      });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // cheio (amostra guardada só no aparelho é grande): salva sem essas imagens
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items.map((i) =>
          i.image.startsWith("data:") ? { ...i, image: i.imagemProduto || "" } : i)));
      } catch { /* sem espaço: o carrinho vale só nesta aba */ }
    }
  }, [items]);

  const addItem = useCallback((item: Omit<QuotationItem, "quantity">, qty = 1) => {
    setItems(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + qty } : i);
      }
      return [...prev, { ...item, quantity: qty }];
    });
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems(prev => prev.filter(i => i.id !== id));
  }, []);

  const updateQty = useCallback((id: string, qty: number) => {
    if (qty < 1) return;
    setItems(prev => prev.map(i => i.id === id ? { ...i, quantity: qty } : i));
  }, []);

  const clearAll = useCallback(() => setItems([]), []);

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <QuotationContext.Provider value={{ items, totalItems, addItem, removeItem, updateQty, clearAll, isOpen, setIsOpen }}>
      {children}
    </QuotationContext.Provider>
  );
}

/** Unitário do item para a quantidade atual (null quando o produto não tem preço). */
export function unitarioDoItem(item: QuotationItem): number | null {
  if (!temPreco({ preco_base: item.precoBase })) return null;
  return precoUnitario({ preco_base: item.precoBase, preco_faixas: item.precoFaixas }, item.quantity);
}

/**
 * Cor do item: o campo `cor` ou, em itens antigos do carrinho, o fim do nome
 * ("Copo Térmico 320ml - PRETO").
 */
export function corDoItem(item: QuotationItem): string | null {
  if (item.cor?.trim()) return item.cor.trim();
  const m = item.name.match(/\s-\s([A-ZÀ-Ü][A-ZÀ-Ü /]+)$/);
  return m ? m[1].trim() : null;
}

/** Nome sem a cor no fim (ela vai numa linha própria). */
export function nomeSemCor(item: QuotationItem): string {
  const cor = corDoItem(item);
  if (!cor) return item.name;
  const sufixo = ` - ${cor}`;
  return item.name.toLowerCase().endsWith(sufixo.toLowerCase()) ? item.name.slice(0, -sufixo.length) : item.name;
}

/** "PRETO" -> "Preto", "AZUL MARINHO" -> "Azul Marinho". */
export function corLegivel(cor: string): string {
  return cor.toLowerCase().replace(/(^|[\s/])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
}

export function useQuotation() {
  const ctx = useContext(QuotationContext);
  if (!ctx) throw new Error("useQuotation must be used within QuotationProvider");
  return ctx;
}
