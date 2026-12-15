"use client";

import { useState } from "react";
import {
  Compass,
  Code2,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  ChevronRight,
  Eye,
  Bug,
} from "lucide-react";
import type {
  AgentStepDTO,
  BuilderSummary,
  PlannerOutput,
  ReviewerOutput,
} from "@/lib/types/pipeline";

interface AgentTimelineProps {
  steps: AgentStepDTO[];
  selectedCodeStepId: string | null;
  onSelectCodeSnapshot: (stepId: string, code: string) => void;
  errorMessage?: string | null;
}

function safeJsonParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function StepStatusPill({ status }: { status: AgentStepDTO["status"] }) {
  if (status === "RUNNING") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium text-indigo-300">
        <Loader2 className="w-3 h-3 animate-spin" />
        执行中
      </span>
    );
  }
  if (status === "PASSED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
        <CheckCircle2 className="w-3 h-3" />
        通过
      </span>
    );
  }
  if (status === "REJECTED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
        <Bug className="w-3 h-3" />
        打回修复
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-300">
      <XCircle className="w-3 h-3" />
      失败
    </span>
  );
}

function StepCard({
  step,
  defaultOpen,
  isSelectedCode,
  onSelectCodeSnapshot,
}: {
  step: AgentStepDTO;
  defaultOpen: boolean;
  isSelectedCode: boolean;
  onSelectCodeSnapshot: (stepId: string, code: string) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);

  const roleMeta = {
    PLANNER: {
      title: "PlannerAgent · 产品架构师",
      icon: Compass,
      accent: "text-cyan-400 border-cyan-500/30 bg-cyan-500/10",
    },
    BUILDER: {
      title:
        step.iteration === 1
          ? "BuilderAgent · 初版编码 (v1)"
          : `BuilderAgent · 自愈修复 (v${step.iteration})`,
      icon: Code2,
      accent: "text-indigo-400 border-indigo-500/30 bg-indigo-500/10",
    },
    REVIEWER: {
      title: `ReviewerAgent · QA 审查 (第 ${step.iteration} 轮)`,
      icon: ShieldCheck,
      accent: "text-amber-400 border-amber-500/30 bg-amber-500/10",
    },
  }[step.agentRole];

  const Icon = roleMeta.icon;
  const plan = step.agentRole === "PLANNER" ? safeJsonParse<PlannerOutput>(step.outputJson) : null;
  const buildInfo =
    step.agentRole === "BUILDER" ? safeJsonParse<BuilderSummary>(step.outputJson) : null;
  const review =
    step.agentRole === "REVIEWER" ? safeJsonParse<ReviewerOutput>(step.outputJson) : null;

  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-slate-800/40 transition"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`h-6 w-6 rounded-lg border flex items-center justify-center shrink-0 ${roleMeta.accent}`}>
            <Icon className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-100 truncate">
              {roleMeta.title}
            </div>
            {step.durationMs && (
              <div className="text-[10px] text-slate-500">
                耗时 {(step.durationMs / 1000).toFixed(2)}s
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <StepStatusPill status={step.status} />
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
          )}
        </div>
      </button>

      {open && (
        <div className="border-t border-slate-800/80 px-3.5 py-3 text-xs space-y-3 bg-slate-950/40">
          {step.status === "RUNNING" && (
            <p className="text-slate-400 animate-pulse">
              正在执行当前阶段产物生成与结构校验...
            </p>
          )}

          {plan && (
            <div className="space-y-2.5">
              <p className="text-slate-300 leading-relaxed">{plan.summary}</p>
              <div className="text-[11px] text-slate-400">
                视觉风格：<span className="text-slate-200">{plan.designStyle}</span>
              </div>
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-slate-400">核心功能拆解</div>
                <div className="grid gap-1.5">
                  {plan.features.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-lg bg-slate-900/90 border border-slate-800/80 px-2.5 py-1.5"
                    >
                      <span className="font-medium text-cyan-300 mr-1.5">[{f.id}] {f.name}</span>
                      <span className="text-slate-400">{f.description}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-slate-400">边界条件与验收要点</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-300">
                  {plan.edgeCases.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {buildInfo && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-slate-200">{buildInfo.notes}</p>
                <p className="text-[11px] text-slate-500">
                  代码规模：{buildInfo.lineCount} 行 · {buildInfo.charCount} 字符
                </p>
              </div>
              {step.codeSnapshot && (
                <button
                  type="button"
                  onClick={() => onSelectCodeSnapshot(step.id, step.codeSnapshot!)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                    isSelectedCode
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  {isSelectedCode ? "当前预览此版" : `预览 v${step.iteration}`}
                </button>
              )}
            </div>
          )}

          {review && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-slate-200 font-medium">{review.summary}</p>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold shrink-0 ${
                    review.approved
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-amber-500/15 text-amber-300"
                  }`}
                >
                  评分 {review.score}/100
                </span>
              </div>

              {review.issues.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-amber-300">
                    审查发现的问题清单（{review.issues.length} 项）
                  </div>
                  {review.issues.map((issue, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-2.5 space-y-1"
                    >
                      <div className="flex items-center gap-2 text-[11px]">
                        <span
                          className={`uppercase font-bold px-1.5 py-0.5 rounded text-[10px] ${
                            issue.severity === "critical"
                              ? "bg-rose-500/20 text-rose-300"
                              : issue.severity === "major"
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-slate-700 text-slate-300"
                          }`}
                        >
                          {issue.severity}
                        </span>
                        <span className="text-slate-400 font-mono">{issue.location}</span>
                      </div>
                      <p className="text-slate-200">{issue.description}</p>
                      <p className="text-[11px] text-emerald-300/90">
                        修复方案：{issue.fixSuggestion}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {review.fixInstructions && (
                <div className="rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2 text-[11px] text-slate-300">
                  <span className="text-indigo-300 font-medium">流转修复指令：</span>
                  {review.fixInstructions}
                </div>
              )}
            </div>
          )}

          {step.status === "FAILED" && step.outputJson && (
            <pre className="rounded-lg bg-rose-950/40 border border-rose-500/30 p-2 text-[11px] text-rose-300 whitespace-pre-wrap">
              {step.outputJson}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

export function AgentTimeline({
  steps,
  selectedCodeStepId,
  onSelectCodeSnapshot,
  errorMessage,
}: AgentTimelineProps) {
  return (
    <div className="space-y-2.5">
      {steps.map((step, index) => (
        <StepCard
          key={step.id}
          step={step}
          defaultOpen={index >= steps.length - 2}
          isSelectedCode={step.id === selectedCodeStepId}
          onSelectCodeSnapshot={onSelectCodeSnapshot}
        />
      ))}

      {errorMessage && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          <div className="font-semibold mb-1">流水线异常中止</div>
          <div className="text-rose-300/90">{errorMessage}</div>
        </div>
      )}
    </div>
  );
}
