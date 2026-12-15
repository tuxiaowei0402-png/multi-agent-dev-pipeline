"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PipelineEvent, RunDTO } from "@/lib/types/pipeline";
import { AgentTimeline } from "./AgentTimeline";
import { HistorySidebar } from "./HistorySidebar";
import { PipelineStepper } from "./PipelineStepper";
import { PreviewSandbox } from "./PreviewSandbox";
import { PromptBar } from "./PromptBar";

const TERMINAL_STATUSES = new Set([
  "COMPLETED",
  "COMPLETED_WITH_WARNINGS",
  "FAILED",
]);

export function WorkspaceShell() {
  const [runs, setRuns] = useState<RunDTO[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [activeRunDetail, setActiveRunDetail] = useState<RunDTO | null>(null);
  const [prompt, setPrompt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedSnapshot, setSelectedSnapshot] = useState<{
    stepId: string;
    code: string;
  } | null>(null);
  const [runtimeInfo, setRuntimeInfo] = useState<{
    isDemoMode: boolean;
    provider: string;
    model: string;
  } | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);

  const closeStream = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  }, []);

  const upsertRunSummary = useCallback((updated: Partial<RunDTO> & { id: string }) => {
    setRuns((prev) =>
      prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r))
    );
  }, []);

  const connectStream = useCallback(
    (runId: string) => {
      closeStream();
      const es = new EventSource(`/api/runs/${runId}/stream`);
      eventSourceRef.current = es;

      es.onmessage = (msg) => {
        try {
          const event = JSON.parse(msg.data) as PipelineEvent;

          if (event.type === "snapshot") {
            setActiveRunDetail(event.run);
            upsertRunSummary(event.run);
            if (TERMINAL_STATUSES.has(event.run.status)) {
              closeStream();
            }
          } else if (event.type === "run_status_changed") {
            setActiveRunDetail((prev) =>
              prev && prev.id === event.runId
                ? {
                    ...prev,
                    status: event.status,
                    fixRound: event.fixRound,
                    ...(event.title ? { title: event.title } : {}),
                  }
                : prev
            );
            upsertRunSummary({
              id: event.runId,
              status: event.status,
              fixRound: event.fixRound,
              ...(event.title ? { title: event.title } : {}),
            });
          } else if (event.type === "step_started") {
            setActiveRunDetail((prev) => {
              if (!prev || prev.id !== event.runId) return prev;
              const existing = prev.steps ?? [];
              if (existing.some((s) => s.id === event.step.id)) return prev;
              return { ...prev, steps: [...existing, event.step] };
            });
          } else if (event.type === "step_completed") {
            setActiveRunDetail((prev) => {
              if (!prev || prev.id !== event.runId) return prev;
              const existing = prev.steps ?? [];
              const nextSteps = existing.some((s) => s.id === event.step.id)
                ? existing.map((s) => (s.id === event.step.id ? event.step : s))
                : [...existing, event.step];
              return { ...prev, steps: nextSteps };
            });
          } else if (event.type === "run_completed") {
            setActiveRunDetail((prev) =>
              prev && prev.id === event.runId
                ? {
                    ...prev,
                    status: event.status,
                    finalCode: event.finalCode,
                    fixRound: event.fixRound,
                  }
                : prev
            );
            upsertRunSummary({
              id: event.runId,
              status: event.status,
              finalCode: event.finalCode,
              fixRound: event.fixRound,
            });
            closeStream();
          } else if (event.type === "run_failed") {
            setActiveRunDetail((prev) =>
              prev && prev.id === event.runId
                ? { ...prev, status: "FAILED", errorMessage: event.errorMessage }
                : prev
            );
            upsertRunSummary({
              id: event.runId,
              status: "FAILED",
              errorMessage: event.errorMessage,
            });
            closeStream();
          }
        } catch {}
      };

      es.onerror = () => {
        closeStream();
      };
    },
    [closeStream, upsertRunSummary]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/runs", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            runs: RunDTO[];
            runtimeInfo: { isDemoMode: boolean; provider: string; model: string };
          } | null
        ) => {
          if (!active || !data) return;
          setRuns(data.runs);
          setRuntimeInfo(data.runtimeInfo);
          if (data.runs.length > 0) {
            const latest = data.runs[0];
            setActiveRunId(latest.id);
            setActiveRunDetail(latest);
            if (!TERMINAL_STATUSES.has(latest.status)) {
              connectStream(latest.id);
            }
          }
        }
      )
      .catch(() => {});

    return () => {
      active = false;
      closeStream();
    };
  }, [connectStream, closeStream]);

  const handleSelectRun = async (runId: string) => {
    setSelectedSnapshot(null);
    setBannerError(null);
    setActiveRunId(runId);

    try {
      const res = await fetch(`/api/runs/${runId}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { run: RunDTO };
      setActiveRunDetail(data.run);
      if (!TERMINAL_STATUSES.has(data.run.status)) {
        connectStream(runId);
      } else {
        closeStream();
      }
    } catch {}
  };

  const handleCreateRun = async (overridePrompt?: string) => {
    const targetPrompt = (overridePrompt ?? prompt).trim();
    if (targetPrompt.length < 4 || isSubmitting) return;

    setBannerError(null);
    setIsSubmitting(true);
    setSelectedSnapshot(null);

    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: targetPrompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error ?? "启动任务失败");
        return;
      }

      const created = data.run as RunDTO;
      setRuns((prev) => [created, ...prev]);
      setActiveRunId(created.id);
      setActiveRunDetail(created);
      connectStream(created.id);
    } catch {
      setBannerError("网络请求失败，请检查本地服务状态");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRun = async (runId: string) => {
    try {
      const res = await fetch(`/api/runs/${runId}`, { method: "DELETE" });
      if (!res.ok) return;

      const remaining = runs.filter((r) => r.id !== runId);
      setRuns(remaining);

      if (activeRunId === runId) {
        closeStream();
        setSelectedSnapshot(null);
        if (remaining.length > 0) {
          void handleSelectRun(remaining[0].id);
        } else {
          setActiveRunId(null);
          setActiveRunDetail(null);
        }
      }
    } catch {}
  };

  const latestBuilderStep = useMemo(() => {
    const steps = activeRunDetail?.steps ?? [];
    for (let i = steps.length - 1; i >= 0; i--) {
      if (steps[i].agentRole === "BUILDER" && steps[i].codeSnapshot) {
        return steps[i];
      }
    }
    return null;
  }, [activeRunDetail]);

  const previewCode =
    selectedSnapshot?.code ??
    activeRunDetail?.finalCode ??
    null;

  const previewStepId =
    selectedSnapshot?.stepId ??
    (activeRunDetail?.finalCode ? latestBuilderStep?.id ?? null : null);

  const versionLabel = useMemo(() => {
    if (!previewStepId || !activeRunDetail?.steps) return undefined;
    const step = activeRunDetail.steps.find((s) => s.id === previewStepId);
    if (!step) return undefined;
    return step.iteration === 1 ? "v1 初版" : `v${step.iteration} 修复版`;
  }, [previewStepId, activeRunDetail]);

  const isPipelineRunning = Boolean(
    activeRunDetail && !TERMINAL_STATUSES.has(activeRunDetail.status)
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <PromptBar
        prompt={prompt}
        onPromptChange={setPrompt}
        onSubmit={handleCreateRun}
        isSubmitting={isSubmitting}
        runtimeInfo={runtimeInfo}
      />

      {bannerError && (
        <div className="mx-5 mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">
          {bannerError}
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <HistorySidebar
          runs={runs}
          activeRunId={activeRunId}
          onSelectRun={handleSelectRun}
          onDeleteRun={handleDeleteRun}
          onNewRun={() => {
            closeStream();
            setActiveRunId(null);
            setActiveRunDetail(null);
            setSelectedSnapshot(null);
            setPrompt("");
          }}
        />

        <main className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4 p-4 min-h-0">
          <div className="xl:col-span-5 flex flex-col gap-3 overflow-y-auto pr-0.5 max-h-[calc(100vh-180px)]">
            <PipelineStepper run={activeRunDetail} />
            {activeRunDetail && (
              <AgentTimeline
                steps={activeRunDetail.steps ?? []}
                selectedCodeStepId={previewStepId}
                onSelectCodeSnapshot={(stepId, code) =>
                  setSelectedSnapshot({ stepId, code })
                }
                errorMessage={activeRunDetail.errorMessage}
              />
            )}
          </div>

          <div className="xl:col-span-7 min-h-[520px] xl:h-[calc(100vh-180px)]">
            <PreviewSandbox
              title={activeRunDetail?.title ?? "multi-agent-app"}
              code={previewCode}
              versionLabel={versionLabel}
              isPipelineRunning={isPipelineRunning}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
