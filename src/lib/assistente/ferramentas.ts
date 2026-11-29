/* Ferramentas do assistente: o que a IA pode PEDIR para o sistema fazer.
   Tudo roda no navegador, com a sessão do usuário (mesmas permissões das
   telas). Ações que gravam algo NÃO gravam aqui: devolvem um "rascunho"
   que vira um cartão no chat, e só o clique em Confirmar executa
   (veja `executarRascunho`). A IA nunca grava nada sozinha. */
import { supabase } from "@/integrations/supabase/client";
import type { Cliente, Orcamento, Pedido, QuoteItem } from "@/contexts/SistemaContext";
import { fetchProductGroup, searchProductsParents, type SistemaProduct } from "@/pages/sistema/useSistemaProducts";
import { getEffectiveUnitPrice } from "@/utils/price";
import { fetchCNPJ, isValidCNPJ, onlyDigits } from "@/pages/sistema/cnpj";
import { formatTelefone } from "@/lib/telefone";
import { rotuloPersonalizacao, type TipoPersonalizacao } from "@/lib/personalizacao";
import { uploadAnexoPcp } from "@/lib/uploadMockup";
import { COLUNAS_PCP, colunaDoStatus, statusCanonicoDaColuna } from "@/lib/statusPedido";
import { ehTagCompra } from "@/lib/tagsPcp";
import {
  COLUNAS_PRODUZIR, COLUNAS_TESTE, TAGS_FLUXO_TESTE, TAG_PROD_GALPAO, TAG_TERCEIRIZADA_PREFIXO,
  TAG_TESTE_APROVADO, TAG_TESTE_ENVIADO, TAG_TESTE_RECUSADO, TAG_TESTE_REFEITO,
  agruparVolumesEmTags, classificarProducao, ehTerceirizado, semAcento, tagPagamentoExpedicao, tagsAoMudarColuna,
  type VolumeMedido,
} from "@/lib/pcpRegras";

// Tabelas/views do sistema fora do types.ts gerado.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

/* ── O que o chat precisa do sistema ─────────────────────────────────── */

export interface ContextoAssistente {
  clientes: Cliente[];
  vendedorId?: string | null;
  usuarioNome: string;
  /** Fotos/vídeos que o usuário anexou no chat e ainda não usou. */
  anexos: File[];
  addCliente: (c: Omit<Cliente, "id" | "createdAt" | "updatedAt">) => Cliente;
  addOrcamento: (o: Omit<Orcamento, "id" | "numero" | "createdAt" | "updatedAt">) => Promise<Orcamento>;
  baixarPdf: (o: Orcamento, clienteNome?: string) => Promise<void>;
  aprovarOrcamento: (id: string) => Promise<Pedido | null>;
}

/* ── Rascunhos (o que aparece como cartão para confirmar) ─────────────── */

export interface ItemResumo {
  quantidade: number; nome: string; codigo: string; personalizacao: string;
  unitario: number; total: number; precoAlterado: boolean; precoSite: number;
}

export type Rascunho =
  | {
      tipo: "orcamento";
      clienteExistente: Cliente | null;
      clienteNovo: Omit<Cliente, "id" | "createdAt" | "updatedAt"> | null;
      clienteNome: string;
      contatoNome: string; whatsapp: string; email: string;
      itens: QuoteItem[]; resumo: ItemResumo[]; total: number; observacoes?: string;
    }
  | { tipo: "teste"; pedido: string; alvos: LinhaPcp[]; arquivos: File[] }
  | { tipo: "volumes"; pedido: string; alvos: LinhaPcp[]; volumes: VolumeMedido[] }
  | { tipo: "mover"; pedido: string; alvos: LinhaPcp[]; destino: string; rotuloDestino: string }
  | { tipo: "resposta_teste"; pedido: string; alvos: LinhaPcp[]; aprovado: boolean; motivo?: string }
  | {
      tipo: "aprovar_orcamento"; orcamentoId: string; numero: string; clienteNome: string;
      contatoNome: string; whatsapp: string; resumo: { quantidade: number; nome: string; total: number }[]; total: number;
    };

export interface LinhaPcp {
  producao_id: string; pedido_id: string; pedido_numero: string; produto_nome: string | null;
  quantidade: number | null; status: string; coluna_pcp: string | null; status_nome: string | null;
  tags: string[] | null; teste_anexo_url: string | null; pagamento_nome: string | null;
  pedido_pago_integral: boolean | null; item_posicao?: number | null; cliente: string | null;
  local_producao?: string | null; producao_anexo_url?: string | null; grupo_id?: string | null;
  pedido_total?: number | null;
}

export interface ResultadoFerramenta {
  /** Vai de volta para a IA (JSON). */
  paraIa: Record<string, unknown>;
  /** Cartão a mostrar no chat, se houver. */
  rascunho?: Rascunho;
}

/* Todo erro avisa explicitamente que NÃO há cartão: sem isso o modelo às
   vezes dizia "é só tocar em Confirmar" sem botão nenhum na tela. */
