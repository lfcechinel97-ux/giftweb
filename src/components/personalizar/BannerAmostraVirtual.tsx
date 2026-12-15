/**
 * Banner "Veja sua logo no produto" da página do produto (abre a amostra
 * virtual). Retângulo baixo, com a foto dos produtos saindo por cima. Em HTML/CSS em vez de imagem para o texto não perder nitidez;
 * só os produtos são imagem (fundo transparente), no terço direito.
 * Tudo escala com a largura do banner (unidades cqw, ver .amv-* no index.css),
 * então ele mantém a mesma proporção no celular e no computador.
 */
const BannerAmostraVirtual = () => (
  <span className="amv">
    <span className="amv-banner">
      <span className="amv-fundo" aria-hidden="true" />
      <span className="amv-copy">
        <span className="amv-linha">
          <svg className="amv-icone" viewBox="0 0 80 80" fill="none" aria-hidden="true">
            <rect x="7" y="8" width="62" height="49" rx="9" stroke="currentColor" strokeWidth="4" />
            <path d="M15 46 30 31l10 10 11-13 10 10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="58" cy="58" r="16" fill="currentColor" />
            <path d="M58 66V49m0 0-7 7m7-7 7 7" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="amv-divisor" aria-hidden="true" />
          <span className="amv-titulo">Veja sua Logo no produto</span>
        </span>
        <span className="amv-sub">Envie sua logo e veja como ficará seu brinde personalizado.</span>
        <span className="amv-gratis">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m12 2 2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2Z" fill="currentColor" />
            <path d="m19 2 .8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8L19 2Z" fill="currentColor" />
          </svg>
          Experimente grátis
        </span>
      </span>
      <span className="amv-produtos" aria-hidden="true">
        <img src="/banners/brindes-personalizados.webp" alt="" width={820} height={757} draggable={false} />
      </span>
    </span>
  </span>
);

export default BannerAmostraVirtual;
