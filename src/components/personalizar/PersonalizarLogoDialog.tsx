import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Canvas, FabricImage } from "fabric";
import { ArrowLeft, ArrowRight, Check, Pipette, Undo2, Download, ImageUp, Loader2, RotateCw, ShoppingCart, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { apagarNoPonto, bitmapDeImagem, bitmapParaDataUrl, gerarOpcoesFundo, recortarVazio, type Bitmap, type OpcaoFundo } from "./fundoLogo";
import { MATERIAIS, TECNICAS_POR_MATERIAL, TECNICAS_PUBLICAS, detectarMaterial, type Material, type TecnicaPublica } from "./materiais";
import { aplicarAcabamento, carregarImagem, lerLogo, luminanciaRegiao, type CorGravacao } from "./acabamento";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  produto: { nome: string; descricao?: string | null; categoria?: string | null };
  fotos: string[];
  /** Foto aberta na página (já na cor escolhida). */
  fotoInicial?: string;
  onAdicionarOrcamento?: () => void;
}

/** Posição da logo em % da foto (centro), largura em % e ângulo. */
interface Posicao { xPct: number; yPct: number; wPct: number; angulo: number }

const POSICAO_PADRAO: Posicao = { xPct: 50, yPct: 50, wPct: 32, angulo: 0 };
const MAX_MB = 5;
const CORES_RAPIDAS: { id: string; nome: string; hex?: string }[] = [
  { id: "original", nome: "Original" },
  { id: "#FFFFFF", nome: "Branco", hex: "#FFFFFF" },
  { id: "#111111", nome: "Preto", hex: "#111111" },
];

