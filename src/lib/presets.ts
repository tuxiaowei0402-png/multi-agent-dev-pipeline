export interface PresetPrompt {
  id: string;
  label: string;
  tag: string;
  prompt: string;
}

export const PRESET_PROMPTS: PresetPrompt[] = [
  {
    id: "pomodoro-todo",
    label: "极简番茄钟待办看板",
    tag: "效率工具",
    prompt: "做一个带 25 分钟番茄钟倒计时、任务优先级标签、筛选与今日完成统计的极简待办看板",
  },
  {
    id: "markdown-studio",
    label: "Markdown 双栏笔记台",
    tag: "内容创作",
    prompt: "做一个支持实时分栏预览、快捷格式工具栏、字数与阅读时间统计及本地保存的暗黑极简 Markdown 编辑器",
  },
  {
    id: "budget-tracker",
    label: "个人收支预算仪表盘",
    tag: "财务图表",
    prompt: "做一个支持添加收入/支出记录、月度预算进度条、分类筛选与 SVG 环形图统计的个人轻量记账本",
  },
];
