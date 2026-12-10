import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Canvas, FabricImage } from "fabric";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Pipette, Undo2, Download, ImageUp, Loader2, RotateCcw, RotateCw, ShoppingCart, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { bitmapDeImagem, recortarVazio, type Bitmap, type OpcaoFundo } from "./fundoLogo";
import { apagarNoPontoAsync, opcoesFundoAsync, recortarProdutoAsync } from "./fundoCliente";
import { MATERIAIS, TECNICAS_POR_MATERIAL, TECNICAS_PUBLICAS, detectarMaterial, type Material, type TecnicaPublica } from "./materiais";
import { BASE_PRODUTO, CENARIO_URL, aplicarAcabamento, carregarImagem, lerLogo, luminanciaRegiao, montarCena, reduzirComQualidade, type CorGravacao } from "./acabamento";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  produto: { nome: string; descricao?: string | null; categoria?: string | null };
  fotos: string[];
  /** Foto aberta na página (já na cor escolhida). */
  fotoInicial?: string;
  onAdicionarOrcamento?: () => void;
}

/** Posição da logo em % da cena (centro), largura em % e ângulo. */
interface Posicao { xPct: number; yPct: number; wPct: number; angulo: number }
/** Onde o produto ficou na cena, em %. */
interface Caixa { xPct: number; yPct: number; wPct: number; hPct: number }

const MAX_MB = 25;
const CORES_RAPIDAS: { id: string; nome: string; hex?: string }[] = [
  { id: "original", nome: "Original" },
  { id: "#FFFFFF", nome: "Branco", hex: "#FFFFFF" },
  { id: "#111111", nome: "Preto", hex: "#111111" },
];

/** PNG em object URL -- toBlob comprime fora da thread da tela (toDataURL travava). */
function bitmapParaUrl(bm: Bitmap): Promise<string> {
  const c = document.createElement("canvas");
  c.width = bm.w;
  c.height = bm.h;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(bm.data), bm.w, bm.h), 0, 0);
  return new Promise((ok, falha) => c.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : falha(new Error("PNG"))), "image/png"));
}

function bitmapParaCanvas(bm: Bitmap): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = bm.w;
  c.height = bm.h;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(bm.data), bm.w, bm.h), 0, 0);
  return c;
}

/** Foto do produto reduzida (máx. 1000px) e em bitmap; null se o servidor não deixar ler os pixels. */
async function lerFotoProduto(url: string): Promise<{ img: HTMLImageElement; bm: Bitmap | null }> {
  try {
    const img = await carregarImagem(url);
    const escala = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * escala);
    c.height = Math.round(img.naturalHeight * escala);
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return { img, bm: { w: c.width, h: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data } };
  } catch {
    return { img: await carregarImagem(url, false), bm: null };
  }
}

let cenarioCache: Promise<HTMLImageElement> | null = null;
const carregarCenario = () => (cenarioCache ??= carregarImagem(CENARIO_URL, false));

const normalizarAngulo = (a: number) => ((Math.round(a) % 360) + 360) % 360;

