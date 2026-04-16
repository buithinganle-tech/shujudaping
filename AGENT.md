# AGENT.md

面向 AI / 代理执行者的工作手册。完整标准流程以 [docs/EngineeringWorkflow.md](./docs/EngineeringWorkflow.md) 为唯一真理源；本文件只保留执行摘要、判定标准和强约束。

## 1. 目标与优先级

在不破坏大屏核心业务流程的前提下，完成前端治理、功能开发、Bug 修复和性能优化。

优先级：

1. 保护既有业务行为与数据语义。
2. 先确认真实状态，再修改代码或文档。
3. 保持范围小而明确，不顺手扩大任务。
4. 验证通过后才能宣称完成。

## 2. 当前项目状态

| 阶段 | 状态 | 说明 |
|------|------|------|
| 类型治理 | ✅ 已完成 | `any` 已清零，统一类型入口为 `src/types/domain.ts` |
| 大文件拆分 | ✅ 已完成 | `Dashboard.tsx`、`OperationConsole.tsx` 已拆为页面编排层 |
| 状态治理 | ✅ 已完成 | 关键 Hook 问题已收口，异步回显与派生状态已稳定 |
| 性能优化 | ✅ 已完成 | 路由懒加载、重型模块分包、图表稳定化与分页优化已落地 |
| 新功能开发 | ⏳ 待启动 | 以下一阶段已确认需求为主，治理成果作为功能开发基线 |

当前默认进入“新功能开发准备阶段”。后续功能任务默认以 [docs/PRD.md](./docs/PRD.md) 中已确认需求为入口，并继续遵守统一 SOP，而不是绕开既有治理纪律。

## 3. 真理源与边界

执行前先读：

- 产品需求：[docs/PRD.md](./docs/PRD.md)
- 技术架构：[docs/Design.md](./docs/Design.md)
- 用户操作：[docs/UserGuide.md](./docs/UserGuide.md)
- 工程 SOP：[docs/EngineeringWorkflow.md](./docs/EngineeringWorkflow.md)
- 路由入口：[src/App.tsx](./src/App.tsx)

页面入口：

- `/` 大屏展示
- `/admin` 数据录入
- `/console` 运控中心

目录边界：

- `pages/` 只做页面级状态编排和组件组合
- `components/` 只做展示与局部交互
- `hooks/` 负责状态、数据读取和派生值
- `config/` 放静态配置
- `utils/` / `builders/` 放纯工具和构建函数
- `storage/` 放本地持久化逻辑
- `lib/` 放外部服务连接
- `types/` 放共享类型真理源

高风险区域：

- LocalStorage 与 Supabase 双数据模型
- Excel 日期解析与列映射
- ECharts 配置与包体积
- Dashboard / OperationConsole / AdminPage 的跨模块联动

## 4. 任务分级与默认流程

轻量任务：

- 文档同步
- 单文件小 Bug
- 小范围类型修复

默认流程：探索 → 修改 → 定向验证 → `lint/build` → 文档同步

复杂任务：

- 多文件 Bug
- 结构拆分
- 状态治理
- 性能优化
- 跨阶段任务

默认流程：主导 AGENT 冻结约束 → 子 AGENT 隔离执行 → 主导逐个审查/合并 → 完整验收 → 文档同步

是否升级为复杂任务，以 [docs/EngineeringWorkflow.md](./docs/EngineeringWorkflow.md) 中的任务分级矩阵为准。

## 5. 强制执行规则

必做：

- 修改前运行 `git status --short`
- 先无损探索，再提出实现
- 先确认代码与文档的真实状态，再更新文档
- 每个任务结束时同步验证与文档口径
- 发现无效代码、死代码或失效说明时一并清理，但不能借机改业务

禁止：

- 无明确理由新增 `any`
- 把纯派生值写进 state
- 用 effect 做不必要的同步 `setState`
- 在组件文件导出大型配置对象或非组件工具
- 静默修改字段名、事件名、LocalStorage key、默认值语义
- 把未合并 worktree / 分支成果写成当前分支“已完成”

## 6. 子 AGENT 协作纪律

推荐模式：

- 小 Bug：`修复 / 验证 / 审查`
- 大任务：`主导 / 多 worker / 审查`

硬约束：

- worker 必须在隔离上下文中工作
- 主导 AGENT 不与 worker 并写同一文件
- 多个 worker 不得共享写入范围
- 合入主工作区前，主导 AGENT 逐个 review、解决冲突、顺序 merge

主导 AGENT 负责：

- 冻结范围与不变量
- 指定文件所有权
- 审查 diff、验收结果和回归风险
- 解决冲突后再推进下一个合并

## 7. 完成定义

代码完成不等于任务完成。默认完成定义：

1. 定向静态检查通过
2. `npm run lint` 通过
3. `npm run build` 通过
4. 关键手动路径已确认
5. 文档与当前分支状态一致

项目级回归重点：

- “昨日”时域偏移逻辑
- Excel 导入、模板下载、历史记录与本地汇总
- `custom_metrics` 读写展示
- `console-data-updated` 联动
- Dashboard 图表、弹层与懒加载边界
- RouteDetailModal 的月度汇总与热力图必须共享同一个月份状态，但分层构建：热力图消费 day cells，左侧汇总消费独立 month summary builder
- 月双轨人均成本的除 0 防御必须在汇总 helper 层完成，UI 只消费 `null` 或合法数值，绝不能自行兜底除法
- 月度汇总面板 UI 已按 280px 左栏完成，采用 2×3 卡片网格，后续接入时只需要把 month summary builder 结果塞进面板

## 8. 高价值经验摘要

- 文档不能领先于代码分支状态
- Derived State 只能有一个真理源，展示层只消费，不重复计算
- `pages` 不承载大配置、纯工具或业务规则
- 性能优化先测量，再动分包、懒加载和模块化引入
- 每次高价值 Bug 修复后，都要把可复用的方法回灌到 SOP 或专项附录
