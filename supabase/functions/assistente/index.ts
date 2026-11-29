import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/* Assistente do sistema (chat no canto da tela).
   A IA (Gemini Flash-Lite via Lovable AI Gateway, cobrado nos créditos do
   workspace Lovable) só ENTENDE o pedido e escolhe uma das ferramentas
   abaixo. Quem executa é o navegador, com a sessão do próprio usuário (as
   mesmas regras/permissões da tela), e nada é gravado sem o usuário clicar
   em "Confirmar" no cartão que aparece no chat.

   Esta função é um intermediário fino: confere que quem chama é da equipe,
   fixa o prompt, as ferramentas e o modelo (o navegador não escolhe) e
   repassa a conversa. */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/* Modelo: Gemini 3.1 Flash-Lite. Se o gateway recusar o nome (modelo
   indisponível no workspace), tenta os seguintes da lista. Dá para fixar
   outro pelo secret ASSISTENTE_MODELO. */
const MODELOS = [
  ...(Deno.env.get("ASSISTENTE_MODELO") ? [Deno.env.get("ASSISTENTE_MODELO") as string] : []),
  "google/gemini-3.1-flash-lite",
  "google/gemini-3.1-flash-lite-preview",
  "google/gemini-2.5-flash-lite",
];
const MAX_MENSAGENS = 40;
const MAX_TEXTO = 6000;

const PERSONALIZACOES = ["laser", "dtf_uv", "dtf_textil", "silk", "sem"];

