# 湘潭交运集团数字化指挥中心

> 湘潭交通运输集团旗下分站营收、客流与项目进度实时监控大屏，基于 Vite + React + Tailwind CSS + ECharts + Supabase 构建，支持毫秒级数据联动响应。

## 🌐 线上访问

**腾讯云 EdgeOne 部署专线**（国内极速访问）：[https://shujudaping-fxla7xixoa.zh-cn.edgeone.cool/?eo_token=29916cdad01544f9c5ed8f2e3c20f7c8&eo_time=1772702707](https://shujudaping-fxla7xixoa.zh-cn.edgeone.cool/?eo_token=29916cdad01544f9c5ed8f2e3c20f7c8&eo_time=1772702707)

**海外节点访问 (Vercel)**：[https://shujudaping.vercel.app](https://shujudaping.vercel.app)

## 📌 项目背景

湘潭交运集团下辖湘潭客运分公司、易俗河汽车站、湘乡汽车站、韶山汽车站及公交集团等五大运营节点，核心战略项目包括：

- **候车厅升级改造工程**：约 2000 平米，作为集团品质服务的核心工程
- **包车业务推广计划**：月度营收专项指标追踪
- **校园合伙人计划**：校际定制客运业务拓展进度管理
- **抖音数字化营销**：全平台短视频营销流量与互动量追踪

本大屏为集团管理层提供实时数据支撑，用于日常营收决策与项目进度管控。

## 📍 当前状态

| 阶段 | 状态 | 说明 |
|------|------|------|
| 类型治理 | ✅ 已完成 | `any` 已清零，统一类型入口已建立 |
| 大文件拆分 | ✅ 已完成 | Dashboard / OperationConsole 已拆为页面编排层 |
| 状态治理 | ✅ 已完成 | 关键 Hook 问题、异步回显与派生状态已收口 |
| 性能优化 | ✅ 已完成 | 路由懒加载、重型模块分包、图表稳定化已落地 |
| 新功能开发 | ⏳ 待启动 | 以下一阶段确认需求为主，现有治理成果作为功能开发基线 |

当前默认进入“新功能开发准备阶段”。后续功能任务建议先对齐 [docs/PRD.md](./docs/PRD.md)，并遵守统一工程流程 [docs/EngineeringWorkflow.md](./docs/EngineeringWorkflow.md)。

## 🚀 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

项目运行必须配置以下环境变量。请参照 `.env.example` 创建本地 `.env` 文件：

```bash
cp .env.example .env
```

**必备环境变量清单**：
```env
# Supabase 项目地址，从 Supabase Dashboard 获取
VITE_SUPABASE_URL=https://your-project.supabase.co
# Supabase 匿名密钥（Anon public key）
VITE_SUPABASE_KEY=your_supabase_anon_key
```

### 3. 本地启动

```bash
npm run dev
```

在浏览器打开 `http://localhost:5173` 即可预览大屏。

## 🧭 页面入口

- `/`：Dashboard 大屏展示
- `/admin`：数据录入
- `/console`：运控中心 / Excel 导入

## 📚 文档导航

- [docs/PRD.md](./docs/PRD.md)：产品需求与下一阶段功能入口
- [docs/Design.md](./docs/Design.md)：技术架构与设计方案
- [docs/UserGuide.md](./docs/UserGuide.md)：录入端使用说明
- [docs/EngineeringWorkflow.md](./docs/EngineeringWorkflow.md)：统一工程 SOP
- [AGENT.md](./AGENT.md)：AI / 代理执行摘要
- [CLAUDE.md](./CLAUDE.md)：人类协作摘要

## 🗃️ 数据库结构

`company_metrics` 表核心字段：

| 字段 | 类型 | 说明 |
|------|------|------|
| `branch_name` | text | 分站名称 |
| `daily_revenue` | numeric | 日营收（元） |
| `passenger_flow` | integer | 今日客流量（人次） |
| `charter_revenue` | numeric | 包车业务专项营收（元） |
| `social_engagement` | integer | 短视频营销互动量 |
| `project_progress` | integer | 项目进度 0–100 |
| `safety_days` | integer | 安全运行天数 |

`route_daily_metrics` 表（线路明细）：支持动态扩展的 JSONB 架构。

| 字段 | 类型 | 说明 |
|------|------|------|
| `route_name` | text | 线路名称（如：湘潭-花石） |
| `record_date` | date | 数据录入日期 |
| `revenue` | numeric | 基础指标：营收 |
| `passenger_count`| integer| 基础指标：人数 |
| `custom_metrics` | jsonb | **动态指标集合**（无限横向扩展如：维修费、油耗等） |

## ✨ 特色功能 (v2.0+)

- **昨日实战大屏**：全局时域偏移至“昨日”，确保管理层看到的永远是经过完整核算的经营复盘数据，环比逻辑自动对准“前日”。
- **Excel 自动化解析 (V2)**：支持拖拽上传财务标准报表，实现秒级线路数据（湘乡、花石、石鼓等）的精准物理映射，彻底告别手工录入。
- **智能汇总存储 (Daily Summary)**：自动计算全线营收总和与人数总和，支持 LocalStorage 缓存与 Supabase 实时持久化双模运行。
- **动态下钻分析**：点击顶部指标卡可弹出全月趋势深度图表，支持平均值线与多维度对比。
- **线路月度热力图**：点击线路卡可展开按月日历热力图，默认格子直接显示日期、实载率与紧凑营收，支持 hover / tap 查看单日营收、人数、实载率、单趟能耗与双轨人均成本，Tooltip 采用高层级毛玻璃卡片避免遮挡。
- **优先级基准匹配**：线路能耗与人均成本采用“当月封账优先、上月基准降级、再失败显示 `--`”的匹配逻辑，兼顾历史复盘与当月预测。
- **路线详情月度汇总面板**：路线详情弹层左侧新增 280px 级月度汇总面板，按已填报累计展示月总营收、月总人数、月总能耗/成本、月平均实载率与月双轨人均成本。
- **月度汇总面板**：左侧月度汇总 UI 已完成，可直接接入路线详情弹层，采用 2×3 卡片网格展示月总营收、月总人数、月总能耗、月总成本、月平均实载率与月双轨人均成本。

## 🧱 当前工程基线

- 页面职责已固定：`pages/` 只做页面编排，`components/` 负责展示，`hooks/` 负责状态与派生值
- 统一类型入口为 `src/types/domain.ts`
- LocalStorage 与 Supabase 并存，导入、汇总、联动逻辑不可随意改字段名或事件语义
- Dashboard / OperationConsole / AdminPage 属于高风险区域，涉及跨模块改动时建议使用子 AGENT 流程
- `src/config/monthlyEnergy.ts` 当前仅作为过渡期硬编码的月度能耗基准配置；第一批仅接入花石、湘乡的 2026-03 封账数据，后续应迁移至 Supabase 配置表
- 月度能耗 UI 统一消费 `baselineMode`：`actual` 不提示，`estimated` 显示柔和琥珀色“按 {baselineMonth} 基准估算”，`missing` 显示灰色兜底文案
- 月度汇总面板与热力图共享同一个月份状态，汇总区只消费已填报累计数据，月双轨人均成本必须在 helper 层做除 0 防御

## 🛠️ 核心架构与技术栈 (SKILLS)

本项目秉持“前端重展示、后端轻聚合”的现代 Serverless 架构：

- **前端架构 (Frontend)**：
  - `Vite` + `React 19`：极速构建与极致渲染性能。
  - `TypeScript`：类型安全保障。
  - `Tailwind CSS v4`：原子化 CSS，构建赛博朋克深蓝高品质 UI。
  - `Lucide React`：高清矢量图标。
- **数据可视化 (Data Visualization)**：
  - `Apache ECharts`：动态渲染双轴混合对比图、仪表盘、进度环等。
- **数据库与后端引擎 (BaaS)**：
  - `Supabase` (基于 PostgreSQL)：提供强大的关系型与 JSONB 混合存储。
  - `Supabase Realtime (WALRUS)`：毫秒级多端长连接**实时同步**（网页不刷新即刻更新）。
  - `JSONB 动态建模`：无需后端介入的 Schema-Free 数据扩展（custom_metrics）。
- **自动化部署与网络层 (Deployment & Network)**：
  - `Vercel`：提供海外节点的 CI/CD 及极速托管。
  - `Vercel SPA Routing`：通过 `vercel.json` 完美拦截 React-Router 客户端路由。
  - `腾讯云 EdgeOne`：基于边缘计算的国内高速内容分发与安全拦截（现已上线）。

## 🔒 安全说明

`.env` 已加入 `.gitignore`，所有敏感 Key 不会随代码上传至 GitHub。请勿将真实 Key 提交至版本库。

## Excel Import Notes (2026-04)

- Heatmap、月度汇总和路线卡片读取的都是本地已导入的 `operation_console_records`，不是直接读取 Excel 原文件。
- Excel 日期解析已切换为纯日期语义，序列号日期禁止再做手动时区补偿，避免 `2026-03-01` 这类日期错位到后一天。
- 导入器现在会显示解析诊断：成功解析天数、日期无法识别的跳过行数、人数和营收都为 0 的跳过行数，以及前几条样例。
- 如果要修正此前已经导入但显示缺失或错位的历史数据，必须先清空导入记录、日汇总和导入历史，再重新导入完整 Excel。
