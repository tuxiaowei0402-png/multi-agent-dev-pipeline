import { EventEmitter } from "events";
import type { PipelineEvent } from "@/lib/types/pipeline";

class PipelineEventBus {
  private emitters = new Map<string, EventEmitter>();

  private getEmitter(runId: string): EventEmitter {
    let emitter = this.emitters.get(runId);
    if (!emitter) {
      emitter = new EventEmitter();
      emitter.setMaxListeners(50);
      this.emitters.set(runId, emitter);
    }
    return emitter;
  }

  emit(runId: string, event: PipelineEvent): void {
    this.getEmitter(runId).emit("event", event);
  }

  subscribe(runId: string, listener: (event: PipelineEvent) => void): () => void {
    const emitter = this.getEmitter(runId);
    emitter.on("event", listener);
    return () => {
      emitter.off("event", listener);
      if (emitter.listenerCount("event") === 0) {
        this.emitters.delete(runId);
      }
    };
  }
}

const globalForBus = globalThis as unknown as {
  pipelineEventBus: PipelineEventBus | undefined;
};

export const pipelineEventBus =
  globalForBus.pipelineEventBus ?? new PipelineEventBus();

if (process.env.NODE_ENV !== "production") {
  globalForBus.pipelineEventBus = pipelineEventBus;
}
