# CLAUDE.md

本文件面向人类协作者与 Claude Code，说明项目背景、模块边界、当前进度和协作约束。统一工程流程以 [docs/EngineeringWorkflow.md](./docs/EngineeringWorkflow.md) 为准；本文件只保留项目上下文和协作摘要。

## 项目概述

湘潭交运集团数字化指挥中心，用于监控多个运营节点的营收、客流、项目进度与运控数据。技术栈为 Vite + React 19 + TypeScript + Tailwind CSS v4 + Supabase + ECharts。

### 技术栈

- 前端：Vite + React 19 + TypeScript + Tailwind CSS v4
- 图表：Apache ECharts
- 后端：Supabase（PostgreSQL + Realtime）
- 部署：Vercel + 腾讯云 EdgeOne

## 常用命令

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

## 协作文档真理源

- 产品需求：`docs/PRD.md`
- 技术架构：`docs/Design.md`
- 用户操作：`docs/UserGuide.md`
- 工程 SOP：`docs/EngineeringWorkflow.md`
- 代理执行手册：`AGENT.md`

如果这些文档和当前代码不一致，先确认当前分支状态，再决定是否更新文档；不要把外部分支或 worktree 成果写成当前分支事实。

## 系统地图

### 路由

- `/`：Dashboard 大屏展示
- `/admin`：数据录入
- `/console`：运控中心 / Excel 导入

### 核心架构模式

- “昨日”时域偏移：大屏默认展示昨日完整数据
- JSONB 动态扩展：`custom_metrics` 通过 `flattenCustomMetrics()` 平铺使用
- 双端存储：LocalStorage + Supabase
- Excel 严格列映射：基于固定列位而不是关键词匹配

### 数据库表

| 表名 | 用途 |
|------|------|
| `company_metrics` | 分公司级汇总：日营收、客流、包车营收、项目进度、安全天数 |
| `route_daily_metrics` | 线路每日明细：营收、人数、能耗、里程、`custom_metrics` |
| `dashboard_configs` | 大屏组件配置 |

### 目录职责

- `pages/`：页面状态编排与组件组合
- `components/`：展示组件与局部交互
- `hooks/`：状态同步、异步查询、派生状态
- `config/`：静态配置
- `utils/` / `builders/`：纯工具与构建逻辑
- `storage/`：本地持久化逻辑
- `lib/`：外部服务连接
- `types/`：共享类型真理源

## 当前项目状态

| 阶段 | 状态 | 说明 |
|------|------|------|
| 第一阶段：类型治理 | ✅ 已完成 | `any` 已清零，统一类型入口已建立 |
| 第二阶段：大文件拆分 | ✅ 已完成 | Dashboard / OperationConsole 已拆为页面编排层 |
| 第三阶段：状态治理 | ✅ 已完成 | AdminPage 状态 hooks、异步回显保护、稳定依赖已落地 |
| 第四阶段：性能优化 | ✅ 已完成 | 路由懒加载、模块分包、图表稳定化、分页优化已落地 |
| 第五阶段：新功能开发 | ⏳ 待启动 | 以 PRD 中已确认需求为准，治理成果作为后续功能开发基线 |

当前进入“新功能开发准备阶段”。默认优先对齐 [docs/PRD.md](./docs/PRD.md) 中已确认需求，并在功能开发中继续遵守现有结构边界、状态纪律和性能约束。

## 环境配置

复制 `.env.example` 为 `.env` 并配置：

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_KEY=your_supabase_anon_key
```

## 协作重点

高风险区域：

- LocalStorage 与 Supabase 双数据模型
- Excel 日期解析与列映射
- Dashboard / OperationConsole / AdminPage 的跨模块联动
- Monthly Heatmap builder 统一复用 `getRouteEnergyMetrics`，UI 只消费 heatmap cells，不直接读取 `operation_console_records`
- RouteDetailModal 支持历史月份切换，默认从昨日所在月起步，未来月份禁用
- Monthly Heatmap 默认格子展示日期、实载率与紧凑营收，金额统一走 `Intl.NumberFormat`
- Monthly Heatmap Tooltip 使用更宽的高层级毛玻璃浮层，避免文字重叠与 grid 遮挡
- ECharts 配置、懒加载边界和图表包体积

协作规则摘要：

- 复杂任务默认走子 AGENT 模式，主导者负责冻结约束、审查和合并
- 结构治理、状态治理、性能优化默认不改业务规则、字段名、事件名和存储结构
- Derived State 只能有一个真理源，页面与组件不能各算一份
- 任务完成后必须同步文档口径，至少检查 `AGENT.md`、`CLAUDE.md` 与 `docs/EngineeringWorkflow.md`
- `src/config/monthlyEnergy.ts` 是月度能耗基准的过渡期硬编码入口；第一批仅接入花石、湘乡的 2026-03 封账数据，其他线路缺基准时应显示 `--`
- 能耗基准匹配已升级为“优先级基准匹配”：先查目标月封账值，再降级到上月估算，两者都无才返回 `--`
- Dashboard 卡片与 Monthly Heatmap Tooltip 都必须只消费 `baselineMode`：`actual` 不提示，`estimated` 用 `text-xs text-amber-500/80`，`missing` 用 `text-slate-500`
- RouteDetailModal 现在采用“双 builder”协作：热力图继续消费 heatmap cells，月度汇总独立消费 month summary builder
- 月双轨人均成本必须在 helper 层做除 0 防御：`totalPassengers <= 0` 或月累计 `totalCapacity <= 0` 时直接返回 `null`
- 路线详情弹层的桌面端主布局固定为“左侧月度汇总 + 右侧热力图”双栏，无需滚动承载主内容
- 左侧月度汇总面板宽度控制在约 280px，信息卡固定为 2 列 × 3 行，基准提示只出现一次，不在每张小卡内重复
- 月度汇总面板的 UI 已单独完成，可直接接入路线详情弹层；它固定 280px 左栏、2×3 卡片网格，并与热力图共享同一个月份状态

## 回归清单

默认手动回归优先看这几条：

- `/` Dashboard 指标卡、弹层图表、懒加载边界
- `/admin` 线路切换、日期回显、异步请求保护
- `/console` 表单派生状态、Excel 导入、历史记录、模板下载
- `custom_metrics` 读写展示
- `console-data-updated` 和本地汇总联动

## Excel Import Notes (2026-04)

- Heatmap、月度汇总和路线卡片只消费本地已导入的 `operation_console_records`；修复导入器后，旧的残缺数据不会自动纠正。
- Excel 日期解析必须按纯日期处理，禁止对序列号日期再手动补 `+8h` 这类时区偏移。
- 导入器现在返回 `rows + diagnostics`，并在确认导入前展示成功解析、日期无法识别、空行跳过等摘要。
- 若要修复此前已经导入的 2026-03-01 至 2026-03-04 这类缺失日期，必须先清空本地导入记录，再用完整 Excel 重导。
