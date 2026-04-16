import { useMemo } from 'react';
import ReactECharts from '../EChart';
import type { RouteData, RouteKey } from '../../types/domain';
import { buildRouteRollingOption } from './options';

type Props = {
    route: RouteData;
    isAdminMode: boolean;
    onNameChange: (id: RouteKey, newName: string) => void;
    onOpenDetail: (route: RouteData) => void;
};

export default function RouteCard({ route, isAdminMode, onNameChange, onOpenDetail }: Props) {
    const isExpansionWarning = route.needExpansion;
    const borderGlow = isExpansionWarning
        ? 'border-amber-500/40 shadow-[0_0_20px_rgba(251,191,36,0.15)] bg-amber-950/10 hover:shadow-[0_0_30px_rgba(251,191,36,0.3)] hover:border-amber-500/60'
        : 'border-white/10 bg-white/5 hover:border-blue-400/40 hover:shadow-[0_0_25px_rgba(59,130,246,0.25)]';

    const loadRate = route.totalCapacity > 0 ? Math.round((route.realtimePassengers / route.totalCapacity) * 100) : 0;
    const isOverload = loadRate > 100;
    const fuelLabel = route.fuelType === 'electric' ? '电' : '油';
    const rollingBarOption = useMemo(() => buildRouteRollingOption(route.id), [route.id]);
    const perTripLabel = route.fuelType === 'electric' ? '单趟平均电耗' : '单趟平均油耗';
    const energyValue = route.energyMetrics.avgConsumptionPerTrip === null
        ? '--'
        : `${route.energyMetrics.avgConsumptionPerTrip.toFixed(2)} ${route.energyMetrics.avgConsumptionUnit}`;
    const actualCostValue = route.energyMetrics.costPerPassenger === null
        ? '-- /人'
        : `¥${route.energyMetrics.costPerPassenger.toFixed(1)} /人`;
    const optimalCostValue = route.energyMetrics.optimalCostPerPassenger === null
        ? '最优 --'
        : `最优 ¥${route.energyMetrics.optimalCostPerPassenger.toFixed(1)}`;
    const baselineMode = route.energyMetrics.baselineMode;
    const baselineMonthLabel = route.energyMetrics.baselineMonth ?? '上月';

    return (
        <div
            className={`backdrop-blur-xl border rounded-xl p-3 flex flex-col transition-all duration-300 relative h-full min-h-[280px] hover:scale-[1.01] cursor-pointer group ${borderGlow}`}
            onClick={() => onOpenDetail(route)}
        >
            <div className="relative z-10 flex flex-col h-full">
                <div className="flex items-center justify-between mb-2">
                    {isAdminMode ? (
                        <input
                            type="text"
                            value={route.name}
                            onChange={(e) => onNameChange(route.id, e.target.value)}
                            className="text-sm font-medium bg-transparent border-b border-dashed border-gray-500 focus:outline-none focus:border-blue-400 text-gray-200"
                            onClick={(e) => e.stopPropagation()}
                        />
                    ) : (
                        <h3 className="text-sm font-medium text-gray-200 truncate transition-colors group-hover:text-white">
                            {route.name}
                        </h3>
                    )}
                    <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${route.fuelType === 'electric'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
                        }`}>
                        {route.seats}座 · {fuelLabel}车
                    </span>
                </div>

                <div className="mb-2">
                    <span className="text-gray-500 text-[9px]">7天营收</span>
                    <ReactECharts option={rollingBarOption} style={{ height: '50px', width: '100%' }} />
                </div>

                {route.hasSubmitted && (
                    <div className="my-2 rounded-xl border border-white/8 bg-black/15 px-3 py-2.5">
                        <div className="text-center mb-2">
                            <div className="text-[9px] text-gray-500">{perTripLabel}</div>
                            <div className="text-sm font-semibold text-cyan-300 font-mono">
                                {energyValue}
                            </div>
                        </div>
                        <div className="text-center">
                            <div className="text-[9px] text-gray-500 mb-0.5">双轨人均成本</div>
                            <div className="flex items-end justify-center gap-2 flex-wrap leading-none">
                                <span className="text-[18px] font-bold text-blue-200 font-mono drop-shadow-[0_0_8px_rgba(147,197,253,0.2)]">
                                    {actualCostValue}
                                </span>
                                <span className="text-[10px] font-medium text-emerald-300/70">
                                    ({optimalCostValue})
                                </span>
                            </div>
                        </div>
                        {baselineMode === 'estimated' && (
                            <div className="mt-2 text-center text-xs text-amber-500/80">
                                按 {baselineMonthLabel} 基准估算
                            </div>
                        )}
                        {baselineMode === 'missing' && (
                            <div className="mt-2 text-center text-slate-500">
                                缺少当月/上月基准
                            </div>
                        )}
                    </div>
                )}

                <div className="mt-auto border-t border-white/5 pt-2 flex-1 flex flex-col justify-end">
                    {route.hasSubmitted ? (
                        <>
                            <div className="text-center mb-1">
                                <div className="text-[9px] text-gray-500">昨日总营收</div>
                                <div className="text-lg font-bold text-blue-300 font-mono drop-shadow-[0_0_6px_rgba(59,130,246,0.3)]">
                                    ¥{route.revenue.toLocaleString()}
                                </div>
                            </div>

                            <div className="text-center mb-1">
                                <div className="text-[9px] text-gray-500">昨日总人数</div>
                                <div className="text-sm font-semibold text-gray-200 font-mono">
                                    {route.realtimePassengers} <span className="text-[9px] text-gray-500 font-normal">人</span>
                                </div>
                                <div className="text-[8px] text-gray-600">
                                    {route.vehicleCount}台/{route.totalCapacity}座
                                </div>
                            </div>

                            {route.overtimeTotalVehicles > 0 && (
                                <div className="text-[9px] text-blue-300 bg-blue-500/10 border border-blue-500/20 rounded px-1.5 py-0.5 mb-1 text-center">
                                    加班{route.overtimeTotalVehicles}台
                                </div>
                            )}
                            {isExpansionWarning && (
                                <div className="text-[9px] text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded px-1.5 py-0.5 mb-1 text-center animate-pulse">
                                    ⚠ 建议扩容
                                </div>
                            )}

                            <div className="text-center">
                                <div className={`text-[32px] leading-tight font-bold ${isOverload
                                    ? 'text-amber-400 animate-pulse drop-shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                                    : isExpansionWarning
                                        ? 'text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.3)]'
                                        : 'text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.3)]'
                                    }`}>
                                    {loadRate}%
                                </div>
                                <div className={`text-[9px] ${isOverload ? 'text-amber-400/80' : 'text-gray-500'}`}>
                                    实载率
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-3">
                            <div className="text-gray-600 text-[10px] mb-1">暂无填报数据</div>
                            <div className="text-2xl font-bold text-gray-700/50 mb-1">——</div>
                            <div className="text-[9px] text-gray-600">请前往填报台录入</div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