const FERRAMENTAS = [
  {
    type: "function",
    function: {
      name: "buscar_produto",
      description:
        "Procura produtos do catálogo por código (ex.: 3422-PRE, 02087) ou por nome. Use para descobrir o código " +
        "certo quando o usuário falar o nome do produto ou quando o código não for encontrado. Com quantidade, já " +
        "devolve o preço unitário do site para essa quantidade.",
      parameters: {
        type: "object",
        properties: {
          termo: { type: "string", description: "Código ou nome do produto." },
          quantidade: { type: "integer", description: "Quantidade, para calcular o preço do site." },
        },
        required: ["termo"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "montar_orcamento",
      description:
        "Monta (sem gravar) um orçamento e devolve os valores, para mostrar ao vendedor e ele confirmar. Chame de " +
        "novo com a lista COMPLETA de itens sempre que o vendedor pedir qualquer alteração. O orçamento só é gravado " +
        "e o PDF gerado quando o vendedor clicar em confirmar no cartão do chat.",
      parameters: {
        type: "object",
        properties: {
          cliente: { type: "string", description: "CNPJ/CPF (só números ou formatado) ou nome do cliente já cadastrado." },
          contato_nome: { type: "string", description: "Nome da pessoa de contato no cliente." },
          whatsapp: { type: "string", description: "WhatsApp do contato, com DDD." },
          email: { type: "string", description: "E-mail do contato (opcional)." },
          itens: {
            type: "array",
            items: {
              type: "object",
              properties: {
                codigo: { type: "string", description: "Código do produto, ex.: 3422-PRE." },
                quantidade: { type: "integer" },
                personalizacao: { type: "string", enum: PERSONALIZACOES, description: "laser, dtf_uv, dtf_textil, silk ou sem." },
                aplicacoes: { type: "integer", description: "Número de aplicações da personalização (padrão 1)." },
                preco_unitario: { type: "number", description: "Só quando o vendedor pedir um preço diferente do site." },
              },
              required: ["codigo", "quantidade", "personalizacao"],
            },
          },
          observacoes: { type: "string" },
        },
        required: ["cliente", "itens"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "buscar_pedido",
      description: "Mostra os produtos de um pedido e a etapa de cada um no PCP.",
      parameters: {
        type: "object",
        properties: { numero: { type: "string", description: "Número do pedido, ex.: 100394." } },
        required: ["numero"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "preparar_anexo_teste",
      description:
        "Prepara o envio da(s) foto(s)/vídeo(s) anexada(s) no chat como TESTE do pedido. Se o pedido tiver mais de " +
        "um produto e o usuário não disser qual, pergunte antes (use buscar_pedido para listar). O usuário confirma " +
        "no cartão do chat.",
      parameters: {
        type: "object",
        properties: {
          numero: { type: "string", description: "Número do pedido." },
          produtos: {
            type: "array", items: { type: "integer" },
            description: "Posições (1, 2, 3…) dos produtos do pedido que recebem o teste. Vazio = o único produto.",
          },
        },
        required: ["numero"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "preparar_volumes",
      description:
        "Prepara o lançamento das medidas e pesos dos volumes de expedição de um pedido (ex.: '1v 32x23x48cm 18kg' " +
        "= 1 volume de 32 x 23 x 48 cm com 18 kg; mantenha as medidas na ordem em que o usuário escreveu). O usuário " +
        "confirma no cartão do chat.",
      parameters: {
        type: "object",
        properties: {
          numero: { type: "string", description: "Número do pedido." },
          volumes: {
            type: "array",
            items: {
              type: "object",
              properties: {
                quantidade: { type: "integer", description: "Quantos volumes iguais (o número antes do 'v')." },
                medida1: { type: "number", description: "Primeira medida em cm." },
                medida2: { type: "number", description: "Segunda medida em cm." },
                medida3: { type: "number", description: "Terceira medida em cm." },
                peso: { type: "number", description: "Peso de CADA volume em kg." },
              },
              required: ["quantidade", "medida1", "medida2", "medida3", "peso"],
            },
          },
          produtos: {
            type: "array", items: { type: "integer" },
            description: "Posições dos produtos do pedido (vazio = todos que estão aguardando medidas).",
          },
        },
        required: ["numero", "volumes"],
      },
    },
  },
];

const promptDoSistema = (nome: string) => {
  const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  return [
    `Você é o assistente do sistema da Gift Web (brindes personalizados). Hoje é ${hoje}. Quem está falando: ${nome}.`,
    "Responda sempre em português do Brasil, curto e direto, como um colega de trabalho.",
    "Você só faz o que as ferramentas permitem: montar orçamentos, consultar pedidos, anexar teste e lançar volumes. " +
      "Para qualquer outra coisa, diga com educação que ainda não sabe fazer isso pelo chat.",
    "Nunca invente códigos, preços, clientes ou números de pedido: use as ferramentas. Se faltar informação " +
      "obrigatória (quantidade, personalização, cliente, contato ou WhatsApp para cliente novo, número do pedido, " +
      "medidas, peso), PERGUNTE antes de chamar a ferramenta.",
    "Orçamento: preço é o do site, salvo se o vendedor pedir outro. Depois de montar, liste cada item como " +
      "'quantidade × nome — R$ unitário (total)', o total geral, e pergunte se quer alterar algo ou gerar o PDF " +
      "pelo botão do cartão. Para alterar, chame montar_orcamento de novo com todos os itens.",
    "Personalização: 'laser'=laser, 'uv' ou 'dtf uv'=dtf_uv, 'têxtil', 'dtf' em tecido=dtf_textil, 'silk' ou " +
      "'serigrafia'=silk, 'sem gravação'=sem. Se não ficar claro, pergunte.",
    "Teste e volumes: o usuário confirma pelo botão do cartão; diga isso em uma frase. Para teste, a foto precisa " +
      "estar anexada no chat (botão de clipe).",
    "Quando uma ferramenta devolver 'erro', explique o problema em linguagem simples e diga o que falta.",
  ].join("\n");
};

type Msg = {
  role: "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: unknown[];
  tool_call_id?: string;
};

const limpar = (m: Msg): Msg | null => {
  if (!m || !["user", "assistant", "tool"].includes(m.role)) return null;
  const content = typeof m.content === "string" ? m.content.slice(0, MAX_TEXTO) : null;
  if (m.role === "tool") return { role: "tool", tool_call_id: String(m.tool_call_id ?? ""), content: content ?? "" };
  if (m.role === "assistant") {
    return Array.isArray(m.tool_calls) && m.tool_calls.length
      ? { role: "assistant", content, tool_calls: m.tool_calls.slice(0, 5) }
      : { role: "assistant", content: content ?? "" };
  }
  return { role: "user", content: content ?? "" };
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const lovableKey = Deno.env.get("LOVABLE_API_KEY") ?? "";
  if (!lovableKey) return json({ error: "LOVABLE_API_KEY não encontrada neste projeto." }, 500);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "Autenticação necessária." }, 401);
  const chamador = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: quem, error: erroQuem } = await chamador.auth.getUser();
  if (erroQuem || !quem?.user) return json({ error: "Sessão inválida." }, 401);
  // Lido com a sessão do próprio usuário: só membro da equipe enxerga a linha dele.
  const { data: interno } = await chamador.from("admin_users").select("id, nome, pausado").eq("id", quem.user.id).maybeSingle();
  if (!interno || interno.pausado) return json({ error: "Acesso restrito à equipe interna." }, 403);

  const corpo = await req.json().catch(() => ({})) as { mensagens?: Msg[] };
  const mensagens = (Array.isArray(corpo.mensagens) ? corpo.mensagens : [])
    .slice(-MAX_MENSAGENS)
    .map(limpar)
    .filter((m): m is Msg => !!m);
  // A conversa recortada não pode começar com resposta de ferramenta órfã.
  while (mensagens.length && mensagens[0].role !== "user") mensagens.shift();
  if (mensagens.length === 0) return json({ error: "Mensagem vazia." }, 400);

  const corpoBase = {
    messages: [{ role: "system", content: promptDoSistema(interno.nome || quem.user.email || "usuário") }, ...mensagens],
    tools: FERRAMENTAS,
    tool_choice: "auto",
    max_tokens: 1200,
  };
  let resposta: Response | null = null;
  for (const model of MODELOS) {
    resposta = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${lovableKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, ...corpoBase }),
    });
    // 400/404 por nome de modelo: tenta o próximo; qualquer outro resultado vale.
    if (resposta.status !== 400 && resposta.status !== 404) break;
    const texto = await resposta.clone().text().catch(() => "");
    if (!/model/i.test(texto)) break;
    console.warn("[assistente] modelo recusado:", model, texto.slice(0, 200));
  }
  if (!resposta) return json({ error: "A IA não respondeu." }, 502);

  if (resposta.status === 429) return json({ error: "Muitas mensagens em pouco tempo. Espere alguns segundos e tente de novo." }, 429);
  if (resposta.status === 402) return json({ error: "Os créditos de IA do Lovable acabaram. Adicione créditos no workspace." }, 402);
  if (!resposta.ok) {
    const texto = await resposta.text().catch(() => "");
    console.error("[assistente] gateway", resposta.status, texto.slice(0, 500));
    return json({ error: `A IA não respondeu (${resposta.status}). Tente de novo.` }, 502);
  }

  const dados = await resposta.json().catch(() => null) as { choices?: { message?: Msg }[] } | null;
  const msg = dados?.choices?.[0]?.message;
  if (!msg) return json({ error: "Resposta vazia da IA." }, 502);
  return json({ mensagem: { role: "assistant", content: msg.content ?? "", tool_calls: msg.tool_calls ?? [] } });
});
