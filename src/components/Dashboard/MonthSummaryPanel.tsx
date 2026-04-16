import { motion } from 'framer-motion';
import type { RouteMonthSummary } from '../../types/monthSummary';

type Props = {
    summary: RouteMonthSummary | null;
    monthLabel: string;
};

const MONEY_FORMATTER = new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    notation: 'compact',
    maximumFractionDigits: 1,
});

const NUMBER_FORMATTER = new Intl.NumberFormat('zh-CN', {
    maximumFractionDigits: 1,
});

function formatMoney(value: number | null): string {
    if (value === null || !Number.isFinite(value)) {
        return '--';
    }

    return MONEY_FORMATTER.format(value);
}

function formatNumber(value: number | null, fractionDigits = 1): string {
    if (value === null || !Number.isFinite(value)) {
        return '--';
    }

    if (fractionDigits === 0) {
        return Math.round(value).toLocaleString('zh-CN');
    }

    if (fractionDigits === 1) {
        return NUMBER_FORMATTER.format(value);
    }

    return new Intl.NumberFormat('zh-CN', {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
    }).format(value);
}

function formatPercent(value: number | null): string {
    if (value === null || !Number.isFinite(value)) {
        return '--';
    }

    return `${Math.round(value)}%`;
}

function formatConsumption(value: number | null, unit: string): string {
    if (value === null || !Number.isFinite(value)) {
        return '--';
    }

    return `${formatNumber(value, 1)} ${unit}`;
}

function getBaselineLabel(summary: RouteMonthSummary): string | null {
    if (summary.baselineMode === 'estimated') {
        return `按 ${summary.baselineMonth ?? '上月'} 基准估算`;
    }

    if (summary.baselineMode === 'missing') {
        return '缺少当月/上月基准';
    }

    return null;
}

function getBaselineToneClass(baselineMode: RouteMonthSummary['baselineMode']): string {
    if (baselineMode === 'estimated') {
        return 'text-xs text-amber-500/80';
    }

    if (baselineMode === 'missing') {
        return 'text-slate-500';
    }

    return '';
}

type MetricCardProps = {
    label: string;
    value: string;
    accent: string;
    subValue?: string;
};

function MetricCard({ label, value, accent, subValue }: MetricCardProps) {
    return (
        <div className={`relative overflow-hidden rounded-2xl border ${accent} bg-white/[0.03] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-xl`}>
            <div className="absolute inset-x-0 top-0 h-px bg-white/10" />
            <div className="flex h-full min-h-[86px] flex-col justify-between">
                <div className="space-y-1">
                    <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/40">{label}</div>
                    <div className="text-[18px] font-semibold leading-none text-white">{value}</div>
                </div>
                {subValue ? (
                    <div className="space-y-1">
                        <div className="text-[10px] font-medium leading-none text-white/55">{subValue}</div>
                    </div>
                ) : null}
            </div>
        </div>
    );
}

export default function MonthSummaryPanel({ summary, monthLabel }: Props) {
    if (!summary) {
        return (
            <div className="flex h-full min-h-0 w-full max-w-[280px] flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0a1225]/96 p-4 shadow-2xl shadow-black/50 backdrop-blur-xl">
                <div className="space-y-1">
                    <div className="text-lg font-semibold text-white">{monthLabel}</div>
                    <div className="text-sm text-white/45">暂无月度汇总</div>
                </div>
            </div>
        );
    }

    const baselineToneClass = getBaselineToneClass(summary.baselineMode);
    const baselineLabel = getBaselineLabel(summary);
    const baselineUnit = summary.consumptionUnit === '度' ? '月总电耗' : '月总油耗';
    const dualCostValue = summary.actualCostPerPassenger === null
        ? '-- /人'
        : `${formatMoney(summary.actualCostPerPassenger)} /人`;
    const dualCostSubValue = summary.optimalCostPerPassenger === null
        ? '最优 --'
        : `最优 ${formatMoney(summary.optimalCostPerPassenger)}`;

    return (
        <motion.aside
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="flex h-full min-h-0 w-full max-w-[280px] flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0a1225]/96 shadow-[0_24px_60px_rgba(0,0,0,0.38)] backdrop-blur-2xl"
        >
            <div className="border-b border-white/10 bg-white/5 px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <div className="text-sm font-medium uppercase tracking-[0.22em] text-cyan-200/70">Monthly Summary</div>
                        <div className="mt-1 text-lg font-semibold text-white">{monthLabel}</div>
                    </div>
                    <div className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] text-white/65">
                        {summary.filledDays}/{summary.totalDays} 天
                    </div>
                </div>

                <div className="mt-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-white/45">
                        <span>已填报累计</span>
                        <span>{formatPercent(summary.averageLoadRate)}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-300 to-emerald-300"
                            style={{
                                width: `${Math.max(0, Math.min(100, (summary.filledDays / summary.totalDays) * 100))}%`,
                            }}
                        />
                    </div>
                    {baselineLabel ? (
                        <div className={baselineToneClass}>{baselineLabel}</div>
                    ) : null}
                </div>
            </div>

            <div className="grid flex-1 grid-cols-2 gap-2 p-4">
                <MetricCard
                    label="月总营收"
                    value={formatMoney(summary.totalRevenue)}
                    accent="border-cyan-400/15"
                />
                <MetricCard
                    label="月总人数"
                    value={`${formatNumber(summary.totalPassengers, 0)} 人`}
                    accent="border-sky-400/15"
                />
                <MetricCard
                    label={baselineUnit}
                    value={formatConsumption(summary.totalConsumption, summary.consumptionUnit)}
                    accent="border-amber-400/15"
                />
                <MetricCard
                    label="月总成本"
                    value={formatMoney(summary.totalCost)}
                    accent="border-rose-400/15"
                />
                <MetricCard
                    label="月平均实载率"
                    value={formatPercent(summary.averageLoadRate)}
                    accent="border-emerald-400/15"
                    subValue="已填报日期平均"
                />
                <MetricCard
                    label="月双轨人均成本"
                    value={dualCostValue}
                    accent="border-violet-400/15"
                    subValue={dualCostSubValue}
                />
            </div>
        </motion.aside>
    );
}
