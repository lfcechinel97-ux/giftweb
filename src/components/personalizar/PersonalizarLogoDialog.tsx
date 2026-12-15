import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Canvas, Control, FabricImage, Point, util } from "fabric";
import { ArrowLeft, ArrowRight, Check, Pipette, Undo2, Download, ImageUp, Loader2, Minus, Plus, RotateCw, ShoppingCart, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { bitmapDeImagem, recortarVazio, type Bitmap, type OpcaoFundo } from "./fundoLogo";
import { apagarNoPontoAsync, opcoesFundoAsync } from "./fundoCliente";
import { TECNICAS, TECNICAS_PUBLICAS, detectarMaterial, tecnicaIndicada, type Material, type TecnicaPublica } from "./materiais";
import { aplicarAcabamento, carregarImagem, lerLogo, luminanciaRegiao, reduzirComQualidade, type CorGravacao } from "./acabamento";
import { carregarFundo, montarCena } from "./cena";
import { protecaoContainer, usePrintBloqueado } from "./protecaoPrint";
import { formatarBRL } from "@/utils/price";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  produto: { nome: string; descricao?: string | null; categoria?: string | null };
  fotos: string[];
  /** Foto aberta na página (já na cor escolhida). */
  fotoInicial?: string;
  /** Site: no fim, em vez de baixar, "Concluir e adicionar ao carrinho"
   *  (pergunta a quantidade e entrega a imagem pronta). Sem isto o popup
   *  baixa a imagem (uso interno, /mockup2). */
  concluir?: {
    qtdInicial: number;
    qtdMinima: number;
    passo: number;
    unitario: (qtd: number) => number | null;
    onConcluir: (imagem: Blob, qtd: number) => Promise<void>;
  };
  /** Chamado depois de baixar o mockup (o /mockup2 registra o uso). */
  onBaixou?: () => void;
}

/** Corte da logo em fração da arte (0 = sem corte) em cada lado. */
interface Corte { l: number; t: number; r: number; b: number }
const SEM_CORTE: Corte = { l: 0, t: 0, r: 0, b: 0 };
/** Posição da logo em % da cena (centro), largura (da parte visível) em %,
 *  ângulo livre e o corte feito pelas laterais. */
interface Posicao { xPct: number; yPct: number; wPct: number; angulo: number; corte: Corte }

const larguraDoElemento = (obj: FabricImage) => {
  const el = obj.getElement() as HTMLImageElement | HTMLCanvasElement;
  return el instanceof HTMLImageElement ? el.naturalWidth : el.width;
};
const alturaDoElemento = (obj: FabricImage) => {
  const el = obj.getElement() as HTMLImageElement | HTMLCanvasElement;
  return el instanceof HTMLImageElement ? el.naturalHeight : el.height;
};

/** Aplica o corte (em fração) ao elemento atual da logo, que muda de resolução. */
function aplicarCorte(obj: FabricImage, c: Corte) {
  const W = larguraDoElemento(obj), H = alturaDoElemento(obj);
  obj.set({ cropX: c.l * W, cropY: c.t * H, width: Math.max(1, W * (1 - c.l - c.r)), height: Math.max(1, H * (1 - c.t - c.b)) });
}

function corteAtual(obj: FabricImage): Corte {
  const W = larguraDoElemento(obj) || 1, H = alturaDoElemento(obj) || 1;
  const cx = obj.cropX || 0, cy = obj.cropY || 0;
  return { l: cx / W, t: cy / H, r: Math.max(0, 1 - (cx + (obj.width || W)) / W), b: Math.max(0, 1 - (cy + (obj.height || H)) / H) };
}

/**
 * Lateral = cortar (como no Canva): arrastar a borda esconde aquele pedaço
 * da arte; o lado oposto fica parado. Canto = tamanho (proporção mantida).
 */
