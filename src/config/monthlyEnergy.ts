import type { MonthlyEnergyBaseline, MonthlyEnergyConfig } from '../types/energy';
import type { RouteKey } from '../types/domain';

/**
 * 过渡期硬编码方案：
 * 1. 这里维护“已封账历史月”的线路能耗/费用/单程趟次基准。
 * 2. Dashboard 卡片只通过 getMonthlyEnergyBaseline() 读取，展示层禁止直接依赖该文件结构。
 * 3. 后续应迁移至 Supabase 配置表，保持读取接口不变，仅替换数据来源。
 *
 * 当前已接入的第一批真实基准：
 * huashi: [
 *   { month: '2026-03', monthlyConsumption: 14079.93, monthlyCost: 12385.63, monthlyTripLegs: 1488 }
 * ]
 * xiangxiang: [
 *   { month: '2026-03', monthlyConsumption: 12820.29, monthlyCost: 12722.23, monthlyTripLegs: 1488 }
 * ]
 *
 * 说明：
 * - 2026-03 的 monthlyTripLegs 当前为基于现有线路配置推算的暂定值。
 * - 花石/湘乡：8台 × 3趟 × 2回 × 31天 = 1488 单程趟次。
 * - 其他线路若缺少真实月度基准，必须保持空数组，让 UI 显示 "--" 和“缺少当月/上月基准”。
 */
export const MONTHLY_ENERGY_BASELINES: MonthlyEnergyConfig = {
    huashi: [
        {
            month: '2026-03',
            monthlyConsumption: 14079.93,
            monthlyCost: 12385.63,
            monthlyTripLegs: 1488,
        },
    ],
    xiangxiang: [
        {
            month: '2026-03',
            monthlyConsumption: 12820.29,
            monthlyCost: 12722.23,
            monthlyTripLegs: 1488,
        },
    ],
    shigu: [],
    route201: [],
    huanghua: [],
};

export function getMonthlyEnergyBaseline(routeKey: RouteKey, month: string): MonthlyEnergyBaseline | null {
    const baselines = MONTHLY_ENERGY_BASELINES[routeKey] ?? [];
    return baselines.find((item) => item.month === month) ?? null;
}
