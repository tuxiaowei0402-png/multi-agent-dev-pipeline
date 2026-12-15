import { callLlmJson, withDemoFallback } from "@/lib/llm/client";
import { getDemoReviewerOutput } from "@/lib/llm/demo-fixtures";
import { runStaticPrecheck } from "@/lib/sandbox/html-wrapper";
import {
  ReviewerOutputSchema,
  type PlannerOutput,
  type ReviewerOutput,
} from "@/lib/types/pipeline";

const REVIEWER_SYSTEM_PROMPT = `你是严谨的代码审查 QA 专家（ReviewerAgent）。
你需要对照产品规划规格与静态预检结果，审查 BuilderAgent 产出的单文件 HTML/React 代码。

重点审查维度：
1. 语法与挂载：HTML 结构、React/Babel 语法错误、JSX 未闭合、挂载点缺失；
2. 状态与边界：空输入提交、除零 NaN、状态不同步、沙盒环境未 try/catch 的 localStorage 调用；
3. 交互完整性：是否有空回调/未绑定事件/死按钮，是否满足 acceptanceCriteria；
4. 视觉与布局：明显溢出遮挡或不可读对比度。

严格输出符合以下格式的 JSON（简体中文）：
{
  "approved": true 或 false（存在 critical 或 major 级别问题时必须为 false）,
  "score": 0 到 100 的整数,
  "summary": "本轮审查结论一句话总结",
  "issues": [
    {
      "severity": "critical" | "major" | "minor",
      "category": "syntax" | "state" | "ux" | "style",
      "location": "问题所在组件或位置",
      "description": "具体缺陷描述",
      "fixSuggestion": "可执行修复建议"
    }
  ],
  "fixInstructions": "若未通过，汇总给 BuilderAgent 的明确重写修改指令；若通过则为空字符串"
}`;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface ReviewerInput {
  prompt: string;
  plan: PlannerOutput;
  code: string;
  iteration: number;
}

export async function runReviewerAgent(input: ReviewerInput): Promise<ReviewerOutput> {
  const staticCheck = runStaticPrecheck(input.code);

  const review = await withDemoFallback(
    "ReviewerAgent",
    () =>
      callLlmJson({
        systemPrompt: REVIEWER_SYSTEM_PROMPT,
        userPrompt: `产品规划规格：\n${JSON.stringify(input.plan, null, 2)}\n\n确定性静态预检结果：\n${JSON.stringify(staticCheck.findings, null, 2)}\n\n待审查单文件代码（第 ${input.iteration} 轮）：\n${input.code}`,
        schema: ReviewerOutputSchema,
        temperature: 0.1,
      }),
    async () => {
      await sleep(650);
      return getDemoReviewerOutput(input.prompt, input.iteration);
    }
  );

  if (!staticCheck.passed) {
    const mergedIssues = [...staticCheck.findings, ...review.issues];
    return {
      ...review,
      approved: false,
      score: Math.min(review.score, 60),
      issues: mergedIssues,
      fixInstructions:
        review.fixInstructions ||
        staticCheck.findings.map((f) => f.fixSuggestion).join("；"),
    };
  }

  return review;
}
