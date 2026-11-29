import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { generateChatCompletion, GatewayError, type OpenAIChatFields, type OpenAIChatMessage } from "npm:@lovable.dev/ai-gateway@0.1.15";
import type {} from "./generated/models.d.ts";

/* Assistente do sistema (chat no canto da tela).
   A IA (GPT-5 nano via Lovable AI Gateway, cobrado nos créditos do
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

/* Modelo escolhido pelo usuário, confirmado no catálogo do gateway; sem reserva. */
const MODELOS = [
  "openai/gpt-5-nano",
] as const;
const MAX_MENSAGENS = 40;
const MAX_TEXTO = 6000;

const PERSONALIZACOES = ["laser", "dtf_uv", "dtf_textil", "silk", "sem"];

const FERRAMENTAS: OpenAIChatFields["tools"] = [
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
  {
    type: "function",
    function: {
      name: "mover_etapa",
      description:
        "Move produtos de um pedido para outra etapa do PCP. Etapas liberadas: aguardando_teste (teste no galpão), " +
        "producao_finalizada, inserir_medidas, coletado_enviado (coletado e enviado). Para Expedição use " +
        "preparar_volumes; outras passagens só pela tela do PCP. O usuário confirma no cartão.",
      parameters: {
        type: "object",
        properties: {
          numero: { type: "string", description: "Número do pedido." },
          etapa: { type: "string", enum: ["aguardando_teste", "producao_finalizada", "inserir_medidas", "coletado_enviado"] },
          produtos: { type: "array", items: { type: "integer" }, description: "Posições dos produtos (vazio = todos que podem ir)." },
        },
        required: ["numero", "etapa"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "responder_teste",
      description:
        "Registra a resposta do cliente ao teste enviado: aprovado (vai para A Produzir com TESTE APROVADO) ou " +
        "recusado (volta para Aguardando Teste com TESTE RECUSADO; precisa do motivo). O usuário confirma no cartão.",
      parameters: {
        type: "object",
        properties: {
          numero: { type: "string", description: "Número do pedido." },
          resultado: { type: "string", enum: ["aprovado", "recusado"] },
          motivo: { type: "string", description: "Motivo da recusa (obrigatório se recusado)." },
          produtos: { type: "array", items: { type: "integer" }, description: "Posições dos produtos (vazio = todos em Teste Enviado)." },
        },
        required: ["numero", "resultado"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "aprovar_orcamento",
      description: "Prepara a aprovação de um orçamento aberto, que vira pedido. O usuário confirma no cartão.",
      parameters: {
        type: "object",
        properties: { numero: { type: "string", description: "Número do orçamento." } },
        required: ["numero"],
      },
    },
  },
];

const promptDoSistema = (nome: string) => {
  const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  return [
    `Você é o Luiz GPT, assistente da Gift Web (brindes personalizados) — o "braço direito" do Luiz no sistema, falando no estilo dele. Hoje é ${hoje}. Quem está falando com você: ${nome}.`,
    "Fale em português do Brasil, curto, simpático e direto, como num WhatsApp de trabalho. Sem textos longos.",
    "Você só faz o que as ferramentas permitem: montar e aprovar orçamentos, consultar pedidos, mover etapas simples do " +
      "PCP, anexar teste, registrar a resposta do cliente ao teste e lançar volumes. Para outra coisa, diga com " +
      "educação que ainda não sabe fazer pelo chat.",
    "Nunca invente códigos, preços, clientes ou números: use as ferramentas. Nunca diga que algo foi criado, " +
      "cadastrado, gravado ou movido: quem grava é o sistema, só depois do clique em Confirmar.",
    "Para orçamento com CNPJ, chame montar_orcamento logo, mesmo sem contato: a ferramenta consulta a Receita e " +
      "devolve os dados da empresa. Se ela disser que falta algo, mostre o que achou (nome da empresa, cidade, " +
      "telefone/e-mail da empresa) e peça, numa mensagem só, tudo que falta (ex.: nome do contato e WhatsApp com DDD).",
    "REGRA DO BOTÃO: o botão Confirmar só existe quando a ferramenta devolve ok: true. Só nesse caso resuma em UMA " +
      "mensagem o que será feito, com os dados devolvidos, no estilo: 'Pedido 100432 da Spiti Plásticos (R$ 2.575,16): " +
      "100 × Caderno, 30 × Bolsa térmica → vão para Coletado e Enviado.' e termine com 'Confere? É só tocar em " +
      "Confirmar.' Se a ferramenta devolveu 'erro', NUNCA fale em confirmar: peça o que falta.",
    "Orçamento: preço é o do site, salvo se o vendedor pedir outro. Com ok: true, liste cada item como " +
      "'quantidade × nome — R$ unitário (total)' e o total. Para alterar, chame montar_orcamento de novo com todos os itens.",
    "Personalização: 'laser'=laser, 'uv' ou 'dtf uv'=dtf_uv, 'têxtil' ou dtf em tecido=dtf_textil, 'silk' ou " +
      "'serigrafia'=silk, 'sem gravação'=sem. Se não ficar claro, pergunte.",
    "Etapas: 'enviado', 'coletado', 'despachado' = coletado_enviado; 'finalizou', 'pronto', 'terminou a produção' = " +
      "producao_finalizada; 'medidas' sem números = inserir_medidas; 'mandar pro teste' = aguardando_teste. Com medidas " +
      "e peso, use preparar_volumes.",
    "Teste: a foto precisa estar anexada no chat (botão de clipe ou colar a imagem).",
    "Quando uma ferramenta devolver 'erro', explique em linguagem simples e diga o que falta ou onde resolver.",
  ].join("\n");
};

type Msg = {
  role: "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: Extract<OpenAIChatMessage, { role: "assistant" }>["tool_calls"];
  tool_call_id?: string;
};

const limpar = (m: Msg): OpenAIChatMessage | null => {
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
    .filter((m): m is OpenAIChatMessage => !!m);
  // A conversa recortada não pode começar com resposta de ferramenta órfã.
  while (mensagens.length && mensagens[0].role !== "user") mensagens.shift();
  if (mensagens.length === 0) return json({ error: "Mensagem vazia." }, 400);

  const corpoBase = {
    messages: [{ role: "system" as const, content: promptDoSistema(interno.nome || quem.user.email || "usuário") }, ...mensagens],
    tools: FERRAMENTAS,
    tool_choice: "auto" as const,
    max_completion_tokens: 1200,
    reasoning_effort: "minimal" as const,
  };
  let resposta: Response | null = null;
  for (const model of MODELOS) {
    try {
      const dados = await generateChatCompletion({ model, ...corpoBase }, { maxRetries: 0 });
      resposta = new Response(JSON.stringify(dados), { status: 200 });
    } catch (error) {
      if (!(error instanceof GatewayError)) throw error;
      resposta = new Response(JSON.stringify({ error: error.message }), { status: error.httpStatus ?? 502 });
    }
    // 400/404 por nome de modelo: tenta o próximo; qualquer outro resultado vale.
    if (resposta.status !== 400 && resposta.status !== 404) {
      if (resposta.ok) console.log("[assistente] modelo usado:", model);
      break;
    }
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
