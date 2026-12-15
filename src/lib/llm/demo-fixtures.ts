import type { PlannerOutput, ReviewerOutput } from "@/lib/types/pipeline";

function buildPomodoroHtml(withFixes: boolean): string {
  const safeStorage = withFixes
    ? `const safeStorage = {
        get(key, fallback) {
          try { const v = window.localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
          catch { return fallback; }
        },
        set(key, val) {
          try { window.localStorage.setItem(key, JSON.stringify(val)); } catch {}
        }
      };`
    : `const safeStorage = {
        get(key, fallback) {
          const v = window.localStorage.getItem(key);
          return v ? JSON.parse(v) : fallback;
        },
        set(key, val) {
          window.localStorage.setItem(key, JSON.stringify(val));
        }
      };`;

  const emptyGuard = withFixes
    ? `if (!trimmed) { setInputError("请输入任务内容后再添加"); return; } setInputError("");`
    : `if (!trimmed) return;`;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>极简番茄钟待办看板</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen antialiased">
  <div id="root"></div>
  <script type="text/babel">
    const { useState, useEffect, useMemo } = React;
    ${safeStorage}

    const INITIAL_TASKS = [
      { id: "1", title: "梳理核心需求与状态边界", tag: "设计", priority: "high", done: true },
      { id: "2", title: "完成番茄钟倒计时状态机", tag: "开发", priority: "high", done: false },
      { id: "3", title: "走查空输入与边界异常提示", tag: "测试", priority: "medium", done: false },
    ];

    const PRIORITY_STYLE = {
      high: "bg-rose-500/15 text-rose-300 border-rose-500/30",
      medium: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      low: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    };

    const PRIORITY_LABEL = { high: "高优", medium: "中优", low: "低优" };

    function App() {
      const [tasks, setTasks] = useState(() => safeStorage.get("pomo_tasks_v1", INITIAL_TASKS));
      const [filter, setFilter] = useState("all");
      const [title, setTitle] = useState("");
      const [tag, setTag] = useState("开发");
      const [priority, setPriority] = useState("medium");
      ${withFixes ? `const [inputError, setInputError] = useState("");` : `// v1: 无空输入校验状态`}
      const [secondsLeft, setSecondsLeft] = useState(25 * 60);
      const [isRunning, setIsRunning] = useState(false);
      const [mode, setMode] = useState("focus");
      const [completedPomodoros, setCompletedPomodoros] = useState(() => safeStorage.get("pomo_count_v1", 2));

      useEffect(() => { safeStorage.set("pomo_tasks_v1", tasks); }, [tasks]);
      useEffect(() => { safeStorage.set("pomo_count_v1", completedPomodoros); }, [completedPomodoros]);

      useEffect(() => {
        if (!isRunning) return;
        const timer = setInterval(() => {
          setSecondsLeft((prev) => {
            if (prev <= 1) {
              setIsRunning(false);
              if (mode === "focus") setCompletedPomodoros((c) => c + 1);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
        return () => clearInterval(timer);
      }, [isRunning, mode]);

      const switchMode = (nextMode) => {
        setIsRunning(false);
        setMode(nextMode);
        setSecondsLeft(nextMode === "focus" ? 25 * 60 : 5 * 60);
      };

      const addTask = (e) => {
        e.preventDefault();
        const trimmed = title.trim();
        ${emptyGuard}
        setTasks((prev) => [
          { id: String(Date.now()), title: trimmed, tag, priority, done: false },
          ...prev,
        ]);
        setTitle("");
      };

      const toggleTask = (id) => {
        setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
      };

      const removeTask = (id) => {
        setTasks((prev) => prev.filter((t) => t.id !== id));
      };

      const filtered = useMemo(() => {
        if (filter === "active") return tasks.filter((t) => !t.done);
        if (filter === "done") return tasks.filter((t) => t.done);
        return tasks;
      }, [tasks, filter]);

      const doneCount = tasks.filter((t) => t.done).length;
      const pct = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);
      const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
      const secs = String(secondsLeft % 60).padStart(2, "0");

      return (
        <div className="max-w-5xl mx-auto p-6 space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">极简番茄钟待办看板</h1>
              <p className="text-sm text-slate-400">专注计时与今日任务推进</p>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <div className="rounded-xl bg-slate-900 border border-slate-800 px-3.5 py-2">
                <span className="text-slate-400">完成率：</span>
                <span className="font-semibold text-emerald-400">{pct}% ({doneCount}/{tasks.length})</span>
              </div>
              <div className="rounded-xl bg-slate-900 border border-slate-800 px-3.5 py-2">
                <span className="text-slate-400">今日番茄：</span>
                <span className="font-semibold text-rose-400">{completedPomodoros} 颗</span>
              </div>
            </div>
          </header>

          <div className="grid md:grid-cols-12 gap-6">
            <section className="md:col-span-5 rounded-2xl bg-slate-900/80 border border-slate-800 p-6 flex flex-col items-center justify-between space-y-6">
              <div className="flex gap-2 bg-slate-950 p-1 rounded-xl border border-slate-800 w-full">
                <button
                  onClick={() => switchMode("focus")}
                  className={"flex-1 py-1.5 rounded-lg text-sm font-medium transition " + (mode === "focus" ? "bg-rose-500 text-white" : "text-slate-400 hover:text-slate-200")}
                >专注 25m</button>
                <button
                  onClick={() => switchMode("break")}
                  className={"flex-1 py-1.5 rounded-lg text-sm font-medium transition " + (mode === "break" ? "bg-emerald-500 text-white" : "text-slate-400 hover:text-slate-200")}
                >休息 5m</button>
              </div>

              <div className="text-center py-4">
                <div className="text-6xl font-mono font-bold tracking-wider tabular-nums">
                  {mins}:{secs}
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  {secondsLeft === 0 ? "本轮计时结束！点击重置开始下一轮" : isRunning ? "专注进行中..." : "准备就绪"}
                </p>
              </div>

              <div className="flex gap-3 w-full">
                <button
                  onClick={() => setIsRunning((r) => !r)}
                  disabled={secondsLeft === 0}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 font-medium transition"
                >
                  {isRunning ? "暂停" : "开始专注"}
                </button>
                <button
                  onClick={() => switchMode(mode)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition"
                >
                  重置
                </button>
              </div>
            </section>

            <section className="md:col-span-7 rounded-2xl bg-slate-900/80 border border-slate-800 p-6 space-y-4">
              <form onSubmit={addTask} className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <input
                    value={title}
                    onChange={(e) => { setTitle(e.target.value);${withFixes ? " if (inputError) setInputError(\"\");" : ""} }}
                    placeholder="输入待办任务名称..."
                    className="flex-1 min-w-[180px] rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                  <select value={tag} onChange={(e) => setTag(e.target.value)} className="rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-sm">
                    <option value="开发">开发</option>
                    <option value="设计">设计</option>
                    <option value="测试">测试</option>
                    <option value="沟通">沟通</option>
                  </select>
                  <select value={priority} onChange={(e) => setPriority(e.target.value)} className="rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-sm">
                    <option value="high">高优</option>
                    <option value="medium">中优</option>
                    <option value="low">低优</option>
                  </select>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-sm font-medium transition">添加</button>
                </div>
                ${withFixes ? `{inputError && <p className="text-xs text-rose-400">{inputError}</p>}` : ""}
              </form>

              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex gap-2">
                  {[["all", "全部"], ["active", "待完成"], ["done", "已完成"]].map(([k, label]) => (
                    <button
                      key={k}
                      onClick={() => setFilter(k)}
                      className={"px-3 py-1 rounded-lg text-xs font-medium transition " + (filter === k ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200")}
                    >{label}</button>
                  ))}
                </div>
                <span className="text-xs text-slate-500">共 {filtered.length} 项</span>
              </div>

              <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                {filtered.length === 0 ? (
                  <div className="text-center py-10 text-sm text-slate-500">当前筛选下暂无任务</div>
                ) : (
                  filtered.map((task) => (
                    <div key={task.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-950/80 border border-slate-800/80 px-3.5 py-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={task.done}
                          onChange={() => toggleTask(task.id)}
                          className="h-4 w-4 accent-indigo-500 rounded cursor-pointer"
                        />
                        <span className={"text-sm truncate " + (task.done ? "line-through text-slate-500" : "text-slate-100")}>
                          {task.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">{task.tag}</span>
                        <span className={"text-[11px] px-2 py-0.5 rounded-md border " + PRIORITY_STYLE[task.priority]}>{PRIORITY_LABEL[task.priority]}</span>
                        <button onClick={() => removeTask(task.id)} className="text-xs text-slate-500 hover:text-rose-400 px-1.5 py-0.5">删除</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      );
    }

    ReactDOM.createRoot(document.getElementById("root")).render(<App />);
  </script>
</body>
</html>`;
}

function buildMarkdownStudioHtml(withFixes: boolean): string {
  const safeLoad = withFixes
    ? `function readLocal(k, fb) { try { return window.localStorage.getItem(k) ?? fb; } catch { return fb; } }
       function writeLocal(k, v) { try { window.localStorage.setItem(k, v); } catch {} }`
    : `function readLocal(k, fb) { return window.localStorage.getItem(k) ?? fb; }
       function writeLocal(k, v) { window.localStorage.setItem(k, v); }`;

  // v2 fixes the blockquote/heading bug: the buggy version escaped the line into `&gt;`
  // BEFORE testing the raw `> ` prefix, so the prefix never matched and the leading
  // marker leaked into the rendered text as a stray `t;` fragment.
  const renderMd = withFixes
    ? `function renderMarkdown(md) {
      const inline = (text) => escapeHtml(text)
        .replace(/\\*\\*(.+?)\\*\\*/g, '<strong class="text-white font-semibold">$1</strong>')
        .replace(/\\*(.+?)\\*/g, '<em class="italic text-zinc-300">$1</em>')
        .replace(/\\u0060([^\\u0060]+)\\u0060/g, '<code class="px-1.5 py-0.5 rounded bg-zinc-800 text-amber-300 font-mono text-xs">$1</code>');
      return md.split("\\n").map((line) => {
        if (line.startsWith("### ")) return '<h3 class="text-base font-semibold mt-4 mb-1 text-indigo-300">' + inline(line.slice(4)) + "</h3>";
        if (line.startsWith("## ")) return '<h2 class="text-lg font-semibold mt-5 mb-2 text-indigo-200 border-b border-zinc-800 pb-1">' + inline(line.slice(3)) + "</h2>";
        if (line.startsWith("# ")) return '<h1 class="text-2xl font-bold mb-3 text-white">' + inline(line.slice(2)) + "</h1>";
        if (line.startsWith("> ")) return '<blockquote class="border-l-2 border-indigo-500 pl-3 my-2 text-zinc-400 italic">' + inline(line.slice(2)) + "</blockquote>";
        if (line.startsWith("- ")) return '<li class="ml-4 list-disc text-zinc-300 my-0.5">' + inline(line.slice(2)) + "</li>";
        if (!line.trim()) return '<div class="h-3"></div>';
        return '<p class="text-zinc-300 leading-relaxed my-1">' + inline(line) + "</p>";
      }).join("");
    }`
    : `function renderMarkdown(md) {
      const lines = md.split("\\n");
      return lines.map((line) => {
        const safe = escapeHtml(line)
          .replace(/\\*\\*(.+?)\\*\\*/g, '<strong class="text-white font-semibold">$1</strong>')
          .replace(/\\*(.+?)\\*/g, '<em class="italic text-zinc-300">$1</em>');
        if (line.startsWith("### ")) return '<h3 class="text-base font-semibold mt-4 mb-1 text-indigo-300">' + safe.slice(4) + "</h3>";
        if (line.startsWith("## ")) return '<h2 class="text-lg font-semibold mt-5 mb-2 text-indigo-200 border-b border-zinc-800 pb-1">' + safe.slice(3) + "</h2>";
        if (line.startsWith("# ")) return '<h1 class="text-2xl font-bold mb-3 text-white">' + safe.slice(2) + "</h1>";
        if (line.startsWith("> ")) return '<blockquote class="border-l-2 border-indigo-500 pl-3 my-2 text-zinc-400 italic">' + safe.slice(2) + "</blockquote>";
        if (line.startsWith("- ")) return '<li class="ml-4 list-disc text-zinc-300 my-0.5">' + safe.slice(2) + "</li>";
        if (!line.trim()) return '<div class="h-3"></div>';
        return '<p class="text-zinc-300 leading-relaxed my-1">' + safe + "</p>";
      }).join("");
    }`;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Markdown 双栏笔记台</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
</head>
<body class="bg-zinc-950 text-zinc-100 min-h-screen antialiased">
  <div id="root"></div>
  <script type="text/babel">
    const { useState, useEffect, useMemo } = React;
    ${safeLoad}

    const DEFAULT_MD = \`# 多 Agent 协同笔记示例

欢迎使用 **Markdown 双栏笔记台**！支持实时渲染、快捷格式插入与字数统计。

## 核心特性
- 左侧编辑区与右侧预览区实时同步
- 支持 **粗体**、*斜体*、\\\`行内代码\\\` 与引用块
- 自动统计字数与预计阅读时长

> 提示：点击顶部工具栏按钮可快速插入 Markdown 语法。\`;

    function escapeHtml(str) {
      return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    ${renderMd}

    function App() {
      const [content, setContent] = useState(() => readLocal("md_studio_doc", DEFAULT_MD));
      const [copied, setCopied] = useState(false);

      useEffect(() => { writeLocal("md_studio_doc", content); }, [content]);

      const stats = useMemo(() => {
        const clean = content.replace(/\\s+/g, "");
        const chars = clean.length;
        const mins = Math.max(1, Math.ceil(chars / 300));
        return { chars, lines: content.split("\\n").length, mins };
      }, [content]);

      const insertSnippet = (snippet) => setContent((prev) => prev + (prev.endsWith("\\n") ? "" : "\\n") + snippet);

      const exportMd = () => {
        const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "note.md";
        a.click();
        URL.revokeObjectURL(url);
      };

      const copyText = async () => {
        try {
          await navigator.clipboard.writeText(content);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {}
      };

      return (
        <div className="max-w-6xl mx-auto p-5 space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
            <div className="flex items-center gap-3">
              <h1 className="text-lg font-bold">Markdown 双栏笔记台</h1>
              <span className="text-xs px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400">
                {stats.chars} 字 · {stats.lines} 行 · 约 {stats.mins} 分钟阅读
              </span>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <button onClick={() => insertSnippet("## 新小节")} className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800">+ 标题</button>
              <button onClick={() => insertSnippet("- 待办列表项")} className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800">+ 列表</button>
              <button onClick={() => insertSnippet("> 引用要点")} className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800">+ 引用</button>
              <button onClick={copyText} className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700">{copied ? "已复制" : "复制原文"}</button>
              <button onClick={exportMd} className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-medium">导出 .md</button>
            </div>
          </header>

          <div className="grid md:grid-cols-2 gap-4 min-h-[480px]">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full h-[480px] rounded-2xl bg-zinc-900/90 border border-zinc-800 p-4 font-mono text-sm leading-relaxed focus:outline-none focus:border-indigo-500 resize-none"
              placeholder="在此输入 Markdown 内容..."
            />
            <div
              className="w-full h-[480px] overflow-y-auto rounded-2xl bg-zinc-900/50 border border-zinc-800 p-5 text-sm"
              dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }}
            />
          </div>
        </div>
      );
    }

    ReactDOM.createRoot(document.getElementById("root")).render(<App />);
  </script>
</body>
</html>`;
}

function buildBudgetTrackerHtml(withFixes: boolean): string {
  const safeStorage = withFixes
    ? `function readData(k, fb) { try { const v = window.localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } }
       function writeData(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch {} }`
    : `function readData(k, fb) { const v = window.localStorage.getItem(k); return v ? JSON.parse(v) : fb; }
       function writeData(k, v) { window.localStorage.setItem(k, JSON.stringify(v)); }`;

  // v1 caps the percentage at 100 (hides over-budget), v2 keeps the raw value so the
  // UI can warn "已超预算" while the bar itself stays clamped for layout safety.
  const pctDecl = withFixes
    ? `      const rawPct = budget <= 0 ? 0 : Math.round((totals.expense / budget) * 100);
      const barPct = Math.min(100, rawPct);`
    : `      const rawPct = budget <= 0 ? 0 : Math.min(100, Math.round((totals.expense / budget) * 100));
      const barPct = rawPct;`;
  const pctLabel = withFixes
    ? `{rawPct}%{rawPct > 100 ? " (已超预算)" : ""}`
    : `{rawPct}%`;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>个人收支预算仪表盘</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen antialiased">
  <div id="root"></div>
  <script type="text/babel">
    const { useState, useEffect, useMemo } = React;
    ${safeStorage}

    const INITIAL_RECORDS = [
      { id: "1", title: "月度薪资", type: "income", category: "工资", amount: 12000 },
      { id: "2", title: "房租与物业", type: "expense", category: "居住", amount: 3200 },
      { id: "3", title: "日常餐饮采购", type: "expense", category: "餐饮", amount: 1450 },
      { id: "4", title: "云服务与工具订阅", type: "expense", category: "效率", amount: 420 },
    ];

    const CAT_COLORS = { 餐饮: "#f43f5e", 居住: "#6366f1", 效率: "#10b981", 交通: "#f59e0b", 工资: "#06b6d4" };

    function App() {
      const [records, setRecords] = useState(() => readData("budget_records_v1", INITIAL_RECORDS));
      const [budget, setBudget] = useState(6000);
      const [filterCat, setFilterCat] = useState("全部");
      const [title, setTitle] = useState("");
      const [amount, setAmount] = useState("");
      const [type, setType] = useState("expense");
      const [category, setCategory] = useState("餐饮");
      const [err, setErr] = useState("");

      useEffect(() => { writeData("budget_records_v1", records); }, [records]);

      const totals = useMemo(() => {
        const income = records.filter((r) => r.type === "income").reduce((s, r) => s + r.amount, 0);
        const expense = records.filter((r) => r.type === "expense").reduce((s, r) => s + r.amount, 0);
        return { income, expense, balance: income - expense };
      }, [records]);

      const expenseByCat = useMemo(() => {
        const map = {};
        records.filter((r) => r.type === "expense").forEach((r) => {
          map[r.category] = (map[r.category] || 0) + r.amount;
        });
        const total = Object.values(map).reduce((s, v) => s + v, 0);
        let acc = 0;
        return Object.entries(map).map(([cat, val]) => {
          const pct = total === 0 ? 0 : (val / total) * 100;
          const seg = { cat, val, pct, offset: acc, color: CAT_COLORS[cat] || "#8b5cf6" };
          acc += pct;
          return seg;
        });
      }, [records]);

      const addRecord = (e) => {
        e.preventDefault();
        const num = Number(amount);
        if (!title.trim() || !Number.isFinite(num) || num <= 0) {
          setErr("请填写有效名称与大于 0 的金额");
          return;
        }
        setErr("");
        setRecords((prev) => [{ id: String(Date.now()), title: title.trim(), type, category, amount: num }, ...prev]);
        setTitle("");
        setAmount("");
      };

      const visible = filterCat === "全部" ? records : records.filter((r) => r.category === filterCat);
    ${pctDecl}

      return (
        <div className="max-w-5xl mx-auto p-6 space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h1 className="text-2xl font-bold">个人收支预算仪表盘</h1>
              <p className="text-sm text-slate-400">月度现金流与分类支出可视化</p>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-400">月度预算(¥)：</span>
              <input
                type="number"
                min="100"
                value={budget}
                onChange={(e) => setBudget(Math.max(0, Number(e.target.value)))}
                className="w-28 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-right"
              />
            </div>
          </header>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <div className="text-xs text-slate-400">总收入</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">¥{totals.income.toLocaleString()}</div>
            </div>
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <div className="text-xs text-slate-400">总支出</div>
              <div className="text-2xl font-bold text-rose-400 mt-1">¥{totals.expense.toLocaleString()}</div>
            </div>
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <div className="text-xs text-slate-400">当前结余</div>
              <div className="text-2xl font-bold text-indigo-300 mt-1">¥{totals.balance.toLocaleString()}</div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">本月预算消耗进度</span>
              <span className={rawPct >= 90 ? "text-rose-400 font-semibold" : "text-slate-300"}>${pctLabel}</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div className={"h-full transition-all " + (barPct >= 90 ? "bg-rose-500" : "bg-indigo-500")} style={{ width: barPct + "%" }} />
            </div>
          </div>

          <div className="grid md:grid-cols-12 gap-6">
            <section className="md:col-span-5 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
              <h2 className="text-sm font-semibold">支出分类占比</h2>
              <div className="flex items-center justify-center py-2">
                <svg viewBox="0 0 36 36" className="w-40 h-40 -rotate-90">
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="#1e293b" strokeWidth="3.5" />
                  {expenseByCat.map((s) => (
                    <circle
                      key={s.cat}
                      cx="18"
                      cy="18"
                      r="15.9"
                      fill="none"
                      stroke={s.color}
                      strokeWidth="3.5"
                      strokeDasharray={s.pct + " " + (100 - s.pct)}
                      strokeDashoffset={-s.offset}
                    />
                  ))}
                </svg>
              </div>
              <div className="space-y-2">
                {expenseByCat.map((s) => (
                  <div key={s.cat} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                      {s.cat}
                    </span>
                    <span className="text-slate-300">¥{s.val.toLocaleString()} ({Math.round(s.pct)}%)</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="md:col-span-7 rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
              <form onSubmit={addRecord} className="space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="项目说明" className="col-span-2 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
                  <input value={amount} onChange={(e) => setAmount(e.target.value)} type="number" placeholder="金额" className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm" />
                  <select value={type} onChange={(e) => setType(e.target.value)} className="rounded-xl bg-slate-950 border border-slate-800 px-2 py-2 text-sm">
                    <option value="expense">支出</option>
                    <option value="income">收入</option>
                  </select>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl bg-slate-950 border border-slate-800 px-2 py-2 text-sm">
                    <option value="餐饮">餐饮</option>
                    <option value="居住">居住</option>
                    <option value="效率">效率</option>
                    <option value="交通">交通</option>
                    <option value="工资">工资</option>
                  </select>
                </div>
                <div className="flex items-center justify-between">
                  {err ? <span className="text-xs text-rose-400">{err}</span> : <span />}
                  <button type="submit" className="px-4 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-xs font-medium">记一笔</button>
                </div>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {["全部", "餐饮", "居住", "效率", "交通", "工资"].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setFilterCat(cat)}
                    className={"px-2.5 py-1 rounded-lg text-xs " + (filterCat === cat ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200")}
                  >{cat}</button>
                ))}
              </div>

              <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                {visible.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm">
                    <div>
                      <span className="font-medium">{r.title}</span>
                      <span className="ml-2 text-xs text-slate-500">{r.category}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={r.type === "income" ? "text-emerald-400 font-semibold" : "text-rose-400 font-semibold"}>
                        {r.type === "income" ? "+" : "-"}¥{r.amount.toLocaleString()}
                      </span>
                      <button onClick={() => setRecords((p) => p.filter((x) => x.id !== r.id))} className="text-xs text-slate-500 hover:text-rose-400">删</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      );
    }

    ReactDOM.createRoot(document.getElementById("root")).render(<App />);
  </script>
</body>
</html>`;
}

function buildGenericDemoHtml(prompt: string): string {
  const safePrompt = prompt.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/`/g, "'");
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>交互式应用原型</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen antialiased">
  <div id="root"></div>
  <script type="text/babel">
    const { useState } = React;
    function App() {
      const [items, setItems] = useState([
        { id: 1, text: "核心模块初始化完成", status: "active" },
        { id: 2, text: "交互状态流校验通过", status: "done" },
      ]);
      const [text, setText] = useState("");
      const [error, setError] = useState("");

      const handleAdd = (e) => {
        e.preventDefault();
        if (!text.trim()) { setError("请输入有效内容"); return; }
        setError("");
        setItems((prev) => [{ id: Date.now(), text: text.trim(), status: "active" }, ...prev]);
        setText("");
      };

      return (
        <div className="max-w-3xl mx-auto p-6 space-y-6">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-2">
            <span className="text-xs px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300">Demo 模式生成预览</span>
            <h1 className="text-xl font-bold pt-1">需求原型工作台</h1>
            <p className="text-sm text-slate-400">需求指令：${safePrompt}</p>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
            <form onSubmit={handleAdd} className="flex gap-2">
              <input
                value={text}
                onChange={(e) => { setText(e.target.value); setError(""); }}
                placeholder="新增一条交互记录..."
                className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-sm font-medium">添加</button>
            </form>
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <ul className="space-y-2">
              {items.map((item) => (
                <li key={item.id} className="flex items-center justify-between rounded-xl bg-slate-950 border border-slate-800 px-4 py-2.5 text-sm">
                  <button
                    onClick={() => setItems((p) => p.map((x) => x.id === item.id ? { ...x, status: x.status === "done" ? "active" : "done" } : x))}
                    className={item.status === "done" ? "line-through text-slate-500" : "text-slate-100"}
                  >{item.text}</button>
                  <button onClick={() => setItems((p) => p.filter((x) => x.id !== item.id))} className="text-xs text-slate-500 hover:text-rose-400">移除</button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      );
    }
    ReactDOM.createRoot(document.getElementById("root")).render(<App />);
  </script>
</body>
</html>`;
}

export function getDemoPlannerOutput(prompt: string): PlannerOutput {
  if (prompt.includes("番茄钟")) {
    return {
      appTitle: "极简番茄钟待办看板",
      summary: "集 25/5 分钟番茄钟倒计时、优先级待办管理与今日完成度统计于一体的专注工作台。",
      designStyle: "深色极简主义（Slate-950 基底 + Indigo/Rose 状态强调色）",
      features: [
        { id: "F1", name: "双模式番茄钟", description: "支持 25 分钟专注与 5 分钟休息切换、暂停与重置" },
        { id: "F2", name: "优先级待办管理", description: "支持任务标签、高中低优先级选择、完成勾选与删除" },
        { id: "F3", name: "状态筛选与统计", description: "全部/待完成/已完成实时过滤，展示今日完成率与番茄数" },
      ],
      uiStates: [
        { state: "timerRunning", description: "倒计时每秒递减，禁用模式重置以外的冲突操作", transition: "点击开始/暂停切换，归零自动停止并累计番茄数" },
        { state: "taskFilter", description: "按 all / active / done 动态过滤任务列表", transition: "点击筛选胶囊即时切换" },
      ],
      edgeCases: [
        "空白任务标题提交时阻止添加并展示校验提示",
        "任务数为 0 时完成率计算避免除零返回 0%",
        "沙盒环境中安全降级 localStorage 读写异常",
      ],
      acceptanceCriteria: [
        "计时器归零后不出现负数并正确自增已完成番茄数",
        "任务列表增删改与筛选状态联动准确无残留",
        "所有 localStorage 访问必须包裹在 try/catch 中以兼容沙盒 iframe",
      ],
    };
  }

  if (prompt.includes("Markdown")) {
    return {
      appTitle: "Markdown 双栏笔记台",
      summary: "支持实时分栏预览、快捷格式插入、字数/阅读时长统计及 .md 导出的极简写作工作台。",
      designStyle: "暗黑极客双栏排版（Zinc-950 + 等宽编辑区）",
      features: [
        { id: "F1", name: "实时双栏渲染", description: "左侧编辑 Markdown 原文，右侧同步转义并渲染富文本" },
        { id: "F2", name: "快捷语法工具栏", description: "一键插入标题、无序列表与引用块" },
        { id: "F3", name: "统计与导出", description: "实时计算有效字数、行数、阅读时长，支持复制与导出 .md" },
      ],
      uiStates: [
        { state: "content", description: "实时驱动右侧 HTML 预览与统计面板更新", transition: "输入或点击工具栏按钮触发" },
        { state: "copied", description: "复制成功后按钮文案切换为“已复制”并在 1.5s 后恢复", transition: "点击复制按钮触发" },
      ],
      edgeCases: [
        "渲染预览前对 HTML 特殊字符做转义以防 XSS 注入",
        "沙盒环境下安全处理 localStorage 权限限制",
      ],
      acceptanceCriteria: [
        "输入任意 HTML 标签字符不会被直接当作脚本执行",
        "导出 .md 文件后正确释放 ObjectURL 避免内存泄漏",
      ],
    };
  }

  if (prompt.includes("记账") || prompt.includes("预算")) {
    return {
      appTitle: "个人收支预算仪表盘",
      summary: "支持收支记账、月度预算消耗进度条、分类过滤与 SVG 环形图统计的个人财务看板。",
      designStyle: "金融级深色卡片布局（高对比度收支红绿色阶）",
      features: [
        { id: "F1", name: "收支总览与预算进度", description: "实时汇总总收入、总支出、结余与预算预警阈值" },
        { id: "F2", name: "SVG 环形占比图", description: "按支出分类动态计算弧段比例并渲染图例" },
        { id: "F3", name: "记账与分类筛选", description: "校验正数金额录入，支持按分类过滤明细与删除记录" },
      ],
      uiStates: [
        { state: "budget", description: "消耗率 >= 90% 时进度条与百分比转为红色警戒态", transition: "修改月度预算或新增支出触发" },
        { state: "filterCat", description: "控制明细列表按所选分类展示", transition: "点击分类标签切换" },
      ],
      edgeCases: [
        "金额为负数、0 或非数字时阻止提交并展示提示",
        "预算设为 0 或支出为 0 时避免 NaN 百分比",
      ],
      acceptanceCriteria: [
        "SVG 环形图弧段总和精确闭合且无除零 NaN",
        "沙盒环境安全降级 localStorage",
      ],
    };
  }

  return {
    appTitle: "交互式需求原型台",
    summary: `围绕“${prompt.slice(0, 40)}”拆解的轻量单文件交互应用。`,
    designStyle: "深色现代卡片界面（Slate-950 + Indigo）",
    features: [
      { id: "F1", name: "核心记录管理", description: "支持新增、状态切换与删除交互" },
      { id: "F2", name: "空输入校验", description: "输入为空时展示明确反馈" },
    ],
    uiStates: [
      { state: "items", description: "驱动列表渲染与状态切换", transition: "表单提交或点击列表项触发" },
    ],
    edgeCases: ["空白提交拦截", "列表为空时的兜底提示"],
    acceptanceCriteria: ["无控制台报错，所有交互按钮均有真实响应"],
  };
}

export function getDemoBuilderCode(prompt: string, iteration: number): string {
  const withFixes = iteration >= 2;
  if (prompt.includes("番茄钟")) return buildPomodoroHtml(withFixes);
  if (prompt.includes("Markdown")) return buildMarkdownStudioHtml(withFixes);
  if (prompt.includes("记账") || prompt.includes("预算")) return buildBudgetTrackerHtml(withFixes);
  return buildGenericDemoHtml(prompt);
}

export function getDemoReviewerOutput(prompt: string, iteration: number): ReviewerOutput {
  // Each preset reviews the DEFECT ITS OWN v2 OUTPUT ACTUALLY FIXES, verified by
  // diffing the fixture code paths in this file. Never claim a fix that is not in the diff.
  const isPomodoro = prompt.includes("番茄钟");
  const isMarkdown = prompt.includes("Markdown");
  const isBudget = prompt.includes("记账") || prompt.includes("预算");

  if (iteration === 1) {
    if (isMarkdown) {
      return {
        approved: false,
        score: 71,
        summary: "版式与统计功能完整，但渲染器存在一处转义顺序缺陷，且沙盒内 localStorage 未做异常保护，打回修复。",
        issues: [
          {
            severity: "critical",
            category: "syntax",
            location: "renderMarkdown() / escapeHtml 调用顺序",
            description:
              "先调用 escapeHtml 把整行转成 `&gt;`，之后才用原始 `> ` 前缀做 startsWith 判断，导致引用块分支永远不命中；同时 safe.slice(2) 在已转义字符串上截取，会把 `&gt;` 切成残留片段 `t;`，最终渲染出 `t; 提示：...` 这类错乱文本。",
            fixSuggestion:
              "调整顺序：先用原始行判断 `> ` / `# ` / `- ` 前缀并 slice 掉标记，再对剩余正文做 HTML 转义与行内语法替换。",
          },
          {
            severity: "critical",
            category: "state",
            location: "readLocal / writeLocal helper",
            description:
              "直接访问 window.localStorage 未包裹 try/catch，在 sandbox 未授予 allow-same-origin 的 iframe 中（本站预览即此场景）会抛 SecurityError 并中断首屏渲染。",
            fixSuggestion: "为读写分别包裹 try/catch，异常时降级为内存默认值。",
          },
        ],
        fixInstructions:
          "1) 重写 renderMarkdown：先按原始行前缀 slice，再转义正文，消除 `t;` 残留；2) 为 readLocal/writeLocal 增加 try/catch 安全降级。",
      };
    }

    if (isBudget) {
      return {
        approved: false,
        score: 69,
        summary: "统计与图表逻辑正确，但沙盒存储未做异常保护，且预算进度条在超额时无法反映越界程度，打回修复。",
        issues: [
          {
            severity: "critical",
            category: "state",
            location: "readData / writeData helper",
            description:
              "直接访问 window.localStorage 且 JSON.parse 未包裹异常处理，在隔离 iframe 中会抛 SecurityError，导致记录列表整体白屏。",
            fixSuggestion: "读写均包裹 try/catch，解析失败时回落到初始记录。",
          },
          {
            severity: "major",
            category: "ux",
            location: "budgetPct / 预算进度条",
            description:
              "进度百分比被 Math.min(100, ...) 截断，超额消费时界面仍显示 100%，用户无法察觉已超预算多少。",
            fixSuggestion: "保留真实百分比用于文案提示，仅在进度条宽度上做 100% 上限。",
          },
        ],
        fixInstructions:
          "1) readData/writeData 增加 try/catch；2) 拆分为真实百分比 rawPct 与展示宽度 barPct，超额时明确提示。",
      };
    }

    if (isPomodoro) {
      return {
        approved: false,
        score: 68,
        summary: "计时与筛选逻辑完整，但沙盒存储未做异常保护，空任务提交也缺少可见反馈，打回修复。",
        issues: [
          {
            severity: "critical",
            category: "state",
            location: "safeStorage helper",
            description:
              "直接访问 window.localStorage 未做 try/catch，在隔离沙盒 iframe 中会抛 SecurityError 导致白屏。",
            fixSuggestion: "为 get/set 分别包裹 try/catch，异常时平滑降级为内存态默认值。",
          },
          {
            severity: "major",
            category: "ux",
            location: "addTask 提交处理",
            description: "空标题提交仅静默 return，用户点击「添加」后没有任何提示，误以为按钮失效。",
            fixSuggestion: "增加 inputError 状态，在输入框下方展示中文校验提示。",
          },
        ],
        fixInstructions:
          "1) safeStorage 的 get/set 包 try/catch；2) 增加 inputError 状态并在表单下方展示提示。",
      };
    }

    return {
      approved: false,
      score: 70,
      summary: "核心交互可用，但 isolated sandbox 下的存储访问缺少异常保护，打回修复。",
      issues: [
        {
          severity: "critical",
          category: "state",
          location: "localStorage access",
          description: "直接访问 window.localStorage 未做 try/catch，在隔离沙盒 iframe 中会抛 SecurityError。",
          fixSuggestion: "为读写分别包裹 try/catch 并降级为内存默认值。",
        },
      ],
      fixInstructions: "为所有 localStorage 访问添加 try/catch 安全降级。",
    };
  }

  const fixedWhat = isMarkdown
    ? "引用块/标题的转义顺序缺陷（`t;` 残留）与 readLocal/writeLocal 的沙盒异常保护"
    : isBudget
      ? "readData/writeData 的沙盒异常保护与超预算提示"
      : isPomodoro
        ? "safeStorage 的沙盒异常保护与空输入校验提示"
        : "沙盒环境下的存储异常保护";

  return {
    approved: true,
    score: 96,
    summary: `已逐项修复 ${fixedWhat}，静态预检与交互路径全部通过审查。`,
    issues: [],
    fixInstructions: "",
  };
}