const erro = (mensagem: string, extra: Record<string, unknown> = {}): ResultadoFerramenta =>
  ({ paraIa: { erro: mensagem, ...extra, cartao: "NENHUM. Não existe botão Confirmar agora: não fale em confirmar; peça ao usuário só o que falta e chame a ferramenta de novo." } });

/** Celular (WhatsApp) com DDD: 11 dígitos com 9 depois do DDD. */
const ehCelular = (tel: string) => /^\d{2}9\d{8}$/.test(onlyDigits(tel));

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const prefixo = (codigo: string) => codigo.split("-")[0];

/* ── Produtos ──────────────────────────────────────────────────────────── */

async function resolverProduto(codigo: string): Promise<{ pai: SistemaProduct; variante: SistemaProduct | null } | null> {
  const alvo = codigo.trim().toUpperCase();
  if (!alvo) return null;
  const grupo = await fetchProductGroup(alvo).catch(() => [] as SistemaProduct[]);
  if (grupo.length === 0) return null;
  const pai = grupo.find(p => !p.is_variante && prefixo(p.codigo_amigavel) === prefixo(alvo)) ?? grupo[0];
  const variante = grupo.find(p => p.id !== pai.id && p.codigo_amigavel?.toUpperCase() === alvo) ?? null;
  return { pai, variante };
}

const precoSite = (pai: SistemaProduct, qtd: number) =>
  pai.preco_custo ? Math.round(getEffectiveUnitPrice(pai.tabela_precos, pai.preco_custo, qtd) * 100) / 100 : 0;

async function buscarProduto(args: { termo?: string; quantidade?: number }): Promise<ResultadoFerramenta> {
  const termo = String(args.termo ?? "").trim();
  if (!termo) return erro("Informe o código ou o nome do produto.");
  const exato = await resolverProduto(termo);
  const lista = exato ? [exato.variante ?? exato.pai] : await searchProductsParents(termo, 8).catch(() => []);
  if (lista.length === 0) return erro(`Nenhum produto encontrado para "${termo}".`);
  const qtd = Number(args.quantidade) || 0;
  const resultados = await Promise.all(lista.slice(0, 8).map(async p => {
    const r = exato ?? await resolverProduto(p.codigo_amigavel);
    const pai = r?.pai ?? p;
    return {
      codigo: p.codigo_amigavel, nome: p.nome, cor: p.cor ?? undefined,
      estoque: p.estoque_total ?? p.estoque ?? undefined,
      ...(qtd > 0 ? { preco_unitario_site: precoSite(pai, qtd) } : {}),
    };
  }));
  return { paraIa: { produtos: resultados } };
}

/* ── Orçamento ─────────────────────────────────────────────────────────── */

const PERSONALIZACOES: TipoPersonalizacao[] = ["laser", "dtf_uv", "dtf_textil", "silk", "sem"];

interface ArgsOrcamento {
  cliente?: string; contato_nome?: string; whatsapp?: string; email?: string; observacoes?: string;
  itens?: { codigo?: string; quantidade?: number; personalizacao?: string; aplicacoes?: number; preco_unitario?: number }[];
}

