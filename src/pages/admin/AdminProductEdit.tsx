import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Save, Upload, GripVertical, X, Plus, ImageOff, Images, RotateCcw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { formatarBRL, getMarkup, VOLUME_TIERS, getMultiplierForQty, formatPercent2 } from '@/utils/price';
import { getCorHex } from '@/utils/colorHex';
import type { Json } from '@/integrations/supabase/types';
import { toast as sonnerToast } from 'sonner';

interface Variante {
  slug?: string;
  cor?: string;
  image?: string;
  estoque?: number;
  codigo_amigavel?: string;
}

// Linha da tabela de preços armazenada como {qty, multiplicador} (formato novo).
interface TabelaPrecoRow {
  qty: number;
  multiplicador: number;
}

function parseVariantes(v: Json | null): Variante[] {
  if (!v || !Array.isArray(v)) return [];
  return v as unknown as Variante[];
}

interface CategoryOption { id: string; slug: string; label: string }

function buildDefaultTabela(precoCusto: number): TabelaPrecoRow[] {
  return VOLUME_TIERS.map((qty) => ({
    qty,
    multiplicador: getMultiplierForQty(precoCusto || 0, qty),
  }));
}

// ─── Image gallery manager ────────────────────────────────────────────────────
function ImageGallery({
  images,
  productId,
  label,
  onUpdate,
}: {
  images: string[];
  productId: string;
  label?: string;
  onUpdate: (main: string | null, imgs: string[]) => void;
}) {
  const [list, setList] = useState<string[]>(images);
  const [uploading, setUploading] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setList(images); }, [images]);

  const upload = async (file: File) => {
    setUploading(true);
    const ext = file.name.split('.').pop();
    const path = `products/${productId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('site-images').upload(path, file, { upsert: true });
    if (error) { sonnerToast.error('Erro no upload'); setUploading(false); return; }
    const { data } = supabase.storage.from('site-images').getPublicUrl(path);
    const newList = [...list, data.publicUrl];
    setList(newList);
    onUpdate(newList[0] ?? null, newList);
    setUploading(false);
  };

  const remove = (idx: number) => {
    const newList = list.filter((_, i) => i !== idx);
    setList(newList);
    onUpdate(newList[0] ?? null, newList);
  };

  const setMain = (idx: number) => {
    if (idx === 0) return;
    const newList = [list[idx], ...list.filter((_, i) => i !== idx)];
    setList(newList);
    onUpdate(newList[0], newList);
  };

  const onDragStart = (i: number) => setDragIdx(i);
  const onDragOver = (e: React.DragEvent, i: number) => {
    e.preventDefault();
    if (dragIdx === null || dragIdx === i) return;
    const newList = [...list];
    const [item] = newList.splice(dragIdx, 1);
    newList.splice(i, 0, item);
    setList(newList);
    setDragIdx(i);
  };
  const onDragEnd = () => {
    setDragIdx(null);
    onUpdate(list[0] ?? null, list);
  };

  return (
    <div className="space-y-3">
      {label && <p className="text-xs text-muted-foreground font-medium">{label}</p>}
      {/* Main preview */}
      <div className="rounded-xl border bg-background overflow-hidden relative group">
        {list[0] ? (
          <img src={list[0]} alt="Principal" className="w-full aspect-square object-contain p-4" />
        ) : (
          <div className="w-full aspect-square flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageOff className="h-10 w-10 opacity-30" />
            <span className="text-xs">Sem imagem</span>
          </div>
        )}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <span className="text-white text-sm font-medium flex items-center gap-1">
            <Upload className="h-4 w-4" /> Trocar imagem principal
          </span>
        </button>
      </div>

      {/* Thumbnails with drag */}
      <div className="flex flex-wrap gap-2">
        {list.map((url, i) => (
          <div
            key={url + i}
            draggable
            onDragStart={() => onDragStart(i)}
            onDragOver={(e) => onDragOver(e, i)}
            onDragEnd={onDragEnd}
            className={`relative group w-16 h-16 rounded-lg border-2 cursor-grab active:cursor-grabbing overflow-hidden transition-all ${
              i === 0 ? 'border-primary' : 'border-border hover:border-primary/40'
            } ${dragIdx === i ? 'opacity-50 scale-95' : ''}`}
            title={i === 0 ? 'Imagem principal' : 'Clique para tornar principal'}
            onClick={() => setMain(i)}
          >
            <img src={url} alt={`img ${i}`} className="w-full h-full object-contain p-1 bg-background" />
            {i === 0 && (
              <span className="absolute bottom-0 left-0 right-0 bg-primary text-primary-foreground text-[9px] text-center py-0.5">Principal</span>
            )}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); remove(i); }}
              className="absolute top-0.5 right-0.5 w-4 h-4 bg-black/60 text-white rounded-full items-center justify-center hidden group-hover:flex"
            >
              <X className="h-2.5 w-2.5" />
            </button>
            <GripVertical className="absolute bottom-4 left-1/2 -translate-x-1/2 h-3 w-3 text-white/70 hidden group-hover:block pointer-events-none" />
          </div>
        ))}

        {/* Add button */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="w-16 h-16 rounded-lg border-2 border-dashed border-border flex items-center justify-center hover:border-primary/60 transition-colors"
        >
          {uploading ? (
            <span className="text-[10px] text-muted-foreground">...</span>
          ) : (
            <Plus className="h-5 w-5 text-muted-foreground" />
          )}
        </button>
      </div>

      <p className="text-[11px] text-muted-foreground">
        Arraste para reordenar · Clique na miniatura para definir como principal
      </p>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }}
      />
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function AdminProductEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  return <AdminProductEditor id={id} onClose={() => navigate('/admin/produtos')} />;
}

/** Editor do produto. Na lista de produtos abre num popup (emPopup): fechar
 *  não troca de página, então a lista continua na página e na rolagem de antes. */
export function AdminProductEditor({ id, onClose, emPopup = false }: { id?: string; onClose: () => void; emPopup?: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: product, isLoading } = useQuery({
    queryKey: ['admin-product', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('products_cache')
        .select('*')
        .eq('id', id!)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // Fetch all variants by codigo_prefixo (produto_pai may be null in DB)
  const codigoPrefixo = product?.codigo_prefixo ?? null;

  const { data: variantRows, refetch: refetchVariants } = useQuery({
    queryKey: ['admin-product-variants', codigoPrefixo],
    queryFn: async () => {
      if (!codigoPrefixo) return [];
      const { data } = await supabase
        .from('products_cache')
        .select('id, slug, cor, image_url, image_urls, codigo_amigavel, estoque, campos_manuais')
        .eq('codigo_prefixo', codigoPrefixo)
        .eq('ativo', true)
        .neq('id', product?.id ?? ''); // exclude the product being edited (it's the parent)
      return data ?? [];
    },
    enabled: !!codigoPrefixo,
  });

  // Lista real de categorias (vinda do banco) — substitui a hardcoded
  const { data: allCategories = [] } = useQuery({
    queryKey: ['admin-edit-categories'],
    queryFn: async () => {
      const { data } = await supabase
        .from('spotlight_categories')
        .select('id, slug, label, position')
        .eq('active', true)
        .order('label', { ascending: true });
      return (data ?? []) as CategoryOption[];
    },
    staleTime: 600_000,
  });

  // Categorias adicionais ligadas a este produto (M:N)
  const { data: extraCategoryRows = [], refetch: refetchExtraCats } = useQuery({
    queryKey: ['admin-product-categories', id],
    queryFn: async () => {
      if (!id) return [];
      const { data } = await supabase
        .from('product_spotlight_categories')
        .select('id, category_id')
        .eq('product_id', id);
      return data ?? [];
    },
    enabled: !!id,
  });

  const [form, setForm] = useState({
    nome: '',
    descricao: '',
    categoria: '',
    is_featured: false,
    is_hidden: false,
    featured_position: 1,
  });

  // Categorias adicionais (slugs) — sem incluir a principal
  const [extraCategorySlugs, setExtraCategorySlugs] = useState<string[]>([]);
  const [addingCategory, setAddingCategory] = useState(false);

  // Preço de custo: manual on/off + valor editável
  const [precoCustoManual, setPrecoCustoManual] = useState<boolean>(false);
  const [precoCustoEdit, setPrecoCustoEdit] = useState<string>('0');

  // tabela_precos: null = use global default; array = custom (formato {qty, multiplicador})
  const [tabelaPrecos, setTabelaPrecos] = useState<TabelaPrecoRow[] | null>(null);

  // Base product images
  const [, setImageMain] = useState<string | null>(null);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const imageMainRef = useRef<string | null>(null);
  const imageUrlsRef = useRef<string[]>([]);
  // Fotos como estavam ao abrir: só marca "imagens" como manual se mudarem.
  const initialImgsRef = useRef<string[]>([]);

  // Selected variant for editing its images
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [variantImages, setVariantImages] = useState<string[]>([]);
  const [savingVariant, setSavingVariant] = useState(false);

  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const initialized = useRef(false);

  useEffect(() => {
    if (product && !initialized.current) {
      initialized.current = true;
      setForm({
        nome: product.nome ?? '',
        descricao: product.descricao ?? '',
        categoria: product.categoria ?? '',
        is_featured: product.is_featured ?? false,
        is_hidden: product.is_hidden ?? false,
        featured_position: product.featured_position ?? 1,
      });
      const imgs = (product.image_urls as string[] | null) ?? [];
      const finalImgs = product.image_url && !imgs.includes(product.image_url)
        ? [product.image_url, ...imgs]
        : (imgs.length ? imgs : (product.image_url ? [product.image_url] : []));
      setImageMain(product.image_url ?? null);
      setImageUrls(finalImgs);
      imageMainRef.current = product.image_url ?? null;
      imageUrlsRef.current = finalImgs;
      initialImgsRef.current = finalImgs;

      // Preço de custo (manual ou da API)
      const pManual = (product as any).preco_custo_manual === true;
      setPrecoCustoManual(pManual);
      setPrecoCustoEdit(String(product.preco_custo ?? 0));

      // Carrega tabela personalizada (suporta formatos antigo {desconto} e novo {multiplicador})
      const tp = product.tabela_precos;
      const cost = product.preco_custo ?? 0;
      if (Array.isArray(tp) && tp.length > 0) {
        const markupBase = getMarkup(cost || 1);
        const normalized: TabelaPrecoRow[] = (tp as any[]).map((r) => {
          const qty = Number(r.qty ?? r.quantidade) || 0;
          let mult: number | null = null;
          if (r.multiplicador != null) {
            const m = typeof r.multiplicador === 'number' ? r.multiplicador : parseFloat(String(r.multiplicador).replace(',', '.'));
            if (isFinite(m) && m > 0) mult = m;
          }
          if (mult == null && r.desconto != null) {
            const d = typeof r.desconto === 'number' ? r.desconto : parseFloat(String(r.desconto).replace(',', '.'));
            if (isFinite(d)) mult = markupBase * (1 - d);
          }
          return { qty, multiplicador: mult ?? markupBase };
        }).filter((r) => r.qty > 0);
        setTabelaPrecos(normalized.length ? normalized : null);
      } else {
        setTabelaPrecos(null);
      }
    }
  }, [product]);

  // Sincroniza categorias adicionais quando os dados chegam
  useEffect(() => {
    if (!extraCategoryRows || !allCategories.length) return;
    const slugs = extraCategoryRows
      .map((r: any) => allCategories.find((c) => c.id === r.category_id)?.slug)
      .filter(Boolean) as string[];
    setExtraCategorySlugs(slugs);
  }, [extraCategoryRows, allCategories]);

  // When a variant is selected, populate its images
  useEffect(() => {
    if (!selectedVariantId || !variantRows) return;
    const row = variantRows.find(v => v.id === selectedVariantId);
    if (!row) return;
    const imgs = (row.image_urls as string[] | null) ?? [];
    const finalImgs = row.image_url && !imgs.includes(row.image_url)
      ? [row.image_url, ...imgs]
      : (imgs.length ? imgs : (row.image_url ? [row.image_url] : []));
    setVariantImages(finalImgs);
  }, [selectedVariantId, variantRows]);

  const handleImagesUpdate = (main: string | null, imgs: string[]) => {
    setImageMain(main);
    setImageUrls(imgs);
    imageMainRef.current = main;
    imageUrlsRef.current = imgs;
    setDirty(true);
  };

  const handleVariantImagesUpdate = (_main: string | null, imgs: string[]) => {
    setVariantImages(imgs);
  };

  const handleSaveVariantImages = async () => {
    if (!selectedVariantId) return;
    setSavingVariant(true);
    const newMain = variantImages[0] ?? null;
    const variante = (variantRows as any[] | undefined)?.find((v) => v.id === selectedVariantId);
    const manuaisVariante = Array.from(new Set<string>([...((variante?.campos_manuais) ?? []), 'imagens']));
    const { error } = await supabase
      .from('products_cache')
      .update({
        image_url: newMain,
        image_urls: variantImages,
        has_image: !!newMain,
        // A sincronização com a XBZ não sobrescreve mais as fotos desta variante.
        campos_manuais: manuaisVariante,
      } as any)
      .eq('id', selectedVariantId);
    setSavingVariant(false);
    if (error) {
      toast({ title: 'Erro ao salvar imagens da variante', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: '✅ Imagens da variante salvas!' });
      refetchVariants();
    }
  };

  const handleSave = async () => {
    setSaving(true);
    const currentMain = imageMainRef.current;
    const currentImgs = imageUrlsRef.current;

    // Resolve preço de custo (manual editado x mantém o da API)
    let costToSave: number | null = null;
    if (precoCustoManual) {
      const c = parseFloat((precoCustoEdit || '0').replace(',', '.'));
      if (!isNaN(c) && c >= 0) costToSave = c;
    }

    // Campos editados à mão: a sincronização com a XBZ deixa de sobrescrevê-los
    // (o produto continua ligado à XBZ pelo SKU -- estoque e custo seguem vindo de lá).
    const manuais = new Set<string>(((product as any)?.campos_manuais as string[] | null) ?? []);
    if (form.nome !== (product?.nome ?? '')) manuais.add('nome');
    if (form.descricao !== (product?.descricao ?? '')) manuais.add('descricao');
    if (form.categoria !== (product?.categoria ?? '')) manuais.add('categoria');
    if (JSON.stringify(currentImgs) !== JSON.stringify(initialImgsRef.current)
        || (currentMain ?? null) !== (product?.image_url ?? null)) manuais.add('imagens');

    // 1) Update product fields (visibility goes through the RPC below)
    const updatePayload: Record<string, unknown> = {
      nome: form.nome,
      descricao: form.descricao,
      categoria: form.categoria,
      image_url: currentMain,
      image_urls: currentImgs,
      has_image: !!currentMain,
      is_featured: form.is_featured,
      featured_position: form.is_featured ? form.featured_position : null,
      tabela_precos: tabelaPrecos ?? null,
      preco_custo_manual: precoCustoManual,
      campos_manuais: Array.from(manuais),
    };
    if (costToSave !== null) updatePayload.preco_custo = costToSave;

    const { error } = await supabase
      .from('products_cache')
      .update(updatePayload)
      .eq('id', id!);

    // 2) Sync visibility to parent + variants
    let visibilityError: string | null = null;
    if (!error) {
      const { error: vErr } = await supabase.rpc('admin_set_product_visibility' as any, {
        p_product_id: id!,
        p_hidden: form.is_hidden,
      });
      if (vErr) visibilityError = vErr.message;
    }

    // 3) Sincroniza categorias (principal + adicionais) em product_spotlight_categories
    let catError: string | null = null;
    if (!error && id) {
      const desiredSlugs = new Set<string>([form.categoria, ...extraCategorySlugs].filter(Boolean));
      const desiredIds = new Set<string>(
        Array.from(desiredSlugs)
          .map((s) => allCategories.find((c) => c.slug === s)?.id)
          .filter(Boolean) as string[],
      );
      const currentIds = new Set<string>((extraCategoryRows as any[]).map((r) => r.category_id));

      const toAdd = [...desiredIds].filter((cid) => !currentIds.has(cid));
      const toRemove = [...currentIds].filter((cid) => !desiredIds.has(cid));

      if (toAdd.length) {
        const { error: addErr } = await supabase
          .from('product_spotlight_categories')
          .insert(toAdd.map((cid) => ({ product_id: id, category_id: cid, position: 0 })));
        if (addErr) catError = addErr.message;
      }
      if (!catError && toRemove.length) {
        const { error: rmErr } = await supabase
          .from('product_spotlight_categories')
          .delete()
          .eq('product_id', id)
          .in('category_id', toRemove);
        if (rmErr) catError = rmErr.message;
      }
    }

    setSaving(false);
    if (error) {
      toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' });
    } else if (visibilityError) {
      toast({ title: 'Erro ao atualizar visibilidade', description: visibilityError, variant: 'destructive' });
    } else if (catError) {
      toast({ title: 'Erro ao salvar categorias', description: catError, variant: 'destructive' });
    } else {
      setDirty(false);
      toast({ title: '✅ Produto atualizado com sucesso!' });
      initialized.current = false;
      refetchExtraCats();
      queryClient.invalidateQueries({ queryKey: ['admin-product', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      queryClient.invalidateQueries({ queryKey: ['homepage-data'] });
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
      queryClient.invalidateQueries({ queryKey: ['search'] });
      queryClient.invalidateQueries({ queryKey: ['category'] });
    }
  };

  const camposManuais: string[] = ((product as any)?.campos_manuais as string[] | null) ?? [];
  const ROTULO_CAMPO: Record<string, string> = { nome: 'nome', descricao: 'descrição', categoria: 'categoria', imagens: 'fotos' };

  const handleRestaurarXbz = async () => {
    if (!id) return;
    if (!window.confirm('Voltar a usar nome, descrição, categoria e fotos da XBZ? As edições manuais serão substituídas na próxima sincronização.')) return;
    const { error } = await supabase.from('products_cache').update({ campos_manuais: [] } as any).eq('id', id);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Pronto', description: 'Na próxima sincronização os dados da XBZ voltam a ser usados.' });
      queryClient.invalidateQueries({ queryKey: ['admin-product', id] });
    }
  };

  // Preço de custo efetivo usado na UI (edição manual sobrepõe o do produto)
  const precoCustoUI = precoCustoManual
    ? (parseFloat((precoCustoEdit || '0').replace(',', '.')) || 0)
    : (product?.preco_custo ?? 0);

  // ── Tabela de preços helpers ──────────────────────────────────────────────
  const defaultTabelaForCost: TabelaPrecoRow[] = buildDefaultTabela(precoCustoUI);
  const activeTabelaRows = tabelaPrecos ?? defaultTabelaForCost;
  const isCustomTabela = tabelaPrecos !== null;

  const updateTabelaRow = (idx: number, field: keyof TabelaPrecoRow, value: number) => {
    const base = isCustomTabela ? activeTabelaRows : defaultTabelaForCost;
    const updated = base.map((r, i) => i === idx ? { ...r, [field]: value } : r);
    setTabelaPrecos(updated);
    setDirty(true);
  };

  const addTabelaRow = () => {
    const base = isCustomTabela ? activeTabelaRows : defaultTabelaForCost;
    const lastQty = base[base.length - 1]?.qty ?? 1000;
    const lastMult = base[base.length - 1]?.multiplicador ?? getMarkup(precoCustoUI);
    setTabelaPrecos([...base, { qty: lastQty + 100, multiplicador: lastMult }]);
    setDirty(true);
  };

  const removeTabelaRow = (idx: number) => {
    const base = isCustomTabela ? activeTabelaRows : defaultTabelaForCost;
    const updated = base.filter((_, i) => i !== idx);
    setTabelaPrecos(updated.length > 0 ? updated : null);
    setDirty(true);
  };

  const resetTabela = () => {
    setTabelaPrecos(null);
    setDirty(true);
  };

  if (isLoading) return <div className="p-8 text-muted-foreground">Carregando produto...</div>;
  if (!product) return <div className="p-8 text-muted-foreground">Produto não encontrado.</div>;

  const variantes = parseVariantes(product.variantes);
  const selectedVariantRow = variantRows?.find(v => v.id === selectedVariantId);
  const precoCusto = precoCustoUI;
  const markup = precoCusto ? getMarkup(precoCusto) : 1;

  return (
    <div className="space-y-6 max-w-5xl">
      {!emPopup && (
        <Button variant="ghost" size="sm" onClick={onClose}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
        </Button>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-8">
        {/* Left column */}
        <div className="space-y-4">
          {/* Image gallery — base product */}
          <div className="rounded-xl border bg-background p-4">
            <h3 className="text-sm font-semibold text-foreground mb-3">
              Imagens do produto
              {product.cor && <span className="ml-2 text-xs text-muted-foreground font-normal">({product.cor})</span>}
            </h3>
            <ImageGallery
              images={imageUrls}
              productId={id!}
              onUpdate={handleImagesUpdate}
            />
          </div>

          {/* Readonly fields */}
          <div className="rounded-xl border bg-background p-4 space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Informações (API)</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Código</span>
                <span className="font-medium text-foreground">{product.codigo_amigavel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Preço Custo</span>
                <span className="font-medium text-foreground">{product.preco_custo ? formatarBRL(product.preco_custo) : '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Estoque</span>
                <span className={`font-medium ${(product.estoque ?? 0) > 0 ? 'text-green-600' : 'text-red-500'}`}>
                  {product.estoque ?? 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cor</span>
                <span className="font-medium text-foreground">{product.cor ?? '—'}</span>
              </div>
            </div>
          </div>

          {/* Variantes with image editing */}
          {variantes.length > 0 && (
            <div className="rounded-xl border bg-background p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Images className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold text-foreground">Imagens por variante</h3>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Clique em uma cor para gerenciar as fotos específicas daquela variante.
              </p>

              {/* Color dot selector */}
              <div className="flex flex-wrap gap-2">
                {variantRows?.map((v) => {
                  const hex = getCorHex(v.cor ?? '');
                  const isSelected = v.id === selectedVariantId;
                  const hasCustomImg = (v.image_urls as string[] | null)?.some(u => u.includes('supabase.co/storage'));
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(isSelected ? null : v.id)}
                      title={v.cor ?? v.codigo_amigavel ?? ''}
                      className="relative w-9 h-9 rounded-full transition-all duration-150 shrink-0"
                      style={{
                        backgroundColor: hex,
                        border: isSelected ? '3px solid hsl(142,71%,45%)' : '2px solid hsl(var(--border))',
                        boxShadow: isSelected ? '0 0 0 2px hsl(var(--background)), 0 0 0 4px hsl(142,71%,45%)' : undefined,
                      }}
                    >
                      {hasCustomImg && (
                        <span className="absolute -top-1 -right-1 w-3 h-3 bg-primary rounded-full border border-background" title="Tem imagem personalizada" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Variant image editor */}
              {selectedVariantId && selectedVariantRow && (
                <div className="mt-3 p-3 rounded-lg border border-primary/30 bg-primary/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">
                      Editando: <span className="text-primary">{selectedVariantRow.cor ?? selectedVariantRow.codigo_amigavel}</span>
                    </span>
                    <Badge variant="outline" className="text-[10px]">Est: {selectedVariantRow.estoque ?? 0}</Badge>
                  </div>

                  <ImageGallery
                    images={variantImages}
                    productId={selectedVariantRow.id}
                    onUpdate={handleVariantImagesUpdate}
                  />

                  <Button
                    size="sm"
                    onClick={handleSaveVariantImages}
                    disabled={savingVariant}
                    className="w-full"
                  >
                    <Save className="h-3.5 w-3.5 mr-1.5" />
                    {savingVariant ? 'Salvando...' : `Salvar imagens — ${selectedVariantRow.cor ?? selectedVariantRow.codigo_amigavel}`}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-6">
          <div className="rounded-xl border bg-background p-6 space-y-5">
            <h3 className="text-base font-semibold text-foreground">Editar Produto</h3>
            <p className="text-xs text-muted-foreground -mt-3">
              O que você editar aqui não é sobrescrito pela sincronização da XBZ. O produto continua
              ligado à XBZ pelo código ({product?.codigo_amigavel}) — estoque e preço de custo seguem vindo de lá.
            </p>
            {camposManuais.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <span>Editado manualmente: {camposManuais.map((c) => ROTULO_CAMPO[c] ?? c).join(', ')}</span>
                <button type="button" onClick={handleRestaurarXbz} className="ml-auto underline hover:no-underline">
                  Voltar a usar os dados da XBZ
                </button>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="nome">Nome exibido no site</Label>
              <Input
                id="nome"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="descricao">Descrição</Label>
              <Textarea
                id="descricao"
                value={form.descricao}
                onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                rows={6}
              />
            </div>

            <div className="space-y-2">
              <Label>Categoria principal</Label>
              <Select
                value={form.categoria || undefined}
                onValueChange={(v) => { setForm({ ...form, categoria: v }); setDirty(true); }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a categoria" />
                </SelectTrigger>
                <SelectContent>
                  {allCategories.map((c) => (
                    <SelectItem key={c.slug} value={c.slug}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* ── Categorias adicionais (M:N) ──────────────────────────── */}
            <div className="space-y-2">
              <Label>Categorias adicionais</Label>
              <p className="text-[11px] text-muted-foreground -mt-1">
                Aparece também nessas categorias do site (ex: Copa do Mundo, Eventos).
              </p>
              <div className="flex flex-wrap gap-1.5">
                {extraCategorySlugs
                  .filter((s) => s !== form.categoria)
                  .map((slug) => {
                    const cat = allCategories.find((c) => c.slug === slug);
                    if (!cat) return null;
                    return (
                      <Badge
                        key={slug}
                        variant="outline"
                        className="gap-1 pl-2 pr-1 py-0.5 text-xs bg-primary/5 border-primary/20"
                      >
                        {cat.label}
                        <button
                          type="button"
                          onClick={() => {
                            setExtraCategorySlugs((prev) => prev.filter((s) => s !== slug));
                            setDirty(true);
                          }}
                          className="ml-0.5 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive p-0.5"
                          aria-label={`Remover ${cat.label}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    );
                  })}
                {addingCategory ? (
                  <Select
                    value=""
                    onValueChange={(v) => {
                      if (v) {
                        setExtraCategorySlugs((prev) => Array.from(new Set([...prev, v])));
                        setDirty(true);
                      }
                      setAddingCategory(false);
                    }}
                  >
                    <SelectTrigger className="h-7 w-[200px] text-xs">
                      <SelectValue placeholder="Escolher categoria..." />
                    </SelectTrigger>
                    <SelectContent>
                      {allCategories
                        .filter((c) => c.slug !== form.categoria && !extraCategorySlugs.includes(c.slug))
                        .map((c) => (
                          <SelectItem key={c.slug} value={c.slug}>{c.label}</SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAddingCategory(true)}
                    className="h-7 text-xs"
                  >
                    <Plus className="h-3 w-3 mr-1" /> Adicionar categoria
                  </Button>
                )}
              </div>
            </div>

            {/* ── Preço de custo (API ou manual) ────────────────────────── */}
            <div className="rounded-lg border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Preço de custo</Label>
                  <p className="text-[11px] text-muted-foreground">
                    {precoCustoManual
                      ? 'Editado manualmente — sync da API XBZ não vai sobrescrever.'
                      : 'Sincronizado automaticamente da API XBZ.'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-muted-foreground">Manual</span>
                  <Switch
                    checked={precoCustoManual}
                    onCheckedChange={(v) => { setPrecoCustoManual(v); setDirty(true); }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">R$</span>
                <Input
                  inputMode="decimal"
                  value={precoCustoEdit}
                  disabled={!precoCustoManual}
                  onChange={(e) => { setPrecoCustoEdit(e.target.value); setDirty(true); }}
                  className="h-9 w-32"
                />
                {!precoCustoManual && (product?.preco_custo ?? 0) > 0 && (
                  <span className="text-[11px] text-muted-foreground">
                    (API: {formatarBRL(product?.preco_custo ?? 0)})
                  </span>
                )}
              </div>
            </div>

            {/* ── Tabela de preços ────────────────────────────────────────── */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Tabela "Compre com desconto"</Label>
                  {isCustomTabela ? (
                    <p className="text-xs text-primary font-medium mt-0.5">Personalizada para este produto</p>
                  ) : (
                    <p className="text-xs text-muted-foreground mt-0.5">Usando tabela padrão global</p>
                  )}
                </div>
                {isCustomTabela && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={resetTabela}
                    className="text-xs text-muted-foreground h-7 px-2"
                  >
                    <RotateCcw className="h-3 w-3 mr-1" /> Resetar para padrão
                  </Button>
                )}
              </div>

              <div className="rounded-lg border overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Qtd</th>
                      <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Multiplicador (×)</th>
                      {precoCusto > 0 && (
                        <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Preço/un</th>
                      )}
                      {precoCusto > 0 && (
                        <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Desc. vs. 20</th>
                      )}
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {activeTabelaRows.map((row, idx) => (
                      <tr key={idx} className="border-b last:border-0 hover:bg-muted/20">
                        <td className="px-2 py-1.5">
                          <Input
                            type="number"
                            min={1}
                            value={row.qty}
                            onChange={(e) => {
                              const v = parseInt(e.target.value) || 1;
                              if (!isCustomTabela) setTabelaPrecos([...defaultTabelaForCost]);
                              updateTabelaRow(idx, 'qty', v);
                            }}
                            className="h-7 w-20 text-sm"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              min={0.1}
                              step={0.05}
                              value={Number(row.multiplicador).toFixed(2)}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value.replace(',', '.')) || 0;
                                if (!isCustomTabela) setTabelaPrecos([...defaultTabelaForCost]);
                                updateTabelaRow(idx, 'multiplicador', v);
                              }}
                              className="h-7 w-24 text-sm"
                            />
                            <span className="text-xs text-muted-foreground">×</span>
                          </div>
                        </td>
                        {precoCusto > 0 && (
                          <td className="px-3 py-1.5 text-xs text-muted-foreground font-medium tabular-nums">
                            {formatarBRL(precoCusto * row.multiplicador)}
                          </td>
                        )}
                        {precoCusto > 0 && (() => {
                          const firstMult = activeTabelaRows[0]?.multiplicador ?? row.multiplicador;
                          const frac = idx === 0 || firstMult <= 0 ? 0 : Math.max(0, 1 - row.multiplicador / firstMult);
                          return (
                            <td className="px-3 py-1.5 text-xs tabular-nums">
                              {idx === 0 ? (
                                <span className="text-muted-foreground">—</span>
                              ) : frac > 0 ? (
                                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-green-cta/15 text-green-cta">-{formatPercent2(frac)}</span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                          );
                        })()}
                        <td className="px-2 py-1.5">
                          <button
                            type="button"
                            onClick={() => removeTabelaRow(idx)}
                            className="w-6 h-6 flex items-center justify-center rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Markup base atual da API: <strong>{markup.toFixed(1)}×</strong> · Preço/un = preço de custo × multiplicador.
              </p>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addTabelaRow}
                className="w-full h-8 text-xs"
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar faixa
              </Button>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <Label>Ocultar do catálogo</Label>
                <p className="text-xs text-muted-foreground">Produto não aparecerá no site</p>
              </div>
              <Switch
                checked={form.is_hidden}
                onCheckedChange={(v) => setForm({ ...form, is_hidden: v })}
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <Label>Produto em Destaque</Label>
                  <p className="text-xs text-muted-foreground">Aparece na seção "Mais Procurados"</p>
                </div>
                <Switch
                  checked={form.is_featured}
                  onCheckedChange={(v) => setForm({ ...form, is_featured: v })}
                />
              </div>

              {form.is_featured && (
                <div className="space-y-2 pl-4 border-l-2 border-primary/20">
                  <Label>Posição nos destaques</Label>
                  <Select
                    value={String(form.featured_position)}
                    onValueChange={(v) => setForm({ ...form, featured_position: Number(v) })}
                  >
                    <SelectTrigger className="w-[200px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                        <SelectItem key={n} value={String(n)}>{n}ª posição</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <Button onClick={handleSave} disabled={saving} className={`w-full ${dirty ? 'ring-2 ring-yellow-400' : ''}`}>
              <Save className="h-4 w-4 mr-2" />
              {saving ? 'Salvando...' : dirty ? '⚠️ Salvar Alterações (não salvo)' : 'Salvar Alterações'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