function acaoCortar(lado: "l" | "r" | "t" | "b") {
  return (_e: unknown, transform: { target: unknown }, x: number, y: number) => {
    const obj = transform.target as FabricImage;
    const W = larguraDoElemento(obj), H = alturaDoElemento(obj);
    const minimo = 0.06; // não deixa sumir a logo inteira
    const local = util.transformPoint(new Point(x, y), util.invertTransform(obj.calcTransformMatrix()));
    const ancora = {
      l: ["right", "center"], r: ["left", "center"], t: ["center", "bottom"], b: ["center", "top"],
    }[lado] as ["left" | "right" | "center", "top" | "bottom" | "center"];
    const fixo = obj.getPointByOrigin(ancora[0], ancora[1]);
    let cx = obj.cropX || 0, cy = obj.cropY || 0, w = obj.width || W, h = obj.height || H;
    if (lado === "l") {
      const d = Math.min(Math.max(local.x + w / 2, -cx), w - W * minimo);
      cx += d; w -= d;
    } else if (lado === "r") {
      w = Math.min(Math.max(local.x + w / 2, W * minimo), W - cx);
    } else if (lado === "t") {
      const d = Math.min(Math.max(local.y + h / 2, -cy), h - H * minimo);
      cy += d; h -= d;
    } else {
      h = Math.min(Math.max(local.y + h / 2, H * minimo), H - cy);
    }
    obj.set({ cropX: cx, cropY: cy, width: w, height: h });
    obj.setPositionByOrigin(fixo, ancora[0], ancora[1]);
    obj.setCoords();
    return true;
  };
}

/** Alças discretas (o padrão do Fabric no toque desenhava quadrados enormes
 *  em cima da logo): bolinha nos cantos, tracinho nas laterais (cortar) e
 *  a bolinha de girar em cima. O alvo do dedo continua grande (touchCornerSize). */