async function montarOrcamento(args: ArgsOrcamento, ctx: ContextoAssistente): Promise<ResultadoFerramenta> {
  const ref = String(args.cliente ?? "").trim();
  if (!ref) return erro("Falta o cliente (CNPJ, CPF ou nome).");

  /* Cliente: pelo documento; senão pelo nome. CNPJ sem cadastro: busca na
     Receita e cadastra junto com o orçamento (na confirmação). */
  let existente: Cliente | null = null;
  let dadosNovo: Omit<Cliente, "id" | "createdAt" | "updatedAt"> | null = null;
  let receitaTel = "";
  let receitaEmail = "";
  let receitaResumo: Record<string, string> | null = null;
  const dig = onlyDigits(ref);
  if (dig.length === 14 || dig.length === 11) {
    existente = ctx.clientes.find(c => onlyDigits(c.documento) === dig) ?? null;
    if (!existente) {
      if (dig.length === 11) return erro("CPF não cadastrado. Cadastre o cliente pessoa física na tela de Clientes.");
      if (!isValidCNPJ(dig)) return erro("CNPJ inválido. Confira os números.");
      const receita = await fetchCNPJ(dig);
      if (!receita) return erro("Não consegui consultar esse CNPJ agora. Confira os números ou tente de novo.");
      receitaTel = receita.ddd_telefone_1 ? formatTelefone(receita.ddd_telefone_1) : "";
      receitaEmail = receita.email || "";
      receitaResumo = {
        nome: receita.nome_fantasia || receita.razao_social, razao_social: receita.razao_social,
        cidade: [receita.municipio, receita.uf].filter(Boolean).join("/"),
        telefone_da_empresa: receitaTel, email_da_empresa: receitaEmail,
      };
      dadosNovo = {
        nome: receita.nome_fantasia || receita.razao_social, tipo: "PJ", documento: receita.cnpj || dig,
        ie: receita.inscricao_estadual || "",
        contatos: [], enderecos: [{
          cep: receita.cep || "", logradouro: receita.logradouro || "", numero: receita.numero || "",
          complemento: receita.complemento || "", bairro: receita.bairro || "", cidade: receita.municipio || "", uf: receita.uf || "",
        }],
        observacoes: "",
      };
    }
  } else {
    const alvo = semAcento(ref);
    const achados = ctx.clientes.filter(c => semAcento(c.nome).includes(alvo));
    if (achados.length === 0) return erro(`Nenhum cliente cadastrado com o nome "${ref}". Peça o CNPJ.`);
    if (achados.length > 1) {
      const exato = achados.find(c => semAcento(c.nome) === alvo);
      if (!exato) {
        return erro("Mais de um cliente com esse nome. Pergunte qual é (ou peça o CNPJ).", {
          opcoes: achados.slice(0, 6).map(c => ({ nome: c.nome, documento: c.documento })),
        });
      }
      existente = exato;
    } else existente = achados[0];
  }

  const contatoCad = existente?.contatos?.[0];
  const contatoNome = String(args.contato_nome ?? "").trim() || contatoCad?.nome || "";
  // Cliente novo: o celular e o e-mail da Receita já entram como sugestão.
  const whatsapp = formatTelefone(String(args.whatsapp ?? "").trim() || contatoCad?.telefone
    || (ehCelular(receitaTel) ? receitaTel : ""));
  const email = String(args.email ?? "").trim() || contatoCad?.email || receitaEmail;
  const faltando: string[] = [];
  if (!contatoNome) faltando.push("nome do contato");
  if (onlyDigits(whatsapp).length < 10) faltando.push("WhatsApp do contato com DDD");
  if (faltando.length) {
    return erro(
      dadosNovo
        ? `CNPJ encontrado na Receita: ${dadosNovo.nome}. Ele ainda NÃO está cadastrado (o cadastro é feito sozinho quando o orçamento for confirmado). Para montar o orçamento falta: ${faltando.join(" e ")}.`
        : `Para montar o orçamento falta: ${faltando.join(" e ")}.`,
      {
        cliente: existente?.nome ?? dadosNovo?.nome,
        ...(receitaResumo ? { dados_da_receita: receitaResumo } : {}),
        ...(whatsapp ? { whatsapp_ja_preenchido: whatsapp } : {}),
        ...(email ? { email_ja_preenchido: email } : {}),
      },
    );
  }

  const itensArgs = Array.isArray(args.itens) ? args.itens : [];
  if (itensArgs.length === 0) return erro("Falta pelo menos um produto com quantidade.");

  const itens: QuoteItem[] = [];
  const resumo: ItemResumo[] = [];
  const problemas: string[] = [];
  for (const [i, it] of itensArgs.entries()) {
    const codigo = String(it.codigo ?? "").trim();
    const qtd = Math.floor(Number(it.quantidade) || 0);
    const pers = String(it.personalizacao ?? "") as TipoPersonalizacao;
    if (!codigo) { problemas.push(`item ${i + 1}: falta o código do produto`); continue; }
    if (qtd <= 0) { problemas.push(`${codigo}: falta a quantidade`); continue; }
    if (!PERSONALIZACOES.includes(pers)) { problemas.push(`${codigo}: falta a personalização`); continue; }
    const r = await resolverProduto(codigo);
    if (!r) {
      const sugestoes = await searchProductsParents(codigo, 5).catch(() => []);
      problemas.push(`${codigo}: produto não encontrado${sugestoes.length ? ` (parecidos: ${sugestoes.map(s => s.codigo_amigavel).join(", ")})` : ""}`);
      continue;
    }
    const { pai, variante } = r;
    const site = precoSite(pai, qtd);
    const pedido = Number(it.preco_unitario);
    const alterado = Number.isFinite(pedido) && pedido > 0 && Math.abs(pedido - site) >= 0.005;
    const unitario = alterado ? Math.round(pedido * 100) / 100 : site;
    if (unitario <= 0) { problemas.push(`${codigo}: produto sem preço no site, informe o preço unitário`); continue; }
    const aplicacoes = pers === "sem" ? 0 : Math.max(1, Math.floor(Number(it.aplicacoes) || 1));
    const nome = variante ? `${pai.nome} - ${variante.cor || variante.codigo_amigavel}` : pai.nome;
    itens.push({
      id: crypto.randomUUID(), tipo: "produto", produtoId: pai.id,
      codigoComposto: variante?.codigo_amigavel || pai.codigo_amigavel, varianteSlug: variante?.slug ?? undefined,
      nome, quantidade: qtd, precoUnitario: unitario, precoOriginal: site, precoManual: alterado,
      precoCusto: pai.preco_custo ?? undefined, tabelaPrecos: pai.tabela_precos,
      imagem: variante?.image_url || pai.image_url || undefined, altura: pai.altura ?? undefined,
      personalizacao: pers, aplicacoes,
    });
    resumo.push({
      quantidade: qtd, nome, codigo: variante?.codigo_amigavel || pai.codigo_amigavel,
      personalizacao: rotuloPersonalizacao(pers) + (aplicacoes > 1 ? ` · ${aplicacoes} aplicações` : ""),
      unitario, total: Math.round(unitario * qtd * 100) / 100, precoAlterado: alterado, precoSite: site,
    });
  }
  if (problemas.length) return erro(`Não consegui montar: ${problemas.join("; ")}.`);

  const total = resumo.reduce((s, r) => s + r.total, 0);
  const clienteNome = existente?.nome ?? dadosNovo?.nome ?? ref;
  return {
    paraIa: {
      ok: true, cliente: clienteNome, cliente_novo: !!dadosNovo, contato: contatoNome, whatsapp,
      itens: resumo.map(r => ({
        texto: `${r.quantidade} × ${r.nome} (${r.codigo}) — ${r.personalizacao} — ${brl(r.unitario)} un. = ${brl(r.total)}`,
        preco_do_site: brl(r.precoSite), preco_alterado: r.precoAlterado,
      })),
      total: brl(total),
      proximo_passo: "Mostre os valores e pergunte se quer alterar algo; para gravar e baixar o PDF ele clica em 'Gerar orçamento' no cartão.",
    },
    rascunho: {
      tipo: "orcamento", clienteExistente: existente, clienteNovo: dadosNovo, clienteNome,
      contatoNome, whatsapp, email, itens, resumo, total, observacoes: args.observacoes?.trim() || undefined,
    },
  };
}

