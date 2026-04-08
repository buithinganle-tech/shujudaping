export type EChartsCallbackParam = {
    name: string;
    value: number;
    seriesName: string;
    color: string | { colorStops: Array<{ color: string }> };
    axisValue?: string;
};

export type EChartsTooltipParams = EChartsCallbackParam | EChartsCallbackParam[];

export type EChartsSeriesItem = {
    name: string;
    data: number[];
    type: 'line' | 'bar';
    smooth?: boolean;
    symbol?: string;
    symbolSize?: number;
    barWidth?: string;
    barMaxWidth?: number;
    itemStyle?: { color: string; borderRadius?: number[]; opacity?: number };
    lineStyle?: { width?: number };
    emphasis?: { itemStyle?: { shadowBlur?: number; shadowColor?: string }; focus?: string };
    areaStyle?: { color: unknown };
    markLine?: unknown;
};

export type SummaryMetrics = {
    quarterlyTarget: number;
    todayRevenue: number;
    todayPassengers: number;
    boxOfficeRevenue: number;
    boxOfficePassengers: number;
    todayDispatch: number;
};

export const EMPTY_SUMMARY_METRICS: SummaryMetrics = {
    quarterlyTarget: 20000000,
    todayRevenue: 0,
    todayPassengers: 0,
    boxOfficeRevenue: 0,
    boxOfficePassengers: 0,
    todayDispatch: 0,
};

export function calculateDiff(todaySum: number, yesterdaySum: number): { diff: number; percent: number; isUp: boolean } {
    const diff = todaySum - yesterdaySum;
    const percent = yesterdaySum > 0 ? (diff / yesterdaySum) * 100 : 0;
    return { diff, percent, isUp: diff >= 0 };
}

export function toTooltipArray(params: EChartsTooltipParams): EChartsCallbackParam[] {
    return Array.isArray(params) ? params : [params];
}

export function getTooltipColor(param: EChartsCallbackParam): string {
    return typeof param.color === 'string' ? param.color : param.color.colorStops[0]?.color ?? '#ffffff';
}

export function readSummaryMetrics(dateStr: string, _revision = 0): SummaryMetrics {
    void _revision;
    const storedSummary = localStorage.getItem(`daily_summary_${dateStr}`);
    if (!storedSummary) return EMPTY_SUMMARY_METRICS;

    try {
        const parsed = JSON.parse(storedSummary);
        return {
            quarterlyTarget: Number(parsed.quarterlyTarget) || EMPTY_SUMMARY_METRICS.quarterlyTarget,
            todayRevenue: Number(parsed.todayRevenue) || 0,
            todayPassengers: Number(parsed.todayPassengers) || 0,
            boxOfficeRevenue: Number(parsed.boxOfficeRevenue) || 0,
            boxOfficePassengers: Number(parsed.boxOfficePassengers) || 0,
            todayDispatch: Number(parsed.todayDispatch) || 0,
        };
    } catch (error) {
        console.error('Failed to parse daily summary:', error);
        return EMPTY_SUMMARY_METRICS;
    }
}

export function calculateYtdRevenue(dateStr: string, _revision = 0): number {
    void _revision;
    try {
        const currentYear = new Date(dateStr).getFullYear();
        let total = 0;
        for (let i = 0; i < localStorage.length; i += 1) {
            const key = localStorage.key(i);
            if (!key || !key.startsWith('daily_summary_')) continue;

            const summaryDate = key.replace('daily_summary_', '');
            const dateYear = parseInt(summaryDate.split('-')[0], 10);
            if (dateYear !== currentYear || summaryDate > dateStr) continue;

            const raw = localStorage.getItem(key);
            if (!raw) continue;

            const parsed = JSON.parse(raw);
            total += Number(parsed.todayRevenue) || 0;
        }
        return total;
    } catch (error) {
        console.error('YTD Calc error', error);
        return 0;
    }
}
