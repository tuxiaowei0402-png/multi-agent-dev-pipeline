import type { AgentStep, Run } from "@prisma/client";
import { runBuilderAgent } from "@/lib/agents/builder";
import { runPlannerAgent } from "@/lib/agents/planner";
import { runReviewerAgent } from "@/lib/agents/reviewer";
import { db } from "@/lib/db";
import { pipelineEventBus } from "@/lib/pipeline/event-bus";
import type {
  AgentRole,
  AgentStepDTO,
  PlannerOutput,
  ReviewerOutput,
  RunDTO,
  RunStatus,
  StepStatus,
} from "@/lib/types/pipeline";

export const MAX_FIX_ROUNDS = 2;

const globalForActiveRuns = globalThis as unknown as {
  activePipelineRuns: Map<string, AbortController> | undefined;
};

const activeRuns =
  globalForActiveRuns.activePipelineRuns ?? new Map<string, AbortController>();

if (process.env.NODE_ENV !== "production") {
  globalForActiveRuns.activePipelineRuns = activeRuns;
}

export function serializeStep(step: AgentStep): AgentStepDTO {
  return {
    id: step.id,
    runId: step.runId,
    iteration: step.iteration,
    agentRole: step.agentRole as AgentRole,
    status: step.status as StepStatus,
    outputJson: step.outputJson,
    codeSnapshot: step.codeSnapshot,
    durationMs: step.durationMs,
    createdAt: step.createdAt.toISOString(),
    completedAt: step.completedAt ? step.completedAt.toISOString() : null,
  };
}

export function serializeRun(run: Run & { steps?: AgentStep[] }): RunDTO {
  return {
    id: run.id,
    title: run.title,
    prompt: run.prompt,
    status: run.status as RunStatus,
    fixRound: run.fixRound,
    mode: run.mode,
    planJson: run.planJson,
    finalCode: run.finalCode,
    errorMessage: run.errorMessage,
    createdAt: run.createdAt.toISOString(),
    updatedAt: run.updatedAt.toISOString(),
    ...(run.steps ? { steps: run.steps.map(serializeStep) } : {}),
  };
}

export function isPipelineActive(runId: string): boolean {
  return activeRuns.has(runId);
}

export function cancelPipeline(runId: string): void {
  const controller = activeRuns.get(runId);
  if (controller) {
    controller.abort();
    activeRuns.delete(runId);
  }
}

export function startPipeline(runId: string): void {
  if (activeRuns.has(runId)) return;
  const controller = new AbortController();
  activeRuns.set(runId, controller);

  void executePipeline(runId, controller.signal).finally(() => {
    activeRuns.delete(runId);
  });
}

async function runExists(runId: string, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) return false;
  const found = await db.run.findUnique({ where: { id: runId }, select: { id: true } });
  return Boolean(found);
}