/* ── Pedido / PCP ──────────────────────────────────────────────────────── */

async function linhasDoPedido(numero: string): Promise<LinhaPcp[] | string> {
  const n = String(numero ?? "").replace(/\D/g, "");
  if (!n) return "Falta o número do pedido.";
  const { data, error } = await db.from("vw_pcp")
    .select("producao_id,pedido_id,pedido_numero,produto_nome,quantidade,status,coluna_pcp,status_nome,tags,teste_anexo_url,pagamento_nome,pedido_pago_integral,item_posicao,cliente,local_producao,producao_anexo_url,grupo_id,pedido_total")
    .eq("pedido_numero", n);
  if (error) return `Não consegui ler o pedido. ${error.message ?? ""}`;
  const linhas = ((data ?? []) as LinhaPcp[]).sort((a, b) => (a.item_posicao ?? 0) - (b.item_posicao ?? 0));
  if (linhas.length === 0) return `Pedido ${n} não encontrado no PCP.`;
  return linhas;
}

const descreverLinhas = (ls: LinhaPcp[]) => ls.map((l, i) => ({
  posicao: l.item_posicao ?? i + 1, produto: l.produto_nome, quantidade: l.quantidade,
  etapa: l.status_nome ?? colunaDoStatus(l), tem_teste: !!l.teste_anexo_url,
}));

const escolher = (ls: LinhaPcp[], posicoes?: number[]) =>
  posicoes?.length ? ls.filter((l, i) => posicoes.includes(l.item_posicao ?? i + 1)) : ls;

async function buscarPedido(args: { numero?: string }): Promise<ResultadoFerramenta> {
  const ls = await linhasDoPedido(args.numero ?? "");
  if (typeof ls === "string") return erro(ls);
  return { paraIa: { pedido: ls[0].pedido_numero, cliente: ls[0].cliente, produtos: descreverLinhas(ls) } };
}

async function prepararAnexoTeste(args: { numero?: string; produtos?: number[] }, ctx: ContextoAssistente): Promise<ResultadoFerramenta> {
  if (ctx.anexos.length === 0) return erro("Nenhuma foto anexada. Peça para anexar a foto do teste pelo botão de clipe do chat.");
  const ls = await linhasDoPedido(args.numero ?? "");
  if (typeof ls === "string") return erro(ls);
  const ativos = ls.filter(l => !["enviado", "cancelado"].includes(colunaDoStatus(l)));
  if (!args.produtos?.length && ativos.length > 1) {
    return erro("O pedido tem mais de um produto. Pergunte em qual(is) vai o teste.", { produtos: descreverLinhas(ativos) });
  }
  const alvos = escolher(args.produtos?.length ? ls : ativos, args.produtos);
  if (alvos.length === 0) return erro("Nenhum produto do pedido com essa posição.", { produtos: descreverLinhas(ls) });
  return {
    paraIa: { ok: true, pedido: alvos[0].pedido_numero, produtos: alvos.map(a => a.produto_nome), arquivos: ctx.anexos.length },
    rascunho: { tipo: "teste", pedido: alvos[0].pedido_numero, alvos, arquivos: [...ctx.anexos] },
  };
}

interface ArgsVolumes {
  numero?: string; produtos?: number[];
  volumes?: { quantidade?: number; medida1?: number; medida2?: number; medida3?: number; peso?: number }[];
}

