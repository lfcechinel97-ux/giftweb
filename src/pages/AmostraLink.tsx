import { useState } from "react";
import { useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { lerIdAmostra, VALIDADE_AMOSTRA_MS } from "@/components/personalizar/amostraVirtual";

/**
 * Link curto da amostra virtual / resumo do pedido
 * (www.giftwebbrindes.com.br/amostra/<id>), o que vai na mensagem do WhatsApp.
 * Vale 72h: depois disso a página avisa que expirou e o arquivo é apagado
 * pela função limpar-amostras.
 */
const AmostraLink = () => {
  const { id = "" } = useParams<{ id: string }>();
  const info = lerIdAmostra(id);
  const [falhou, setFalhou] = useState(false);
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
          <img
            src={info.url}
            alt={ehPedido ? "Resumo do pedido de orçamento" : "Amostra virtual com a logo do cliente"}
            onError={() => setFalhou(true)}
            className="w-full max-w-3xl rounded-2xl bg-white object-contain shadow-2xl"
          />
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
