import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Apaga do bucket amostras-virtuais as imagens com mais de 72 horas
// (amostras com a logo do cliente e resumos de pedido do WhatsApp). O link
// curto do site (/amostra/<id>) já avisa "expirado" depois de 72h; aqui o
// arquivo some de verdade.
//
// Só roda chamada pelo agendamento (pg_cron), com o CRON_SYNC_SECRET.

const BUCKET = "amostras-virtuais";
const VALIDADE_MS = 72 * 60 * 60 * 1000;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

serve(async (req) => {
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "").trim();
  const segredo = Deno.env.get("CRON_SYNC_SECRET");
  if (!segredo || token !== segredo) return json(401, { error: "Unauthorized" });

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const limite = Date.now() - VALIDADE_MS;
  const velhos: string[] = [];

  // Pastas: amostra/, pedido/ e as subpastas AAAA-MM/ dos arquivos antigos.
  const fila = ["amostra", "pedido"];
  while (fila.length) {
    const pasta = fila.shift()!;
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase.storage.from(BUCKET).list(pasta, { limit: 1000, offset, sortBy: { column: "name", order: "asc" } });
      if (error) return json(500, { error: error.message, pasta });
      for (const f of data ?? []) {
        if (!f.id) { fila.push(`${pasta}/${f.name}`); continue; } // subpasta
        const criado = Date.parse(f.created_at ?? "");
        if (Number.isFinite(criado) && criado < limite) velhos.push(`${pasta}/${f.name}`);
      }
      if (!data || data.length < 1000) break;
    }
  }

  let apagados = 0;
  for (let i = 0; i < velhos.length; i += 500) {
    const lote = velhos.slice(i, i + 500);
    const { error } = await supabase.storage.from(BUCKET).remove(lote);
    if (error) return json(500, { error: error.message, apagados });
    apagados += lote.length;
  }
  return json(200, { apagados });
});
