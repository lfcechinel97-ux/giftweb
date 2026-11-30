/** Copia uma imagem (por URL) para a área de transferência, pronta para
 *  colar (Ctrl+V) no WhatsApp. O clipboard dos navegadores só aceita PNG,
 *  então qualquer outro formato (JPG, WEBP...) é convertido num canvas.
 *  O ClipboardItem recebe a Promise direto: o Safari exige que a escrita
 *  comece dentro do clique, antes de a imagem terminar de baixar. */
async function paraPng(url: string): Promise<Blob> {
  const resp = await fetch(url, { mode: "cors", cache: "force-cache" });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const blob = await resp.blob();
  if (blob.type === "image/png") return blob;

  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas indisponível");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close?.();
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error("falha ao gerar PNG"))), "image/png"),
  );
}

export async function copiarImagemParaClipboard(url: string): Promise<void> {
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
    throw new Error("Navegador não permite copiar imagens");
  }
  await navigator.clipboard.write([new ClipboardItem({ "image/png": paraPng(url) })]);
}
