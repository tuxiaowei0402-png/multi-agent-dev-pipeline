import { describe, expect, it } from "vitest";
import {
  extractHtmlFromLlm,
  injectPreviewErrorBridge,
  runStaticPrecheck,
} from "@/lib/sandbox/html-wrapper";

describe("html-wrapper utilities", () => {
  it("extracts HTML from markdown code fences and trims extra prose", () => {
    const raw = `好的，这是生成的应用代码：\n\`\`\`html\n<!DOCTYPE html><html><head></head><body><div id="root"></div><script>console.log(1)</script></body></html>\n\`\`\`\n希望您喜欢！`;
    const extracted = extractHtmlFromLlm(raw);
    expect(extracted.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(extracted.endsWith("</html>")).toBe(true);
  });

  it("flags structural errors and placeholder handlers in static precheck", () => {
    const broken = `<html><body><script type="text/babel"><button onClick={() => {}}>TODO</button></body></html>`;
    const res = runStaticPrecheck(broken);
    expect(res.passed).toBe(false);
    expect(res.findings.some((f) => f.description.includes("脚本标签数量异常"))).toBe(true);
    expect(res.findings.some((f) => f.description.includes("TODO"))).toBe(true);
    expect(res.findings.some((f) => f.description.includes("onClick"))).toBe(true);
    expect(res.findings.some((f) => f.description.includes("createRoot"))).toBe(true);
  });

  it("passes valid self-contained React HTML and injects preview bridge only into wrapper output", () => {
    const valid = `<!DOCTYPE html><html><head><title>App</title></head><body><div id="root"></div><script type="text/babel">ReactDOM.createRoot(document.getElementById("root")).render(<div />);</script></body></html>`;
    const check = runStaticPrecheck(valid);
    expect(check.passed).toBe(true);
    expect(check.findings).toHaveLength(0);

    const bridged = injectPreviewErrorBridge(valid);
    expect(bridged).toContain("multi-agent-sandbox");
    expect(valid).not.toContain("multi-agent-sandbox");
  });
});
