import type { BaselineMode } from './energy';

export type MonthConsumptionUnit = '度' | '升';

export interface RouteMonthSummary {
    monthKey: string;
    filledDays: number;
    totalDays: number;
    totalRevenue: number;
    totalPassengers: number;
    totalConsumption: number | null;
    consumptionUnit: MonthConsumptionUnit;
    totalCost: number | null;
    averageLoadRate: number | null;
    actualCostPerPassenger: number | null;
    optimalCostPerPassenger: number | null;
    baselineMode: BaselineMode;
    baselineMonth: string | null;
}