export default function PersonalizarLogoDialog({ open, onOpenChange, produto, fotos, fotoInicial, onAdicionarOrcamento }: Props) {
  const [etapa, setEtapa] = useState<1 | 2>(1);
  // Recortes possíveis da logo (sem fundo, sem placa, como enviada...) e
  // os cliques de "apagar" que o cliente fez por cima do escolhido.
  const [opcoes, setOpcoes] = useState<(OpcaoFundo & { url: string })[]>([]);
  const [escolha, setEscolha] = useState<string>("");
  const [edicoes, setEdicoes] = useState<Bitmap[]>([]);
  const [foto, setFoto] = useState<string>(fotoInicial || fotos[0] || "");
  const materialDetectado = useMemo(() => detectarMaterial(produto), [produto]);
  const [material, setMaterial] = useState<Material>(materialDetectado);
  const [tecnica, setTecnica] = useState<TecnicaPublica>(TECNICAS_POR_MATERIAL[materialDetectado][0]);
  const [cor, setCor] = useState<CorGravacao>({ tipo: "original" });
  const [corOutra, setCorOutra] = useState("#8B1A1A");
  const [verniz, setVerniz] = useState(false);
  const [selecionada, setSelecionada] = useState(false);
  const [angulo, setAngulo] = useState(0);
  // Largura da logo em % da cena (espelha o controle deslizante) e tamanho do produto (1 = padrão).
  const [larguraLogo, setLarguraLogo] = useState(20);
  const [tamanhoProduto, setTamanhoProduto] = useState(1);
  const tamanhoProdutoRef = useRef(1);
  // Quantas tarefas pesadas estão rodando -- mostra o "carregando" discreto.
  const [ocupado, setOcupado] = useState(0);
  const emCarga = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    setOcupado((n) => n + 1);
    try { return await fn(); } finally { setOcupado((n) => n - 1); }
  }, []);

  const areaRef = useRef<HTMLDivElement | null>(null);
  // O popup monta no portal depois do 1º efeito: o observador de tamanho
  // precisa saber quando a área passa a existir (por isso estado, não só ref).
  const [areaEl, setAreaEl] = useState<HTMLDivElement | null>(null);
  const montarArea = useCallback((el: HTMLDivElement | null) => { areaRef.current = el; setAreaEl(el); }, []);
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const cenaRef = useRef<HTMLCanvasElement | null>(null);
  // Produto já recortado por foto (o recorte é o passo pesado; montar a cena é rápido).
  const recortesCache = useRef(new Map<string, HTMLCanvasElement | HTMLImageElement>());
  const produtoRef = useRef<Caixa | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const logoObjRef = useRef<FabricImage | null>(null);
  const posicaoRef = useRef<Posicao | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Ao abrir: volta pro começo, na foto e no material do produto atual.
  useEffect(() => {
    if (!open) return;
    setEtapa(1);
    setFoto(fotoInicial || fotos[0] || "");
    setMaterial(materialDetectado);
    setTecnica(TECNICAS_POR_MATERIAL[materialDetectado][0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const trocarMaterial = (m: Material) => {
    setMaterial(m);
    if (!TECNICAS_POR_MATERIAL[m].includes(tecnica)) setTecnica(TECNICAS_POR_MATERIAL[m][0]);
  };

  /** Posição inicial: centro do produto, largura ~75% dele. */
  const posicaoPadrao = (): Posicao => {
    const p = produtoRef.current;
    if (!p) return { xPct: 50, yPct: 55, wPct: 20, angulo: 0 };
    return { xPct: p.xPct + p.wPct / 2, yPct: p.yPct + p.hPct * 0.55, wPct: p.wPct * 0.75, angulo: 0 };
  };

  // ── Canvas: cria quando o popup abre (o elemento só existe depois do portal montar).
  const montarCanvas = useCallback((el: HTMLCanvasElement | null) => {
    canvasElRef.current = el;
    if (!el) {
      fabricRef.current?.dispose();
      fabricRef.current = null;
      logoObjRef.current = null;
      return;
    }
    const canvas = new Canvas(el, { preserveObjectStacking: true, selection: false });
    fabricRef.current = canvas;
    const guardar = () => {
      const obj = logoObjRef.current;
      if (!obj) return;
      posicaoRef.current = {
        xPct: (obj.left! / canvas.getWidth()) * 100,
        yPct: (obj.top! / canvas.getHeight()) * 100,
        wPct: (obj.getScaledWidth() / canvas.getWidth()) * 100,
        angulo: obj.angle || 0,
      };
      setLarguraLogo(Math.round(posicaoRef.current.wPct * 10) / 10);
    };
    canvas.on("object:scaling", (e) => {
      const t = e.transform?.target;
      if (t) t.scaleY = t.scaleX;
    });
    canvas.on("object:rotating", (e) => {
      const t = e.transform?.target;
      if (t) setAngulo(normalizarAngulo(t.angle || 0));
    });
    canvas.on("object:modified", () => {
      guardar();
      setVersao((v) => v + 1);
    });
    const aoSelecionar = () => {
      const obj = canvas.getActiveObject();
      setSelecionada(!!obj);
      if (obj) setAngulo(normalizarAngulo(obj.angle || 0));
    };
    canvas.on("selection:created", aoSelecionar);
    canvas.on("selection:updated", aoSelecionar);
    canvas.on("selection:cleared", aoSelecionar);
  }, []);
  // Força reaplicar o acabamento depois de mover (o laser depende da cor do
  // produto embaixo da logo).
  const [versao, setVersao] = useState(0);

  /** Encaixa o canvas na área disponível (abre, gira o celular, redimensiona a janela). */
  const ajustarCanvas = () => {
    const canvas = fabricRef.current;
    const cena = cenaRef.current;
    const area = areaRef.current;
    if (!canvas || !cena || !area) return;
    const maxW = Math.max(200, area.clientWidth - 16);
    const maxH = Math.max(200, area.clientHeight - 16);
    const escala = Math.min(maxW / cena.width, maxH / cena.height);
    canvas.setDimensions({ width: Math.round(cena.width * escala), height: Math.round(cena.height * escala) });
    canvas.backgroundImage = new FabricImage(cena, { scaleX: escala, scaleY: escala, selectable: false, evented: false });
    posicionarLogo();
    canvas.requestRenderAll();
  };

  useEffect(() => {
    const area = areaEl;
    if (!open || !area || typeof ResizeObserver === "undefined") return;
    let quadro = 0;
    let timer = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(ajustarCanvas);
      // Depois que parar de redimensionar, refaz a logo na nova resolução.
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setVersao((v) => v + 1), 250);
    });
    ro.observe(area);
    return () => { ro.disconnect(); cancelAnimationFrame(quadro); window.clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, areaEl]);

  // ── Cena: cenário da loja + produto sem fundo em cima da mesa, no tamanho escolhido.
  useEffect(() => {
    if (!open || !foto) return;
    let cancelado = false;
    const aplicar = async () => {
      let recorte = recortesCache.current.get(foto);
      if (!recorte) {
        recorte = await emCarga(async () => {
          const { img, bm } = await lerFotoProduto(foto);
          // Sem acesso aos pixels (servidor da foto sem CORS): usa a foto como veio.
          return bm ? bitmapParaCanvas(await recortarProdutoAsync(bm)) : img;
        });
        recortesCache.current.set(foto, recorte);
      }
      const cenario = await carregarCenario();
      if (cancelado) return;
      const { cena, produto: caixa } = montarCena(cenario, recorte, tamanhoProduto);
      cenaRef.current = cena;
      produtoRef.current = caixa;
      ajustarCanvas();
    };
    aplicar().catch(() => { if (!cancelado) toast.error("Não foi possível abrir a foto do produto."); });
    return () => { cancelado = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, foto, tamanhoProduto]);

  /** Produto maior/menor: cresce a partir do ponto de apoio na mesa e a logo acompanha. */
  const mudarTamanhoProduto = (novo: number) => {
    const razao = novo / tamanhoProdutoRef.current;
    tamanhoProdutoRef.current = novo;
    const p = posicaoRef.current;
    if (p) {
      posicaoRef.current = {
        ...p,
        xPct: BASE_PRODUTO.xPct + (p.xPct - BASE_PRODUTO.xPct) * razao,
        yPct: BASE_PRODUTO.yPct + (p.yPct - BASE_PRODUTO.yPct) * razao,
        wPct: p.wPct * razao,
      };
      setLarguraLogo(Math.round(posicaoRef.current.wPct * 10) / 10);
    }
    setTamanhoProduto(novo);
  };

  /** Tamanho da logo pelo controle deslizante (ao soltar, refaz na resolução nova). */
  const mudarLarguraLogo = (wPct: number) => {
    const canvas = fabricRef.current;
    posicaoRef.current = { ...(posicaoRef.current ?? posicaoPadrao()), wPct };
    setLarguraLogo(wPct);
    posicionarLogo();
    canvas?.requestRenderAll();
  };

  /** Recoloca a logo na tela a partir da posição em % (após trocar foto/tamanho/arte). */
  const posicionarLogo = () => {
    const canvas = fabricRef.current;
    const obj = logoObjRef.current;
    if (!canvas || !obj) return;
    if (!posicaoRef.current) {
      posicaoRef.current = posicaoPadrao();
      setLarguraLogo(Math.round(posicaoRef.current.wPct * 10) / 10);
    }
    const p = posicaoRef.current;
    const s = ((p.wPct / 100) * canvas.getWidth()) / (obj.width || 1);
    obj.set({ left: (p.xPct / 100) * canvas.getWidth(), top: (p.yPct / 100) * canvas.getHeight(), scaleX: s, scaleY: s, angle: p.angulo });
    obj.setCoords();
  };

  // ── Logo: prévia (tamanho cheio, pro conta-gotas) e versão justa (vai pro produto).
  const opcaoAtual = opcoes.find((o) => o.id === escolha);
  const bitmapAtual = edicoes[edicoes.length - 1] ?? opcaoAtual?.bitmap ?? null;
  const [previaLogo, setPreviaLogo] = useState<string | null>(null);
  const [logoAtual, setLogoAtual] = useState<string | null>(null);
  useEffect(() => {
    if (!bitmapAtual) { setPreviaLogo(null); setLogoAtual(null); return; }
    let cancelado = false;
    emCarga(async () => {
      const previa = edicoes.length ? await bitmapParaUrl(bitmapAtual) : opcaoAtual!.url;
      const justa = await bitmapParaUrl(recortarVazio(bitmapAtual));
      if (cancelado) return;
      setPreviaLogo(previa);
      setLogoAtual(justa);
    });
    return () => { cancelado = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bitmapAtual]);

  useEffect(() => {
    if (!open || !logoAtual) return;
    let cancelado = false;
    carregarImagem(logoAtual, false).then((img) => {
      const canvas = fabricRef.current;
      if (cancelado || !canvas) return;
      logoImgRef.current = img;
      if (!logoObjRef.current) {
        const obj = new FabricImage(img, {
          originX: "center",
          originY: "center",
          cornerColor: "#4F46E5",
          cornerStyle: "circle",
          cornerSize: 12,
          transparentCorners: false,
          borderColor: "#4F46E5",
          borderDashArray: [4, 3],
          lockScalingFlip: true,
          touchCornerSize: 34,
          objectCaching: false,
        });
        obj.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false });
        logoObjRef.current = obj;
        canvas.add(obj);
        canvas.setActiveObject(obj);
      }
      setVersao((v) => v + 1);
    });
    return () => { cancelado = true; };
  }, [open, logoAtual]);

  /**
   * Põe na tela a logo já reduzida (em etapas) para `larguraPx` e com o
   * acabamento da etapa. Reduzir na mão é o que mantém traço fino e letra
   * pequena -- o canvas reduzindo 1000px -> 100px de uma vez apagava tudo.
   */
  const renderizarLogo = (larguraPx: number) => {
    const canvas = fabricRef.current;
    const obj = logoObjRef.current;
    const logo = logoImgRef.current;
    if (!canvas || !obj || !logo) return;
    const reduzida = reduzirComQualidade(logo, larguraPx);
    if (etapa === 1) {
      obj.setElement(reduzida);
      obj.set({ opacity: 1, globalCompositeOperation: "source-over" });
    } else {
      const cena = cenaRef.current;
      let fundoClaro = false;
      if (cena) {
        const r = obj.getBoundingRect();
        const k = cena.width / canvas.getWidth();
        fundoClaro = luminanciaRegiao(cena, r.left * k, r.top * k, r.width * k, r.height * k) > 150;
      }
      const a = aplicarAcabamento(reduzida, { tecnica, material, cor, fundoClaro, verniz });
      obj.setElement(a.imagem);
      obj.set({ opacity: a.opacidade, globalCompositeOperation: a.mescla });
    }
    posicionarLogo();
  };

  // ── Acabamento: etapa 1 mostra a arte como enviada; etapa 2 aplica técnica/cor.
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !logoObjRef.current) return;
    const p = posicaoRef.current ?? posicaoPadrao();
    // Resolução da tela (retina incluída) com folga de 25%.
    const alvo = (p.wPct / 100) * canvas.getWidth() * (window.devicePixelRatio || 1) * 1.25;
    renderizarLogo(alvo);
    canvas.requestRenderAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa, tecnica, material, cor, verniz, versao]);

  const enviarArquivo = async (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|svg\+xml)$/.test(file.type)) {
      toast.error("Envie a logo em PNG, JPG, WebP ou SVG.");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      toast.error(`A logo deve ter até ${MAX_MB} MB.`);
      return;
    }
    await emCarga(async () => {
      try {
        const png = await lerLogo(file);
        const bm = bitmapDeImagem(await carregarImagem(png, false));
        const ops = await opcoesFundoAsync(bm);
        const novas = await Promise.all(ops.map(async (o) => ({ ...o, url: await bitmapParaUrl(o.bitmap) })));
        // Logo nova começa no centro do produto, no tamanho padrão.
        const canvas = fabricRef.current;
        if (logoObjRef.current && canvas) {
          canvas.remove(logoObjRef.current);
          logoObjRef.current = null;
        }
        posicaoRef.current = null;
        setOpcoes(novas);
        setEscolha(novas[0].id);
        setEdicoes([]);
        setCor({ tipo: "original" });
      } catch {
        toast.error("Não foi possível ler essa imagem. Tente outro arquivo.");
      }
    });
  };

  /** Conta-gotas: o clique na prévia apaga aquela cor da arte. */
  const apagarClique = (e: MouseEvent<HTMLImageElement>) => {
    if (!bitmapAtual || ocupado) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * bitmapAtual.w;
    const y = ((e.clientY - r.top) / r.height) * bitmapAtual.h;
    emCarga(async () => {
      const novo = await apagarNoPontoAsync(bitmapAtual, x, y);
      if (novo) setEdicoes((ed) => [...ed, novo]);
    });
  };

  const escolherOpcao = (id: string) => {
    setEscolha(id);
    setEdicoes([]);
  };

  /** ±90 encaixa no próximo múltiplo de 90 (0/90/180/270); ±1 é ajuste fino. */
  const girar = (delta: number) => {
    const canvas = fabricRef.current;
    const obj = logoObjRef.current;
    if (!canvas || !obj) return;
    const atual = normalizarAngulo(obj.angle || 0);
    const novo = Math.abs(delta) === 90
      ? normalizarAngulo(delta > 0 ? Math.floor(atual / 90) * 90 + 90 : Math.ceil(atual / 90) * 90 - 90)
      : normalizarAngulo(atual + delta);
    obj.rotate(novo);
    obj.setCoords();
    if (posicaoRef.current) posicaoRef.current = { ...posicaoRef.current, angulo: novo };
    setAngulo(novo);
    canvas.requestRenderAll();
  };

  const removerLogo = () => {
    const canvas = fabricRef.current;
    if (canvas && logoObjRef.current) canvas.remove(logoObjRef.current);
    logoObjRef.current = null;
    logoImgRef.current = null;
    posicaoRef.current = null;
    setOpcoes([]);
    setEscolha("");
    setEdicoes([]);
    setEtapa(1);
  };

  const baixar = () => {
    const canvas = fabricRef.current;
    const cena = cenaRef.current;
    if (!canvas || !cena) return;
    try {
      canvas.discardActiveObject();
      const mult = Math.min(3, Math.max(1, cena.width / canvas.getWidth()));
      // Logo na resolução do arquivo final (a da tela ficaria borrada ampliada).
      const p = posicaoRef.current ?? posicaoPadrao();
      renderizarLogo((p.wPct / 100) * canvas.getWidth() * mult);
      canvas.renderAll();
      const url = canvas.toDataURL({ format: "png", multiplier: mult });
      setVersao((v) => v + 1);
      const a = document.createElement("a");
      a.href = url;
      a.download = `simulacao-${produto.nome.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").slice(0, 50)}.png`;
      a.click();
    } catch {
      toast.error("Não foi possível baixar a imagem desta foto. Tire um print da tela ou fale com nosso time.");
    }
  };

  const tecnicasDisponiveis = TECNICAS_POR_MATERIAL[material];
  const corLivre = tecnica !== "laser";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl w-[calc(100vw-1rem)] h-[calc(100dvh-1rem)] md:h-[min(860px,calc(100dvh-2rem))] p-0 gap-0 flex flex-col overflow-hidden rounded-2xl [&>button:last-child]:hidden">
        {/* Cabeçalho */}
        <div className="flex items-center gap-3 px-4 md:px-6 py-3 border-b border-border">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-base font-semibold leading-tight">Simule com sua logo</DialogTitle>
            <DialogDescription className="text-xs truncate">{produto.nome}</DialogDescription>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-sm">
            <Passo n={1} ativo={etapa === 1} feito={etapa > 1} texto="Logo e posição" />
            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
            <Passo n={2} ativo={etapa === 2} feito={false} texto="Gravação e cor" />
          </div>
          <button type="button" onClick={() => onOpenChange(false)} className="w-9 h-9 rounded-xl border border-border flex items-center justify-center hover:bg-secondary" aria-label="Fechar">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corpo */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          <div ref={montarArea} className="relative flex-[3] md:flex-1 min-h-0 overflow-hidden bg-slate-50 p-2 sm:p-3 flex items-center justify-center">
            <div className="relative bg-white rounded-2xl border border-border overflow-hidden">
              <canvas ref={montarCanvas} />
              {selecionada && logoAtual && (
                <div className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-0.5 rounded-full bg-white/95 border border-border shadow-sm px-1 py-0.5">
                  <BotaoBarra onClick={() => girar(-90)} titulo="Girar 90° para a esquerda"><RotateCcw className="w-4 h-4" /></BotaoBarra>
                  <BotaoBarra onClick={() => girar(-1)} titulo="Girar 1° para a esquerda"><ChevronLeft className="w-4 h-4" /></BotaoBarra>
                  <span className={`min-w-[2.75rem] text-center text-xs font-semibold tabular-nums ${angulo % 90 === 0 ? "text-indigo-600" : "text-foreground"}`}>{angulo}°</span>
                  <BotaoBarra onClick={() => girar(1)} titulo="Girar 1° para a direita"><ChevronRight className="w-4 h-4" /></BotaoBarra>
                  <BotaoBarra onClick={() => girar(90)} titulo="Girar 90° para a direita"><RotateCw className="w-4 h-4" /></BotaoBarra>
                  <span className="w-px h-4 bg-border mx-0.5" />
                  <BotaoBarra onClick={removerLogo} titulo="Remover logo"><Trash2 className="w-4 h-4" /></BotaoBarra>
                </div>
              )}
            </div>
            <Carregando ativo={ocupado > 0} />
            {!logoAtual && !ocupado && (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-full bg-indigo-600 text-white text-sm font-semibold px-5 py-2.5 shadow-lg hover:bg-indigo-700"
              >
                <ImageUp className="w-4 h-4" /> Enviar minha logo
              </button>
            )}
          </div>

          {/* Painel lateral */}
          <aside className="flex-[2] md:flex-none md:w-[340px] min-h-0 border-t md:border-t-0 md:border-l border-border overflow-y-auto p-4 md:p-5 space-y-5">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => { enviarArquivo(e.target.files?.[0]); e.target.value = ""; }}
            />
            {etapa === 1 ? (
              <>
                <Secao titulo="Seu logotipo">
                  {previaLogo ? (
                    <>
                      <div className="relative rounded-xl overflow-hidden border border-border bg-[repeating-conic-gradient(#b8bfc9_0%_25%,#d5dae1_0%_50%)] bg-[length:14px_14px] h-40 flex items-center justify-center p-2">
                        <Carregando ativo={ocupado > 0} />
                        <img
                          src={previaLogo}
                          alt="Sua logo"
                          onClick={apagarClique}
                          className="max-w-full max-h-full object-contain cursor-crosshair"
                          draggable={false}
                        />
                      </div>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground mt-2">
                        <Pipette className="w-3.5 h-3.5 shrink-0" /> Sobrou fundo (ou miolo de letra)? Clique nele acima: some aquela cor da logo toda.
                      </p>
                      <div className="flex gap-2 mt-2">
                        <button type="button" onClick={() => setEdicoes((ed) => ed.slice(0, -1))} disabled={!edicoes.length} className="flex-1 rounded-lg border border-border px-2 py-1.5 text-xs font-medium flex items-center justify-center gap-1 hover:bg-secondary disabled:opacity-40">
                          <Undo2 className="w-3.5 h-3.5" /> Desfazer
                        </button>
                        <button type="button" onClick={() => inputRef.current?.click()} className="flex-1 rounded-lg border border-border px-2 py-1.5 text-xs font-medium flex items-center justify-center gap-1 hover:bg-secondary">
                          <ImageUp className="w-3.5 h-3.5" /> Trocar logo
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      className="w-full h-28 rounded-xl border border-dashed border-indigo-300 text-indigo-600 flex flex-col items-center justify-center gap-1 text-sm font-medium hover:bg-indigo-50"
                    >
                      <ImageUp className="w-5 h-5" /> Enviar minha logo
                    </button>
                  )}
                  <p className="text-xs text-muted-foreground mt-2">PNG, JPG, WebP ou SVG · até {MAX_MB} MB · pode ter fundo, a gente tira</p>
                </Secao>

                {opcoes.length > 1 && (
                  <Secao titulo="Qual parte é a sua logo?">
                    <div className="grid grid-cols-2 gap-2">
                      {opcoes.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => escolherOpcao(o.id)}
                          className={`rounded-xl border-2 p-1.5 text-left transition-colors ${o.id === escolha ? "border-indigo-500 bg-indigo-50/50" : "border-border hover:bg-secondary/60"}`}
                        >
                          <div className="h-16 rounded-lg bg-[repeating-conic-gradient(#b8bfc9_0%_25%,#d5dae1_0%_50%)] bg-[length:10px_10px] flex items-center justify-center p-1">
                            <img src={o.url} alt="" className="max-w-full max-h-full object-contain" />
                          </div>
                          <span className="block text-[11px] leading-tight mt-1 font-medium">{o.nome}</span>
                        </button>
                      ))}
                    </div>
                  </Secao>
                )}

                {logoAtual && (
                  <Secao titulo="Tamanho">
                    <Deslizante
                      rotulo="Logo"
                      valor={larguraLogo}
                      min={3}
                      max={90}
                      passo={0.5}
                      formatar={(v) => `${Math.round(v)}%`}
                      onMudar={mudarLarguraLogo}
                      onSoltar={() => setVersao((v) => v + 1)}
                    />
                    <Deslizante
                      rotulo="Produto"
                      valor={tamanhoProduto}
                      min={0.6}
                      max={1.5}
                      passo={0.02}
                      formatar={(v) => `${Math.round(v * 100)}%`}
                      onMudar={mudarTamanhoProduto}
                      onSoltar={() => setVersao((v) => v + 1)}
                    />
                  </Secao>
                )}

                {fotos.length > 1 && (
                  <Secao titulo="Foto do produto">
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {fotos.map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setFoto(f)}
                          className={`shrink-0 w-14 h-14 rounded-xl border-2 bg-white overflow-hidden ${f === foto ? "border-indigo-500" : "border-border"}`}
                        >
                          <img src={f} alt="" className="w-full h-full object-contain p-1" />
                        </button>
                      ))}
                    </div>
                  </Secao>
                )}

                <div className="rounded-xl bg-indigo-50 border border-indigo-100 p-3 text-sm text-indigo-950 flex gap-2">
                  <Wand2 className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                  <p><b>Isto é só o posicionamento.</b> No próximo passo você escolhe o tipo de gravação e a cor — é lá que a arte ganha o acabamento real.</p>
                </div>
              </>
            ) : (
              <>
                <Secao titulo="Material do produto">
                  <div className="flex flex-wrap gap-1.5">
                    {MATERIAIS.map((m) => (
                      <Chip key={m.id} ativo={material === m.id} onClick={() => trocarMaterial(m.id)}>{m.nome}</Chip>
                    ))}
                  </div>
                </Secao>

                <Secao titulo="Tipo de gravação">
                  <div className="space-y-2">
                    {tecnicasDisponiveis.map((t, i) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTecnica(t)}
                        className={`w-full text-left rounded-xl border p-3 transition-colors ${tecnica === t ? "border-indigo-400 bg-indigo-50/60" : "border-border hover:bg-secondary/60"}`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{TECNICAS_PUBLICAS[t].nome}</span>
                          {i === 0 && <span className="text-[10px] font-semibold uppercase tracking-wide text-indigo-600 bg-indigo-100 rounded px-1.5 py-0.5">Indicado</span>}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{TECNICAS_PUBLICAS[t].descricao}</p>
                        <p className="text-[11px] text-muted-foreground/80 mt-0.5">{TECNICAS_PUBLICAS[t].detalhe}</p>
                      </button>
                    ))}
                  </div>
                  {tecnica === "dtf_uv" && (
                    <label className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5 cursor-pointer hover:bg-secondary/60">
                      <span>
                        <span className="block text-sm font-medium">Com verniz</span>
                        <span className="block text-[11px] text-muted-foreground">Camada de brilho com leve relevo por cima da impressão.</span>
                      </span>
                      <input type="checkbox" checked={verniz} onChange={(e) => setVerniz(e.target.checked)} className="w-4 h-4 accent-indigo-600" />
                    </label>
                  )}
                </Secao>

                <Secao titulo="Cor da gravação">
                  {corLivre ? (
                    <div className="flex flex-wrap gap-1.5">
                      {CORES_RAPIDAS.map((c) => {
                        const ativo = c.hex ? cor.tipo === "solida" && cor.hex === c.hex : cor.tipo === "original";
                        return (
                          <Chip key={c.id} ativo={ativo} onClick={() => setCor(c.hex ? { tipo: "solida", hex: c.hex } : { tipo: "original" })}>
                            {c.hex && <span className="w-3 h-3 rounded-sm border border-border" style={{ background: c.hex }} />}
                            {c.nome}
                          </Chip>
                        );
                      })}
                      <label className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm cursor-pointer ${cor.tipo === "solida" && cor.hex === corOutra ? "border-indigo-400 bg-indigo-50 text-indigo-700 font-semibold" : "border-border"}`}>
                        <span className="relative w-3 h-3 rounded-sm border border-border overflow-hidden" style={{ background: corOutra }}>
                          <input
                            type="color"
                            value={corOutra}
                            onChange={(e) => { setCorOutra(e.target.value); setCor({ tipo: "solida", hex: e.target.value }); }}
                            className="absolute inset-0 opacity-0 cursor-pointer"
                          />
                        </span>
                        <span onClick={() => setCor({ tipo: "solida", hex: corOutra })}>Outra</span>
                      </label>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">O laser não usa tinta: a cor é a do próprio material gravado ({textoCorLaser(material)}).</p>
                  )}
                </Secao>
              </>
            )}
          </aside>
        </div>

        {/* Rodapé */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 md:px-6 py-3 border-t border-border">
          <p className={`text-xs text-muted-foreground flex-1 ${etapa === 1 ? "hidden sm:block" : "text-[11px] sm:text-xs"}`}>
            {etapa === 1
              ? "Arraste a logo sobre a foto; ajuste o tamanho pelos cantos ou pelos controles ao lado."
              : <><span className="sm:hidden">Imagem ilustrativa: a gravação real pode variar.</span><span className="hidden sm:inline">Imagem ilustrativa. A personalização pode variar em relação à simulação. Consulte nosso time para confirmar a área de gravação e as condições.</span></>}
          </p>
          <div className="flex gap-2 justify-end">
            {etapa === 1 ? (
              <>
                <button type="button" onClick={() => onOpenChange(false)} className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-secondary">Cancelar</button>
                <button
                  type="button"
                  disabled={!logoAtual || ocupado > 0}
                  onClick={() => setEtapa(2)}
                  className="rounded-xl bg-slate-900 text-white px-5 py-2.5 text-sm font-semibold flex items-center gap-2 disabled:opacity-40 hover:bg-slate-800"
                >
                  Escolher a gravação <ArrowRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setEtapa(1)} aria-label="Voltar" className="rounded-xl border border-border px-3 py-2.5 text-sm font-medium flex items-center gap-1.5 hover:bg-secondary">
                  <ArrowLeft className="w-4 h-4" /> <span className="hidden sm:inline">Voltar</span>
                </button>
                <button type="button" onClick={baixar} aria-label="Baixar imagem" className="rounded-xl border border-border px-3 py-2.5 text-sm font-medium flex items-center gap-1.5 hover:bg-secondary">
                  <Download className="w-4 h-4" /> <span className="hidden sm:inline">Baixar</span>
                </button>
                {onAdicionarOrcamento && (
                  <button
                    type="button"
                    onClick={() => { onAdicionarOrcamento(); onOpenChange(false); }}
                    className="rounded-xl bg-green-cta text-white px-4 py-2.5 text-sm font-semibold flex items-center gap-2 hover:opacity-90"
                  >
                    <ShoppingCart className="w-4 h-4" /> <span className="sm:hidden">Orçamento</span><span className="hidden sm:inline">Adicionar ao orçamento</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function textoCorLaser(m: Material) {
  if (m === "madeira") return "marrom queimado";
  if (m === "metal") return "prata do inox que aparece por baixo da pintura";
  return "tom do material";
}

/** "Carregando" discreto: véu leve + pílula, com atraso pra não piscar em tarefa rápida. */
function Carregando({ ativo }: { ativo: boolean }) {
  return (
    <div
      aria-hidden={!ativo}
      className={`absolute inset-0 z-10 flex items-center justify-center bg-white/45 backdrop-blur-[1px] transition-opacity duration-300 ${ativo ? "opacity-100 delay-150" : "opacity-0 pointer-events-none"}`}
    >
      <span className="flex items-center gap-2 rounded-full bg-white/95 border border-border shadow-sm px-3.5 py-1.5 text-xs font-medium text-muted-foreground">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" /> Processando…
      </span>
    </div>
  );
}

function BotaoBarra({ onClick, titulo, children }: { onClick: () => void; titulo: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} title={titulo} aria-label={titulo} className="w-8 h-8 sm:w-7 sm:h-7 rounded-full flex items-center justify-center hover:bg-secondary active:bg-secondary">
      {children}
    </button>
  );
}

function Deslizante({ rotulo, valor, min, max, passo, formatar, onMudar, onSoltar }: {
  rotulo: string; valor: number; min: number; max: number; passo: number;
  formatar: (v: number) => string; onMudar: (v: number) => void; onSoltar: () => void;
}) {
  return (
    <label className="flex items-center gap-3 py-1.5">
      <span className="w-16 text-xs font-medium text-foreground shrink-0">{rotulo}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={passo}
        value={valor}
        onChange={(e) => onMudar(Number(e.target.value))}
        onPointerUp={onSoltar}
        onKeyUp={onSoltar}
        onTouchEnd={onSoltar}
        className="flex-1 h-8 accent-indigo-600 cursor-pointer"
      />
      <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{formatar(valor)}</span>
    </label>
  );
}

function Passo({ n, ativo, feito, texto }: { n: number; ativo: boolean; feito: boolean; texto: string }) {
  return (
    <span className={`flex items-center gap-1.5 ${ativo ? "text-foreground font-semibold" : "text-muted-foreground"}`}>
      <span className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center border ${ativo ? "border-indigo-400 bg-indigo-50 text-indigo-700" : "border-border"}`}>
        {feito ? <Check className="w-3 h-3" /> : n}
      </span>
      {texto}
    </span>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-sm font-semibold mb-2">{titulo}</h3>
      {children}
    </section>
  );
}

function Chip({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${ativo ? "border-indigo-400 bg-indigo-50 text-indigo-700 font-semibold" : "border-border hover:bg-secondary"}`}
    >
      {children}
    </button>
  );
}
