import { BUS_LINE_CONFIG } from '../config/dashboard';
import type { RouteData, RouteKey, SubmittedRecord as ConsoleRecord } from '../types/domain';
import { getRouteEnergyMetrics } from '../utils/routeEnergy';

function getConsoleRecordsByDate(dateStr: string): Partial<Record<RouteKey, ConsoleRecord>> {
    try {
        const raw = localStorage.getItem('operation_console_records');
        if (!raw) return {};

        const all: ConsoleRecord[] = JSON.parse(raw);
        const map: Partial<Record<RouteKey, ConsoleRecord>> = {};
        for (const record of all) {
            if (record.date === dateStr && !map[record.routeKey]) {
                map[record.routeKey] = record;
            }
        }
        return map;
    } catch (error) {
        console.error('Failed to parse console records:', error);
        return {};
    }
}

export function buildRoutesFromConfig(dateStr: string): RouteData[] {
    const consoleRecords = getConsoleRecordsByDate(dateStr);

    return (Object.entries(BUS_LINE_CONFIG) as [RouteKey, (typeof BUS_LINE_CONFIG)[RouteKey]][]).map(([key, cfg]) => {
        const submitted = consoleRecords[key];

        if (submitted) {
            const seats = submitted.seats;
            const vehicleCount = submitted.vehicleCount;
            const overtimeList = submitted.overtimeList || [];
            const totalCapacity = submitted.totalCapacity;
            const realtimePassengers = submitted.passengerCount;
            const loadRate = totalCapacity > 0 ? realtimePassengers / totalCapacity : 0;
            const usingSmallSeats = cfg.seatOptions && seats === cfg.seatOptions[0];
            const overtimeTotalVehicles = overtimeList.length;
            const overtimeTotalSeats = overtimeList.reduce((sum, entry) => sum + entry.seats * entry.trips * 2, 0);
            const energyMetrics = getRouteEnergyMetrics(key, cfg.fuelType, dateStr, submitted);

            return {
                id: key,
                name: cfg.name,
                nameEn: cfg.nameEn,
                seats,
                fuelType: cfg.fuelType,
                baseRevenue: cfg.baseRevenue,
                currentEnergy: submitted.energyCost,
                lastYearFuel: cfg.lastYearFuel,
                realtimePassengers,
                revenueTrend: submitted.revenue >= cfg.baseRevenue * 0.9 ? 1 : -1,
                revenue: submitted.revenue,
                variance: submitted.revenue > 0 ? -Math.round((1 - submitted.revenue / cfg.baseRevenue) * 100) : 0,
                isWarning: false,
                trips: cfg.trips,
                vehicleCount,
                totalCapacity,
                needExpansion: loadRate > 0.95 && !!usingSmallSeats,
                overtimeList,
                overtimeTotalVehicles,
                overtimeTotalSeats,
                hasSubmitted: true,
                energyMetrics,
            };
        }

        const energyMetrics = getRouteEnergyMetrics(key, cfg.fuelType, dateStr, null);

        return {
            id: key,
            name: cfg.name,
            nameEn: cfg.nameEn,
            seats: cfg.defaultSeats,
            fuelType: cfg.fuelType,
            baseRevenue: cfg.baseRevenue,
            currentEnergy: 0,
            lastYearFuel: cfg.lastYearFuel,
            realtimePassengers: 0,
            revenueTrend: 0,
            revenue: 0,
            variance: 0,
            isWarning: false,
            trips: cfg.trips,
            vehicleCount: 0,
            totalCapacity: 0,
            needExpansion: false,
            overtimeList: [],
            overtimeTotalVehicles: 0,
            overtimeTotalSeats: 0,
            hasSubmitted: false,
            energyMetrics,
        };
    });
}

export function generateTimeSeriesData(days: number) {
    const routes = Object.entries(BUS_LINE_CONFIG) as [RouteKey, (typeof BUS_LINE_CONFIG)[RouteKey]][];
    const labels: string[] = [];
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    for (let i = days - 1; i >= 0; i--) {
        const date = new Date(yesterday);
        date.setDate(date.getDate() - i);
        labels.push(`${date.getMonth() + 1}/${date.getDate()}`);
    }

    const revenueData: Record<string, number[]> = {};
    const loadRateData: Record<string, number[]> = {};
    const costData: Record<string, { current: number[]; lastYear: number[] }> = {};

    routes.forEach(([key, cfg]) => {
        const revenueSeries: number[] = [];
        const loadSeries: number[] = [];
        const currentCostSeries: number[] = [];
        const lastYearCostSeries: number[] = [];
        const isElectric = cfg.fuelType === 'electric';
        const volatility = key === 'huanghua' ? 0.35 : key === 'shigu' ? 0.25 : 0.12;

        for (let i = 0; i < days; i++) {
            const isWeekend = i % 7 === 5 || i % 7 === 6;
            const weekendBonus = isWeekend ? 1.2 : 1.0;
            const revenueBase = cfg.baseRevenue * weekendBonus;
            revenueSeries.push(Math.round(revenueBase * (1 + (Math.random() - 0.5) * 2 * volatility)));

            const loadBase = key === 'shigu' ? 0.5 : key === 'huanghua' ? 0.65 : 0.7;
            const loadValue = Math.min(1.2, loadBase * (1 + (Math.random() - 0.5) * 2 * volatility) * weekendBonus);
            loadSeries.push(Math.round(loadValue * 100));

            const energyBase = isElectric ? 350 : 900;
            currentCostSeries.push(Math.round(energyBase * (1 + (Math.random() - 0.5) * 2 * volatility * 0.6)));

            const lastYearBase = cfg.lastYearFuel ?? (isElectric ? 800 : 1000);
            lastYearCostSeries.push(Math.round(lastYearBase * (1 + (Math.random() - 0.5) * 2 * 0.15)));
        }

        revenueData[cfg.name] = revenueSeries;
        loadRateData[cfg.name] = loadSeries;
        costData[cfg.name] = { current: currentCostSeries, lastYear: lastYearCostSeries };
    });

    return { labels, revenueData, loadRateData, costData };
}


