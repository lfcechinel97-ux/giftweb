import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MOCK_PRODUCTS = [
  {
    CodigoComposto: "9139A-AZU",
    CodigoAmigavel: "9139A",
    Nome: "Squeeze Alumínio 500ml",
    CorWebPrincipal: "Azul",
    ImageLink: "https://placehold.co/400",
    PrecoVenda: "15.00",
    QuantidadeDisponivel: "100",
  },
  {
    CodigoComposto: "9139A-VRM",
    CodigoAmigavel: "9139A",
    Nome: "Squeeze Alumínio 500ml",
    CorWebPrincipal: "Vermelho",
    ImageLink: "https://placehold.co/400",
    PrecoVenda: "15.00",
    QuantidadeDisponivel: "80",
  },
  {
    CodigoComposto: "9139A-PRE",
    CodigoAmigavel: "9139A",
    Nome: "Squeeze Alumínio 500ml",
    CorWebPrincipal: "Preto",
    ImageLink: "https://placehold.co/400",
    PrecoVenda: "15.00",
    QuantidadeDisponivel: "60",
  },
  {
    CodigoComposto: "00033-4GB-MAD",
    CodigoAmigavel: "00033-4GB",
    Nome: "Pen Drive Madeira 4GB",
    CorWebPrincipal: "Madeira",
    ImageLink: "https://placehold.co/400",
    PrecoVenda: "8.00",
    QuantidadeDisponivel: "200",
  },
  {
    CodigoComposto: "17011C-PRE",
    CodigoAmigavel: "17011C",
    Nome: "Garrafa Inox 750ml",
    CorWebPrincipal: "Preto",
    ImageLink: "https://placehold.co/400",
    PrecoVenda: "25.00",
    QuantidadeDisponivel: "50",
  },
];

