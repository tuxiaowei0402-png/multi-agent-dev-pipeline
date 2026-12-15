"use client";

import { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  Plus,
  Trash2,
  History,
  RefreshCw,
} from "lucide-react";
import type { RunDTO } from "@/lib/types/pipeline";

interface HistorySidebarProps {
  runs: RunDTO[];
  activeRunId: string | null;
  onSelectRun: (runId: string) => void;
  onDeleteRun: (runId: string) => void;
  onNewRun: () => void;
}

function StatusBadge({ run }: { run: RunDTO }) {
  if (run.status === "COMPLETED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
        <CheckCircle2 className="w-3 h-3" />
        {run.fixRound > 0 ? `自愈${run.fixRound}轮` : "1轮通过"}
      </span>
    );
  }
  if (run.status === "COMPLETED_WITH_WARNINGS") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
        <AlertTriangle className="w-3 h-3" />
        带告警完成
      </span>
    );
  }
  if (run.status === "FAILED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-300">
        <XCircle className="w-3 h-3" />
        执行失败
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-medium text-indigo-300">
      <Loader2 className="w-3 h-3 animate-spin" />
      流水线中
    </span>
  );
}

export function HistorySidebar({
  runs,
  activeRunId,
  onSelectRun,
  onDeleteRun,
  onNewRun,
}: HistorySidebarProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <aside className="w-full lg:w-64 xl:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800/90 bg-slate-950/70 flex flex-col max-h-60 lg:max-h-none">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/80">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
          <History className="w-3.5 h-3.5 text-slate-400" />
          历史任务 ({runs.length})
        </div>
        <button
          type="button"
          onClick={onNewRun}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition"
        >
          <Plus className="w-3 h-3" />
          新建
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {runs.length === 0 ? (
          <div className="text-center py-8 px-3 text-xs text-slate-500 space-y-1">
            <p>暂无历史开发记录</p>
            <p>点击上方“一键体验示例”立即生成</p>
          </div>
        ) : (
          runs.map((run) => {
            const isActive = run.id === activeRunId;
            const isConfirming = confirmDeleteId === run.id;
            return (
              <div
                key={run.id}
                onClick={() => onSelectRun(run.id)}
                className={`group rounded-xl border p-2.5 cursor-pointer transition ${
                  isActive
                    ? "border-indigo-500/60 bg-indigo-500/10"
                    : "border-slate-800/70 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs font-medium text-slate-100 line-clamp-1">
                    {run.title}
                  </h3>
                  {!isConfirming && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteId(run.id);
                      }}
                      className="opacity-60 hover:opacity-100 text-slate-400 hover:text-rose-400 p-0.5 rounded transition shrink-0"
                      title="删除任务"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-slate-400 line-clamp-1 mt-1">
                  {run.prompt}
                </p>

                <div className="flex items-center justify-between mt-2 gap-1">
                  <StatusBadge run={run} />
                  {run.fixRound > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500">
                      <RefreshCw className="w-2.5 h-2.5" />
                      {run.fixRound}次修复
                    </span>
                  )}
                </div>

                {isConfirming && (
                  <div
                    className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-end gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="text-[11px] text-slate-400 hover:text-slate-200 px-2 py-0.5 rounded bg-slate-800"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteId(null);
                        onDeleteRun(run.id);
                      }}
                      className="text-[11px] text-white px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500"
                    >
                      确认删除
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