async function prepararVolumes(args: ArgsVolumes, ctx: ContextoAssistente): Promise<ResultadoFerramenta> {
  void ctx;
  const vols: VolumeMedido[] = [];
  for (const v of Array.isArray(args.volumes) ? args.volumes : []) {
    const q = Math.floor(Number(v.quantidade) || 0);
    const [c, a, l, p] = [v.medida1, v.medida2, v.medida3, v.peso].map(x => Number(x) || 0);
    if (q <= 0 || !c || !a || !l || !p) return erro("Cada volume precisa de quantidade, 3 medidas em cm e peso em kg.");
    for (let i = 0; i < q; i++) vols.push({ comprimento: c, altura: a, largura: l, peso: p });
  }
  if (vols.length === 0) return erro("Faltam as medidas e o peso dos volumes.");
  if (vols.length > 50) return erro("Mais de 50 volumes: confira a quantidade.");

  const ls = await linhasDoPedido(args.numero ?? "");
  if (typeof ls === "string") return erro(ls);
  const candidatos = escolher(ls, args.produtos);
  const alvos = candidatos.filter(l => colunaDoStatus(l) === "inserir_medidas");
  if (alvos.length === 0) {
    return erro("Nenhum produto desse pedido está na etapa Inserir Medidas, então ainda não dá para lançar volumes.", {
      produtos: descreverLinhas(ls),
    });
  }
  return {
    paraIa: {
      ok: true, pedido: alvos[0].pedido_numero, produtos: alvos.map(a => a.produto_nome),
      volumes: agruparVolumesEmTags(vols),
      fora: candidatos.length - alvos.length > 0 ? "alguns produtos não estão em Inserir Medidas e ficam de fora" : undefined,
    },
    rascunho: { tipo: "volumes", pedido: alvos[0].pedido_numero, alvos, volumes: vols },
  };
}

/* ── Mover etapa (só as passagens simples do PCP) ─────────────────────── */

/** Destinos liberados pelo chat e de quais colunas cada um pode sair. As
    passagens com popup no PCP (pagamento, escolher terceirizada, volumes)
    ficam de fora: volumes têm ferramenta própria; o resto, só pela tela. */
const DESTINOS: Record<string, { coluna: string; origens: string[] }> = {
  aguardando_teste: { coluna: "teste_fisico", origens: ["organizando_pedido", "aguardando_mercadoria", "teste_enviado"] },
  producao_finalizada: { coluna: "producao_finalizada", origens: ["em_producao", "em_producao_terceirizada"] },
  inserir_medidas: { coluna: "inserir_medidas", origens: ["em_producao", "em_producao_terceirizada", "producao_finalizada"] },
  coletado_enviado: { coluna: "enviado", origens: ["aguardando_coleta"] },
};

const rotuloColuna = (coluna: string) => COLUNAS_PCP.find(c => c.coluna === coluna)?.rotulo ?? coluna;

/** Coluna real de destino do item (teste reenviado volta pro teste da terceirizada se for dela). */
const colunaDestinoDo = (l: LinhaPcp, destino: string) =>
  destino === "teste_fisico" && colunaDoStatus(l) === "teste_enviado" && classificarProducao(l) === "terceirizada"
    ? "teste_fisico_terceirizada" : destino;

async function moverEtapa(args: { numero?: string; etapa?: string; produtos?: number[] }): Promise<ResultadoFerramenta> {
  const regra = DESTINOS[String(args.etapa ?? "")];
  if (!regra) return erro("Etapa não liberada pelo chat. Use: aguardando_teste, producao_finalizada, inserir_medidas ou coletado_enviado.");
  const ls = await linhasDoPedido(args.numero ?? "");
  if (typeof ls === "string") return erro(ls);
  const candidatos = escolher(ls, args.produtos);
  const alvos: LinhaPcp[] = [];
  const fora: string[] = [];
  for (const l of candidatos) {
    const col = colunaDoStatus(l);
    if (col === regra.coluna) continue;
    if (!regra.origens.includes(col)) { fora.push(`${l.produto_nome} (está em ${rotuloColuna(col)})`); continue; }
    if (COLUNAS_PRODUZIR.includes(col) && !l.producao_anexo_url) {
      fora.push(`${l.produto_nome} (falta anexar a foto/vídeo da produção concluída no PCP)`); continue;
    }
    alvos.push(l);
  }
  if (alvos.length === 0) {
    return erro(`Nenhum produto do pedido pode ir para ${rotuloColuna(regra.coluna)} pelo chat.`, { motivos: fora, produtos: descreverLinhas(ls) });
  }
  return {
    paraIa: {
      ok: true, pedido: alvos[0].pedido_numero, cliente: alvos[0].cliente, destino: rotuloColuna(regra.coluna),
      produtos: alvos.map(a => a.produto_nome), ficam_de_fora: fora.length ? fora : undefined,
    },
    rascunho: { tipo: "mover", pedido: alvos[0].pedido_numero, alvos, destino: regra.coluna, rotuloDestino: rotuloColuna(regra.coluna) },
  };
}

