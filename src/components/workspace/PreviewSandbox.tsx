"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Monitor,
  Smartphone,
  RotateCw,
  Copy,
  Check,
  Download,
  Code,
  Play,
  Terminal,
} from "lucide-react";
import { injectPreviewErrorBridge } from "@/lib/sandbox/html-wrapper";

interface PreviewSandboxProps {
  title: string;
  code: string | null;
  versionLabel?: string;
  isPipelineRunning?: boolean;
}

interface SandboxLog {
  id: number;
  sandboxKey: string;
  level: "error" | "warn";
  message: string;
  time: string;
}

export function PreviewSandbox({
  title,
  code,
  versionLabel,
  isPipelineRunning,
}: PreviewSandboxProps) {
  const [activeTab, setActiveTab] = useState<"preview" | "source" | "logs">("preview");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [reloadNonce, setReloadNonce] = useState(0);
  const [copied, setCopied] = useState(false);
  const [logs, setLogs] = useState<SandboxLog[]>([]);

  const sandboxKey = `${reloadNonce}-${code?.length ?? 0}`;

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.data?.source !== "multi-agent-sandbox") return;
      setLogs((prev) => [
        ...prev,
        {
          id: Date.now() + Math.random(),
          sandboxKey,
          level: event.data.level === "warn" ? "warn" : "error",
          message: String(event.data.message),
          time: new Date().toLocaleTimeString(),
        },
      ]);
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [sandboxKey]);

  const visibleLogs = useMemo(
    () => logs.filter((l) => l.sandboxKey === sandboxKey),
    [logs, sandboxKey]
  );

  const previewHtml = useMemo(() => {
    if (!code) return "";
    return injectPreviewErrorBridge(code);
  }, [code]);

  const handleCopy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const handleDownload = () => {
    if (!code) return;
    const slug =
      title
        .trim()
        .replace(/[^\w\u4e00-\u9fa5-]+/g, "-")
        .replace(/^-|-$/g, "") || "multi-agent-app";
    const blob = new Blob([code], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full rounded-xl border border-slate-800/90 bg-slate-900/60 overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-slate-950/70 px-3.5 py-2.5">
        <div className="flex items-center gap-1 bg-slate-900 rounded-lg p-0.5 border border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              activeTab === "preview"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Play className="w-3 h-3" />
            实时预览
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("source")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              activeTab === "source"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Code className="w-3 h-3" />
            源码
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("logs")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              activeTab === "logs"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Terminal className="w-3 h-3" />
            沙盒日志
            {visibleLogs.length > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 text-[10px] text-white">
                {visibleLogs.length}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {versionLabel && (
            <span className="hidden sm:inline-block rounded-md bg-slate-800 px-2 py-1 text-[11px] text-slate-300">
              {versionLabel}
            </span>
          )}

          {activeTab === "preview" && (
            <>
              <div className="flex items-center rounded-lg border border-slate-800 bg-slate-900 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewport("desktop")}
                  className={`rounded p-1 ${
                    viewport === "desktop" ? "bg-slate-700 text-white" : "text-slate-400"
                  }`}
                  title="桌面视口"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("mobile")}
                  className={`rounded p-1 ${
                    viewport === "mobile" ? "bg-slate-700 text-white" : "text-slate-400"
                  }`}
                  title="移动端视口 (390px)"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                disabled={!code}
                onClick={() => setReloadNonce((n) => n + 1)}
                className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40 transition"
                title="重置预览沙盒"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            disabled={!code}
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                已复制
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                复制源码
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!code}
            onClick={handleDownload}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-40 transition"
          >
            <Download className="w-3.5 h-3.5" />
            下载 HTML
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-[460px] bg-slate-950 flex items-center justify-center overflow-hidden">
        {!code ? (
          <div className="text-center px-6 space-y-2">
            <div className="text-sm font-medium text-slate-300">
              {isPipelineRunning
                ? "Agent 流水线正在协同构建与 QA 审查中，通过审查后将自动在此渲染..."
                : "实时预览沙盒准备就绪"}
            </div>
            <p className="text-xs text-slate-500">
              生成的单文件应用将在隔离 iframe 中运行，支持直接点击交互与一键导出
            </p>
          </div>
        ) : (
          <>
            {/* The iframe stays mounted across tab switches so in-sandbox state
                (typed text, added records) is not destroyed when peeking at source/logs. */}
            <div
              className={`w-full h-full flex justify-center bg-slate-950 p-2 ${
                activeTab === "preview" ? "" : "hidden"
              }`}
            >
              <iframe
                key={`${reloadNonce}-${code.length}`}
                title="Multi-Agent Preview Sandbox"
                sandbox="allow-scripts allow-forms allow-modals"
                srcDoc={previewHtml}
                className={`h-full bg-slate-950 rounded-lg border border-slate-800 transition-all ${
                  viewport === "mobile" ? "w-[390px] max-w-full shadow-2xl" : "w-full"
                }`}
              />
            </div>
            {activeTab === "preview" ? null : activeTab === "source" ? (
          <pre className="w-full h-full overflow-auto p-4 text-xs font-mono text-slate-200 leading-relaxed">
            <code>{code}</code>
          </pre>
        ) : (
          <div className="w-full h-full overflow-auto p-4 space-y-2">
            {visibleLogs.length === 0 ? (
              <div className="text-xs text-emerald-400">
                沙盒运行正常，未捕获到任何前端运行时异常。
              </div>
            ) : (
              visibleLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 font-mono"
                >
                  <span className="text-rose-400 mr-2">[{log.time}]</span>
                  {log.message}
                </div>
              ))
            )}
          </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
