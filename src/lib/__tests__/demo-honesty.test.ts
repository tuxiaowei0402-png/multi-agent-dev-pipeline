import { describe, expect, it } from "vitest";
import {
  getDemoBuilderCode,
  getDemoReviewerOutput,
} from "@/lib/llm/demo-fixtures";
import { runStaticPrecheck } from "@/lib/sandbox/html-wrapper";

const PRESETS = [
  { name: "番茄钟", prompt: "做一个带 25 分钟番茄钟倒计时、任务优先级标签、筛选与今日完成统计的极简待办看板" },
  { name: "Markdown", prompt: "做一个支持实时分栏预览、快捷格式工具栏、字数与阅读时间统计及本地保存的暗黑极简 Markdown 编辑器" },
  { name: "预算", prompt: "做一个支持添加收入/支出记录、月度预算进度条、分类筛选与 SVG 环形图统计的个人轻量记账本" },
];

describe("demo fixture honesty: the self-healing narrative must match real code diffs", () => {
  it.each(PRESETS)("$name: v1 and v2 both pass static precheck (no structural breakage)", ({ prompt }) => {
    const v1 = getDemoBuilderCode(prompt, 1);
    const v2 = getDemoBuilderCode(prompt, 2);
    expect(runStaticPrecheck(v1).findings.filter((f) => f.severity === "critical")).toHaveLength(0);
    expect(runStaticPrecheck(v2).passed).toBe(true);
  });

  it.each(PRESETS)("$name: round 1 rejects, round 2 approves", ({ prompt }) => {
    const r1 = getDemoReviewerOutput(prompt, 1);
    const r2 = getDemoReviewerOutput(prompt, 2);
    expect(r1.approved).toBe(false);
    expect(r1.issues.length).toBeGreaterThan(0);
    expect(r2.approved).toBe(true);
    expect(r2.issues).toHaveLength(0);
  });

  it.each(PRESETS)("$name: v2 actually differs from v1 in the way the review claims", ({ prompt }) => {
    const v1 = getDemoBuilderCode(prompt, 1);
    const v2 = getDemoBuilderCode(prompt, 2);
    expect(v2).not.toBe(v1);

    // Every critical claim from round 1 must be observable as a real diff:
    // v1 lacks try/catch around storage, v2 has it.
    expect(v1).not.toMatch(/try \{[^}]*localStorage/);
    expect(v2).toMatch(/try \{[^}]*localStorage/);
  });

  it("markdown: only v2 renders blockquote without leaking the escaped `t;` fragment", () => {
    const mdPrompt = PRESETS[1].prompt;
    const v1 = getDemoBuilderCode(mdPrompt, 1);
    const v2 = getDemoBuilderCode(mdPrompt, 2);

    // v1 escapes before slicing raw markers -> buggy shape (inline() defined after slicing)
    expect(v1).toMatch(/const safe = escapeHtml\(line\)/);
    // v2 slices raw markers first, then escapes via a helper
    expect(v2).toContain("const inline = (text) => escapeHtml(text)");
    expect(v2).toContain('line.startsWith("> ")');
    expect(v2).not.toMatch(/const safe = escapeHtml\(line\)/);
  });

  it("budget: only v2 surfaces the over-budget percentage", () => {
    const budgetPrompt = PRESETS[2].prompt;
    const v1 = getDemoBuilderCode(budgetPrompt, 1);
    const v2 = getDemoBuilderCode(budgetPrompt, 2);

    expect(v1).not.toContain("已超预算");
    expect(v2).toContain("已超预算");
    // v1 clamps the displayed number itself
    expect(v1).toContain("const rawPct = budget <= 0 ? 0 : Math.min(100");
    // v2 keeps the raw value and clamps only the bar
    expect(v2).toContain("const barPct = Math.min(100, rawPct);");
  });

  it("pomodoro: only v2 has the inputError state that the review demanded", () => {
    const pomoPrompt = PRESETS[0].prompt;
    const v1 = getDemoBuilderCode(pomoPrompt, 1);
    const v2 = getDemoBuilderCode(pomoPrompt, 2);

    expect(v1).not.toContain("inputError");
    expect(v2).toContain("inputError");
  });
});
