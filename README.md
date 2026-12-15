# 多 Agent 协同开发与审查台（Multi-Agent Dev Pipeline）

基于 **Next.js (App Router) + TypeScript + Tailwind CSS + Prisma (SQLite)** 构建的多 Agent 接力式全栈应用生成工作台。输入一句话需求（或点击内置示例），由 3 个各司其职的 AI Agent 按流水线接力协作，并支持自动审查打回与最多 2 轮自愈重构，最终输出可在线隔离预览、可复制、可下载的单文件交互应用。

## 核心特性

1. **三阶段 Multi-Agent 接力流水线与自愈闭环**
   - **PlannerAgent**（`src/lib/agents/planner.ts`）：拆解功能模块、UI 状态流转、边界条件与验收标准，输出经 Zod 强校验的结构化 JSON。
   - **BuilderAgent**（`src/lib/agents/builder.ts`）：基于产品规格生成可独立运行的单文件 React 18 + Tailwind HTML 应用；当被 QA 打回时，携带上轮代码快照与修复清单进行定向重写。
   - **ReviewerAgent**（`src/lib/agents/reviewer.ts`）：先执行确定性静态预检（HTML 骨架、`<script>` 闭合、`TODO` 占位、空回调、`ReactDOM.createRoot` 挂载检查），再进行语义级 QA 审查；最多触发 2 轮自愈循环。
2. **SSE 实时状态流与持久化恢复**
   - 通过 `POST /api/runs` + `GET /api/runs/[id]/stream` 实时推送各 Agent 阶段进度与产物。
   - 使用 SQLite + Prisma（`Run` & `AgentStep` 一对多表）持久化每次迭代快照，刷新页面后完整恢复历史记录与审查轨迹。
3. **隔离预览沙盒与一键交付**
   - 右侧通过 `<iframe sandbox="allow-scripts allow-forms allow-modals">` 隔离运行生成产物，内置桌面/移动端视口切换、沙盒错误桥接日志面板、源码查看、一键复制与单文件 `.html` 下载。
4. **LLM 容错与 Demo 自愈降级**
   - 统一适配 OpenAI 兼容接口与 Gemini API；未配置 `LLM_API_KEY` 或开启 `DEMO_MODE` 时自动运行内置 Demo 自愈模拟器，并在配置 `DEMO_FALLBACK_ON_ERROR="true"` 时支持网络/超时异常平滑降级。

## 快速开始

### 1. 安装依赖与初始化数据库

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev --name init
```

### 2. 配置环境变量（可选）

不配置 `LLM_API_KEY` 时默认以 **Demo 自愈模拟模式** 运行，内置 3 个一键体验示例可直接跑通全链路。如需接入真实大模型，编辑 `.env`：

```env
LLM_PROVIDER="openai"          # "openai" 或 "gemini"
LLM_API_KEY="your-api-key"
LLM_BASE_URL="https://api.openai.com/v1"
LLM_MODEL="gpt-4o-mini"
DEMO_MODE="false"
DEMO_FALLBACK_ON_ERROR="true"
```

### 3. 启动开发服务

```bash
npm run dev
```

访问 [http://localhost:3000](http://localhost:3000)。

## 工程化验证工作流

项目内置了 `.agent/workflows/verify-and-build.md` 门禁检查流，也可手动依次执行：

```bash
npx prisma validate
npx tsc --noEmit
npm run lint
npm test
npm run build
```
