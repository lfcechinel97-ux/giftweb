import { useSyncExternalStore } from "react";

/**
 * Dificulta o print da amostra virtual (o caminho é concluir e mandar pro
 * orçamento). Navegador NÃO consegue bloquear print de verdade -- no celular
 * nenhum evento chega à página. O que dá pra fazer, e é feito aqui:
 *
 * - janela perde o foco / aba fica oculta (ferramenta de recorte, troca de
 *   app, multitarefa do celular) -> esconde a amostra até voltar;
 * - Win+Shift (Win+Shift+S) e Cmd+Shift (Cmd+Shift+3/4/5): a tecla Win/Cmd
 *   com Shift chega antes da letra -> esconde por alguns segundos;
 * - tecla PrintScreen -> esconde e tenta limpar a área de transferência.
 *
 * Os componentes que mostram a amostra leem `usePrintBloqueado()` e borram
 * a imagem enquanto ele for true.
 */

let bloqueado = false;
let timer = 0;
const ouvintes = new Set<() => void>();
let instalado = false;

function definir(v: boolean) {
  if (bloqueado === v) return;
  bloqueado = v;
  ouvintes.forEach((f) => f());
}

function esconderPor(ms: number) {
  definir(true);
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    if (document.hasFocus() && document.visibilityState === "visible") definir(false);
  }, ms);
}

function instalar() {
  if (instalado || typeof window === "undefined") return;
  instalado = true;
  window.addEventListener("blur", () => { window.clearTimeout(timer); definir(true); });
  window.addEventListener("focus", () => esconderPor(300));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { window.clearTimeout(timer); definir(true); }
    else esconderPor(300);
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "PrintScreen" || (e.metaKey && e.shiftKey) || (e.key === "Meta" && e.shiftKey) || (e.key === "Shift" && e.metaKey)) {
      esconderPor(4000);
    }
  }, true);
  window.addEventListener("keyup", (e) => {
    if (e.key === "PrintScreen") {
      esconderPor(2000);
      navigator.clipboard?.writeText?.("").catch(() => undefined);
    }
  }, true);
}

function assinar(f: () => void) {
  instalar();
  ouvintes.add(f);
  return () => { ouvintes.delete(f); };
}

export function usePrintBloqueado(): boolean {
  return useSyncExternalStore(assinar, () => bloqueado, () => false);
}

/** Props para o contêiner da amostra: sem menu de "salvar imagem", sem arrastar, sem seleção. */
export const protecaoContainer = {
  onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  onDragStart: (e: { preventDefault: () => void }) => e.preventDefault(),
  style: { WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" } as React.CSSProperties,
};
