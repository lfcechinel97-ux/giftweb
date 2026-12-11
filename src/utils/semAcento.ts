/** Minúsculas e sem acento: "Copo Térmico" -> "copo termico". Usado nos
 *  filtros de texto para "termico" achar "térmico" (e vice-versa). */
export function semAcento(texto: string | null | undefined): string {
  return (texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
