import type { EnergyMetrics } from './energy';

export interface HeatmapPlaceholderCell {
    kind: 'placeholder';
    key: string;
}

export interface HeatmapDayCell {
    kind: 'day';
    key: string;
    dateStr: string;
    day: number;
    weekdayIndex: number;
    hasData: boolean;
    revenue: number | null;
    passengers: number | null;
    loadRate: number | null;
    energyMetrics: EnergyMetrics;
}

export type HeatmapCell = HeatmapPlaceholderCell | HeatmapDayCell;