function normalizeNomeBase(nome: string): string {
  return nome
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function getCodigoPrefixo(codigoAmigavel: string, nome: string): string {
  // Regra de agrupamento:
  // - CodigoAmigavel: Representa o produto pai (ex: 18645L)
  // - CodigoComposto: Representa o produto pai + variação de cor (ex: 18645L-BC2)
  // Essa regra ignorando o 'nome' foi priorizada pois funciona melhor 
  // para agrupar as cores dos principais produtos da base da API de forma precisa.
  return codigoAmigavel;
}

const COR_ABREV: Record<string, string> = {
  'AZU': 'AZUL', 'VRM': 'VERMELHO', 'VRD': 'VERDE', 'VD': 'VERDE',
  'AMR': 'AMARELO', 'PRE': 'PRETO', 'BRA': 'BRANCO', 'ROS': 'ROSA',
  'ROX': 'ROXO', 'LAR': 'LARANJA', 'CIN': 'CINZA', 'MAR': 'MARROM',
  'DOU': 'DOURADO', 'PRA': 'PRATA', 'VIN': 'VINHO', 'GRA': 'GRAFITE',
  'BEG': 'BEGE', 'PNK': 'ROSA', 'CHU': 'CHUMBO', 'MAD': 'MADEIRA',
  'INX': 'INOX', 'TRA': 'TRANSPARENTE', 'KRA': 'KRAFT', 'BAM': 'BAMBU',
  'BRO': 'BRONZE', 'RSE': 'ROSA', 'COB': 'COBRE',
};

function extrairCor(p: any): string | null {
  const corWeb = (p.CorWebPrincipal ?? p.corWebPrincipal ?? "").trim().toUpperCase();
  if (corWeb) return corWeb;
  const codigo = p.CodigoComposto ?? p.codigoComposto ?? "";
  const match = codigo.match(/-([A-Z]{2,4})(?:\/|$)/i);
  if (match) {
    const abrev = match[1].toUpperCase();
    if (COR_ABREV[abrev]) return COR_ABREV[abrev];
  }
  return null;
}

// Expanded categories matching spotlight_categories slugs
function getCategoria(nome: string): string {
  const n = nome.toUpperCase();

  // ── 01 · Tábuas / petisqueiras / kit queijo ─────────────────────────────
  if (n.includes('TABUA') || n.includes('TÁBUA') || n.includes('PETISQUEIRA') || n.includes('KIT QUEIJO')) return 'tabuas-petisqueiras';

  // ── 02 · Kits específicos (antes do KIT genérico) ───────────────────────
  if (n.includes('KIT CHURRASCO') || n.includes('KIT CARNE')) return 'kit-churrasco';
  if (n.includes('KIT VINHO') || n.includes('KIT SOMMELIER')) return 'kit-vinho';
  if (n.includes('KIT VIAGEM') || n.includes('KIT DE VIAGEM')) return 'kit-viagem';
  if (n.includes('KIT MANICURE') || n.includes('KIT UNHA')) return 'kit-manicure';
  if (n.includes('KIT EXECUTIVO') || n.includes('KIT ESCRITORIO') || n.includes('KIT ESCRITÓRIO') || n.includes('KIT OFFICE')) return 'kit-executivo';

  // ── 03 · Papelaria ──────────────────────────────────────────────────────
  if (n.includes('AGENDA')) return 'agendas';
  if (n.includes('CADERNETA')) return 'cadernetas';
  if (n.includes('CADERNO')) return 'cadernos';
  if (n.includes('BLOCO')) return 'blocos';
  if (n.includes('CANETA') || n.includes('LAPISEIRA') || n.includes('MARCA TEXTO') || n.includes('MARCA-TEXTO')) return 'canetas';

  // ── 04 · Bolsas térmicas (ANTES de garrafas — corrige bug TÉRMICA) ──────
  if (n.includes('BOLSA TERMICA') || n.includes('BOLSA TÉRMICA')
      || n.includes('LANCHEIRA') || n.includes('COOLER')
      || n.includes('BAG TERMICA') || n.includes('BAG TÉRMICA')
      || n.includes('BOLSA ISOTERMICA') || n.includes('BOLSA ISOTÉRMICA')) return 'bolsas';

  // ── 05 · Garrafas/Squeezes ──────────────────────────────────────────────
  const isTermica = n.includes('TERMICA') || n.includes('TÉRMICA') || n.includes('TERMICO') || n.includes('TÉRMICO');
  if ((n.includes('GARRAFA') || n.includes('SQUEEZE') || n.includes('CHALEIRA')) && isTermica) return 'garrafas-termicas';
  if (n.includes('GARRAFA') || n.includes('SQUEEZE')) return 'garrafas-inox-aluminio';

  // ── 06 · Canecas e Copos (separados) ────────────────────────────────────
  if (n.includes('CANECA') || n.includes('MUG')) return 'canecas';
  if (n.includes('COPO') || n.includes('TACA') || n.includes('TAÇA') || n.includes('TUMBLER')) return 'copos';

  // ── 07 · Resto ──────────────────────────────────────────────────────────
  if (n.includes('MOCHILA') || n.includes('SACOCHILA')) return 'mochilas-e-sacochilas';
  if (n.includes('NECESSAIRE')) return 'necessaires';
  if (n.includes('SACOLA')) return 'sacolas';
  if (n.includes('MALA') && !n.includes('MALABAR')) return 'malas';
  if (n.includes('PASTA')) return 'pastas';
  if (n.includes('ESTOJO')) return 'estojos';
  if (n.includes('BOLSA')) return 'bolsas';

  if (n.includes('PEN DRIVE') || n.includes('PENDRIVE')) return 'pen-drives';
  if (n.includes('POWER BANK') || n.includes('POWERBANK') || n.includes('CARREGADOR PORTATIL') || n.includes('CARREGADOR PORTÁTIL')) return 'power-banks';
  if (n.includes('FONE') || n.includes('HEADPHONE') || n.includes('EARPHONE') || n.includes('HEADSET')) return 'fones';
  if (n.includes('MOUSE PAD') || n.includes('MOUSEPAD')) return 'mouse-pads';
  if (n.includes('SUPORTE') && (n.includes('CELULAR') || n.includes('NOTEBOOK') || n.includes('TABLET'))) return 'suportes';

  if (n.includes('CHAVEIRO')) return 'chaveiros';
  if (n.includes('GUARDA-CHUVA') || n.includes('GUARDA CHUVA') || n.includes('SOMBRINHA')) return 'guarda-chuvas';
  if (n.includes('ESPELHO')) return 'espelhos';
  if (n.includes('PORTA-RETRATO') || n.includes('PORTA RETRATO')) return 'porta-retratos';
  if (n.includes('PORTA-JOIA') || n.includes('PORTA JOIA')) return 'porta-joias';
  if (n.includes('PORTA-OBJETO') || n.includes('PORTA OBJETO') || n.includes('ORGANIZADOR')) return 'porta-objetos';
  if (n.includes('CAIXA DE SOM') || n.includes('CAIXA SOM') || n.includes('SPEAKER')) return 'caixas-de-som';
  if (n.includes('CAIXA ORGANIZADORA')) return 'caixas-organizadoras';
  if (n.includes('MARMITA') || n.includes('LUNCH')) return 'marmitas';
  if (n.includes('TOALHA')) return 'toalhas';
  if (n.includes('KIT')) return 'kits';

  return 'outros';
}

// Map getCategoria values to spotlight_categories slugs
const CATEGORIA_TO_SLUG: Record<string, string> = {
  'agendas': 'agendas',
  'blocos': 'blocos',
  'bolsas': 'bolsas',
  'cadernetas': 'cadernetas',
  'cadernos': 'cadernos',
  'caixas-de-som': 'caixas-de-som',
  'caixas-organizadoras': 'caixas-organizadoras',
  'canecas': 'canecas',
  'canetas': 'canetas',
  'chaveiros': 'chaveiros',
  'copos': 'copos',
  'espelhos': 'espelhos',
  'estojos': 'estojos',
  'fones': 'fones',
  'garrafas-termicas': 'garrafas-termicas',
  'garrafas-inox-aluminio': 'garrafas-inox-aluminio',
  'guarda-chuvas': 'guarda-chuvas',
  'kits': 'kits',
  'kit-churrasco': 'kit-churrasco',
  'kit-vinho': 'kit-vinho',
  'kit-viagem': 'kit-viagem',
  'kit-manicure': 'kit-manicure',
  'kit-executivo': 'kit-executivo',
  'malas': 'malas',
  'marmitas': 'marmitas',
  'mochilas-e-sacochilas': 'mochilas-e-sacochilas',
  'mouse-pads': 'mouse-pads',
  'necessaires': 'necessaires',
  'pastas': 'pastas',
  'pen-drives': 'pen-drives',
  'porta-joias': 'porta-joias',
  'porta-objetos': 'porta-objetos',
  'porta-retratos': 'porta-retratos',
  'power-banks': 'power-banks',
  'sacolas': 'sacolas',
  'suportes': 'suportes',
  'tabuas-petisqueiras': 'tabuas-petisqueiras',
  'toalhas': 'toalhas',
};

function getSlug(nome: string, codigo: string): string {
  const base = nome
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const codigoSanitizado = codigo.toLowerCase().replace(/\//g, "-");
  return base + "-" + codigoSanitizado;
}

function getBusca(p: any): string {
  return [p.Nome ?? "", p.Descricao ?? "", p.CorWebPrincipal ?? "", p.CodigoAmigavel ?? ""].join(" ").toLowerCase();
}

function getImageUrls(p: any): string[] {
  return [p.ImageLink, p.ImageLink2, p.ImageLink3, p.ImageLink4, p.imageLink, p.imageLink2, p.imageLink3, p.imageLink4]
    .filter((url: any) => url && typeof url === "string" && url.trim() !== "")
    .filter((url: string, index: number, self: string[]) => self.indexOf(url) === index)
    .slice(0, 4);
}

/* 500 estourava o statement_timeout do banco no upsert de cada lote
   (catálogo grande o bastante para isso). Só diminuir o lote (100) trocou
   um problema por outro: com o catálogo inteiro, virou upsert sequencial
   demais e o conjunto passou do tempo que a Supabase deixa uma edge
   function ficar rodando (limite de 150s por chamada -- é da plataforma,
   não dá para aumentar por configuração do banco). A saída real é rodar
   vários lotes AO MESMO TEMPO (ver runWithConcurrency), não um por vez. */
const CHUNK_SIZE = 25;
/* A API da XBZ demora: ~1 min no navegador e, a partir da Supabase, mais de
   2 min sem resposta (09/12). Por isso o download é uma etapa própria
   (chamada separada, com o próprio limite de tempo da plataforma) que só
   baixa a lista e guarda no Storage; a gravação roda numa segunda chamada. */
const XBZ_TIMEOUT_MS = 300_000;
const BUCKET_SYNC = "sync-xbz";
const ARQUIVO_SYNC = "produtos.json";
const UPSERT_CONCORRENCIA = 6;

/** Roda `worker` sobre `items`, no máximo `limite` de cada vez em paralelo
 *  (não é Promise.all direto -- isso abriria uma conexão por item de uma
 *  vez só). Para no primeiro erro (rejeita como Promise.all faria). */
async function runWithConcurrency<T>(items: T[], limite: number, worker: (item: T) => Promise<void>): Promise<void> {
  let indice = 0;
  let falhou: unknown = null;
  async function proximo(): Promise<void> {
    if (falhou) return;
    const i = indice++;
    if (i >= items.length) return;
    try {
      await worker(items[i]);
    } catch (e) {
      falhou = e;
      return;
    }
    return proximo();
  }
  await Promise.all(Array.from({ length: Math.min(limite, items.length) }, () => proximo()));
  if (falhou) throw falhou;
}

/** Roda DEPOIS da resposta (ver EdgeRuntime.waitUntil na chamada). Vincula
 *  variantes ao produto pai e recalcula as categorias em destaque -- nada
 *  aqui é estoque/preço, então um erro não derruba a sincronização nem
 *  precisa segurar quem está esperando a resposta. */
/** Cliente mínimo para o pós-processamento: as tabelas de destaque não
 *  estão nos Database types gerados, então tipar com SupabaseClient inteiro
 *  faz o deno check inferir `never`. Métodos declarados como method-style
 *  mantêm a bivariância e aceitam o cliente real. */
// deno-lint-ignore no-explicit-any
interface SyncClient {
  // deno-lint-ignore no-explicit-any
  from(table: string): any;
  rpc(fn: string): PromiseLike<{ error: unknown }>;
}

async function executarPosProcessamento(supabaseClient: SyncClient): Promise<void> {
  try {
    console.log("[SYNC-BG] Stage 4: Setting produto_pai via SQL join...");
    const { error: rpcError } = await supabaseClient.rpc("set_variantes_por_prefixo");
    if (rpcError) console.error("[SYNC-BG] Stage 4 RPC error:", JSON.stringify(rpcError));
    else console.log("[SYNC-BG] Stage 4 OK");
  } catch (e) {
    console.error("[SYNC-BG] Stage 4 fatal (non-blocking):", (e as Error).message);
  }

  try {
    console.log("[SYNC-BG] Stage 5: Populating product_spotlight_categories...");
    const { data: spotlightCats } = await supabaseClient
      .from("spotlight_categories")
      .select("id, slug")
      .eq("category_type", "base")
      .eq("active", true);

    if (spotlightCats && spotlightCats.length > 0) {
      const slugToId = new Map<string, string>();
      for (const sc of spotlightCats) slugToId.set(sc.slug, sc.id);

      const allProducts: { id: string; categoria: string }[] = [];
      let offset = 0;
      const batchSize = 1000;
      while (true) {
        const { data: batch } = await supabaseClient
          .from("products_cache")
          .select("id, categoria")
          .eq("ativo", true)
          .range(offset, offset + batchSize - 1);
        if (!batch || batch.length === 0) break;
        allProducts.push(...batch);
        if (batch.length < batchSize) break;
        offset += batchSize;
      }
      console.log("[SYNC-BG] Stage 5: Found", allProducts.length, "active products to map");

      const mappings: { product_id: string; category_id: string; position: number }[] = [];
      for (const prod of allProducts) {
        const cat = prod.categoria || "outros";
        const spotlightSlug = CATEGORIA_TO_SLUG[cat] || cat;
        const catId = slugToId.get(spotlightSlug);
        if (catId) mappings.push({ product_id: prod.id, category_id: catId, position: 0 });
      }
      console.log("[SYNC-BG] Stage 5: Mapped", mappings.length, "product-category pairs");

      await runWithConcurrency(
        Array.from({ length: Math.ceil(mappings.length / CHUNK_SIZE) }, (_, i) => mappings.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE)),
        UPSERT_CONCORRENCIA,
        async (chunk) => {
          const { error: mapError } = await supabaseClient
            .from("product_spotlight_categories")
            .upsert(chunk, { onConflict: "product_id,category_id", ignoreDuplicates: true });
          if (mapError) throw new Error(JSON.stringify(mapError));
        },
      ).catch((e) => console.error("[SYNC-BG] Stage 5 upsert error:", (e as Error).message));
      console.log("[SYNC-BG] Stage 5 OK");
    }
  } catch (stage5Err) {
    console.error("[SYNC-BG] Stage 5 error (non-fatal):", (stage5Err as Error).message);
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  // Require an authenticated admin caller (admin_users row) -- OR the
  // agendamento noturno (pg_cron), que se autentica com um segredo próprio
  // (CRON_SYNC_SECRET), nunca com uma conta de usuário.
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace("Bearer ", "").trim();
  const cronSecret = Deno.env.get("CRON_SYNC_SECRET");
  const isCron = !!cronSecret && token === cronSecret;

  if (!isCron) {
    if (!token) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const authClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: `Bearer ${token}` } } },
    );
    const { data: userData, error: userErr } = await authClient.auth.getUser(token);
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: adminRow } = await supabaseClient
      .from("admin_users")
      .select("id")
      .eq("id", userData.user.id)
      .maybeSingle();
    if (!adminRow) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  }

  let useMock = false;
  let etapa: "baixar" | "processar" = "baixar";
  try {
    const body = await req.json();
    if (body && body.mock === true) useMock = true;
    if (body && body.etapa === "processar") etapa = "processar";
  } catch (_) {}
  // Só o próprio sistema (segredo do agendamento) dispara a etapa de gravação.
  if (etapa === "processar" && !isCron) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  /* Etapa 1: baixa a lista da XBZ e guarda no Storage. */
  const baixarXbz = async (): Promise<number> => {
    console.log("[SYNC] Stage 1: Fetching from XBZ API...");
    const apiUrl = Deno.env.get("XBZ_API_URL");
    if (!apiUrl) throw new Error("XBZ_API_URL nao configurada");
    const inicio = Date.now();
    const segundos = () => Math.round((Date.now() - inicio) / 1000);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), XBZ_TIMEOUT_MS);
    let texto: string;
    try {
      const apiResponse = await fetch(apiUrl, {
        method: "GET",
        // Cabeçalhos de navegador comum: no navegador a API responde.
        headers: {
          "Accept": "application/json, text/plain, */*",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        },
        signal: controller.signal,
      });
      console.log(`[SYNC] XBZ respondeu status ${apiResponse.status} em ${segundos()}s`);
      texto = await apiResponse.text();
      if (!apiResponse.ok) {
        throw new Error("API retornou status " + apiResponse.status + ": " + texto.slice(0, 200));
      }
    } catch (fetchErr) {
      const msg = (fetchErr as Error).message;
      if (msg.startsWith("API retornou status")) throw fetchErr;
      throw new Error(`Falha ao chamar API XBZ (após ${segundos()}s): ${msg}`);
    } finally {
      clearTimeout(timeout);
    }
    console.log(`[SYNC] XBZ: ${texto.length} bytes em ${segundos()}s`);
    const data = JSON.parse(texto);
    const lista = Array.isArray(data) ? data : (data.produtos ?? data.data ?? []);
    if (!lista.length) throw new Error("API retornou lista vazia");
    const { error: upErr } = await supabaseClient.storage
      .from(BUCKET_SYNC)
      .upload(ARQUIVO_SYNC, new Blob([JSON.stringify(lista)], { type: "application/json" }), { upsert: true });
    if (upErr) throw new Error("Falha ao guardar a lista da XBZ no Storage: " + upErr.message);
    console.log("[SYNC] Stage 1 OK - produtos:", lista.length, "em", segundos(), "s");
    return lista.length;
  };

  const lerListaGuardada = async (): Promise<any[]> => {
    const { data, error } = await supabaseClient.storage.from(BUCKET_SYNC).download(ARQUIVO_SYNC);
    if (error || !data) throw new Error("Lista da XBZ não encontrada no Storage: " + (error?.message ?? ""));
    const lista = JSON.parse(await data.text());
    if (!Array.isArray(lista) || !lista.length) throw new Error("Lista da XBZ guardada está vazia");
    return lista;
  };

  // Dispara a etapa 2 numa chamada nova (com o próprio limite de tempo).
  const dispararProcessamento = async () => {
    const resp = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/sync-products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${cronSecret}` },
      body: JSON.stringify({ etapa: "processar" }),
    });
    if (!resp.ok) throw new Error("Falha ao iniciar a gravação: status " + resp.status);
  };

  /* A sincronização inteira roda em segundo plano (EdgeRuntime.waitUntil):
     a API da XBZ chega a levar mais de 40s só para começar a responder e,
     somada aos ~160s de gravação, passava do tempo que a Supabase espera a
     resposta de uma chamada. Desde 30/11 todas as rodadas falhavam com
     "The signal has been aborted" e o estoque ficou parado. O resultado
     (sucesso ou erro) fica em sync_log. */
  const rodar = async (): Promise<number> => {
    const produtos: any[] = useMock ? MOCK_PRODUCTS : await lerListaGuardada();
    console.log("[SYNC] Stage 1 OK - produtos:", produtos.length);
    if (!produtos.length) throw new Error("API retornou lista vazia");

    // Trava de segurança: se a XBZ devolver uma lista bem menor que o normal
    // (resposta cortada, instabilidade), não grava nada -- o site segue com o
    // estoque da rodada anterior e o erro fica no sync_log.
    if (!useMock) {
      const { count: ativos } = await supabaseClient
        .from("products_cache")
        .select("id", { count: "exact", head: true })
        .eq("ativo", true)
        .not("ultima_sync", "is", null);
      if (ativos && produtos.length < ativos * 0.5) {
        throw new Error(`Lista da XBZ incompleta (${produtos.length} itens; hoje há ${ativos} ativos). Nada foi gravado.`);
      }
    }

    console.log("[SYNC] Stage 2: Deduplicating and grouping...");
    const produtosMap = new Map<string, any>();
    for (const p of produtos) {
      const codigoComposto = p.CodigoComposto ?? p.codigoComposto ?? "";
      const codigoAmigavel = p.CodigoAmigavel ?? p.codigoAmigavel ?? "";
      const chave = codigoComposto || codigoAmigavel;
      if (!chave) continue;
      produtosMap.set(chave, p);
    }

    const groups = new Map<string, string[]>();
    const chaveParaGrupoPai = new Map<string, string>();
    for (const [chave, p] of produtosMap.entries()) {
      const codigoAmigavel = p.CodigoAmigavel ?? p.codigoAmigavel ?? chave;
      const nome = p.Nome ?? p.nome ?? chave;
      const groupKey = getCodigoPrefixo(codigoAmigavel, nome);
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey)!.push(chave);
      chaveParaGrupoPai.set(chave, groupKey);
    }

    const paiDeCodigo = new Map<string, string>();
    const isPai = new Set<string>();
    const isVariante = new Set<string>();

    for (const [groupKey, codigos] of groups) {
      codigos.sort();
      const codigoAmigavelPart = groupKey.split("|")[0];
      const paiCodigo =
        codigos.find((c) => c === codigoAmigavelPart) ??
        codigos.reduce((a, b) => (a.length <= b.length ? a : b));
      isPai.add(paiCodigo);
      for (const c of codigos) {
        if (c !== paiCodigo) {
          isVariante.add(c);
          paiDeCodigo.set(c, paiCodigo);
        }
      }
    }
    console.log("[SYNC] Stage 2 OK - grupos:", groups.size, "pais:", isPai.size, "variantes:", isVariante.size);

    console.log("[SYNC] Stage 3: Preparing records...");
    const agora = new Date().toISOString();
    const registros = Array.from(produtosMap.entries()).map(([chave, p]) => {
      const nome = p.Nome ?? p.nome ?? chave;
      const codigoAmigavel = p.CodigoAmigavel ?? p.codigoAmigavel ?? chave;
      const imageUrls = getImageUrls(p);
      const imageLink = imageUrls[0] ?? "";
      const hasImage = !!(imageLink && !imageLink.includes("placehold.co"));
      return {
        codigo_amigavel: chave,
        slug: getSlug(nome, chave),
        nome,
        descricao: p.Descricao ?? p.descricao ?? null,
        image_url: imageLink || null,
        image_urls: imageUrls.length > 0 ? imageUrls : null,
        has_image: hasImage,
        site_link: p.SiteLink ?? p.siteLink ?? null,
        cor: extrairCor(p),
        categoria: getCategoria(nome),
        marca: p.Marca ?? p.marca ?? "XBZ",
        preco_custo: parseFloat(p.PrecoVenda ?? p.precoVenda ?? "0") || 0,
        estoque: parseInt(p.QuantidadeDisponivel ?? p.quantidadeDisponivel ?? "0") || 0,
        peso: parseFloat(p.Peso ?? p.peso ?? "0") || null,
        altura: parseFloat(p.Altura ?? p.altura ?? "0") || null,
        largura: parseFloat(p.Largura ?? p.largura ?? "0") || null,
        profundidade: parseFloat(p.Profundidade ?? p.profundidade ?? "0") || null,
        ativo: true,
        busca: getBusca(p),
        ultima_sync: agora,
        /* is_variante e produto_pai NÃO vão no upsert: mandar produto_pai:null
           desligava todas as variantes do pai a cada sincronização e o pai
           ficava só com o próprio estoque (ex.: 01320 aparecia com estoque 0
           e "fora de estoque" no site) até o Stage 4 religar -- e o Stage 4
           roda em segundo plano e nem sempre termina. Linha nova entra como
           is_variante=false (default) e o Stage 4 a liga ao pai. */
        codigo_prefixo: getCodigoPrefixo(codigoAmigavel, nome),
      };
    });
    /* Grupos (pai + variantes) em sequência: com os lotes em paralelo, cada
       pai fica no máximo na fronteira de dois lotes vizinhos -- o gatilho que
       soma o estoque das variantes no pai não entra em impasse entre lotes. */
    registros.sort((a, b) =>
      (a.codigo_prefixo ?? "").localeCompare(b.codigo_prefixo ?? "") ||
      a.codigo_amigavel.localeCompare(b.codigo_amigavel));
    console.log("[SYNC] Stage 3 OK -", registros.length, "registros");

    console.log("[SYNC] Stage 3b: Removing old records...");
    const codigosNovos = new Set(registros.map((r) => r.codigo_amigavel));
    const antigosParaDeletar = Array.from(groups.keys()).filter((pai) => !codigosNovos.has(pai));
    if (antigosParaDeletar.length > 0) {
      await supabaseClient.from("products_cache").delete().in("codigo_amigavel", antigosParaDeletar);
      console.log("[SYNC] Stage 3b OK - deleted", antigosParaDeletar.length, "old records");
    }

    console.log("[SYNC] Stage 3c: Upserting (preserving manual overrides)...");
    /* Edições feitas à mão no painel (preço de custo, nome, descrição,
       categoria, fotos) não são sobrescritas: esses campos saem do payload.
       O produto continua ligado à XBZ pelo codigo_amigavel (estoque etc.). */
    const CAMPOS_MANUAIS: Record<string, string[]> = {
      nome: ["nome"],
      descricao: ["descricao"],
      categoria: ["categoria"],
      imagens: ["image_url", "image_urls", "has_image"],
    };
    const overrides = new Map<string, { preco: boolean; campos: string[]; nome: string | null }>();
    // deno-lint-ignore no-explicit-any
    const lerTodos = async (colunas: string, filtrar: (q: any) => any): Promise<any[]> => {
      const out: any[] = [];
      const bs = 1000;
      for (let off = 0; ; off += bs) {
        const { data: batch, error } = await filtrar(
          supabaseClient.from("products_cache").select(colunas),
        ).order("codigo_amigavel").range(off, off + bs - 1);
        if (error) throw error;
        if (!batch || batch.length === 0) break;
        out.push(...batch);
        if (batch.length < bs) break;
      }
      return out;
    };
    for (const r of await lerTodos("codigo_amigavel", (q) => q.eq("preco_custo_manual", true))) {
      overrides.set(r.codigo_amigavel, { preco: true, campos: [], nome: null });
    }
    try {
      const comCampos = await lerTodos("codigo_amigavel, campos_manuais, nome", (q) => q.not("campos_manuais", "eq", "{}"));
      for (const r of comCampos) {
        const atual = overrides.get(r.codigo_amigavel) ?? { preco: false, campos: [], nome: null };
        atual.campos = Array.isArray(r.campos_manuais) ? r.campos_manuais : [];
        atual.nome = r.nome ?? null;
        overrides.set(r.codigo_amigavel, atual);
      }
    } catch (e) {
      // Coluna campos_manuais ainda não criada: segue só com o preço manual.
      console.error("[SYNC] campos_manuais indisponível:", (e as { message?: string }).message);
    }

    /* Linhas com campos retirados vão em lotes próprios, agrupadas pelo
       mesmo conjunto de colunas: num upsert em lote o supabase-js manda a
       união das colunas e a coluna que falta num objeto seria gravada NULL. */
    const normais: any[] = [];
    const especiais = new Map<string, any[]>();
    for (const r of registros) {
      const ov = overrides.get(r.codigo_amigavel);
      if (!ov) { normais.push(r); continue; }
      const linha: Record<string, unknown> = { ...r };
      if (ov.preco) delete linha.preco_custo;
      for (const campo of ov.campos) for (const col of CAMPOS_MANUAIS[campo] ?? []) delete linha[col];
      // `nome` é NOT NULL e o Postgres confere isso na linha do INSERT antes do
      // ON CONFLICT: sem a coluna o upsert inteiro falha (23502). Manda o nome
      // editado que já está gravado -- o valor não muda.
      if (ov.campos.includes("nome")) linha.nome = ov.nome ?? r.nome;
      // Nome editado continua achável pela busca do site.
      if (ov.campos.includes("nome") && ov.nome) linha.busca = `${r.busca} ${ov.nome.toLowerCase()}`;
      const assinatura = Object.keys(linha).sort().join(",");
      if (!especiais.has(assinatura)) especiais.set(assinatura, []);
      especiais.get(assinatura)!.push(linha);
    }

    const fatiar = (linhas: any[]) =>
      Array.from({ length: Math.ceil(linhas.length / CHUNK_SIZE) }, (_, i) => linhas.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
    const upsertLote = async (chunk: any[]) => {
      const { error } = await supabaseClient.from("products_cache").upsert(chunk, { onConflict: "codigo_amigavel" });
      if (error) throw new Error("Upsert falhou: " + JSON.stringify(error));
    };
    await runWithConcurrency(fatiar(normais), UPSERT_CONCORRENCIA, upsertLote);
    // Poucas linhas: um lote por vez (sem disputa de trava com outros lotes).
    for (const linhas of especiais.values()) {
      for (const chunk of fatiar(linhas)) await upsertLote(chunk);
    }
    console.log("[SYNC] Stage 3c OK - manual overrides preserved:", overrides.size);

    // Mark products not seen in this sync as inactive (estoque real depende
    // disso -- fica na parte que espera terminar antes de responder).
    const limiteInativos = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    await supabaseClient.from("products_cache").update({ ativo: false }).lt("ultima_sync", limiteInativos).eq("ativo", true);

    await supabaseClient
      .from("sync_log")
      .insert({ total_products: registros.length, status: useMock ? "success-mock" : "success" });
    console.log("[SYNC] DONE (estoque/preço) - total:", registros.length);

    // Já estamos em segundo plano: vínculo pai/variante e categorias em seguida.
    await executarPosProcessamento(supabaseClient);
    return registros.length;
  };

  const registrarErro = async (err: unknown) => {
    console.error("[SYNC] FATAL:", err);
    try {
      await supabaseClient
        .from("sync_log")
        .insert({ total_products: 0, status: "error", erro: (err as Error).message });
    } catch (_) {}
  };

  if (!useMock) {
    const job = (etapa === "processar"
      ? rodar().then(() => undefined)
      : baixarXbz().then(async () => {
          if (cronSecret) await dispararProcessamento();
          else await rodar(); // sem segredo configurado: grava nesta mesma chamada
        })
    ).catch(registrarErro);
    // deno-lint-ignore no-explicit-any
    const runtime = (globalThis as any).EdgeRuntime;
    if (runtime && typeof runtime.waitUntil === "function") runtime.waitUntil(job);
    return new Response(JSON.stringify({
      success: true,
      background: true,
      message: "Sincronização iniciada. Leva alguns minutos; o resultado aparece no histórico (sync_log).",
    }), { status: 202, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  try {
    const total = await rodar();
    return new Response(JSON.stringify({ success: true, total, mock: useMock }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    await registrarErro(err);
    return new Response(JSON.stringify({ success: false, error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
