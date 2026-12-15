import { z } from "zod";

export const RunStatusSchema = z.enum([
  "QUEUED",
  "PLANNING",
  "BUILDING",
  "REVIEWING",
  "FIXING",
  "COMPLETED",
  "COMPLETED_WITH_WARNINGS",
  "FAILED",
]);

export type RunStatus = z.infer<typeof RunStatusSchema>;

export const AgentRoleSchema = z.enum(["PLANNER", "BUILDER", "REVIEWER"]);
export type AgentRole = z.infer<typeof AgentRoleSchema>;

export const StepStatusSchema = z.enum(["RUNNING", "PASSED", "REJECTED", "FAILED"]);
export type StepStatus = z.infer<typeof StepStatusSchema>;

export const PlannerFeatureSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
});

export const PlannerUiStateSchema = z.object({
  state: z.string(),
  description: z.string(),
  transition: z.string(),
});

export const PlannerOutputSchema = z.object({
  appTitle: z.string().min(1),
  summary: z.string().min(1),
  designStyle: z.string().min(1),
  features: z.array(PlannerFeatureSchema).min(1),
  uiStates: z.array(PlannerUiStateSchema).min(1),
  edgeCases: z.array(z.string()).min(1),
  acceptanceCriteria: z.array(z.string()).min(1),
});

export type PlannerOutput = z.infer<typeof PlannerOutputSchema>;

export const ReviewIssueSchema = z.object({
  severity: z.enum(["critical", "major", "minor"]),
  category: z.enum(["syntax", "state", "ux", "style"]),
  location: z.string(),
  description: z.string(),
  fixSuggestion: z.string(),
});

export type ReviewIssue = z.infer<typeof ReviewIssueSchema>;

export const ReviewerOutputSchema = z.object({
  approved: z.boolean(),
  score: z.number().min(0).max(100),
  summary: z.string(),
  issues: z.array(ReviewIssueSchema),
  fixInstructions: z.string(),
});

export type ReviewerOutput = z.infer<typeof ReviewerOutputSchema>;

export interface BuilderSummary {
  iteration: number;
  notes: string;
  lineCount: number;
  charCount: number;
}

export interface AgentStepDTO {
  id: string;
  runId: string;
  iteration: number;
  agentRole: AgentRole;
  status: StepStatus;
  outputJson: string | null;
  codeSnapshot: string | null;
  durationMs: number | null;
  createdAt: string;
  completedAt: string | null;
}

export interface RunDTO {
  id: string;
  title: string;
  prompt: string;
  status: RunStatus;
  fixRound: number;
  mode: string;
  planJson: string | null;
  finalCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  steps?: AgentStepDTO[];
}

export type PipelineEvent =
  | {
      type: "snapshot";
      run: RunDTO;
    }
  | {
      type: "run_status_changed";
      runId: string;
      status: RunStatus;
      fixRound: number;
      title?: string;
    }
  | {
      type: "step_started";
      runId: string;
      step: AgentStepDTO;
    }
  | {
      type: "step_completed";
      runId: string;
      step: AgentStepDTO;
    }
  | {
      type: "run_completed";
      runId: string;
      status: "COMPLETED" | "COMPLETED_WITH_WARNINGS";
      finalCode: string;
      fixRound: number;
    }
  | {
      type: "run_failed";
      runId: string;
      errorMessage: string;
    };

export const CreateRunRequestSchema = z.object({
  prompt: z.string().trim().min(4, "请输入至少 4 个字的需求描述").max(1000, "需求描述请控制在 1000 字以内"),
});
