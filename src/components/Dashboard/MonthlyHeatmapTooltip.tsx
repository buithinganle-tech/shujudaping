import { AnimatePresence, motion } from 'framer-motion';
import type { HeatmapDayCell } from '../../types/heatmap';

type TooltipPlacement = 'top' | 'bottom';
type TooltipAlignment = 'left' | 'center' | 'right';

type Props = {
    cell: HeatmapDayCell | null;
    placement: TooltipPlacement;
    alignment: TooltipAlignment;
};

function formatCurrency(value: number | null): string {
    if (value === null || !Number.isFinite(value)) {
        return '--';
    }

    return `¥${value.toLocaleString('zh-CN', { maximumFractionDigits: 0 })}`;
}

function formatPercent(value: number | null): string {
    if (value === null || !Number.isFinite(value)) {
        return '--';
    }

    return `${Math.round(value)}%`;
}

function formatDateLabel(dateStr: string): string {
    const [, month, day] = dateStr.split('-');
    return `${Number(month)}月${Number(day)}日`;
}

function getEnergyLabel(unit: string): string {
    return unit === '度/趟' ? '电耗' : '油耗';
}

function getRenderedRowIndex(dateStr: string): number {
    const date = new Date(`${dateStr}T00:00:00`);
    const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
    const mondayFirstOffset = (firstDay.getDay() + 6) % 7;
    return Math.floor((mondayFirstOffset + date.getDate() - 1) / 7);
}

export default function MonthlyHeatmapTooltip({ cell, placement, alignment }: Props) {
    const rowIndex = getRenderedRowIndex(cell?.dateStr ?? '1970-01-01');
    const tooltipPlacement: TooltipPlacement = rowIndex <= 1 ? 'bottom' : placement;
    const baselineMode = cell?.energyMetrics.baselineMode;
    const baselineMonthLabel = cell?.energyMetrics.baselineMonth ? `${cell.energyMetrics.baselineMonth}` : '上月';

    return (
        <AnimatePresence mode="wait">
            {cell && (
                <motion.div
                    key={cell.dateStr}
                    initial={{ opacity: 0, y: tooltipPlacement === 'top' ? 8 : -8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: tooltipPlacement === 'top' ? 6 : -6, scale: 0.96 }}
                    transition={{ duration: 0.18 }}
                    className={`pointer-events-none absolute z-[100] w-[18rem] max-w-[calc(100vw-1.5rem)] ${tooltipPlacement === 'top' ? 'bottom-[108%] mb-2' : 'top-[108%] mt-2'} ${
                        alignment === 'left'
                            ? 'left-0'
                            : alignment === 'right'
                                ? 'right-0'
                                : 'left-1/2 -translate-x-1/2'
                    }`}
                >
                    <div className="rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 shadow-2xl shadow-black/70 backdrop-blur-xl">
                        <div className="mb-2.5 flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <div className="text-xs font-semibold text-cyan-200">{formatDateLabel(cell.dateStr)}</div>
                                <div className="mt-0.5 text-[10px] text-gray-500">
                                    {cell.hasData ? '当日已填报' : '当日未填报'}
                                </div>
                            </div>
                            <div className="shrink-0 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2 py-0.5 text-[10px] text-cyan-200/80">
                                {formatPercent(cell.loadRate)}
                            </div>
                        </div>

                        <div className="space-y-1.5 text-[11px] text-gray-300">
                            <div className="rounded-xl bg-white/5 px-2.5 py-1.75">
                                <div className="flex items-center justify-between gap-3">
                                    <span className="shrink-0 text-gray-500">营收</span>
                                    <span className="ml-3 text-right font-semibold text-white">
                                        {formatCurrency(cell.revenue)}
                                    </span>
                                </div>
                            </div>
                            <div className="rounded-xl bg-white/5 px-2.5 py-1.75">
                                <div className="flex items-center justify-between gap-3">
                                    <span className="shrink-0 text-gray-500">人数</span>
                                    <span className="ml-3 text-right font-semibold text-white">
                                        {cell.passengers === null || !Number.isFinite(cell.passengers)
                                            ? '--'
                                            : `${cell.passengers.toLocaleString('zh-CN')} 人`}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="mt-2 rounded-xl border border-cyan-400/10 bg-cyan-400/5 px-2.5 py-2 text-[11px] text-gray-300">
                            <div className="flex items-center justify-between gap-3">
                                <span className="shrink-0 text-gray-500">单趟平均{getEnergyLabel(cell.energyMetrics.avgConsumptionUnit)}</span>
                                <span className="ml-3 text-right font-semibold text-cyan-200">
                                    {cell.energyMetrics.avgConsumptionPerTrip === null
                                        ? '--'
                                        : `${cell.energyMetrics.avgConsumptionPerTrip.toFixed(2)} ${cell.energyMetrics.avgConsumptionUnit}`}
                                </span>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-3">
                                <span className="shrink-0 text-gray-500">实际人均分摊成本</span>
                                <span className="ml-3 flex items-baseline justify-end gap-1.5 text-right">
                                    <span className="whitespace-nowrap text-sm font-bold text-sky-200">
                                        {cell.energyMetrics.costPerPassenger === null
                                            ? '-- /人'
                                            : `¥${cell.energyMetrics.costPerPassenger.toFixed(1)} /人`}
                                    </span>
                                    <span className="whitespace-nowrap text-[10px] text-emerald-300/70">
                                        (最优 {cell.energyMetrics.optimalCostPerPassenger === null
                                            ? '--'
                                            : `¥${cell.energyMetrics.optimalCostPerPassenger.toFixed(1)}`})
                                    </span>
                                </span>
                            </div>
                        </div>

                        {!cell.hasData && (
                            <div className="mt-1.5 text-[10px] text-amber-400/80">
                                当日未填报，业务值以 `--` 显示
                            </div>
                        )}
                        {cell.hasData && baselineMode === 'estimated' && (
                            <div className="mt-1.5 text-xs text-amber-500/80">
                                按 {baselineMonthLabel} 基准估算
                            </div>
                        )}
                        {cell.hasData && baselineMode === 'missing' && (
                            <div className="mt-1.5 text-slate-500">
                                缺少当月/上月基准
                            </div>
                        )}
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
