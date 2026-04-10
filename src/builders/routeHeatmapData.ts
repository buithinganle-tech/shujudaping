import { loadRecords } from '../storage/consoleStorage';
import { getRouteEnergyMetrics } from '../utils/routeEnergy';
import type { FuelType, RouteKey, SubmittedRecord } from '../types/domain';
import type { HeatmapCell, HeatmapDayCell, HeatmapPlaceholderCell } from '../types/heatmap';

type MonthParts = {
    year: number;
    monthIndex: number;
    monthKey: string;
    firstDay: Date;
    daysInMonth: number;
};

function parseMonth(displayMonth: string): MonthParts {
    const [yearStr, monthStr] = displayMonth.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);

    if (Number.isInteger(year) && Number.isInteger(month) && month >= 1 && month <= 12) {
        const monthIndex = month - 1;
        const firstDay = new Date(year, monthIndex, 1);
        return {
            year,
            monthIndex,
            monthKey: `${year}-${String(month).padStart(2, '0')}`,
            firstDay,
            daysInMonth: new Date(year, monthIndex + 1, 0).getDate(),
        };
    }

    const now = new Date();
    const fallbackYear = now.getFullYear();
    const fallbackMonthIndex = now.getMonth();
    const fallbackFirstDay = new Date(fallbackYear, fallbackMonthIndex, 1);

    return {
        year: fallbackYear,
        monthIndex: fallbackMonthIndex,
        monthKey: `${fallbackYear}-${String(fallbackMonthIndex + 1).padStart(2, '0')}`,
        firstDay: fallbackFirstDay,
        daysInMonth: new Date(fallbackYear, fallbackMonthIndex + 1, 0).getDate(),
    };
}

function formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getMondayFirstWeekdayIndex(date: Date): number {
    return (date.getDay() + 6) % 7;
}

function createPlaceholderCell(index: number): HeatmapPlaceholderCell {
    return {
        kind: 'placeholder',
        key: `placeholder-${index}`,
    };
}

function buildSubmittedRecordMap(routeKey: RouteKey, monthKey: string): Map<string, SubmittedRecord> {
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

function createDayCell(
    routeKey: RouteKey,
    fuelType: FuelType,
    date: Date,
    submitted: SubmittedRecord | undefined,
): HeatmapDayCell {
    const dateStr = formatDate(date);
    const energyMetrics = getRouteEnergyMetrics(routeKey, fuelType, dateStr, submitted ?? null);

    return {
        kind: 'day',
        key: dateStr,
        dateStr,
        day: date.getDate(),
        weekdayIndex: getMondayFirstWeekdayIndex(date),
        hasData: !!submitted,
        revenue: submitted && Number.isFinite(submitted.revenue) ? submitted.revenue : null,
        passengers: submitted && Number.isFinite(submitted.passengerCount) ? submitted.passengerCount : null,
        loadRate: submitted && Number.isFinite(submitted.loadRate) ? submitted.loadRate : null,
        energyMetrics,
    };
}

export function buildRouteHeatmapData(
    routeKey: RouteKey,
    fuelType: FuelType,
    displayMonth: string,
): HeatmapCell[] {
    const { year, monthIndex, monthKey, firstDay, daysInMonth } = parseMonth(displayMonth);
    const submittedRecordMap = buildSubmittedRecordMap(routeKey, monthKey);

    const leadingPlaceholders = getMondayFirstWeekdayIndex(firstDay);
    const trailingPlaceholders = (7 - ((leadingPlaceholders + daysInMonth) % 7)) % 7;
    const cells: HeatmapCell[] = [];

    for (let i = 0; i < leadingPlaceholders; i += 1) {
        cells.push(createPlaceholderCell(i));
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
        const date = new Date(year, monthIndex, day);
        const dateStr = formatDate(date);
        const submitted = submittedRecordMap.get(dateStr);
        cells.push(createDayCell(routeKey, fuelType, date, submitted));
    }

    const trailingOffset = cells.length;
    for (let i = 0; i < trailingPlaceholders; i += 1) {
        cells.push(createPlaceholderCell(trailingOffset + i));
    }

    return cells;
}
