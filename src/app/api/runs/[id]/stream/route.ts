import { db } from "@/lib/db";
import { pipelineEventBus } from "@/lib/pipeline/event-bus";
import {
  isPipelineActive,
  serializeRun,
  startPipeline,
} from "@/lib/pipeline/orchestrator";
import type { PipelineEvent } from "@/lib/types/pipeline";

const TERMINAL_STATUSES = new Set([
  "COMPLETED",
  "COMPLETED_WITH_WARNINGS",
  "FAILED",
]);

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const run = await db.run.findUnique({
    where: { id },
    include: {
      steps: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!run) {
    return new Response(JSON.stringify({ error: "Run not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  let currentRun = run;
  if (!TERMINAL_STATUSES.has(currentRun.status) && !isPipelineActive(id)) {
    if (currentRun.status === "QUEUED") {
      startPipeline(id);
    } else {
      currentRun = await db.run.update({
        where: { id },
        data: {
          status: "FAILED",
          errorMessage: "服务进程重启导致流水线中断，请重新发起任务",
        },
        include: { steps: { orderBy: { createdAt: "asc" } } },
      });
    }
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;

      const sendEvent = (event: PipelineEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          closed = true;
        }
      };

      const closeStream = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {}
      };

      // Send initial DB snapshot immediately so reconnect/refresh restores full state
      sendEvent({ type: "snapshot", run: serializeRun(currentRun) });

      if (TERMINAL_STATUSES.has(currentRun.status)) {
        closeStream();
        return;
      }

      const heartbeat = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          closed = true;
        }
      }, 15_000);

      const unsubscribe = pipelineEventBus.subscribe(id, (event) => {
        sendEvent(event);
        if (event.type === "run_completed" || event.type === "run_failed") {
          clearInterval(heartbeat);
          unsubscribe();
          closeStream();
        }
      });

      request.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        closeStream();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
