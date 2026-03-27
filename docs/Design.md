# 技术架构与设计方案说明书

## 1. 核心架构设计

项目采用严格的 **“重前端展现 + BaaS（后端即服务）数据支撑”** 的无服务器化（Serverless）理念。

*   **视效层 (View Layer)**: React 19 + Tailwind CSS + ECharts
*   **逻辑层 (Control Layer)**: 极致的 React Hooks (`useWidgetData`) 组装器，配合 JSON 解析完成渲染。
*   **数据层 (Data Layer)**: Supabase PostgreSQL (利用核心特性：Realtime、JSONB)

## 2. 突破性设计：JSONB 动态扩展方案

为应对高频变化的业务指标体系，我们摒弃了传统的“关系型预建表”方案，引入 PostgreSQL 强劲的 JSONB 文档型扩展支持。

1.  **扁平化处理引擎 (Flattening Engine)**:在前端 `useWidgetData.ts` 中，拦截数据库下发的带有 `custom_metrics: {}` 对象的数组，利用 `flattenCustomMetrics` 重组函数，将 JSONB 下挂载的所有键值对与同级的原生关系型列 `revenue`, `mileage` 拍平在同一个对象层级。
2.  **配置树反射 UI**: `AddWidgetModal` 动态查询当前数据库存在的最新的 JSONB Key 集合并动态映射出新 Checkbox，让底层数据结构反向驱动前端图表配置界面（UI-as-Code）。

## 3. 双端部署方案策略

大屏需要在不同的网络环境（高速内网展示机、跨地区外网访问终端）下保证极端可靠性。

### 3.1 Vercel 自动化构建
每一次 GitHub 提交将自动触发 Vercel CI 集群工作流。构建产出存放在边缘节点，配合项目中设定的 `vercel.json` 处理前端路由 SPA 的全局降级，保障 `/admin` 的绝对指向路径正确。

### 3.2 腾讯云 EdgeOne 边缘安全部署
由于跨国核心服务器存在访问速度受限的挑战，全面接入腾讯云 EdgeOne 保障内网极速直出。
*   **缓存策略**：分离 HTML/CSS 核心请求架构进行边缘化。
*   **连接保护**：隐藏核心的 Supabase Realtime 连接握手行为的物理特征，提供大并发的长链维持协议保障。
*   **主站入口**：HTTPS 自动证书部署管理，通过令牌校验防恶意爬取。

## 4. Excel V2 自动化解析引擎

针对财务报表的物理结构，系统实现了高可靠的解析流：

1.  **物理列对齐 (Strict Mapping)**：摒弃关键词匹配，采用物理索引固定策略（A列日期，C/D湘乡，E/F花石等），规避 Excel 样式变化带来的解析风险。
2.  **日期序列号修正 (Excel Serial Date)**：针对 Excel 内部存储的 `46xxx` 格式日期，采用自定义公式 `new Date((serial - 25569) * 86400 * 1000)` 并强制按 **UTC+8 全局本地化偏移** 处理，彻底解决 1 天日期偏差的陈旧 Bug。
3.  **多级数据降维 (Data Flattening)**：单次 Excel 上传会拆解并同步更新 `operation_console_records` (明细) 与 `daily_summary_{date}` (汇总) 两个存储桶，确保大屏顶层指标与线路矩阵在逻辑上高度一致。

## 5. “昨日”数据时空偏移算法

为保证大屏呈现真实有效的“复盘”数据，系统在数据获取层做了全链路偏移：

*   **Date Seed 偏移**：大屏初次挂载及实时监听刷新时，以 `getYesterdayStr()` 作为种子日期，而非 `today`。
*   **计算域对齐**：所有 ECharts 趋势图的 X 轴终点、主指标卡数值、同比/环比分母，均以“昨日”作为 T-0 基准。
*   **对比指示器 (DiffIndicator)**：重制了具备动态单位 (`元`/`人`/`趟`) 的指示器组件，并将其从绝对定位移除，改为内联布局，完全消除了与 Sparklines 的视觉冲突。
