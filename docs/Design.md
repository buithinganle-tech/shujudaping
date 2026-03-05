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
