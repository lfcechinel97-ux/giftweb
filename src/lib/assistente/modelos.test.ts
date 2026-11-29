// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";
import { describe, expect, it, vi } from "vitest";

const source = readFileSync("supabase/functions/assistente/index.ts", "utf8")
  .replace(/^import .+;$/gm, "");
const compiled = transpileModule(source, {
  compilerOptions: { module: ModuleKind.None, target: ScriptTarget.ES2022 },
}).outputText;

async function invoke(gatewayStatus = 200, auth = true) {
  let handler: ((req: Request) => Promise<Response>) | undefined;
  class MockGatewayError extends Error {
    httpStatus = gatewayStatus;
  }
  const fetch = vi.fn(async () => {
    if (gatewayStatus !== 200) throw new MockGatewayError("model unavailable");
    return { choices: [{ message: { role: "assistant", content: "OK" } }] };
  });
  const log = vi.fn();
  runInNewContext(compiled, {
    serve: (fn: typeof handler) => { handler = fn; },
    Deno: { env: { get: (key: string) => key === "ASSISTENTE_MODELO" ? "nonexistent/model" : "test" } },
    createClient: () => ({
      auth: { getUser: async () => ({ data: { user: { id: "test", email: "test@example.test" } } }) },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "test", nome: "Teste", pausado: false } }) }) }) }),
    }),
    generateChatCompletion: fetch, GatewayError: MockGatewayError,
    Response, console: { log, warn: vi.fn(), error: vi.fn() },
  });
  if (!handler) throw new Error("Handler não registrado");
  const response = await handler(new Request("https://example.test/assistente", {
    method: "POST",
    headers: auth ? { Authorization: "Bearer test" } : {},
    body: JSON.stringify({ mensagens: [{ role: "user", content: "Olá" }] }),
  }));
  return { response, fetch, log };
}

describe("seleção de modelo do assistente", () => {
  it("usa somente GPT-5 nano, ignorando overrides não verificados", async () => {
    const { fetch } = await invoke();
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith(expect.objectContaining({ model: "openai/gpt-5-nano" }), { maxRetries: 0 });
  });

  it("preserva o limite de 1200 tokens com raciocínio mínimo", async () => {
    const { fetch } = await invoke();
    expect(fetch).toHaveBeenCalledWith(expect.objectContaining({ max_completion_tokens: 1200, reasoning_effort: "minimal" }), { maxRetries: 0 });
  });

  it("registra o modelo que respondeu com sucesso", async () => {
    const { response, log } = await invoke();
    expect(response.status).toBe(200);
    expect(log).toHaveBeenCalledWith("[assistente] modelo usado:", "openai/gpt-5-nano");
  });

  it("não tenta Gemini ou outro modelo quando o gateway recusa o principal", async () => {
    const { response, fetch, log } = await invoke(404);
    expect(response.status).toBe(502);
    expect(fetch).toHaveBeenCalledOnce();
    expect(log).not.toHaveBeenCalled();
  });

  it.each([402, 429])("preserva erro %i sem trocar modelo", async (status) => {
    const { response, fetch } = await invoke(status);
    expect(response.status).toBe(status);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("recusa chamadas sem sessão antes de chamar o modelo", async () => {
    const { response, fetch } = await invoke(200, false);
    expect(response.status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
});