import { z } from "zod";

export interface LlmConfig {
  provider: "openai" | "gemini";
  apiKey: string;
  baseUrl: string;
  model: string;
  isDemoMode: boolean;
  fallbackOnError: boolean;
  timeoutMs: number;
}

export function getLlmConfig(): LlmConfig {
  const forceDemo = process.env.DEMO_MODE === "true";
  const apiKey = (process.env.LLM_API_KEY ?? "").trim();
  const provider = process.env.LLM_PROVIDER === "gemini" ? "gemini" : "openai";
  const baseUrl = (
    process.env.LLM_BASE_URL ??
    (provider === "gemini"
      ? "https://generativelanguage.googleapis.com/v1beta"
      : "https://api.openai.com/v1")
  ).replace(/\/+$/, "");
  const model =
    process.env.LLM_MODEL ??
    (provider === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini");
  const fallbackOnError = process.env.DEMO_FALLBACK_ON_ERROR !== "false";
  const parsedTimeout = Number(process.env.LLM_TIMEOUT_MS ?? 60_000);
  const timeoutMs =
    Number.isFinite(parsedTimeout) && parsedTimeout >= 1000 ? parsedTimeout : 60_000;

  return {
    provider,
    apiKey,
    baseUrl,
    model,
    isDemoMode: forceDemo || apiKey.length === 0,
    fallbackOnError,
    timeoutMs,
  };
}

export async function withDemoFallback<T>(
  agentLabel: string,
  liveFn: () => Promise<T>,
  demoFn: () => Promise<T> | T
): Promise<T> {
  const config = getLlmConfig();
  if (config.isDemoMode) {
    return demoFn();
  }

  try {
    return await liveFn();
  } catch (err) {
    if (!config.fallbackOnError) {
      throw err;
    }
    const reason = err instanceof Error ? err.message : String(err);
    console.warn(`[${agentLabel}] Live LLM failed (${reason}); falling back to Demo simulator.`);
    return demoFn();
  }
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

export async function callLlmText(params: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  jsonMode?: boolean;
}): Promise<string> {
  const config = getLlmConfig();
  if (config.isDemoMode) {
    throw new Error("LLM called while running in DEMO_MODE");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    if (config.provider === "gemini") {
      const url = `${config.baseUrl}/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: params.systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: params.userPrompt }] }],
          generationConfig: {
            temperature: params.temperature ?? 0.3,
            ...(params.jsonMode ? { responseMimeType: "application/json" } : {}),
          },
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Gemini API ${res.status}: ${errBody.slice(0, 300)}`);
      }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text !== "string" || !text.trim()) {
        throw new Error("Gemini API returned empty content");
      }
      return text;
    }

    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        temperature: params.temperature ?? 0.3,
        ...(params.jsonMode ? { response_format: { type: "json_object" } } : {}),
        messages: [
          { role: "system", content: params.systemPrompt },
          { role: "user", content: params.userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`OpenAI-compatible API ${res.status}: ${errBody.slice(0, 300)}`);
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      throw new Error("LLM API returned empty content");
    }
    return text;
  } finally {
    clearTimeout(timeout);
  }
}

export async function callLlmJson<T>(params: {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  temperature?: number;
}): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await callLlmText({
      systemPrompt: params.systemPrompt,
      userPrompt:
        attempt === 0
          ? params.userPrompt
          : `${params.userPrompt}\n\n[重要] 上一次返回未通过 JSON Schema 校验（${String(lastError)}），请严格输出合法纯 JSON 对象，不要包含额外解释文本。`,
      temperature: params.temperature ?? 0.2,
      jsonMode: true,
    });

    try {
      const parsed = JSON.parse(extractJsonObject(raw));
      return params.schema.parse(parsed);
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`Structured JSON validation failed: ${String(lastError)}`);
}
