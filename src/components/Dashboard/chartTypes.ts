import type { ChartTab } from '../../types/domain';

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

export type DashboardSeriesPayload = {
    labels: string[];
    revenueData: Record<string, number[]>;
    loadRateData: Record<string, number[]>;
    costData: Record<string, { current: number[]; lastYear: number[] }>;
};

export type HeaderModalKey = 'revenue' | 'passengers' | 'boxOfficeRevenue' | 'boxOfficePassengers' | 'dispatch';

export type HeaderModalData = {
    dates: string[];
    series1: number[];
    series2: number[];
};

export type DashboardChartTab = ChartTab;
