import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlannerOutput, ReviewerOutput } from "@/lib/types/pipeline";

const fakeRuns = new Map<string, Record<string, unknown>>();
const fakeSteps = new Map<string, Record<string, unknown>>();
let seq = 0;

vi.mock("@/lib/db", () => ({
  db: {
    run: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return fakeRuns.get(where.id) ?? null;
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const existing = fakeRuns.get(where.id);
          if (!existing) throw new Error("Run not found");
          const updated = { ...existing, ...data, updatedAt: new Date() };
          fakeRuns.set(where.id, updated);
          return updated;
        }
      ),
    },
    agentStep: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const id = `step_${++seq}`;
        const row = {
          id,
          createdAt: new Date(),
          completedAt: null,
          durationMs: null,
          outputJson: null,
          codeSnapshot: null,
          ...data,
        };
        fakeSteps.set(id, row);
        return row;
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const existing = fakeSteps.get(where.id);
          if (!existing) throw new Error("Step not found");
          const updated = { ...existing, ...data };
          fakeSteps.set(where.id, updated);
          return updated;
        }
      ),
    },
  },
}));

const mockPlan: PlannerOutput = {
  appTitle: "测试待办看板",
  summary: "测试规格摘要",
  designStyle: "极简深色",
  features: [{ id: "F1", name: "任务列表", description: "支持增删改" }],
  uiStates: [{ state: "tasks", description: "任务集合", transition: "表单添加" }],
  edgeCases: ["空输入拦截"],
  acceptanceCriteria: ["无控制台报错"],
};

const runPlannerMock = vi.fn(async () => mockPlan);
const runBuilderMock = vi.fn(async ({ iteration }: { iteration: number }) => {
  return `<!DOCTYPE html><html><head></head><body><div id="root">v${iteration}</div><script>console.log(${iteration})</script></body></html>`;
});
const runReviewerMock = vi.fn<() => Promise<ReviewerOutput>>();

vi.mock("@/lib/agents/planner", () => ({
  runPlannerAgent: () => runPlannerMock(),
}));

vi.mock("@/lib/agents/builder", () => ({
  runBuilderAgent: (input: { iteration: number }) => runBuilderMock(input),
}));

vi.mock("@/lib/agents/reviewer", () => ({
  runReviewerAgent: () => runReviewerMock(),
}));

import { executePipeline } from "@/lib/pipeline/orchestrator";

describe("pipeline orchestrator self-healing state machine", () => {
  beforeEach(() => {
    fakeRuns.clear();
    fakeSteps.clear();
    seq = 0;
    vi.clearAllMocks();
    fakeRuns.set("run_1", {
      id: "run_1",
      title: "初始标题",
      prompt: "做一个极简待办看板",
      status: "QUEUED",
      fixRound: 0,
      mode: "demo",
      planJson: null,
      finalCode: null,
      errorMessage: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });

  it("completes in 1 round when Reviewer approves on iteration 1", async () => {
    runReviewerMock.mockResolvedValueOnce({
      approved: true,
      score: 95,
      summary: "一次通过",
      issues: [],
      fixInstructions: "",
    });

    await executePipeline("run_1", new AbortController().signal);

    const run = fakeRuns.get("run_1")!;
    expect(run.status).toBe("COMPLETED");
    expect(run.fixRound).toBe(0);
    expect(String(run.finalCode)).toContain(">v1<");
    expect(fakeSteps.size).toBe(3); // 1 Planner + 1 Builder + 1 Reviewer
  });

  it("triggers Builder self-healing when Reviewer rejects round 1 and passes round 2", async () => {
    runReviewerMock
      .mockResolvedValueOnce({
        approved: false,
        score: 62,
        summary: "存在空输入漏洞",
        issues: [
          {
            severity: "major",
            category: "ux",
            location: "Form",
            description: "缺少空输入提示",
            fixSuggestion: "补充 error 状态",
          },
        ],
        fixInstructions: "添加空输入校验",
      })
      .mockResolvedValueOnce({
        approved: true,
        score: 96,
        summary: "修复后通过",
        issues: [],
        fixInstructions: "",
      });

    await executePipeline("run_1", new AbortController().signal);

    const run = fakeRuns.get("run_1")!;
    expect(run.status).toBe("COMPLETED");
    expect(run.fixRound).toBe(1);
    expect(String(run.finalCode)).toContain(">v2<");
    expect(runBuilderMock).toHaveBeenCalledTimes(2);
    expect(fakeSteps.size).toBe(5); // 1 Planner + 2 Builder + 2 Reviewer
  });

  it("stops after max 2 fix rounds with COMPLETED_WITH_WARNINGS if still rejected", async () => {
    const rejectResult: ReviewerOutput = {
      approved: false,
      score: 70,
      summary: "仍有次要边界问题",
      issues: [
        {
          severity: "major",
          category: "state",
          location: "List",
          description: "未处理超长文本截断",
          fixSuggestion: "增加 truncate 样式",
        },
      ],
      fixInstructions: "增加 truncate",
    };
    runReviewerMock
      .mockResolvedValueOnce(rejectResult)
      .mockResolvedValueOnce(rejectResult)
      .mockResolvedValueOnce(rejectResult);

    await executePipeline("run_1", new AbortController().signal);

    const run = fakeRuns.get("run_1")!;
    expect(run.status).toBe("COMPLETED_WITH_WARNINGS");
    expect(run.fixRound).toBe(2);
    expect(String(run.finalCode)).toContain(">v3<");
    expect(runBuilderMock).toHaveBeenCalledTimes(3); // initial + 2 fix rounds
    expect(fakeSteps.size).toBe(7); // 1 Planner + 3 Builder + 3 Reviewer
  });
});
