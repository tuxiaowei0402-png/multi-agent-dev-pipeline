"use client";

import {
  Compass,
  Code2,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from "lucide-react";
import type { RunDTO } from "@/lib/types/pipeline";

interface PipelineStepperProps {
  run: RunDTO | null;
}

export function PipelineStepper({ run }: PipelineStepperProps) {
  if (!run) {
    return (
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-3.5 text-xs text-slate-400">
        选择左侧历史任务或输入需求启动三阶段 Multi-Agent 协同流水线。
      </div>
    );
  }

  const plannerActive = run.status === "PLANNING";
  const builderActive = run.status === "BUILDING" || run.status === "FIXING";
  const reviewerActive = run.status === "REVIEWING";
  const isDone = run.status === "COMPLETED" || run.status === "COMPLETED_WITH_WARNINGS";

  const steps = run.steps ?? [];
  const plannerDone = steps.some((s) => s.agentRole === "PLANNER" && s.status === "PASSED");
  const builderDone =
    steps.some((s) => s.agentRole === "BUILDER" && s.status === "PASSED") && !builderActive;
  const reviewerPassed = steps.some((s) => s.agentRole === "REVIEWER" && s.status === "PASSED");

  const stageClass = (active: boolean, done: boolean) => {
    if (active) {
      return "border-indigo-500 bg-indigo-500/15 text-indigo-200 shadow-sm shadow-indigo-500/10";
    }
    if (done) {
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-300";
    }
    return "border-slate-800 bg-slate-900/60 text-slate-500";
  };

  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-200">{run.title}</span>
          {run.fixRound > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-medium text-amber-300">
              <RefreshCw className={`w-2.5 h-2.5 ${builderActive || reviewerActive ? "animate-spin" : ""}`} />
              自愈循环 第 {run.fixRound}/2 轮
            </span>
          )}
        </div>

        <div className="text-[11px]">
          {run.status === "COMPLETED" && (
            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              审查通过 · 可预览下载
            </span>
          )}
          {run.status === "COMPLETED_WITH_WARNINGS" && (
            <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
              <AlertTriangle className="w-3.5 h-3.5" />
              达修复上限 · 附带告警交付
            </span>
          )}
          {run.status === "FAILED" && (
            <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
              <XCircle className="w-3.5 h-3.5" />
              执行中断
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className={`rounded-lg border px-2.5 py-2 flex items-center gap-2 transition ${stageClass(plannerActive, plannerDone)}`}>
          <Compass className={`w-4 h-4 shrink-0 ${plannerActive ? "animate-pulse" : ""}`} />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold truncate">1. Planner</div>
            <div className="text-[10px] opacity-80 truncate">拆解规格 JSON</div>
          </div>
        </div>

        <div className={`rounded-lg border px-2.5 py-2 flex items-center gap-2 transition ${stageClass(builderActive, builderDone || isDone)}`}>
          <Code2 className={`w-4 h-4 shrink-0 ${builderActive ? "animate-pulse" : ""}`} />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold truncate">2. Builder</div>
            <div className="text-[10px] opacity-80 truncate">
              {run.status === "FIXING" ? "定向重写修复" : "单文件应用编码"}
            </div>
          </div>
        </div>

        <div className={`rounded-lg border px-2.5 py-2 flex items-center gap-2 transition ${stageClass(reviewerActive, reviewerPassed)}`}>
          <ShieldCheck className={`w-4 h-4 shrink-0 ${reviewerActive ? "animate-pulse" : ""}`} />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold truncate">3. Reviewer</div>
            <div className="text-[10px] opacity-80 truncate">QA 审查与打回</div>
          </div>
        </div>
      </div>
    </div>
  );
}