/* ── Resposta do cliente ao teste ─────────────────────────────────────── */

async function responderTeste(args: { numero?: string; resultado?: string; motivo?: string; produtos?: number[] }): Promise<ResultadoFerramenta> {
  const aprovado = args.resultado === "aprovado";
  if (!aprovado && args.resultado !== "recusado") return erro("Diga se o teste foi aprovado ou recusado.");
  const motivo = String(args.motivo ?? "").trim();
  if (!aprovado && !motivo) return erro("Para recusar, pergunte o motivo da recusa.");
  const ls = await linhasDoPedido(args.numero ?? "");
  if (typeof ls === "string") return erro(ls);
  const alvos = escolher(ls, args.produtos).filter(l => colunaDoStatus(l) === "teste_enviado");
  if (alvos.length === 0) return erro("Nenhum produto desse pedido está em Teste Enviado.", { produtos: descreverLinhas(ls) });
  return {
    paraIa: { ok: true, pedido: alvos[0].pedido_numero, cliente: alvos[0].cliente, resultado: args.resultado, produtos: alvos.map(a => a.produto_nome) },
    rascunho: { tipo: "resposta_teste", pedido: alvos[0].pedido_numero, alvos, aprovado, motivo: motivo || undefined },
  };
}

/* ── Aprovar orçamento (vira pedido) ──────────────────────────────────── */

async function aprovarOrcamento(args: { numero?: string }, ctx: ContextoAssistente): Promise<ResultadoFerramenta> {
  const numero = String(args.numero ?? "").trim();
  if (!numero) return erro("Falta o número do orçamento.");
  const { data: achado, error } = await db.from("sistema_orcamentos").select("id,status").eq("numero", numero).maybeSingle();
  if (error) return erro(`Não consegui ler o orçamento. ${error.message ?? ""}`);
  if (!achado) return erro(`Orçamento ${numero} não encontrado.`);
  if (achado.status !== "aberto") {
    const { data: ped } = await db.from("sistema_pedidos").select("numero").eq("orcamento_id", achado.id).maybeSingle();
    return erro(`O orçamento ${numero} está ${achado.status}${ped ? ` e já virou o pedido ${ped.numero}` : ""}.`);
  }
  const { data: full, error: e2 } = await db.rpc("sistema_get_orcamento", { p_id: achado.id });
  if (e2 || !full) return erro("Não consegui abrir o orçamento.");
  const itens = (Array.isArray(full.itens) ? full.itens : []) as QuoteItem[];
  if (itens.length === 0) return erro("Esse orçamento não tem produtos.");
  const cli = ctx.clientes.find(c => c.id === full.cliente_id);
  const resumo = itens.map(i => ({ quantidade: Number(i.quantidade) || 0, nome: i.nome, total: (Number(i.quantidade) || 0) * (Number(i.precoUnitario) || 0) }));
  const total = resumo.reduce((s, r) => s + r.total, 0) + (Number(full.frete_valor) || 0);
  const clienteNome = cli?.nome || full.cliente_snapshot?.nome || "—";
  return {
    paraIa: {
      ok: true, orcamento: numero, cliente: clienteNome, total: brl(total),
      itens: resumo.map(r => `${r.quantidade} × ${r.nome} = ${brl(r.total)}`),
    },
    rascunho: {
      tipo: "aprovar_orcamento", orcamentoId: achado.id, numero, clienteNome,
      contatoNome: full.contato_nome || "", whatsapp: full.contato_telefone || "", resumo, total,
    },
  };
}

/* ── Despacho ─────────────────────────────────────────────────────────── */

