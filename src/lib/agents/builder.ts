import { callLlmText, withDemoFallback } from "@/lib/llm/client";
import { getDemoBuilderCode } from "@/lib/llm/demo-fixtures";
import { extractHtmlFromLlm } from "@/lib/sandbox/html-wrapper";
import type { PlannerOutput, ReviewerOutput } from "@/lib/types/pipeline";

const BUILDER_SYSTEM_PROMPT = `你是资深全栈/前端工程师（BuilderAgent）。
你的任务是根据产品规格，输出一个**可直接独立运行的单文件 HTML 应用（<!DOCTYPE html>...</html>）**。

技术约束与质量要求：
1. 引入 Tailwind Play CDN（https://cdn.tailwindcss.com）、React 18 UMD、ReactDOM 18 UMD 与 Babel Standalone，使用 <script type="text/babel"> 编写完整 React 组件并通过 ReactDOM.createRoot(document.getElementById("root")).render(<App />) 挂载。
2. 所有界面文案使用简体中文，UI 精致现代、响应式适配桌面与移动端。
3. 严禁保留 TODO、空事件处理器或假数据死按钮；所有按钮、表单、筛选、统计、重置均须真实可交互。
4. 若使用 window.localStorage，必须封装 try/catch 安全降级（因为隔离预览沙盒 iframe 会限制 localStorage 访问）。
5. 仅输出完整 HTML 代码本身，不要附带任何解释文字。`;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface BuilderInput {
  prompt: string;
  plan: PlannerOutput;
  iteration: number;
  previousCode?: string;
  reviewFeedback?: ReviewerOutput;
}

export async function runBuilderAgent(input: BuilderInput): Promise<string> {
  const baseSpec = `原始需求：${input.prompt}\n\n产品规划 JSON：\n${JSON.stringify(input.plan, null, 2)}`;

  const userPrompt =
    input.iteration === 1 || !input.previousCode || !input.reviewFeedback
      ? `${baseSpec}\n\n请生成完整的单文件 HTML 交互应用代码。`
      : `${baseSpec}\n\n【本轮为第 ${input.iteration - 1} 轮自愈修复】\n上一轮代码审查未通过，总评：${input.reviewFeedback.summary}\n修复清单：\n${JSON.stringify(input.reviewFeedback.issues, null, 2)}\n具体修改指令：${input.reviewFeedback.fixInstructions}\n\n上一轮代码：\n${input.previousCode}\n\n请逐项修复上述问题，输出完整可运行的新版单文件 HTML 代码。`;

  return withDemoFallback(
    "BuilderAgent",
    async () => {
      const raw = await callLlmText({
        systemPrompt: BUILDER_SYSTEM_PROMPT,
        userPrompt,
        temperature: 0.2,
      });
      return extractHtmlFromLlm(raw);
    },
    async () => {
      await sleep(850);
      return getDemoBuilderCode(input.prompt, input.iteration);
    }
  );
}