function prepararAlcas(obj: FabricImage) {
  const desenhar = (tipo: "h" | "v" | "girar" | null) =>
    (ctx: CanvasRenderingContext2D, left: number, top: number) => {
      ctx.save();
      ctx.translate(left, top);
      ctx.rotate(((obj.angle || 0) * Math.PI) / 180);
      ctx.fillStyle = tipo === "girar" ? "#FFFFFF" : "#4F46E5";
      ctx.strokeStyle = tipo === "girar" ? "#4F46E5" : "#FFFFFF";
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (tipo === "h" || tipo === "v") {
        const [w, h] = tipo === "v" ? [7, 20] : [20, 7];
        ctx.roundRect(-w / 2, -h / 2, w, h, 3.5);
      } else {
        ctx.arc(0, 0, tipo === "girar" ? 9 : 6.5, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
      if (tipo === "girar") {
        // setinha circular
        ctx.beginPath();
        ctx.arc(0, 0, 4.2, -Math.PI * 0.15, Math.PI * 1.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(4.2 * Math.cos(-Math.PI * 0.15) + 2.6, 4.2 * Math.sin(-Math.PI * 0.15) - 0.4);
        ctx.lineTo(4.2 * Math.cos(-Math.PI * 0.15), 4.2 * Math.sin(-Math.PI * 0.15));
        ctx.lineTo(4.2 * Math.cos(-Math.PI * 0.15) + 0.4, 4.2 * Math.sin(-Math.PI * 0.15) + 2.6);
        ctx.stroke();
      }
      ctx.restore();
    };
  const lateral: Record<string, "l" | "r" | "t" | "b"> = { ml: "l", mr: "r", mt: "t", mb: "b" };
  const fora: Record<string, [number, number]> = { ml: [-12, 0], mr: [12, 0], mt: [0, -12], mb: [0, 12], mtr: [0, -34] };
  obj.controls = Object.fromEntries(
    Object.entries(obj.controls).map(([k, c]) => {
      const lado = lateral[k];
      return [k, new Control({
        ...c,
        offsetX: fora[k]?.[0] ?? c.offsetX,
        offsetY: fora[k]?.[1] ?? c.offsetY,
        ...(lado ? { actionHandler: acaoCortar(lado) as never, actionName: "cortar", cursorStyle: lado === "l" || lado === "r" ? "ew-resize" : "ns-resize" } : {}),
        render: desenhar(lado ? (lado === "l" || lado === "r" ? "v" : "h") : k === "mtr" ? "girar" : null),
      })];
    }),
  );
  obj.setControlsVisibility({ tl: true, tr: true, bl: true, br: true, ml: true, mr: true, mt: true, mb: true, mtr: true });
}

/** Onde o produto ficou na cena, em %. */
interface Caixa { xPct: number; yPct: number; wPct: number; hPct: number }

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

/** Foto do produto. Sem CORS no servidor da foto tenta pelo proxy do site
 *  (com CORS); em último caso carrega assim mesmo (aí não dá pra exportar). */
const BASE_SUPABASE = import.meta.env.VITE_SUPABASE_URL as string;
const lerFotoProduto = (url: string) =>
  carregarImagem(url)
    .catch(() => carregarImagem(`${BASE_SUPABASE}/functions/v1/catalogo-imagem?url=${encodeURIComponent(url)}`))
    .catch(() => carregarImagem(url, false));

const normalizarAngulo = (a: number) => ((Math.round(a) % 360) + 360) % 360;

export default function PersonalizarLogoDialog({ open, onOpenChange, produto, fotos, fotoInicial, concluir, onBaixou }: Props) {
  const modoSite = !!concluir;
  const printBloqueado = usePrintBloqueado();
  const ocultarAmostra = modoSite && printBloqueado;
  // Popup de quantidade do "Concluir e adicionar ao carrinho".
  const [pedirQtd, setPedirQtd] = useState(false);
  const [qtd, setQtd] = useState(concluir?.qtdInicial ?? 20);
  const [qtdTexto, setQtdTexto] = useState(String(concluir?.qtdInicial ?? 20));
  const [enviando, setEnviando] = useState(false);
  const [etapa, setEtapa] = useState<1 | 2>(1);
  // Recortes possíveis da logo (sem fundo, sem placa, como enviada...) e
  // os cliques de "apagar" que o cliente fez por cima do escolhido.
  const [opcoes, setOpcoes] = useState<(OpcaoFundo & { url: string })[]>([]);
  const [escolha, setEscolha] = useState<string>("");
  const [edicoes, setEdicoes] = useState<Bitmap[]>([]);
  const [foto, setFoto] = useState<string>(fotoInicial || fotos[0] || "");
  // Material não aparece pro cliente: decide a técnica indicada e o tom do laser.
  const material = useMemo(() => detectarMaterial(produto), [produto]);
  const indicada = tecnicaIndicada(material);
  const [tecnica, setTecnica] = useState<TecnicaPublica>(indicada);
  const [cor, setCor] = useState<CorGravacao>({ tipo: "original" });
  const [corOutra, setCorOutra] = useState("#8B1A1A");
  const [verniz, setVerniz] = useState(false);
  const [angulo, setAngulo] = useState(0);
  const [cortada, setCortada] = useState(false);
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
  const fotosCache = useRef(new Map<string, HTMLImageElement>());
  const produtoRef = useRef<Caixa | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const logoObjRef = useRef<FabricImage | null>(null);
  const posicaoRef = useRef<Posicao | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const painelRef = useRef<HTMLElement>(null);

  // Trocar de passo (logo -> gravação e volta) começa o painel do topo; no
  // celular a rolagem ficava lá embaixo, onde o passo anterior terminou.
  useEffect(() => {
    painelRef.current?.scrollTo({ top: 0 });
  }, [etapa]);

  // Ao abrir: volta pro começo, na foto e no material do produto atual.
  useEffect(() => {
    if (!open) return;
    setEtapa(1);
    setFoto(fotoInicial || fotos[0] || "");
    setTecnica(indicada);
    setPedirQtd(false);
    setQtd(concluir?.qtdInicial ?? 20);
    setQtdTexto(String(concluir?.qtdInicial ?? 20));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /** Posição inicial: centro do produto, largura ~75% dele. */
  const posicaoPadrao = (): Posicao => {
    const p = produtoRef.current;
    if (!p) return { xPct: 50, yPct: 55, wPct: 20, angulo: 0, corte: SEM_CORTE };
    return { xPct: p.xPct + p.wPct / 2, yPct: p.yPct + p.hPct * 0.55, wPct: p.wPct * 0.75, angulo: 0, corte: SEM_CORTE };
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
        corte: corteAtual(obj),
      };
      const c = posicaoRef.current.corte;
      setCortada(c.l + c.t + c.r + c.b > 0.001);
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
    // Fundo já reduzido (em etapas, suavização alta) pro tamanho real da tela,
    // retina incluída: o canvas desenha 1:1 e não serrilha a arte nem o produto.
    const dpr = window.devicePixelRatio || 1;
    const fundo = reduzirComQualidade(cena, Math.round(cena.width * escala * dpr));
    canvas.backgroundImage = new FabricImage(fundo, { scaleX: (cena.width * escala) / fundo.width, scaleY: (cena.width * escala) / fundo.width, selectable: false, evented: false });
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

  // ── Cena: arte de fundo da Gift Web e o produto na frente, no tamanho escolhido.
  useEffect(() => {
    if (!open || !foto) return;
    let cancelado = false;
    const aplicar = async () => {
      let img = fotosCache.current.get(foto);
      if (!img) {
        img = await emCarga(() => lerFotoProduto(foto));
        fotosCache.current.set(foto, img);
      }
      const fundo = await carregarFundo();
      if (cancelado) return;
      const { cena, produto: caixa } = montarCena(img, fundo, 1);
      cenaRef.current = cena;
      produtoRef.current = caixa;
      ajustarCanvas();
    };
    aplicar().catch(() => { if (!cancelado) toast.error("Não foi possível abrir a foto do produto."); });
    return () => { cancelado = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, foto]);

  /** Recoloca a logo na tela a partir da posição em % (após trocar foto/tamanho/arte). */
  const posicionarLogo = () => {
    const canvas = fabricRef.current;
    const obj = logoObjRef.current;
    if (!canvas || !obj) return;
    if (!posicaoRef.current) posicaoRef.current = posicaoPadrao();
    const p = posicaoRef.current;
    aplicarCorte(obj, p.corte);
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
        // Cantos: tamanho. Laterais: cortar. Bolinha de cima: girar livre.
        prepararAlcas(obj);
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
    // larguraPx é a parte visível; com corte, a arte inteira precisa ser maior.
    const c = posicaoRef.current?.corte ?? SEM_CORTE;
    const reduzida = reduzirComQualidade(logo, larguraPx / Math.max(0.06, 1 - c.l - c.r));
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
      const a = aplicarAcabamento(reduzida, { tecnica, material, cor, fundoClaro, verniz: verniz && material !== "tecido" });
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
    // Exatamente a resolução da tela (retina incluída): desenha 1:1, sem reamostrar.
    const alvo = (p.wPct / 100) * canvas.getWidth() * (window.devicePixelRatio || 1);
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
    await emCarga(async () => {
      try {
        const png = await lerLogo(file, 2400);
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
        setCortada(false);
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
    // A imagem é object-contain: desconta as faixas vazias em volta do desenho.
    const r = e.currentTarget.getBoundingClientRect();
    const k = Math.min(r.width / bitmapAtual.w, r.height / bitmapAtual.h);
    const ox = (r.width - bitmapAtual.w * k) / 2;
    const oy = (r.height - bitmapAtual.h * k) / 2;
    const x = (e.clientX - r.left - ox) / k;
    const y = (e.clientY - r.top - oy) / k;
    if (x < 0 || y < 0 || x >= bitmapAtual.w || y >= bitmapAtual.h) return;
    emCarga(async () => {
      const novo = await apagarNoPontoAsync(bitmapAtual, x, y);
      if (novo) setEdicoes((ed) => [...ed, novo]);
    });
  };

  // Zoom da prévia da logo: aproxima para acertar o conta-gotas em cores
  // pequenas que a remoção automática deixou. Mantém o centro ao aproximar.
  const [zoomLogo, setZoomLogo] = useState(1);
  const previaRef = useRef<HTMLDivElement>(null);
  const mudarZoomLogo = (novo: number) => {
    const el = previaRef.current;
    const z = Math.min(6, Math.max(1, novo));
    if (!el || z === zoomLogo) return;
    const fx = (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth;
    const fy = (el.scrollTop + el.clientHeight / 2) / el.scrollHeight;
    setZoomLogo(z);
    requestAnimationFrame(() => {
      el.scrollLeft = fx * el.scrollWidth - el.clientWidth / 2;
      el.scrollTop = fy * el.scrollHeight - el.clientHeight / 2;
    });
  };
  useEffect(() => { setZoomLogo(1); }, [escolha, opcoes]);

  const escolherOpcao = (id: string) => {
    setEscolha(id);
    setEdicoes([]);
  };

  /** Botão: +90° a cada toque (logo deitada ou de cabeça pra baixo). Ajuste
   *  fino (1°, 2°...) é pela bolinha de girar em cima da logo. */
  const girar = () => {
    const canvas = fabricRef.current;
    const obj = logoObjRef.current;
    if (!canvas || !obj) return;
    const novo = (normalizarAngulo(obj.angle || 0) + 90) % 360;
    obj.rotate(novo);
    obj.setCoords();
    if (posicaoRef.current) posicaoRef.current = { ...posicaoRef.current, angulo: novo };
    setAngulo(novo);
    canvas.setActiveObject(obj);
    canvas.requestRenderAll();
  };

  /** Volta a logo inteira, no mesmo tamanho de antes do corte. */
  const tirarCorte = () => {
    const canvas = fabricRef.current;
    const p = posicaoRef.current;
    if (!canvas || !p) return;
    posicaoRef.current = { ...p, wPct: p.wPct / Math.max(0.06, 1 - p.corte.l - p.corte.r), corte: SEM_CORTE };
    setCortada(false);
    setVersao((v) => v + 1);
  };

  const removerLogo = () => {
    const canvas = fabricRef.current;
    if (canvas && logoObjRef.current) canvas.remove(logoObjRef.current);
    logoObjRef.current = null;
    logoImgRef.current = null;
    posicaoRef.current = null;
    setCortada(false);
    setOpcoes([]);
    setEscolha("");
    setEdicoes([]);
    setEtapa(1);
  };

  /** Imagem final da cena (logo e fundo na resolução do arquivo, não da tela).
   *  larguraMax limita o tamanho (a do site vai pro carrinho e pro WhatsApp). */
  const exportar = (formato: "png" | "jpeg", larguraMax?: number): string => {
    const canvas = fabricRef.current;
    const cena = cenaRef.current;
    if (!canvas || !cena) throw new Error("Cena não montada");
    canvas.discardActiveObject();
    const larguraFinal = Math.min(cena.width, larguraMax ?? cena.width);
    const mult = Math.max(0.1, larguraFinal / canvas.getWidth());
    const p = posicaoRef.current ?? posicaoPadrao();
    renderizarLogo((p.wPct / 100) * canvas.getWidth() * mult);
    const fundoTela = canvas.backgroundImage;
    const k = canvas.getWidth() / cena.width;
    canvas.backgroundImage = new FabricImage(cena, { scaleX: k, scaleY: k, selectable: false, evented: false });
    canvas.renderAll();
    try {
      return canvas.toDataURL({ format: formato, quality: 0.86, multiplier: mult, enableRetinaScaling: false });
    } finally {
      canvas.backgroundImage = fundoTela;
      setVersao((v) => v + 1);
    }
  };

  const confirmarConclusao = async () => {
    if (!concluir) return;
    const n = Math.max(concluir.qtdMinima, Math.round(qtd) || concluir.qtdMinima);
    setEnviando(true);
    try {
      const url = exportar("jpeg", 1200);
      const blob = await (await fetch(url)).blob();
      await concluir.onConcluir(blob, n);
      setPedirQtd(false);
      onOpenChange(false);
    } catch {
      toast.error("Não foi possível concluir a amostra agora. Tente de novo ou fale com nosso time.");
    } finally {
      setEnviando(false);
    }
  };

  const baixar = () => {
    try {
      const url = exportar("png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `simulacao-${produto.nome.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").slice(0, 50)}.png`;
      a.click();
      onBaixou?.();
    } catch {
      toast.error("Não foi possível baixar a imagem desta foto. Tire um print da tela ou fale com nosso time.");
    }
  };

  const corLivre = tecnica !== "laser";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="z-[130] max-w-6xl w-[calc(100vw-1rem)] h-[calc(100dvh-1rem)] md:h-[min(860px,calc(100dvh-2rem))] p-0 gap-0 flex flex-col overflow-hidden rounded-2xl [&>button:last-child]:hidden">
        {/* Cabeçalho */}
        <div className="flex items-center gap-3 px-4 md:px-6 py-3 border-b border-border">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-base font-semibold leading-tight">{modoSite ? "Amostra virtual" : "Simule com sua logo"}</DialogTitle>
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
          <div className="relative flex-[3] md:flex-1 min-h-0 flex flex-col bg-slate-50">
          <div ref={montarArea} className="relative flex-1 min-h-0 overflow-hidden p-2 sm:p-3 flex items-center justify-center">
            <div
              className="relative bg-white rounded-2xl border border-border overflow-hidden"
              {...(modoSite ? protecaoContainer : {})}
            >
              <div className={`transition-[filter] duration-100 ${ocultarAmostra ? "blur-2xl" : ""}`}>
                <canvas ref={montarCanvas} />
              </div>
              {ocultarAmostra && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/60 p-6 text-center">
                  <p className="text-sm font-medium text-slate-700 max-w-[260px]">Conclua a amostra e adicione ao carrinho para receber a imagem com o seu orçamento.</p>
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
          {/* Ajuste da logo embaixo da foto (no celular a tela é pequena). Na logo:
              cantos = tamanho, laterais = cortar, bolinha de cima = girar livre. */}
          {logoAtual && !ocultarAmostra && (
            <div className="shrink-0 flex flex-wrap items-center justify-center gap-2 px-2 pb-2 sm:pb-3">
              <button
                type="button"
                onClick={girar}
                className="h-10 rounded-full border border-border bg-white px-4 flex items-center gap-1.5 text-sm shadow-sm hover:bg-slate-50 active:bg-slate-100"
                title="Girar 90°"
              >
                <RotateCw className="w-4 h-4" /> Girar 90°{angulo ? <span className="text-xs text-muted-foreground">({angulo}°)</span> : null}
              </button>
              {cortada && (
                <button
                  type="button"
                  onClick={tirarCorte}
                  className="h-10 rounded-full border border-border bg-white px-4 flex items-center gap-1.5 text-sm shadow-sm hover:bg-slate-50 active:bg-slate-100"
                >
                  <Undo2 className="w-4 h-4" /> Tirar corte
                </button>
              )}
              <button
                type="button"
                onClick={removerLogo}
                title="Remover logo"
                aria-label="Remover logo"
                className="h-10 w-10 rounded-full border border-border bg-white flex items-center justify-center shadow-sm hover:bg-slate-50 active:bg-slate-100"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
          </div>

          {/* Painel lateral */}
          <aside ref={painelRef} className="flex-[2] md:flex-none md:w-[340px] min-h-0 border-t md:border-t-0 md:border-l border-border overflow-y-auto p-4 md:p-5 space-y-5">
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
                      <div className="relative rounded-xl overflow-hidden border border-border bg-[repeating-conic-gradient(#b8bfc9_0%_25%,#d5dae1_0%_50%)] bg-[length:14px_14px]">
                        <Carregando ativo={ocupado > 0} />
                        <div ref={previaRef} className={`overflow-auto overscroll-contain ${zoomLogo > 1 ? "h-56" : "h-40"} transition-[height]`}>
                          <div className="p-2 box-border" style={{ width: `${zoomLogo * 100}%`, height: `${zoomLogo * 100}%` }}>
                            <img
                              src={previaLogo}
                              alt="Sua logo"
                              onClick={apagarClique}
                              className="w-full h-full object-contain cursor-crosshair select-none"
                              draggable={false}
                            />
                          </div>
                        </div>
                        {/* Zoom: + / − e o nível atual */}
                        <div className="absolute right-1.5 bottom-1.5 flex items-center gap-0.5 rounded-lg bg-white/95 border border-border shadow-sm p-0.5">
                          <button type="button" aria-label="Diminuir zoom" disabled={zoomLogo <= 1} onClick={() => mudarZoomLogo(zoomLogo - 1)} className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-slate-100 disabled:opacity-35">
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" aria-label="Voltar ao tamanho normal" onClick={() => mudarZoomLogo(1)} className="min-w-[34px] h-7 px-1 rounded-md text-[11px] font-semibold tabular-nums hover:bg-slate-100">
                            {zoomLogo}x
                          </button>
                          <button type="button" aria-label="Aumentar zoom" disabled={zoomLogo >= 6} onClick={() => mudarZoomLogo(zoomLogo + 1)} className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-slate-100 disabled:opacity-35">
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground mt-2">
                        <Pipette className="w-3.5 h-3.5 shrink-0" /> Sobrou fundo (ou miolo de letra)? Clique nele acima: some aquela cor da logo toda. Use o + para aproximar.
                      </p>
                      <div className="flex gap-2 mt-2">
                        <button type="button" onClick={() => setEdicoes((ed) => ed.slice(0, -1))} disabled={!edicoes.length} className="flex-1 rounded-lg border border-border bg-white px-2 py-1.5 text-xs font-medium flex items-center justify-center gap-1 hover:bg-slate-50 disabled:opacity-40">
                          <Undo2 className="w-3.5 h-3.5" /> Desfazer
                        </button>
                        <button type="button" onClick={() => inputRef.current?.click()} className="flex-1 rounded-lg border border-border bg-white px-2 py-1.5 text-xs font-medium flex items-center justify-center gap-1 hover:bg-slate-50">
                          <ImageUp className="w-3.5 h-3.5" /> Trocar logo
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      className="w-full h-28 rounded-xl border border-dashed border-indigo-300 bg-white text-indigo-600 flex flex-col items-center justify-center gap-1 text-sm font-medium hover:bg-indigo-50"
                    >
                      <ImageUp className="w-5 h-5" /> Enviar minha logo
                    </button>
                  )}
                  <p className="text-xs text-muted-foreground mt-2">PNG, JPG, WebP ou SVG · pode ter fundo, a gente tira</p>
                </Secao>

                {opcoes.length > 1 && (
                  <Secao titulo="Qual parte é a sua logo?">
                    <div className="grid grid-cols-2 gap-2">
                      {opcoes.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => escolherOpcao(o.id)}
                          className={`rounded-xl border-2 bg-white p-1.5 text-left transition-colors ${o.id === escolha ? "border-indigo-500" : "border-border hover:border-slate-300"}`}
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
                <Secao titulo="Tipo de gravação">
                  <div className="space-y-2">
                    {TECNICAS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTecnica(t)}
                        className={`w-full text-left rounded-xl border bg-white p-3 transition-colors shadow-sm ${tecnica === t ? "border-indigo-500 ring-1 ring-indigo-500" : "border-border hover:border-slate-300"}`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{TECNICAS_PUBLICAS[t].nome}</span>
                          {t === indicada && <span className="text-[10px] font-semibold uppercase tracking-wide text-indigo-600 bg-indigo-100 rounded px-1.5 py-0.5">Indicado</span>}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{TECNICAS_PUBLICAS[t].descricao}</p>
                        <p className="text-[11px] text-muted-foreground/80 mt-0.5">{TECNICAS_PUBLICAS[t].detalhe}</p>
                      </button>
                    ))}
                  </div>
                  {tecnica === "dtf" && material !== "tecido" && (
                    <label className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-white shadow-sm px-3 py-2.5 cursor-pointer hover:border-slate-300">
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
                      <label className={`inline-flex items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 text-sm cursor-pointer ${cor.tipo === "solida" && cor.hex === corOutra ? "border-indigo-500 ring-1 ring-indigo-500 text-indigo-700 font-semibold" : "border-border hover:border-slate-300"}`}>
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
              ? "Arraste a logo. Cantos: tamanho · laterais: cortar · bolinha de cima: girar."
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
                {modoSite ? (
                  <button
                    type="button"
                    disabled={ocupado > 0}
                    onClick={() => setPedirQtd(true)}
                    className="rounded-xl bg-green-cta text-white px-4 py-2.5 text-sm font-semibold flex items-center gap-2 hover:opacity-90 disabled:opacity-50"
                  >
                    <ShoppingCart className="w-4 h-4" /> Concluir e adicionar ao carrinho
                  </button>
                ) : (
                  <button type="button" onClick={baixar} aria-label="Baixar imagem" className="rounded-xl border border-border px-3 py-2.5 text-sm font-medium flex items-center gap-1.5 hover:bg-secondary">
                    <Download className="w-4 h-4" /> <span className="hidden sm:inline">Baixar</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Quantas unidades? (Concluir e adicionar ao carrinho) */}
        {concluir && pedirQtd && (() => {
          const u = concluir.unitario(Math.max(concluir.qtdMinima, qtd));
          const mudar = (n: number) => { const v = Math.max(concluir.qtdMinima, n); setQtd(v); setQtdTexto(String(v)); };
          return (
            <div className="absolute inset-0 z-30 bg-slate-900/40 flex items-end sm:items-center justify-center p-3" onClick={() => !enviando && setPedirQtd(false)}>
              <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
                <h3 className="text-base font-semibold">Quantas unidades?</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Pedido mínimo de {concluir.qtdMinima} unidades.</p>
                <div className="mt-4 flex items-center gap-3">
                  <button type="button" aria-label="Diminuir" onClick={() => mudar(qtd - concluir.passo)} className="w-10 h-10 rounded-xl border border-border flex items-center justify-center hover:bg-secondary">
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={concluir.qtdMinima}
                    value={qtdTexto}
                    autoFocus
                    onChange={(e) => { setQtdTexto(e.target.value); const n = parseInt(e.target.value); if (n >= 1) setQtd(n); }}
                    onBlur={() => mudar(qtd)}
                    onKeyDown={(e) => { if (e.key === "Enter") { mudar(qtd); void confirmarConclusao(); } }}
                    className="flex-1 min-w-0 text-center py-2 rounded-xl border border-border text-lg font-semibold focus:outline-none focus:border-indigo-500"
                  />
                  <button type="button" aria-label="Aumentar" onClick={() => mudar(qtd + concluir.passo)} className="w-10 h-10 rounded-xl border border-border flex items-center justify-center hover:bg-secondary">
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                {u !== null && (
                  <div className="mt-3 flex items-baseline justify-between text-sm">
                    <span className="text-muted-foreground">{formatarBRL(u)} /unid.</span>
                    <span className="font-semibold">Total {formatarBRL(u * Math.max(concluir.qtdMinima, qtd))}</span>
                  </div>
                )}
                <div className="mt-5 flex gap-2">
                  <button type="button" disabled={enviando} onClick={() => setPedirQtd(false)} className="flex-1 rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-secondary disabled:opacity-50">
                    Voltar
                  </button>
                  <button type="button" disabled={enviando} onClick={() => void confirmarConclusao()} className="flex-[2] rounded-xl bg-green-cta text-white px-4 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-60">
                    {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingCart className="w-4 h-4" />}
                    {enviando ? "Salvando..." : "Adicionar ao carrinho"}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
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
      className={`inline-flex items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 text-sm transition-colors ${ativo ? "border-indigo-500 ring-1 ring-indigo-500 text-indigo-700 font-semibold" : "border-border hover:border-slate-300"}`}
    >
      {children}
    </button>
  );
}