export async function executarFerramenta(nome: string, argsJson: string, ctx: ContextoAssistente): Promise<ResultadoFerramenta> {
  let args: Record<string, unknown> = {};
  try { args = argsJson ? JSON.parse(argsJson) : {}; } catch { return erro("Argumentos inválidos."); }
  try {
    switch (nome) {
      case "buscar_produto": return await buscarProduto(args);
      case "montar_orcamento": return await montarOrcamento(args as ArgsOrcamento, ctx);
      case "buscar_pedido": return await buscarPedido(args);
      case "preparar_anexo_teste": return await prepararAnexoTeste(args as { numero?: string; produtos?: number[] }, ctx);
      case "preparar_volumes": return await prepararVolumes(args as ArgsVolumes, ctx);
      case "mover_etapa": return await moverEtapa(args as { numero?: string; etapa?: string; produtos?: number[] });
      case "responder_teste": return await responderTeste(args as { numero?: string; resultado?: string; motivo?: string; produtos?: number[] });
      case "aprovar_orcamento": return await aprovarOrcamento(args as { numero?: string }, ctx);
      default: return erro(`Ferramenta desconhecida: ${nome}.`);
    }
  } catch (e) {
    console.error("[assistente] ferramenta falhou:", nome, e);
    return erro(`Falhou ao executar: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/* ── Confirmação (clique no cartão) ───────────────────────────────────── */

async function mudarStatus(producaoId: string, status: string, vendedorId: string | null | undefined, observacao: string) {
  const { error } = await db.rpc("sistema_mudar_status_producao", {
    p_producao_id: producaoId, p_status: status, p_vendedor_id: vendedorId ?? null, p_observacao: observacao,
  });
  if (error) throw new Error(error.message || "Falha ao mudar a etapa");
}

/** Executa o que o usuário confirmou. Devolve a mensagem de sucesso. */
export async function executarRascunho(r: Rascunho, ctx: ContextoAssistente): Promise<string> {
  if (r.tipo === "orcamento") {
    let cliente = r.clienteExistente;
    if (!cliente && r.clienteNovo) {
      cliente = ctx.addCliente({
        ...r.clienteNovo,
        contatos: [{ nome: r.contatoNome, telefone: r.whatsapp, email: r.email }],
      });
    }
    if (!cliente) throw new Error("Cliente não encontrado.");
    const subtotal = r.itens.reduce((s, i) => s + i.quantidade * i.precoUnitario, 0);
    const orc = await ctx.addOrcamento({
      clienteId: cliente.id,
      clienteSnapshot: {
        nome: cliente.nome, tipo: cliente.tipo, documento: cliente.documento || "", ie: cliente.ie || undefined,
        endereco: cliente.enderecos?.[0],
        contato: { nome: r.contatoNome, telefone: r.whatsapp, email: r.email || undefined },
      },
      contatoNome: r.contatoNome, contatoTelefone: r.whatsapp, contatoEmail: r.email,
      vendedorId: ctx.vendedorId ?? undefined,
      itens: r.itens, subtotal, freteTipo: null, freteValor: 0,
      prazoEntrega: 10, prazoEntregaAte: 15,
      observacoes: r.observacoes,
      status: "aberto",
    } as Omit<Orcamento, "id" | "numero" | "createdAt" | "updatedAt">);
    await ctx.baixarPdf(orc, cliente.nome).catch(() => undefined);
    return `Orçamento ${orc.numero} criado para ${cliente.nome}. O PDF foi baixado.`;
  }

  if (r.tipo === "teste") {
    for (const alvo of r.alvos) {
      const enviados = await Promise.all(r.arquivos.map(f => uploadAnexoPcp(f, alvo.producao_id, "teste")));
      const capa = enviados.find(a => a.tipo === "foto") ?? enviados[0];
      const jaRecusado = (alvo.tags ?? []).includes(TAG_TESTE_RECUSADO);
      const tags = [...new Set([
        ...(alvo.tags ?? []).filter(t => !TAGS_FLUXO_TESTE.includes(t)),
        jaRecusado ? TAG_TESTE_REFEITO : TAG_TESTE_ENVIADO,
      ])];
      const { error } = await db.from("sistema_producao_itens")
        .update({ teste_anexo_url: capa.url, teste_enviado_em: new Date().toISOString(), tags })
        .eq("id", alvo.producao_id);
      if (error) throw new Error(error.message || "Falha ao gravar o teste");
      await db.from("sistema_producao_anexos").insert(enviados.map((a, i) => ({
        producao_item_id: alvo.producao_id, pedido_id: alvo.pedido_id, categoria: "teste",
        tipo: a.tipo, url: a.url, nome_arquivo: r.arquivos[i]?.name ?? null, vendedor_id: ctx.vendedorId ?? null,
      })));
      if (COLUNAS_TESTE.includes(colunaDoStatus(alvo))) {
        await mudarStatus(alvo.producao_id, statusCanonicoDaColuna("teste_enviado"), ctx.vendedorId,
          `${enviados.length} arquivo(s) de teste anexado(s) pelo assistente (${ctx.usuarioNome})`);
      }
    }
    return `Teste anexado no pedido ${r.pedido} (${r.alvos.length} produto(s)).`;
  }

  if (r.tipo === "aprovar_orcamento") {
    const pedido = await ctx.aprovarOrcamento(r.orcamentoId);
    if (!pedido) throw new Error("O orçamento não foi aprovado (pode já ter virado pedido).");
    return `Orçamento ${r.numero} aprovado: pedido ${pedido.numero} criado para ${r.clienteNome} (${brl(r.total)}).`;
  }

  if (r.tipo === "mover") {
    for (const alvo of r.alvos) {
      const origem = colunaDoStatus(alvo);
      const destino = colunaDestinoDo(alvo, r.destino);
      let tags = alvo.tags ?? [];
      const patch: Record<string, unknown> = {};
      // Entrar no teste do GALPÃO vindo de antes do teste: marca como galpão (igual ao arrasto no PCP).
      if (destino === "teste_fisico" && origem !== "teste_enviado") {
        patch.local_producao = "interna"; patch.terceirizada_id = null; patch.terceirizada_nome_livre = null;
        tags = tags.filter(t => !t.toUpperCase().startsWith(TAG_TERCEIRIZADA_PREFIXO));
        if (!tags.some(t => t.toUpperCase() === TAG_PROD_GALPAO)) tags = [...tags, TAG_PROD_GALPAO];
      }
      if (origem === "aguardando_mercadoria") tags = tags.filter(t => !ehTagCompra(t));
      tags = tagsAoMudarColuna(tags, origem, destino, ehTerceirizado(alvo, origem));
      if (Object.keys(patch).length || tags.join("|") !== (alvo.tags ?? []).join("|")) {
        const { error } = await db.from("sistema_producao_itens").update({ ...patch, tags }).eq("id", alvo.producao_id);
        if (error) throw new Error(error.message || "Falha ao gravar as tags");
      }
      const obs = `Movido pelo assistente (${ctx.usuarioNome})`;
      await mudarStatus(alvo.producao_id, statusCanonicoDaColuna(destino), ctx.vendedorId, obs);
      // Itens agrupados andam juntos (mesma regra do PCP).
      if (alvo.grupo_id) {
        const { data: irmaos } = await db.from("vw_pcp").select("producao_id").eq("grupo_id", alvo.grupo_id);
        for (const i of (irmaos ?? []) as { producao_id: string }[]) {
          if (i.producao_id === alvo.producao_id || r.alvos.some(a => a.producao_id === i.producao_id)) continue;
          await mudarStatus(i.producao_id, statusCanonicoDaColuna(destino), ctx.vendedorId, "Movido junto com o grupo");
        }
      }
    }
    return `Pedido ${r.pedido}: ${r.alvos.length} produto(s) movido(s) para ${r.rotuloDestino}.`;
  }

  if (r.tipo === "resposta_teste") {
    for (const alvo of r.alvos) {
      const semFluxo = (alvo.tags ?? []).filter(t => !TAGS_FLUXO_TESTE.includes(t));
      const terc = classificarProducao(alvo) === "terceirizada";
      if (r.aprovado) {
        const { error } = await db.from("sistema_producao_itens").update({ tags: [...new Set([...semFluxo, TAG_TESTE_APROVADO])] }).eq("id", alvo.producao_id);
        if (error) throw new Error(error.message || "Falha ao gravar as tags");
        await mudarStatus(alvo.producao_id, statusCanonicoDaColuna(terc ? "em_producao_terceirizada" : "em_producao"), ctx.vendedorId,
          `Teste aprovado pelo cliente (assistente, ${ctx.usuarioNome})`);
      } else {
        // O motivo vira observação do produto no pedido (igual à recusa no PCP).
        const { data: prod } = await db.from("sistema_producao_itens").select("item_id").eq("id", alvo.producao_id).single();
        const { data: ped } = await db.from("sistema_pedidos").select("itens").eq("id", alvo.pedido_id).single();
        const itemId = prod?.item_id as string | undefined;
        const itens = (ped?.itens ?? []) as Record<string, unknown>[];
        if (itemId && itens.some(i => i.id === itemId)) {
          const nota = `TESTE RECUSADO (${new Date().toLocaleDateString("pt-BR")}): ${r.motivo}`;
          const novos = itens.map(i => i.id !== itemId ? i : { ...i, observacao: i.observacao ? `${i.observacao}\n${nota}` : nota });
          const { error } = await db.from("sistema_pedidos").update({ itens: novos }).eq("id", alvo.pedido_id);
          if (error) throw new Error(error.message || "Falha ao gravar o motivo no pedido");
        }
        const { error } = await db.from("sistema_producao_itens").update({ tags: [...new Set([...semFluxo, TAG_TESTE_RECUSADO])] }).eq("id", alvo.producao_id);
        if (error) throw new Error(error.message || "Falha ao gravar as tags");
        await mudarStatus(alvo.producao_id, statusCanonicoDaColuna(terc ? "teste_fisico_terceirizada" : "teste_fisico"), ctx.vendedorId,
          `Teste recusado pelo cliente: ${r.motivo}`);
      }
    }
    return r.aprovado
      ? `Teste aprovado no pedido ${r.pedido}: ${r.alvos.length} produto(s) foram para A Produzir.`
      : `Teste recusado no pedido ${r.pedido}: ${r.alvos.length} produto(s) voltaram para Aguardando Teste.`;
  }

  for (const alvo of r.alvos) {
    const { error } = await db.from("sistema_producao_itens")
      .update({
        volumes: { responsavel: ctx.usuarioNome, itens: r.volumes },
        tags: [...agruparVolumesEmTags(r.volumes), tagPagamentoExpedicao(alvo.pagamento_nome, alvo.pedido_pago_integral)],
      })
      .eq("id", alvo.producao_id);
    if (error) throw new Error(error.message || "Falha ao gravar os volumes");
    await mudarStatus(alvo.producao_id, statusCanonicoDaColuna("aguardando_coleta"), ctx.vendedorId,
      `Expedição registrada por ${ctx.usuarioNome} (assistente)`);
  }
  return `Volumes lançados no pedido ${r.pedido}; ${r.alvos.length} produto(s) foram para a Expedição.`;
}

