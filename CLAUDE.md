# CLAUDE.md

本文件为 Claude Code (claude.ai/code) 在此代码库中工作时提供指导。

## 项目概述

湘潭交运集团数字化指挥中心 —— 用于监控 5 个运营节点的营收、客流和项目进度的实时大屏。基于 Vite + React 19 + Tailwind CSS v4 + ECharts + Supabase 构建。

## 常用命令

```bash
npm run dev      # 启动开发服务器 (localhost:5173)
npm run build    # TypeScript 检查 + 生产构建 (tsc -b && vite build)
npm run lint     # ESLint 代码检查
npm run preview  # 本地预览生产构建
```

## 架构

### 技术栈
- **前端**: Vite + React 19 + TypeScript + Tailwind CSS v4
- **图表**: Apache ECharts (通过 echarts-for-react)
- **后端**: Supabase (PostgreSQL + Realtime 实时 websocket)
- **部署**: Vercel (海外) + 腾讯云 EdgeOne (国内)

### 页面路由
- `/` - 大屏展示页 (主显示)
- `/admin` - 数据录入页 (手动填报)
- `/console` - 运控中心 (Excel 导入)

### 核心架构模式

**"昨日"时域偏移**: 大屏默认展示昨日数据，而非今日。这确保管理层看到的是完整核算后的经营复盘数据。所有趋势图、指标卡和对比分析都以"昨日"为 T-0 基准。

**JSONB 动态扩展**: `route_daily_metrics` 表使用 `custom_metrics` JSONB 列实现无 Schema 的指标扩展。`useWidgetData` 钩子通过 `flattenCustomMetrics()` 将其平铺到行对象中，使动态指标可像原生列一样访问。

**双端存储**: LocalStorage (本地汇总、操作记录) + Supabase (结构化持久数据)。Excel 导入会同时写入两端。

**Excel 导入引擎**: 采用严格的物理列映射 (A=日期, C/D=湘乡, E/F=花石 等)，而非关键词匹配。Excel 序列日期通过 `new Date((serial - 25569) * 86400 * 1000)` 转换，并处理 UTC+8 时区偏移。

### 数据库表

| 表名 | 用途 |
|------|------|
| `company_metrics` | 分公司级汇总：日营收、客流、包车营收、项目进度、安全天数 |
| `route_daily_metrics` | 线路每日明细：营收、人数、能耗、里程、custom_metrics (JSONB) |
| `dashboard_configs` | 大屏组件配置 (动态挂载) |

### 目录职责

- `pages/` - 仅用于页面组装。Dashboard.tsx、AdminPage.tsx、OperationConsole.tsx 已较大，新逻辑应提取到其他目录。
- `components/` - 可复用的展示组件 (图表、卡片、弹窗)
- `hooks/` - 数据获取、状态同步、派生视图数据 (如 `useWidgetData`)
- `lib/` - 外部服务连接 (Supabase 客户端)
- `types/` - 共享 TypeScript 类型 (数据库 Schema、WidgetConfig 等)

### 高风险区域

- 页面结构拆分已完成 (Dashboard.tsx 125 行, OperationConsole.tsx 136 行)
- LocalStorage 与 Supabase 双数据模型
- Excel 日期解析与列映射
- ECharts 配置与业务规则紧耦合

## 环境配置

复制 `.env.example` 为 `.env` 并配置：
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_KEY=your_supabase_anon_key
```

## 真理源文档

- 产品需求: `docs/PRD.md`
- 技术架构: `docs/Design.md`
- 用户操作: `docs/UserGuide.md`
- Agent 运行规则: `AGENT.md`

## 结构治理进度

**当前状态**：第一阶段（类型治理）、第二阶段（大文件拆分）、第三阶段（状态治理）与第四阶段（性能优化）已完成 ✅

| 阶段 | 状态 | 进度 |
|------|------|------|
| 第一阶段：类型治理 | ✅ 已完成 | any 类型 33→0 处 |
| 第二阶段：大文件拆分 | ✅ 已完成 | Dashboard.tsx 125 行，OperationConsole.tsx 136 行 |
| 第三阶段：状态治理 | ✅ 已完成 | AdminPage 状态 hooks、异步回显保护、稳定依赖与 Fast Refresh 边界清理 |
| 第四阶段：性能优化 | ✅ 已完成 | 路由/弹层懒加载、vendor 分包、图表渲染稳定化、Excel 预览与历史分页 |

**成果**：
- 新建 `src/types/domain.ts` 统一类型定义
- 扩展 `src/types/supabase.ts` 添加 `custom_metrics` 字段
