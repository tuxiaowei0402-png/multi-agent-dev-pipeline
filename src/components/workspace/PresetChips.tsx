"use client";

import { Sparkles } from "lucide-react";
import { PRESET_PROMPTS } from "@/lib/presets";

interface PresetChipsProps {
  disabled?: boolean;
  onSelectPreset: (prompt: string) => void;
}

export function PresetChips({ disabled, onSelectPreset }: PresetChipsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 text-xs text-slate-400 mr-1">
        <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
        一键体验示例：
      </span>
      {PRESET_PROMPTS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          disabled={disabled}
          onClick={() => onSelectPreset(preset.prompt)}
          className="group inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/90 px-3 py-1 text-xs text-slate-200 hover:border-indigo-500/70 hover:bg-indigo-500/10 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition"
        >
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-indigo-300 group-hover:bg-indigo-500/20">
            {preset.tag}
          </span>
          <span>{preset.label}</span>
        </button>
      ))}
    </div>
  );
}
