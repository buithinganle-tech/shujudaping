import { getMonthlyEnergyBaseline } from '../config/monthlyEnergy';
import type { RouteKey, FuelType, SubmittedRecord } from '../types/domain';
import type { EnergyMetrics } from '../types/energy';

function createEmptyMetrics(
    unit: EnergyMetrics['avgConsumptionUnit'],
    baselineMonth: string | null,
    hasBaseline = false,
): EnergyMetrics {
    return {
        avgConsumptionPerTrip: null,
        avgConsumptionUnit: unit,
        estimatedDailyConsumption: null,
        estimatedDailyCost: null,
        costPerPassenger: null,
        optimalCostPerPassenger: null,
        baselineMonth,
        hasBaseline,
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

export function resolveBaselineMonth(displayDate: string): string {
    const [yearStr, monthStr] = displayDate.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);

    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
        const now = new Date();
        now.setMonth(now.getMonth() - 1);
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }

    const baselineYear = month === 1 ? year - 1 : year;
    const baselineMonth = month === 1 ? 12 : month - 1;
    return `${baselineYear}-${String(baselineMonth).padStart(2, '0')}`;
}

export function getRouteEnergyMetrics(
    routeKey: RouteKey,
    fuelType: FuelType,
    displayDate: string,
    submitted?: SubmittedRecord | null,
): EnergyMetrics {
    const baselineMonth = resolveBaselineMonth(displayDate);
    const unit = getConsumptionUnit(fuelType);
    const baseline = getMonthlyEnergyBaseline(routeKey, baselineMonth);

    if (!baseline) {
        return createEmptyMetrics(unit, baselineMonth, false);
    }

    const baselineConsumptionPerTrip = safeDivide(baseline.monthlyConsumption, baseline.monthlyTripLegs);
    const baselineCostPerTrip = safeDivide(baseline.monthlyCost, baseline.monthlyTripLegs);

    if (baselineConsumptionPerTrip === null || baselineCostPerTrip === null) {
        return createEmptyMetrics(unit, baselineMonth, false);
    }

    if (!submitted) {
        return createEmptyMetrics(unit, baselineMonth, true);
    }

    const actualTripLegs = getActualTripLegs(submitted);
    if (actualTripLegs <= 0) {
        return createEmptyMetrics(unit, baselineMonth, true);
    }

    const estimatedDailyConsumption = baselineConsumptionPerTrip * actualTripLegs;
    const estimatedDailyCost = baselineCostPerTrip * actualTripLegs;

    if (!Number.isFinite(estimatedDailyConsumption) || !Number.isFinite(estimatedDailyCost)) {
        return createEmptyMetrics(unit, baselineMonth, true);
    }

    const costPerPassenger = safeDivide(estimatedDailyCost, submitted.passengerCount);
    const optimalCostPerPassenger = safeDivide(estimatedDailyCost, submitted.totalCapacity);

    return {
        avgConsumptionPerTrip: baselineConsumptionPerTrip,
        avgConsumptionUnit: unit,
        estimatedDailyConsumption,
        estimatedDailyCost,
        costPerPassenger,
        optimalCostPerPassenger,
        baselineMonth,
        hasBaseline: true,
    };
}
