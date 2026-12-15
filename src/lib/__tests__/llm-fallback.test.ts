import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withDemoFallback } from "@/lib/llm/client";

describe("LLM fallback and resilience", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("uses demo path directly when LLM_API_KEY is empty", async () => {
    process.env.LLM_API_KEY = "";
    process.env.DEMO_MODE = "false";

    const liveFn = vi.fn(async () => "live");
    const demoFn = vi.fn(() => "demo");

    const result = await withDemoFallback("TestAgent", liveFn, demoFn);
    expect(result).toBe("demo");
    expect(liveFn).not.toHaveBeenCalled();
  });

  it("falls back to demo simulator when live LLM throws a network/timeout error and DEMO_FALLBACK_ON_ERROR is enabled", async () => {
    process.env.LLM_API_KEY = "sk-test-key";
    process.env.DEMO_MODE = "false";
    process.env.DEMO_FALLBACK_ON_ERROR = "true";

    const liveFn = vi.fn(async () => {
      throw new Error("fetch failed: ECONNREFUSED");
    });
    const demoFn = vi.fn(() => "demo-fallback");

    const result = await withDemoFallback("TestAgent", liveFn, demoFn);
    expect(result).toBe("demo-fallback");
    expect(liveFn).toHaveBeenCalledTimes(1);
    expect(demoFn).toHaveBeenCalledTimes(1);
  });

  it("rethrows error when DEMO_FALLBACK_ON_ERROR is explicitly false", async () => {
    process.env.LLM_API_KEY = "sk-test-key";
    process.env.DEMO_MODE = "false";
    process.env.DEMO_FALLBACK_ON_ERROR = "false";

    const liveFn = vi.fn(async () => {
      throw new Error("OpenAI-compatible API 401: Unauthorized");
    });
    const demoFn = vi.fn(() => "demo-fallback");

    await expect(withDemoFallback("TestAgent", liveFn, demoFn)).rejects.toThrow("401");
    expect(demoFn).not.toHaveBeenCalled();
  });
});
