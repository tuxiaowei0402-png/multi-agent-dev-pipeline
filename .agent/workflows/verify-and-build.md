---
description: 一键执行 Prisma 校验、TypeScript 类型检查、ESLint、Vitest 单测与 Next.js 生产构建验证
---

# Verify and Build Workflow

用于代码变更后快速验证全栈项目健康度：
Prisma 模型 → TypeScript 类型契约 → 代码规范 → Agent 状态机单测 → 生产构建。
按「快慢分层」排布，前 5 步约 15 秒即可拦截绝大多数回归，构建作为最后的发布门禁。

## 1. Prisma Schema 与 Client 同步
// turbo
```powershell
npx prisma validate
npx prisma generate
```

## 2. TypeScript 静态类型检查
// turbo
```powershell
npx tsc --noEmit
```

## 3. ESLint 代码规范检查
// turbo
```powershell
npm run lint
```

## 4. Vitest 核心逻辑与容错单元测试
// turbo
```powershell
npm test
```

## 5. Next.js 生产环境全量构建
```powershell
npm run build
```

## 验收通过标准

全部步骤以退出码 `0` 结束，且满足：

- Prisma Schema 输出 `valid`，Client 生成无报错
- `tsc --noEmit` 零类型错误
- ESLint 零 Error
- Vitest 全部用例通过（当前基线：3 个测试文件 / 9 项用例）
- `next build` 输出全部路由（`/`、`/api/runs`、`/api/runs/[id]`、`/api/runs/[id]/stream`）且 `.next` 产物完整

## 常见失败处理

| 失败步骤 | 典型原因 | 处理方式 |
| :--- | :--- | :--- |
| `prisma generate` | 网络不可达 `binaries.prisma.sh` | 使用本地 `.\node_modules\.bin\prisma.cmd generate`，或配置 `PRISMA_ENGINES_MIRROR` |
| `tsc --noEmit` | 改了 Prisma schema 但未 generate | 先跑第 1 步 |
| `npm test` | Agent 契约字段变更导致 Zod 校验失败 | 同步更新 `src/lib/types/pipeline.ts` 与对应 mock |
| `next build` | Turbopack 在沙箱环境下无法创建 junction | 已通过 `experimental.turbopackPluginRuntimeStrategy` 配置规避 |
