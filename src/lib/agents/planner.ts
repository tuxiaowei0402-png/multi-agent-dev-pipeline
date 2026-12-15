import { callLlmJson, withDemoFallback } from "@/lib/llm/client";
import { getDemoPlannerOutput } from "@/lib/llm/demo-fixtures";
import { PlannerOutputSchema, type PlannerOutput } from "@/lib/types/pipeline";

const PLANNER_SYSTEM_PROMPT = `你是资深全栈产品架构师（PlannerAgent）。
根据用户的一句话应用需求，拆解出清晰可执行的产品规格 JSON，用于指导下游前端工程师编写单文件可交互应用与 QA 审查验收。

严格输出符合以下字段结构的 JSON 对象（所有说明文本使用简体中文）：
{
  "appTitle": "简短清晰的应用名称",
  "summary": "一句话产品定位与核心价值",
  "designStyle": "视觉风格与配色方案",
  "features": [
    { "id": "F1", "name": "核心功能名", "description": "具体交互细节与数据流" }
  ],
  "uiStates": [
    { "state": "状态变量名", "description": "状态含义", "transition": "触发状态变化的交互" }
  ],
  "edgeCases": ["必须处理的边界情况，如空输入、除零、沙盒存储降级等"],
  "acceptanceCriteria": ["可供 QA 核对的明确验收标准"]
}`;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runPlannerAgent(prompt: string): Promise<PlannerOutput> {
  return withDemoFallback(
    "PlannerAgent",
    () =>
      callLlmJson({
        systemPrompt: PLANNER_SYSTEM_PROMPT,
        userPrompt: `用户需求：${prompt}\n请输出完整的产品规划 JSON。`,
        schema: PlannerOutputSchema,
        temperature: 0.25,
      }),
    async () => {
      await sleep(650);
      return getDemoPlannerOutput(prompt);
    }
  );
}
