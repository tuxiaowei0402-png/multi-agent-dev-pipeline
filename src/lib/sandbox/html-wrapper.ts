import type { ReviewIssue } from "@/lib/types/pipeline";

/**
 * Extracts a clean HTML document from LLM output (removing markdown code fences or prose).
 */
export function extractHtmlFromLlm(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:html)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  const doctypeIdx = candidate.search(/<!doctype\s+html/i);
  const htmlIdx = candidate.search(/<html[\s>]/i);
  const startIdx = doctypeIdx !== -1 ? doctypeIdx : htmlIdx;

  if (startIdx === -1) {
    return candidate;
  }

  const endTagIdx = candidate.toLowerCase().lastIndexOf("</html>");
  if (endTagIdx !== -1) {
    return candidate.slice(startIdx, endTagIdx + "</html>".length).trim();
  }
  return candidate.slice(startIdx).trim();
}

export interface StaticPrecheckResult {
  passed: boolean;
  findings: ReviewIssue[];
}

/**
 * Deterministic static checks run prior to LLM QA review so obvious structural issues
 * are reliably caught and surfaced.
 */
export function runStaticPrecheck(html: string): StaticPrecheckResult {
  const findings: ReviewIssue[] = [];
  const lower = html.toLowerCase();

  if (!lower.includes("<!doctype html") && !lower.includes("<html")) {
    findings.push({
      severity: "critical",
      category: "syntax",
      location: "Document Root",
      description: "缺少完整的 HTML 文档根标签（<!DOCTYPE html> / <html>）",
      fixSuggestion: "确保输出以 <!DOCTYPE html> 开头并包含完整的 <html>...</html> 结构",
    });
  }

  if (!lower.includes("<body") || !lower.includes("</body>")) {
    findings.push({
      severity: "critical",
      category: "syntax",
      location: "<body>",
      description: "缺少闭合的 <body> 标签",
      fixSuggestion: "补全 <body> 与 </body> 标签包裹页面挂载点与脚本",
    });
  }

  const openScripts = (html.match(/<script\b[^>]*>/gi) ?? []).length;
  const closeScripts = (html.match(/<\/script>/gi) ?? []).length;
  if (openScripts === 0 || openScripts !== closeScripts) {
    findings.push({
      severity: "critical",
      category: "syntax",
      location: "<script>",
      description: `脚本标签数量异常（开始 ${openScripts} 个，结束 ${closeScripts} 个）`,
      fixSuggestion: "检查所有 <script> 标签是否正确闭合且包含可执行逻辑",
    });
  }

  if (/\b(TODO|FIXME|NOT_IMPLEMENTED)\b/i.test(html)) {
    findings.push({
      severity: "major",
      category: "ux",
      location: "Inline Script / UI",
      description: "代码中仍残留 TODO / FIXME 等未完成占位标记",
      fixSuggestion: "实现所有占位逻辑，确保每个交互控件都有真实有效行为",
    });
  }

  if (/onClick=\{\s*\(\)\s*=>\s*\{\s*\}\s*\}/i.test(html)) {
    findings.push({
      severity: "major",
      category: "ux",
      location: "JSX Event Handler",
      description: "存在空的 onClick={() => {}} 事件处理器",
      fixSuggestion: "为按钮或控件绑定真实状态更新逻辑",
    });
  }

  const hasBabelScript = /type=["']text\/babel["']/i.test(html);
  if (hasBabelScript && !/createRoot|ReactDOM\.render/i.test(html)) {
    findings.push({
      severity: "critical",
      category: "syntax",
      location: "React Mount",
      description: "使用 Babel JSX 但未检测到 ReactDOM.createRoot 或 ReactDOM.render 挂载调用",
      fixSuggestion: "使用 ReactDOM.createRoot(document.getElementById('root')).render(<App />) 挂载根组件",
    });
  }

  return {
    passed: findings.every((f) => f.severity !== "critical"),
    findings,
  };
}

const PREVIEW_BRIDGE_SCRIPT = `<script>
(function () {
  function report(level, message) {
    try {
      window.parent.postMessage({ source: "multi-agent-sandbox", level: level, message: String(message) }, "*");
    } catch (_) {}
  }
  window.addEventListener("error", function (event) {
    var msg = event.message || "Uncaught script error";
    if (event.lineno) msg += " (line " + event.lineno + ")";
    report("error", msg);
  });
  window.addEventListener("unhandledrejection", function (event) {
    var reason = event.reason && event.reason.message ? event.reason.message : String(event.reason);
    report("error", "Unhandled Promise Rejection: " + reason);
  });
  var origError = console.error;
  console.error = function () {
    var parts = Array.prototype.slice.call(arguments).map(function (a) {
      return typeof a === "object" ? JSON.stringify(a) : String(a);
    });
    report("error", parts.join(" "));
    if (origError) origError.apply(console, arguments);
  };
})();
</script>`;

/**
 * Injects a lightweight runtime error forwarder ONLY for iframe preview rendering.
 * Never persisted or exported when copying/downloading source code.
 */
export function injectPreviewErrorBridge(cleanHtml: string): string {
  const headMatch = cleanHtml.match(/<head[^>]*>/i);
  if (headMatch && headMatch.index !== undefined) {
    const insertPos = headMatch.index + headMatch[0].length;
    return cleanHtml.slice(0, insertPos) + "\n" + PREVIEW_BRIDGE_SCRIPT + cleanHtml.slice(insertPos);
  }
  return PREVIEW_BRIDGE_SCRIPT + "\n" + cleanHtml;
}
