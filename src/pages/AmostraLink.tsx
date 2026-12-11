import { useState } from "react";
import { useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { lerIdAmostra, VALIDADE_AMOSTRA_MS } from "@/components/personalizar/amostraVirtual";
import { protecaoContainer, usePrintBloqueado } from "@/components/personalizar/protecaoPrint";

/**
 * Link curto da amostra virtual / resumo do pedido
 * (www.giftwebbrindes.com.br/amostra/<id>), o que vai na mensagem do WhatsApp.
 * Vale 72h: depois disso a página avisa que expirou e o arquivo é apagado
 * pela função limpar-amostras.
 *
 * Mesma proteção contra print da amostra no simulador (protecaoPrint.ts):
 * sem menu de salvar/arrastar e a imagem borra quando a janela perde o foco
 * ou quando aparecem as teclas de captura. É só dissuasão -- no celular o
 * navegador não recebe aviso de print -- por isso a marca d'água por cima.
 */
const AmostraLink = () => {
  const { id = "" } = useParams<{ id: string }>();
  const info = lerIdAmostra(id);
  const [falhou, setFalhou] = useState(false);
  const printBloqueado = usePrintBloqueado();
  const indisponivel = !info || info.expirado || falhou;
  const expiraEm = info ? new Date(info.criadoEm + VALIDADE_AMOSTRA_MS) : null;
  // Ids que começam com "p" são o resumo do pedido (pasta pedido/).
  const ehPedido = id.startsWith("p");

  return (
    <div className="min-h-screen bg-[#0B0F1A] flex flex-col items-center px-4 py-6">
      <Helmet>
        <title>{ehPedido ? "Resumo do pedido" : "Amostra virtual"} | Gift Web Brindes</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <a href="/" className="flex items-baseline gap-1 mb-5">
        <span className="font-extrabold font-serif text-2xl text-white">Gift Web</span>
        <span className="text-[11px] font-medium text-green-cta tracking-[0.3em]">BRINDES</span>
      </a>
      {indisponivel ? (
        <div className="max-w-sm text-center text-white/80 mt-10">
          <p className="text-lg text-white">Este link expirou</p>
          <p className="text-sm mt-2">As imagens do pedido e das amostras virtuais ficam disponíveis por 72 horas. Fale com nosso time pelo WhatsApp para receber uma nova.</p>
          <a href="/" className="inline-block mt-6 rounded-xl bg-green-cta px-5 py-2.5 text-sm font-semibold text-white">Ir para o site</a>
        </div>
      ) : (
        <>
          <div className="relative w-full max-w-3xl rounded-2xl bg-white shadow-2xl overflow-hidden" {...protecaoContainer}>
            <img
              src={info.url}
              alt={ehPedido ? "Resumo do pedido de orçamento" : "Amostra virtual com a logo do cliente"}
              draggable={false}
              onError={() => setFalhou(true)}
              className={`w-full object-contain pointer-events-none transition-[filter] duration-100 ${printBloqueado ? "blur-xl" : ""}`}
            />
            {/* Marca d'água: no celular é a única proteção que vale num print. */}
            <div
              aria-hidden
              className="absolute inset-0 pointer-events-none overflow-hidden select-none"
              style={{
                backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(
                  "<svg xmlns='http://www.w3.org/2000/svg' width='260' height='160'><text x='130' y='85' text-anchor='middle' transform='rotate(-25 130 80)' font-family='Manrope,Arial,sans-serif' font-size='16' fill='rgba(11,31,68,0.13)'>giftwebbrindes.com.br</text></svg>",
                )}")`,
              }}
            />
            {printBloqueado && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="rounded-full bg-black/70 px-4 py-2 text-sm text-white">Volte para esta janela para ver a imagem</span>
              </div>
            )}
          </div>
          {expiraEm && (
            <p className="text-xs text-white/50 mt-3">
              Link disponível até {expiraEm.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
            </p>
          )}
        </>
      )}
    </div>
  );
};

export default AmostraLink;