export async function executePipeline(runId: string, signal: AbortSignal): Promise<void> {
  const run = await db.run.findUnique({ where: { id: runId } });
  if (!run) return;

  const ensureAlive = async () => {
    if (!(await runExists(runId, signal))) {
      throw new Error("RUN_ABORTED");
    }
  };

  const setRunStatus = async (status: RunStatus, fixRound: number, title?: string) => {
    await ensureAlive();
    await db.run.update({
      where: { id: runId },
      data: { status, fixRound, ...(title ? { title } : {}) },
    });
    pipelineEventBus.emit(runId, {
      type: "run_status_changed",
      runId,
      status,
      fixRound,
      ...(title ? { title } : {}),
    });
  };

  const beginStep = async (agentRole: AgentRole, iteration: number) => {
    await ensureAlive();
    const step = await db.agentStep.create({
      data: {
        runId,
        agentRole,
        iteration,
        status: "RUNNING",
      },
    });
    pipelineEventBus.emit(runId, {
      type: "step_started",
      runId,
      step: serializeStep(step),
    });
    return { step, startedAt: Date.now() };
  };

  const endStep = async (
    stepId: string,
    startedAt: number,
    status: StepStatus,
    payload: { outputJson?: string; codeSnapshot?: string }
  ) => {
    await ensureAlive();
    const durationMs = Math.max(1, Date.now() - startedAt);
    const updated = await db.agentStep.update({
      where: { id: stepId },
      data: {
        status,
        durationMs,
        completedAt: new Date(),
        ...(payload.outputJson !== undefined ? { outputJson: payload.outputJson } : {}),
        ...(payload.codeSnapshot !== undefined ? { codeSnapshot: payload.codeSnapshot } : {}),
      },
    });
    pipelineEventBus.emit(runId, {
      type: "step_completed",
      runId,
      step: serializeStep(updated),
    });
    return updated;
  };

  let currentStepId: string | null = null;
  let currentStepStart = Date.now();

  try {
    // Stage 1: PlannerAgent
    await setRunStatus("PLANNING", 0);
    const planStep = await beginStep("PLANNER", 1);
    currentStepId = planStep.step.id;
    currentStepStart = planStep.startedAt;

    const plan: PlannerOutput = await runPlannerAgent(run.prompt);
    await ensureAlive();

    const planJson = JSON.stringify(plan);
    await db.run.update({
      where: { id: runId },
      data: { planJson, title: plan.appTitle },
    });
    await endStep(planStep.step.id, planStep.startedAt, "PASSED", {
      outputJson: planJson,
    });
    currentStepId = null;

    // Stage 2 & 3: BuilderAgent <-> ReviewerAgent (up to MAX_FIX_ROUNDS self-healing cycles)
    let previousCode: string | undefined;
    let reviewFeedback: ReviewerOutput | undefined;

    for (let iteration = 1; iteration <= MAX_FIX_ROUNDS + 1; iteration++) {
      const fixRound = iteration - 1;
      await setRunStatus(iteration === 1 ? "BUILDING" : "FIXING", fixRound, plan.appTitle);

      const buildStep = await beginStep("BUILDER", iteration);
      currentStepId = buildStep.step.id;
      currentStepStart = buildStep.startedAt;

      const generatedCode = await runBuilderAgent({
        prompt: run.prompt,
        plan,
        iteration,
        previousCode,
        reviewFeedback,
      });

      const builderSummary = JSON.stringify({
        iteration,
        notes:
          iteration === 1
            ? `基于产品规格生成初版单文件应用（${generatedCode.split("\n").length} 行）`
            : `已完成第 ${fixRound} 轮自愈重构，针对 ${reviewFeedback?.issues.length ?? 0} 项审查问题进行定向修复`,
        lineCount: generatedCode.split("\n").length,
        charCount: generatedCode.length,
      });

      await endStep(buildStep.step.id, buildStep.startedAt, "PASSED", {
        outputJson: builderSummary,
        codeSnapshot: generatedCode,
      });
      currentStepId = null;

      await setRunStatus("REVIEWING", fixRound, plan.appTitle);
      const reviewStep = await beginStep("REVIEWER", iteration);
      currentStepId = reviewStep.step.id;
      currentStepStart = reviewStep.startedAt;

      const review = await runReviewerAgent({
        prompt: run.prompt,
        plan,
        code: generatedCode,
        iteration,
      });

      const reviewJson = JSON.stringify(review);
      await endStep(
        reviewStep.step.id,
        reviewStep.startedAt,
        review.approved ? "PASSED" : "REJECTED",
        { outputJson: reviewJson }
      );
      currentStepId = null;

      if (review.approved) {
        await db.run.update({
          where: { id: runId },
          data: {
            status: "COMPLETED",
            fixRound,
            finalCode: generatedCode,
          },
        });
        pipelineEventBus.emit(runId, {
          type: "run_completed",
          runId,
          status: "COMPLETED",
          finalCode: generatedCode,
          fixRound,
        });
        return;
      }

      if (fixRound >= MAX_FIX_ROUNDS) {
        await db.run.update({
          where: { id: runId },
          data: {
            status: "COMPLETED_WITH_WARNINGS",
            fixRound,
            finalCode: generatedCode,
          },
        });
        pipelineEventBus.emit(runId, {
          type: "run_completed",
          runId,
          status: "COMPLETED_WITH_WARNINGS",
          finalCode: generatedCode,
          fixRound,
        });
        return;
      }

      previousCode = generatedCode;
      reviewFeedback = review;
    }
  } catch (err) {
    if (err instanceof Error && err.message === "RUN_ABORTED") {
      return;
    }
    const message = err instanceof Error ? err.message : String(err);

    if (currentStepId) {
      try {
        await db.agentStep.update({
          where: { id: currentStepId },
          data: {
            status: "FAILED",
            durationMs: Math.max(1, Date.now() - currentStepStart),
            completedAt: new Date(),
            outputJson: JSON.stringify({ error: message }),
          },
        });
      } catch {}
    }

    try {
      await db.run.update({
        where: { id: runId },
        data: { status: "FAILED", errorMessage: message },
      });
      pipelineEventBus.emit(runId, {
        type: "run_failed",
        runId,
        errorMessage: message,
      });
    } catch {}
  }
}
