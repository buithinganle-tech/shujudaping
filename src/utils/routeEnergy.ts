import { getMonthlyEnergyBaseline } from '../config/monthlyEnergy';
import type { RouteKey, FuelType, SubmittedRecord } from '../types/domain';
import type { BaselineMode, EnergyMetrics } from '../types/energy';

function createEmptyMetrics(
    unit: EnergyMetrics['avgConsumptionUnit'],
    requestedMonth: string,
    baselineMonth: string | null,
    baselineMode: BaselineMode,
): EnergyMetrics {
    return {
        requestedMonth,
        baselineMonth,
        baselineMode,
        avgConsumptionPerTrip: null,
        avgConsumptionUnit: unit,
        estimatedDailyConsumption: null,
        estimatedDailyCost: null,
        costPerPassenger: null,
        optimalCostPerPassenger: null,
        hasBaseline: baselineMode !== 'missing',
    };
}

function safeDivide(numerator: number, denominator: number): number | null {
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
        return null;
    }

    const value = numerator / denominator;
    return Number.isFinite(value) ? value : null;
}

function getConsumptionUnit(fuelType: FuelType): EnergyMetrics['avgConsumptionUnit'] {
    return fuelType === 'electric' ? '度/趟' : '升/趟';
}

function getActualTripLegs(record: SubmittedRecord): number {
    const regularTripLegs = Math.max(0, record.vehicleCount) * Math.max(0, record.trips) * 2;
    const overtimeTripLegs = record.overtimeList.reduce((sum, entry) => {
        const trips = Number.isFinite(entry.trips) ? Math.max(0, entry.trips) : 0;
        return sum + trips * 2;
    }, 0);

    return regularTripLegs + overtimeTripLegs;
}

function resolveMonthKey(displayDate: string): string {
    const [yearStr, monthStr] = displayDate.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);

    if (Number.isInteger(year) && Number.isInteger(month) && month >= 1 && month <= 12) {
        return `${year}-${String(month).padStart(2, '0')}`;
    }

    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getPreviousMonth(monthKey: string): string {
    const [yearStr, monthStr] = monthKey.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);

    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
        return monthKey;
    }

    const previousYear = month === 1 ? year - 1 : year;
    const previousMonth = month === 1 ? 12 : month - 1;
    return `${previousYear}-${String(previousMonth).padStart(2, '0')}`;
}

function resolveBaselineForMonth(routeKey: RouteKey, requestedMonth: string) {
    const requestedBaseline = getMonthlyEnergyBaseline(routeKey, requestedMonth);
    if (requestedBaseline) {
        return {
            baseline: requestedBaseline,
            baselineMonth: requestedMonth,
            baselineMode: 'actual' as const,
        };
    }

    const fallbackMonth = getPreviousMonth(requestedMonth);
    const fallbackBaseline = getMonthlyEnergyBaseline(routeKey, fallbackMonth);
    if (fallbackBaseline) {
        return {
            baseline: fallbackBaseline,
            baselineMonth: fallbackMonth,
            baselineMode: 'estimated' as const,
        };
    }

    return {
        baseline: null,
        baselineMonth: null,
        baselineMode: 'missing' as const,
    };
}

export function getRouteEnergyMetrics(
    routeKey: RouteKey,
    fuelType: FuelType,
    displayDate: string,
    submitted?: SubmittedRecord | null,
): EnergyMetrics {
    const requestedMonth = resolveMonthKey(displayDate);
    const unit = getConsumptionUnit(fuelType);
    const { baseline, baselineMonth, baselineMode } = resolveBaselineForMonth(routeKey, requestedMonth);

    if (!baseline) {
        return createEmptyMetrics(unit, requestedMonth, baselineMonth, baselineMode);
    }

    const baselineConsumptionPerTrip = safeDivide(baseline.monthlyConsumption, baseline.monthlyTripLegs);
    const baselineCostPerTrip = safeDivide(baseline.monthlyCost, baseline.monthlyTripLegs);

    if (baselineConsumptionPerTrip === null || baselineCostPerTrip === null) {
        return createEmptyMetrics(unit, requestedMonth, baselineMonth, 'missing');
    }

    if (!submitted) {
        return createEmptyMetrics(unit, requestedMonth, baselineMonth, baselineMode);
    }

    const actualTripLegs = getActualTripLegs(submitted);
    if (actualTripLegs <= 0) {
        return createEmptyMetrics(unit, requestedMonth, baselineMonth, baselineMode);
    }

    const estimatedDailyConsumption = baselineConsumptionPerTrip * actualTripLegs;
    const estimatedDailyCost = baselineCostPerTrip * actualTripLegs;

    if (!Number.isFinite(estimatedDailyConsumption) || !Number.isFinite(estimatedDailyCost)) {
        return createEmptyMetrics(unit, requestedMonth, baselineMonth, baselineMode);
    }

    const costPerPassenger = safeDivide(estimatedDailyCost, submitted.passengerCount);
    const optimalCostPerPassenger = safeDivide(estimatedDailyCost, submitted.totalCapacity);

    return {
        requestedMonth,
        baselineMonth,
        baselineMode,
        avgConsumptionPerTrip: baselineConsumptionPerTrip,
        avgConsumptionUnit: unit,
        estimatedDailyConsumption,
        estimatedDailyCost,
        costPerPassenger,
        optimalCostPerPassenger,
        hasBaseline: true,
    };
}
