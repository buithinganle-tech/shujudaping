import type { RouteKey } from './domain';

export type ConsumptionUnit = '度/趟' | '升/趟';

export type BaselineMode = 'actual' | 'estimated' | 'missing';

export interface MonthlyEnergyBaseline {
    month: string;
    monthlyConsumption: number;
    monthlyCost: number;
    monthlyTripLegs: number;
}

export type MonthlyEnergyConfig = Record<RouteKey, MonthlyEnergyBaseline[]>;

export interface EnergyMetrics {
    requestedMonth: string;
    baselineMonth: string | null;
    baselineMode: BaselineMode;
    avgConsumptionPerTrip: number | null;
    avgConsumptionUnit: ConsumptionUnit;
    estimatedDailyConsumption: number | null;
    estimatedDailyCost: number | null;
    costPerPassenger: number | null;
    optimalCostPerPassenger: number | null;
    hasBaseline: boolean;
}
