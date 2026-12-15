import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getLlmConfig } from "@/lib/llm/client";
import { serializeRun, startPipeline } from "@/lib/pipeline/orchestrator";
import { CreateRunRequestSchema } from "@/lib/types/pipeline";

export async function GET() {
  const runs = await db.run.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      steps: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  const { isDemoMode, provider, model } = getLlmConfig();
  return NextResponse.json({
    runs: runs.map(serializeRun),
    runtimeInfo: { isDemoMode, provider, model },
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreateRunRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "请求参数不合法" },
        { status: 400 }
      );
    }

    const prompt = parsed.data.prompt;
    const { isDemoMode } = getLlmConfig();
    const fallbackTitle = prompt.length > 28 ? `${prompt.slice(0, 28)}...` : prompt;

    const run = await db.run.create({
      data: {
        prompt,
        title: fallbackTitle,
        status: "QUEUED",
        mode: isDemoMode ? "demo" : "live",
      },
      include: { steps: true },
    });

    startPipeline(run.id);

    return NextResponse.json({ run: serializeRun(run) }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "创建流水线任务失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
