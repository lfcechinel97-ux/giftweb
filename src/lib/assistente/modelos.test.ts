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
  const fetch = vi.fn(async () => new Response(JSON.stringify(
    gatewayStatus === 200
      ? { choices: [{ message: { role: "assistant", content: "OK" } }] }
      : { error: "model unavailable" },
  ), { status: gatewayStatus }));
  const log = vi.fn();
  runInNewContext(compiled, {
    serve: (fn: typeof handler) => { handler = fn; },
    Deno: { env: { get: (key: string) => key === "ASSISTENTE_MODELO" ? "nonexistent/model" : "test" } },
    createClient: () => ({
      auth: { getUser: async () => ({ data: { user: { id: "test", email: "test@example.test" } } }) },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "test", nome: "Teste", pausado: false } }) }) }) }),
    }),
    fetch, Response, console: { log, warn: vi.fn(), error: vi.fn() },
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
  it("usa Gemini 3.1 Flash-Lite, ignorando overrides não verificados", async () => {
    const { fetch } = await invoke();
    expect(fetch).toHaveBeenCalledOnce();
    const request = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(request[1].body)).model).toBe("google/gemini-3.1-flash-lite");
  });

  it("registra o modelo que respondeu com sucesso", async () => {
    const { response, log } = await invoke();
    expect(response.status).toBe(200);
    expect(log).toHaveBeenCalledWith("[assistente] modelo usado:", "google/gemini-3.1-flash-lite");
  });

  it("não tenta o modelo aposentado quando o gateway recusa o principal", async () => {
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