export default function PersonalizarLogoDialog({ open, onOpenChange, produto, fotos, fotoInicial, onAdicionarOrcamento }: Props) {
  const [etapa, setEtapa] = useState<1 | 2>(1);
  // Recortes possíveis da logo (sem fundo, sem placa, como enviada...) e
  // os cliques de "apagar" que o cliente fez por cima do escolhido.
  const [opcoes, setOpcoes] = useState<(OpcaoFundo & { url: string })[]>([]);
  const [escolha, setEscolha] = useState<string>("");
  const [edicoes, setEdicoes] = useState<Bitmap[]>([]);
  const [processando, setProcessando] = useState(false);
  const [foto, setFoto] = useState<string>(fotoInicial || fotos[0] || "");
  const materialDetectado = useMemo(() => detectarMaterial(produto), [produto]);
  const [material, setMaterial] = useState<Material>(materialDetectado);
  const [tecnica, setTecnica] = useState<TecnicaPublica>(TECNICAS_POR_MATERIAL[materialDetectado][0]);
  const [cor, setCor] = useState<CorGravacao>({ tipo: "original" });
  const [corOutra, setCorOutra] = useState("#8B1A1A");
  const [carregandoFoto, setCarregandoFoto] = useState(false);
  const [selecionada, setSelecionada] = useState(false);

  const areaRef = useRef<HTMLDivElement>(null);
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const fotoImgRef = useRef<HTMLImageElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const logoObjRef = useRef<FabricImage | null>(null);
  const posicaoRef = useRef<Posicao>(POSICAO_PADRAO);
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
    };
    canvas.on("object:scaling", (e) => {
      const t = e.transform?.target;
      if (t) t.scaleY = t.scaleX;
    });
    canvas.on("object:modified", () => {
      guardar();
      setVersao((v) => v + 1);
    });
    canvas.on("selection:created", () => setSelecionada(true));
    canvas.on("selection:updated", () => setSelecionada(true));
    canvas.on("selection:cleared", () => setSelecionada(false));
  }, []);
  // Força reaplicar o acabamento depois de mover (o laser depende da cor da
  // foto embaixo da logo).
  const [versao, setVersao] = useState(0);

  // ── Foto do produto como fundo, no tamanho que cabe na área.
  useEffect(() => {
    if (!open || !foto) return;
    let cancelado = false;
    setCarregandoFoto(true);
    (async () => {
      try {
        // Com CORS (pra poder baixar); se o servidor da foto não deixar, mostra mesmo assim.
        const img = await carregarImagem(foto).catch(() => carregarImagem(foto, false));
        const canvas = fabricRef.current;
        if (cancelado || !canvas) return;
        fotoImgRef.current = img;
        const area = areaRef.current;
        const maxW = Math.max(240, (area?.clientWidth ?? 560) - 24);
        const maxH = Math.max(240, (area?.clientHeight ?? 560) - 24);
        const escala = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
        const w = Math.round(img.naturalWidth * escala);
        const h = Math.round(img.naturalHeight * escala);
        canvas.setDimensions({ width: w, height: h });
        canvas.backgroundImage = new FabricImage(img, { scaleX: escala, scaleY: escala, selectable: false, evented: false });
        posicionarLogo();
        canvas.requestRenderAll();
      } catch {
        toast.error("Não foi possível abrir a foto do produto.");
      } finally {
        if (!cancelado) setCarregandoFoto(false);
      }
    })();
    return () => { cancelado = true; };
  }, [open, foto]);

  /** Recoloca a logo na tela a partir da posição em % (após trocar foto/tamanho). */
  const posicionarLogo = () => {
    const canvas = fabricRef.current;
    const obj = logoObjRef.current;
    if (!canvas || !obj) return;
    const p = posicaoRef.current;
    const s = ((p.wPct / 100) * canvas.getWidth()) / (obj.width || 1);
    obj.set({ left: (p.xPct / 100) * canvas.getWidth(), top: (p.yPct / 100) * canvas.getHeight(), scaleX: s, scaleY: s, angle: p.angulo });
    obj.setCoords();
  };

  // ── Logo enviada: carrega (já sem fundo) e coloca/atualiza na tela.
  const opcaoAtual = opcoes.find((o) => o.id === escolha);
  const bitmapAtual = edicoes[edicoes.length - 1] ?? opcaoAtual?.bitmap ?? null;
  // Prévia (tamanho cheio, pro conta-gotas) e versão justa (vai pro produto).
  const { previaLogo, logoAtual } = useMemo(() => {
    if (!bitmapAtual) return { previaLogo: null, logoAtual: null };
    const previa = edicoes.length ? bitmapParaDataUrl(bitmapAtual) : opcaoAtual!.url;
    return { previaLogo: previa, logoAtual: bitmapParaDataUrl(recortarVazio(bitmapAtual)) };
  }, [bitmapAtual, edicoes.length, opcaoAtual]);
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
          cornerSize: 11,
          transparentCorners: false,
          borderColor: "#4F46E5",
          borderDashArray: [4, 3],
          lockScalingFlip: true,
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

  // ── Acabamento: etapa 1 mostra a arte como enviada; etapa 2 aplica técnica/cor.
  useEffect(() => {
    const canvas = fabricRef.current;
    const obj = logoObjRef.current;
    const logo = logoImgRef.current;
    if (!canvas || !obj || !logo) return;
    if (etapa === 1) {
      obj.setElement(logo);
      obj.set({ opacity: 1, globalCompositeOperation: "source-over" });
    } else {
      const fotoImg = fotoImgRef.current;
      let fundoClaro = false;
      if (fotoImg) {
        const r = obj.getBoundingRect();
        const k = fotoImg.naturalWidth / canvas.getWidth();
        fundoClaro = luminanciaRegiao(fotoImg, r.left * k, r.top * k, r.width * k, r.height * k) > 150;
      }
      const a = aplicarAcabamento(logo, tecnica, material, cor, fundoClaro);
      obj.setElement(a.imagem);
      obj.set({ opacity: a.opacidade, globalCompositeOperation: a.mescla });
    }
    posicionarLogo();
    canvas.requestRenderAll();
  }, [etapa, tecnica, material, cor, versao]);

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
    setProcessando(true);
    try {
      const png = await lerLogo(file);
      // Deixa o spinner aparecer antes do processamento (roda na thread principal).
      await new Promise((r) => setTimeout(r, 30));
      const bm = bitmapDeImagem(await carregarImagem(png, false));
      const novas = gerarOpcoesFundo(bm).map((o) => ({ ...o, url: bitmapParaDataUrl(o.bitmap) }));
      // Logo nova começa centralizada no tamanho padrão.
      const canvas = fabricRef.current;
      if (logoObjRef.current && canvas) {
        canvas.remove(logoObjRef.current);
        logoObjRef.current = null;
      }
      posicaoRef.current = POSICAO_PADRAO;
      setOpcoes(novas);
      setEscolha(novas[0].id);
      setEdicoes([]);
      setCor({ tipo: "original" });
    } catch {
      toast.error("Não foi possível ler essa imagem. Tente outro arquivo.");
    } finally {
      setProcessando(false);
    }
  };

  /** Conta-gotas: o clique na prévia apaga a área contínua daquela cor. */
  const apagarClique = (e: MouseEvent<HTMLImageElement>) => {
    if (!bitmapAtual) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * bitmapAtual.w;
    const y = ((e.clientY - r.top) / r.height) * bitmapAtual.h;
    const novo = apagarNoPonto(bitmapAtual, x, y);
    if (novo) setEdicoes((ed) => [...ed, novo]);
  };

  const escolherOpcao = (id: string) => {
    setEscolha(id);
    setEdicoes([]);
  };

  const girar = () => {
    const canvas = fabricRef.current;
    const obj = logoObjRef.current;
    if (!canvas || !obj) return;
    obj.rotate(((obj.angle || 0) + 90) % 360);
    obj.setCoords();
    posicaoRef.current = { ...posicaoRef.current, angulo: obj.angle || 0 };
    canvas.requestRenderAll();
  };

  const removerLogo = () => {
    const canvas = fabricRef.current;
    if (canvas && logoObjRef.current) canvas.remove(logoObjRef.current);
    logoObjRef.current = null;
    logoImgRef.current = null;
    posicaoRef.current = POSICAO_PADRAO;
    setOpcoes([]);
    setEscolha("");
    setEdicoes([]);
    setEtapa(1);
  };

  const baixar = () => {
    const canvas = fabricRef.current;
    const foto = fotoImgRef.current;
    if (!canvas || !foto) return;
    try {
      canvas.discardActiveObject();
      canvas.requestRenderAll();
      const mult = Math.min(3, Math.max(1, foto.naturalWidth / canvas.getWidth()));
      const url = canvas.toDataURL({ format: "png", multiplier: mult });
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
          <div ref={areaRef} className="relative flex-[3] md:flex-1 min-h-0 bg-slate-50 p-3 flex items-center justify-center">
            <div className="relative bg-white rounded-2xl border border-border overflow-hidden">
              <canvas ref={montarCanvas} />
              {selecionada && etapa === 1 && logoAtual && (
                <div className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-white/95 border border-border shadow-sm px-1.5 py-1">
                  <button type="button" onClick={girar} className="p-1.5 rounded-full hover:bg-secondary" title="Girar 90°"><RotateCw className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={removerLogo} className="p-1.5 rounded-full hover:bg-secondary" title="Remover logo"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              )}
            </div>
            {(carregandoFoto || processando) && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/60">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
              </div>
            )}
            {!logoAtual && !carregandoFoto && (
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
                      <div className="rounded-xl border border-border bg-[repeating-conic-gradient(#b8bfc9_0%_25%,#d5dae1_0%_50%)] bg-[length:14px_14px] h-40 flex items-center justify-center p-2">
                        <img
                          src={previaLogo}
                          alt="Sua logo"
                          onClick={apagarClique}
                          className="max-w-full max-h-full object-contain cursor-crosshair"
                          draggable={false}
                        />
                      </div>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground mt-2">
                        <Pipette className="w-3.5 h-3.5 shrink-0" /> Sobrou fundo? Clique nele na imagem acima para apagar.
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
              ? "Arraste a logo sobre a foto e puxe os cantos para ajustar o tamanho."
              : "Imagem ilustrativa. A personalização pode variar em relação à simulação. Consulte nosso time para confirmar a área de gravação e as condições."}
          </p>
          <div className="flex gap-2 justify-end">
            {etapa === 1 ? (
              <>
                <button type="button" onClick={() => onOpenChange(false)} className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-secondary">Cancelar</button>
                <button
                  type="button"
                  disabled={!logoAtual || processando}
                  onClick={() => setEtapa(2)}
                  className="rounded-xl bg-slate-900 text-white px-5 py-2.5 text-sm font-semibold flex items-center gap-2 disabled:opacity-40 hover:bg-slate-800"
                >
                  Escolher a gravação <ArrowRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setEtapa(1)} className="rounded-xl border border-border px-3 py-2.5 text-sm font-medium flex items-center gap-1.5 hover:bg-secondary">
                  <ArrowLeft className="w-4 h-4" /> Voltar
                </button>
                <button type="button" onClick={baixar} className="rounded-xl border border-border px-3 py-2.5 text-sm font-medium flex items-center gap-1.5 hover:bg-secondary">
                  <Download className="w-4 h-4" /> Baixar
                </button>
                {onAdicionarOrcamento && (
                  <button
                    type="button"
                    onClick={() => { onAdicionarOrcamento(); onOpenChange(false); }}
                    className="rounded-xl bg-green-cta text-white px-4 py-2.5 text-sm font-semibold flex items-center gap-2 hover:opacity-90"
                  >
                    <ShoppingCart className="w-4 h-4" /> Adicionar ao orçamento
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
  if (m === "madeira" || m === "papel") return "marrom queimado";
  if (m === "couro") return "marrom escuro, em baixo-relevo";
  if (m === "vidro") return "branco fosco, jateado";
  if (m === "metal") return "prateado do metal, ou escuro no inox sem pintura";
  return "tom do material";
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
