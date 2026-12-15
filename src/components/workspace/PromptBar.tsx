"use client";

import { Loader2, Play, Cpu } from "lucide-react";
import { PresetChips } from "./PresetChips";

interface PromptBarProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  onSubmit: (promptText?: string) => void;
  isSubmitting: boolean;
  runtimeInfo: { isDemoMode: boolean; provider: string; model: string } | null;
}

export function PromptBar({
  prompt,
  onPromptChange,
  onSubmit,
  isSubmitting,
  runtimeInfo,
}: PromptBarProps) {
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isSubmitting) return;
    onSubmit(prompt);
  };

  return (
    <div className="border-b border-slate-800/90 bg-slate-950/90 px-5 py-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white font-bold text-xs shadow">
            MA
          </div>
          <div>
            <h1 className="text-sm font-semibold text-slate-100 tracking-tight">
              多 Agent 协同开发与审查台
            </h1>
            <p className="text-[11px] text-slate-400">
              Planner 拆需求 → Builder 写应用 → Reviewer 审查并触发自愈修复
            </p>
          </div>
        </div>

        {runtimeInfo && (
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              runtimeInfo.isDemoMode
                ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
            }`}
            title={
              runtimeInfo.isDemoMode
                ? "未检测到 LLM_API_KEY 或已开启 DEMO_MODE，当前使用内置多阶段自愈模拟引擎"
                : `已连接 ${runtimeInfo.provider} (${runtimeInfo.model})`
            }
          >
            <Cpu className="w-3 h-3" />
            {runtimeInfo.isDemoMode
              ? "Demo 自愈模拟模式"
              : `Live LLM · ${runtimeInfo.model}`}
          </div>
        )}
      </div>

      <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          placeholder="输入一句话产品需求，例如：做一个带番茄钟和任务统计的极简待办看板..."
          className="flex-1 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/40"
        />
        <button
          type="submit"
          disabled={isSubmitting || prompt.trim().length < 4}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition shrink-0 shadow-sm"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              启动流水线...
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              开始协同开发
            </>
          )}
        </button>
      </form>

      <PresetChips
        disabled={isSubmitting}
        onSelectPreset={(presetPrompt) => {
          onPromptChange(presetPrompt);
          onSubmit(presetPrompt);
        }}
      />
    </div>
  );
}
