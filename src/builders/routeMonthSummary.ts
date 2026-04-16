import { loadRecords } from '../storage/consoleStorage';
import { getRouteEnergyMetrics } from '../utils/routeEnergy';
import type { FuelType, RouteKey, SubmittedRecord } from '../types/domain';
import type { RouteMonthSummary, MonthConsumptionUnit } from '../types/monthSummary';

type MonthParts = {
    year: number;
    monthIndex: number;
    monthKey: string;
    daysInMonth: number;
};

function parseMonth(displayMonth: string): MonthParts {
    const [yearStr, monthStr] = displayMonth.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);

    if (Number.isInteger(year) && Number.isInteger(month) && month >= 1 && month <= 12) {
        const monthIndex = month - 1;
        return {
            year,
            monthIndex,
            monthKey: `${year}-${String(month).padStart(2, '0')}`,
            daysInMonth: new Date(year, monthIndex + 1, 0).getDate(),
        };
    }

    const now = new Date();
    const fallbackYear = now.getFullYear();
    const fallbackMonthIndex = now.getMonth();

    return {
        year: fallbackYear,
        monthIndex: fallbackMonthIndex,
        monthKey: `${fallbackYear}-${String(fallbackMonthIndex + 1).padStart(2, '0')}`,
        daysInMonth: new Date(fallbackYear, fallbackMonthIndex + 1, 0).getDate(),
    };
}

function safeDivide(numerator: number, denominator: number): number | null {
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
        return null;
    }

    const value = numerator / denominator;
    return Number.isFinite(value) ? value : null;
}

function getConsumptionUnit(fuelType: FuelType): MonthConsumptionUnit {
    return fuelType === 'electric' ? '度' : '升';
}

function getSubmittedRecordMap(routeKey: RouteKey, monthKey: string): Map<string, SubmittedRecord> {
    const records = loadRecords();
    const map = new Map<string, SubmittedRecord>();

    for (const record of records) {
        if (record.routeKey !== routeKey || !record.date.startsWith(`${monthKey}-`)) {
            continue;
        }

        if (!map.has(record.date)) {
            map.set(record.date, record);
        }
    }

    return map;
}

function isFiniteNumber(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value);
}

function getMonthBaseline(routeKey: RouteKey, fuelType: FuelType, monthKey: string) {
    const sampleMetrics = getRouteEnergyMetrics(routeKey, fuelType, `${monthKey}-01`, null);
    return {
        baselineMode: sampleMetrics.baselineMode,
        baselineMonth: sampleMetrics.baselineMonth,
        consumptionUnit: getConsumptionUnit(fuelType),
    };
}

export function buildRouteMonthSummary(
    routeKey: RouteKey,
    fuelType: FuelType,
    displayMonth: string,
): RouteMonthSummary {
    const { monthKey, daysInMonth } = parseMonth(displayMonth);
    const submittedRecordMap = getSubmittedRecordMap(routeKey, monthKey);
    const { baselineMode, baselineMonth, consumptionUnit } = getMonthBaseline(routeKey, fuelType, monthKey);

    let filledDays = 0;
    let totalRevenue = 0;
    let totalPassengers = 0;
    let totalConsumption: number | null = baselineMode === 'missing' ? null : 0;
    let totalCost: number | null = baselineMode === 'missing' ? null : 0;
    let totalLoadRate = 0;
    let totalCapacity = 0;

    for (const record of submittedRecordMap.values()) {
        filledDays += 1;

        if (isFiniteNumber(record.revenue)) {
            totalRevenue += record.revenue;
        }

        if (isFiniteNumber(record.passengerCount)) {
            totalPassengers += record.passengerCount;
        }

        if (isFiniteNumber(record.totalCapacity)) {
            totalCapacity += Math.max(0, record.totalCapacity);
        }

        if (isFiniteNumber(record.loadRate)) {
            totalLoadRate += record.loadRate;
        }

        const metrics = getRouteEnergyMetrics(routeKey, fuelType, record.date, record);
        if (metrics.baselineMode === 'missing') {
            totalConsumption = null;
            totalCost = null;
            continue;
        }

        if (totalConsumption !== null && isFiniteNumber(metrics.estimatedDailyConsumption)) {
            totalConsumption += metrics.estimatedDailyConsumption;
        }

        if (totalCost !== null && isFiniteNumber(metrics.estimatedDailyCost)) {
            totalCost += metrics.estimatedDailyCost;
        }
    }

    const averageLoadRate = safeDivide(totalLoadRate, filledDays);
    const actualCostPerPassenger = totalCost === null ? null : safeDivide(totalCost, totalPassengers);
    const optimalCostPerPassenger = totalCost === null ? null : safeDivide(totalCost, totalCapacity);

    return {
        monthKey,
        filledDays,
        totalDays: daysInMonth,
        totalRevenue,
        totalPassengers,
        totalConsumption,
        consumptionUnit,
        totalCost,
        averageLoadRate,
        actualCostPerPassenger,
        optimalCostPerPassenger,
        baselineMode,
        baselineMonth,
    };
}
