import { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import { Home, Compass, Calendar, MessageSquare, PieChart, Settings, Lock, Unlock, Plus } from 'lucide-react';
import ReactECharts from 'echarts-for-react';
import { AnimatePresence, motion } from 'framer-motion';
import AddWidgetModal from '../components/AddWidgetModal';

// ============================================================
// 1. 硬核业务配置文件 (Persistent Config) — 刷新不复原
// ============================================================
export const BUS_LINE_CONFIG = {
    huashi: { name: '花石', nameEn: 'Huashi', defaultSeats: 8, seatOptions: [8, 18] as readonly number[], trips: 3, defaultVehicles: 8, overtimeVehicles: null, fuelType: 'electric' as const, baseRevenue: 12000, lastYearFuel: 800, dailyEnergyCost: 120 },
    xiangxiang: { name: '湘乡', nameEn: 'Xiangxiang', defaultSeats: 17, seatOptions: null, trips: 3, defaultVehicles: 8, overtimeVehicles: null, fuelType: 'electric' as const, baseRevenue: 11000, lastYearFuel: 750, dailyEnergyCost: 150 },
    shigu: { name: '石鼓', nameEn: 'Shigu', defaultSeats: 16, seatOptions: [13, 16] as readonly number[], trips: 2, defaultVehicles: 6, overtimeVehicles: { count: 2, seats: 12, trips: 2 } as const, fuelType: 'diesel' as const, baseRevenue: 9000, lastYearFuel: null, dailyEnergyCost: 280 },
    route201: { name: '201路', nameEn: 'Route 201', defaultSeats: 12, seatOptions: null, trips: 2, defaultVehicles: 5, overtimeVehicles: null, fuelType: 'electric' as const, baseRevenue: 8000, lastYearFuel: 600, dailyEnergyCost: 100 },
    huanghua: { name: '黄花机场', nameEn: 'Huanghua Airport', defaultSeats: 6, seatOptions: null, trips: 2, defaultVehicles: 5, overtimeVehicles: null, fuelType: 'diesel' as const, baseRevenue: 6000, lastYearFuel: null, dailyEnergyCost: 350 },
} as const;

export type RouteKey = keyof typeof BUS_LINE_CONFIG;

// ============================================================
// 类型定义
// ============================================================
interface OvertimeEntry {
    seats: number;
    trips: number;
}

interface RouteData {
    id: RouteKey;
    name: string;
    nameEn: string;
    seats: number;
    fuelType: 'electric' | 'diesel';
    baseRevenue: number;
    currentEnergy: number;
    lastYearFuel: number | null;
    realtimePassengers: number;
    revenueTrend: number;
    revenue: number;
    variance: number;
    isWarning: boolean;
    trips: number;
    vehicleCount: number;
    totalCapacity: number;
    needExpansion: boolean;
    overtimeList: OvertimeEntry[];
    overtimeTotalVehicles: number;
    overtimeTotalSeats: number;
    hasSubmitted: boolean;
}

// ============================================================
// 读取填报端提交的记录（按日期筛选）
// ============================================================
interface ConsoleRecord {
    routeKey: RouteKey;
    date: string;              // YYYY-MM-DD
    passengerCount: number;
    vehicleCount: number;
    seats: number;
    trips: number;
    totalCapacity: number;
    revenue: number;
    energyCost: number;
    loadRate: number;
    overtimeList: OvertimeEntry[];
    timestamp: string;
}

function getConsoleRecordsByDate(dateStr: string): Partial<Record<RouteKey, ConsoleRecord>> {
    try {
        const raw = localStorage.getItem('operation_console_records');
        if (!raw) return {};
        const all: ConsoleRecord[] = JSON.parse(raw);
        const map: Partial<Record<RouteKey, ConsoleRecord>> = {};
        for (const r of all) {
            if (r.date === dateStr && !map[r.routeKey]) map[r.routeKey] = r;
        }
        return map;
    } catch { return {}; }
}

export function toDateStr(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getYesterdayStr(): string {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toDateStr(d);
}

function calculateDiff(todaySum: number, yesterdaySum: number): { diff: number; percent: number; isUp: boolean } {
    const diff = todaySum - yesterdaySum;
    const percent = yesterdaySum > 0 ? (diff / yesterdaySum) * 100 : 0;
    return { diff, percent, isUp: diff >= 0 };
}

const AnimatedNumber = ({ value, prefix = '', suffix = '', duration = 1500 }: { value: number; prefix?: string; suffix?: string; duration?: number }) => {
    const [displayValue, setDisplayValue] = useState(0);
    const ref = useRef<number>(0);

    useEffect(() => {
        const startTime = Date.now();
        const startValue = ref.current;
        const endValue = value;

        const animate = () => {
            const now = Date.now();
            const progress = Math.min((now - startTime) / duration, 1);
            const easeOut = 1 - Math.pow(1 - progress, 3);
            const current = Math.round(startValue + (endValue - startValue) * easeOut);
            ref.current = current;
            setDisplayValue(current);

            if (progress < 1) {
                requestAnimationFrame(animate);
            }
        };

        requestAnimationFrame(animate);
    }, [value, duration]);

    return <span>{prefix}{displayValue.toLocaleString()}{suffix}</span>;
};

const DiffIndicator = ({ diff, percent, isUp, unit = '元' }: { diff: number; percent: number; isUp: boolean, unit?: string }) => {
    const colorClass = isUp ? 'text-emerald-400' : 'text-rose-400';
    const arrow = isUp ? '↑' : '↓';
    const absPercent = Math.abs(percent).toFixed(1);
    const absDiff = Math.abs(diff).toLocaleString();

    return (
        <div className={`text-[10px] ${colorClass} font-medium flex items-center gap-1 ml-2 saturate-150`}>
            <span>较前一日</span>
            <span className="font-bold">{arrow}</span>
            <span>{absPercent}%</span>
            <span className="text-gray-500 font-normal">({absDiff}{unit})</span>
        </div>
    );
};

// ============================================================
// 从配置 + LocalStorage 填报数据生成展示数据
// 1趟 = 来回，所有运力 ×2
// ============================================================
export function buildRoutesFromConfig(dateStr: string): RouteData[] {
    const consoleRecords = getConsoleRecordsByDate(dateStr);

    return (Object.entries(BUS_LINE_CONFIG) as [RouteKey, typeof BUS_LINE_CONFIG[RouteKey]][]).map(([key, cfg]) => {
        const submitted = consoleRecords[key];

        if (submitted) {
            const seats = submitted.seats;
            const vehicleCount = submitted.vehicleCount;
            const overtimeList = submitted.overtimeList || [];
            const totalCapacity = submitted.totalCapacity;
            const realtimePassengers = submitted.passengerCount;
            const loadRate = totalCapacity > 0 ? realtimePassengers / totalCapacity : 0;
            const usingSmallSeats = cfg.seatOptions && seats === cfg.seatOptions[0];
            const otTotalVehicles = overtimeList.length;
            const otTotalSeats = overtimeList.reduce((sum, e) => sum + e.seats * e.trips * 2, 0);
            return {
                id: key,
                name: cfg.name,
                nameEn: cfg.nameEn,
                seats,
                fuelType: cfg.fuelType,
                baseRevenue: cfg.baseRevenue,
                currentEnergy: submitted.energyCost,
                lastYearFuel: cfg.lastYearFuel as number | null,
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
                overtimeTotalVehicles: otTotalVehicles,
                overtimeTotalSeats: otTotalSeats,
                hasSubmitted: true,
            };
        }

        return {
            id: key,
            name: cfg.name,
            nameEn: cfg.nameEn,
            seats: cfg.defaultSeats,
            fuelType: cfg.fuelType,
            baseRevenue: cfg.baseRevenue,
            currentEnergy: 0,
            lastYearFuel: cfg.lastYearFuel as number | null,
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
        };
    });
}

const initialRoutesData: RouteData[] = buildRoutesFromConfig(getYesterdayStr());

// ============================================================
// 拟真模拟数据生成器（7D / 30D）
// ============================================================
function generateTimeSeriesData(days: number) {
    const routes = Object.entries(BUS_LINE_CONFIG) as [RouteKey, typeof BUS_LINE_CONFIG[RouteKey]][];
    const labels: string[] = [];
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    for (let i = days - 1; i >= 0; i--) {
        const d = new Date(yesterday);
        d.setDate(d.getDate() - i);
        labels.push(`${d.getMonth() + 1}/${d.getDate()}`);
    }

    const revenueData: Record<string, number[]> = {};
    const loadRateData: Record<string, number[]> = {};
    const costData: Record<string, { current: number[]; lastYear: number[] }> = {};

    routes.forEach(([key, cfg]) => {
        const rev: number[] = [];
        const load: number[] = [];
        const costCurrent: number[] = [];
        const costLastYear: number[] = [];
        const isElectric = cfg.fuelType === 'electric';
        // 机场线波动大，石鼓线中等，自营线相对稳定
        const volatility = key === 'huanghua' ? 0.35 : (key === 'shigu' ? 0.25 : 0.12);

        for (let i = 0; i < days; i++) {
            // 营收：基准 ± 波动，周末(i%7==5||6)高20%
            const isWeekend = (i % 7 === 5 || i % 7 === 6);
            const weekendBonus = isWeekend ? 1.2 : 1.0;
            const revBase = cfg.baseRevenue * weekendBonus;
            rev.push(Math.round(revBase * (1 + (Math.random() - 0.5) * 2 * volatility)));

            // 实载率
            const baseLoad = key === 'shigu' ? 0.5 : (key === 'huanghua' ? 0.65 : 0.7);
            const loadVal = Math.min(1.2, baseLoad * (1 + (Math.random() - 0.5) * 2 * volatility) * weekendBonus);
            load.push(Math.round(loadVal * 100));

            // 当前能耗
            const energyBase = isElectric ? 350 : 900;
            costCurrent.push(Math.round(energyBase * (1 + (Math.random() - 0.5) * 2 * volatility * 0.6)));

            // 去年同期油耗 (所有线路去年都是油车)
            const lastYearBase = (cfg.lastYearFuel as number | null) ?? (isElectric ? 800 : 1000);
            costLastYear.push(Math.round(lastYearBase * (1 + (Math.random() - 0.5) * 2 * 0.15)));
        }
        revenueData[cfg.name] = rev;
        loadRateData[cfg.name] = load;
        costData[cfg.name] = { current: costCurrent, lastYear: costLastYear };
    });

    return { labels, revenueData, loadRateData, costData };
}

const timelineData = [
    { time: '10:00', title: '营销启动会', desc: '内容规划' },
    { time: '14:00', title: '营销启动会', desc: '方案提升' },
    { time: '14:00', title: '包车合同签订', desc: '' },
    { time: '09:30', title: '车队安全简报', desc: '' },
    { time: '07:30', title: '车队安全简报', desc: '' },
    { time: '16:00', title: '车队安全简报', desc: '' },
    { time: '09:30', title: '绩效考核会议', desc: '' },
];

const ROUTE_COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444'];

function hexToRgba(hex: string, alpha: number): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${alpha})`;
}

// ============================================================
// 1. 顶部数据卡片 (4卡片布局)
// ============================================================
const HeaderCards = () => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const dayBeforeYesterday = new Date(today);
    dayBeforeYesterday.setDate(dayBeforeYesterday.getDate() - 2);

    const yesterdayStr = toDateStr(yesterday);
    const dayBeforeYesterdayStr = toDateStr(dayBeforeYesterday);

    const [globalMetrics, setGlobalMetrics] = useState({
        quarterlyTarget: 20000000,
        todayRevenue: 0,
        todayPassengers: 0,
        boxOfficeRevenue: 0,
        boxOfficePassengers: 0,
        todayDispatch: 0
    });

    const [dayBeforeGlobal, setDayBeforeGlobal] = useState({
        todayRevenue: 0,
        todayPassengers: 0,
        boxOfficeRevenue: 0,
        boxOfficePassengers: 0,
        todayDispatch: 0
    });

    const [activeModal, setActiveModal] = useState<'revenue' | 'passengers' | 'boxOfficeRevenue' | 'boxOfficePassengers' | 'dispatch' | null>(null);

    const fullMonthData = useMemo(() => {
        if (!activeModal) return null;

        const d = new Date();
        const year = d.getFullYear();
        const month = d.getMonth();
        const currentDate = d.getDate();

        const dates: string[] = [];
        const series1: number[] = [];
        const series2: number[] = [];

        for (let day = 1; day <= currentDate; day++) {
            const dateObj = new Date(year, month, day);
            const ds = toDateStr(dateObj);
            dates.push(`${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`);

            const raw = localStorage.getItem(`daily_summary_${ds}`);
            let parsed = null;
            if (raw) {
                try { parsed = JSON.parse(raw); } catch { }
            }

            if (activeModal === 'revenue') {
                series1.push(parsed ? (Number(parsed.todayRevenue) || 0) : 0);
            } else if (activeModal === 'passengers') {
                series1.push(parsed ? (Number(parsed.todayPassengers) || 0) : 0);
            } else if (activeModal === 'boxOfficeRevenue') {
                series1.push(parsed ? (Number(parsed.todayRevenue) || 0) : 0);
                series2.push(parsed ? (Number(parsed.boxOfficeRevenue) || 0) : 0);
            } else if (activeModal === 'boxOfficePassengers') {
                series1.push(parsed ? (Number(parsed.todayPassengers) || 0) : 0);
                series2.push(parsed ? (Number(parsed.boxOfficePassengers) || 0) : 0);
            } else if (activeModal === 'dispatch') {
                series1.push(parsed ? (Number(parsed.todayDispatch) || 0) : 0);
            }
        }

        return { dates, series1, series2 };
    }, [activeModal]);

    const getModalChartOption = () => {
        if (!activeModal || !fullMonthData) return {};

        let colorMain = '#fbbf24';
        let colorSub = '#fbbf24';
        let nameMain = '';
        let nameSub = '';
        let type = 'line';
        let unit = '';

        if (activeModal === 'revenue') { colorMain = '#fbbf24'; nameMain = '总营收'; type = 'line'; unit = '元'; }
        else if (activeModal === 'passengers') { colorMain = '#34d399'; nameMain = '总人数'; type = 'bar'; unit = '人'; }
        else if (activeModal === 'dispatch') { colorMain = '#fb923c'; nameMain = '总发班数'; type = 'bar'; unit = '趟'; }
        else if (activeModal === 'boxOfficeRevenue') { colorMain = '#fbbf24'; colorSub = '#a78bfa'; nameMain = '总营收'; nameSub = '票房营收'; type = 'line'; unit = '元'; }
        else if (activeModal === 'boxOfficePassengers') { colorMain = '#34d399'; colorSub = '#22d3ee'; nameMain = '总人数'; nameSub = '票房人数'; type = 'bar'; unit = '人'; }

        const series: any[] = [];
        const markLine = {
            data: [{ type: 'average', name: '平均值' }],
            lineStyle: { color: 'rgba(255,255,255,0.3)', type: 'dashed' },
            label: { formatter: 'Avg: {c}', color: '#fff', position: 'insideEndTop' }
        };

        if (type === 'line') {
            series.push({
                name: nameMain,
                data: fullMonthData.series1,
                type: 'line',
                smooth: true,
                symbol: 'circle',
                symbolSize: 6,
                itemStyle: { color: colorMain },
                areaStyle: {
                    color: {
                        type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                        colorStops: [{ offset: 0, color: hexToRgba(colorMain, 0.4) }, { offset: 1, color: 'rgba(0,0,0,0)' }]
                    }
                },
                markLine
            });
            if (activeModal === 'boxOfficeRevenue') {
                series.push({
                    name: nameSub,
                    data: fullMonthData.series2,
                    type: 'line',
                    smooth: true,
                    symbol: 'circle',
                    symbolSize: 6,
                    itemStyle: { color: colorSub },
                    areaStyle: {
                        color: {
                            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                            colorStops: [{ offset: 0, color: hexToRgba(colorSub, 0.4) }, { offset: 1, color: 'rgba(0,0,0,0)' }]
                        }
                    }
                });
            }
        } else {
            series.push({
                name: nameMain,
                data: fullMonthData.series1,
                type: 'bar',
                barWidth: '40%',
                itemStyle: { color: colorMain, borderRadius: [4, 4, 0, 0] },
                markLine
            });
            if (activeModal === 'boxOfficePassengers') {
                series.push({
                    name: nameSub,
                    data: fullMonthData.series2,
                    type: 'bar',
                    barWidth: '40%',
                    itemStyle: { color: colorSub, borderRadius: [4, 4, 0, 0] }
                });
            }
        }

        return {
            backgroundColor: 'transparent',
            tooltip: {
                trigger: 'axis',
                backgroundColor: 'rgba(15, 23, 42, 0.95)',
                borderColor: 'rgba(255,255,255,0.1)',
                textStyle: { color: '#fff' },
                axisPointer: { type: 'shadow' },
                formatter: (params: any) => {
                    if (!params || !params.length) return '';
                    let result = `<div style="font-weight:bold;margin-bottom:6px;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:4px;">${params[0].name}</div>`;
                    params.forEach((p: any) => {
                        const color = p.color?.colorStops ? p.color.colorStops[0].color : p.color;
                        const marker = `<span style="display:inline-block;margin-right:6px;border-radius:50%;width:8px;height:8px;background-color:${color};"></span>`;
                        result += `<div style="display:flex;justify-content:space-between;align-items:center;min-width:120px;margin-top:4px;">
                                      <span>${marker}${p.seriesName}</span>
                                      <span style="font-weight:bold;margin-left:12px;">${Number(p.value).toLocaleString()} <span style="font-size:10px;color:#9ca3af">${unit}</span></span>
                                   </div>`;
                    });
                    return result;
                }
            },
            legend: {
                show: !!nameSub,
                top: 0,
                textStyle: { color: '#9ca3af' }
            },
            grid: { top: 40, bottom: 30, left: 50, right: 30 },
            xAxis: {
                type: 'category',
                data: fullMonthData.dates,
                axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
                axisLabel: { color: '#9ca3af', fontSize: 11, interval: 0, rotate: 45 }
            },
            yAxis: {
                type: 'value',
                splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
                axisLabel: { color: '#9ca3af', formatter: `{value}` }
            },
            series
        };
    };

    const [ytdRevenue, setYtdRevenue] = useState(0);

    const calcYtdRevenue = useCallback((dateStr: string) => {
        try {
            const currentYear = new Date(dateStr).getFullYear();
            let total = 0;
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith('daily_summary_')) {
                    const ds = key.replace('daily_summary_', '');
                    const dateYear = parseInt(ds.split('-')[0], 10);
                    // 只要是同一年，且日期小于等于当前选定日期（昨天）
                    if (dateYear === currentYear && ds <= dateStr) {
                        const raw = localStorage.getItem(key);
                        if (raw) {
                            const parsed = JSON.parse(raw);
                            total += Number(parsed.todayRevenue) || 0;
                        }
                    }
                }
            }
            setYtdRevenue(total);
        } catch (e) {
            console.error("YTD Calc error", e);
        }
    }, []);

    useEffect(() => {
        calcYtdRevenue(yesterdayStr);
    }, [yesterdayStr, calcYtdRevenue]);

    useEffect(() => {
        const handleSync = () => calcYtdRevenue(yesterdayStr);
        window.addEventListener('storage', handleSync);
        window.addEventListener('console-data-updated', handleSync);
        return () => {
            window.removeEventListener('storage', handleSync);
            window.removeEventListener('console-data-updated', handleSync);
        };
    }, [yesterdayStr, calcYtdRevenue]);

    useEffect(() => {
        const storedYesterday = localStorage.getItem(`daily_summary_${yesterdayStr}`);
        if (storedYesterday) {
            try {
                const parsed = JSON.parse(storedYesterday);
                setGlobalMetrics({
                    quarterlyTarget: Number(parsed.quarterlyTarget) || 20000000,
                    todayRevenue: Number(parsed.todayRevenue) || 0,
                    todayPassengers: Number(parsed.todayPassengers) || 0,
                    boxOfficeRevenue: Number(parsed.boxOfficeRevenue) || 0,
                    boxOfficePassengers: Number(parsed.boxOfficePassengers) || 0,
                    todayDispatch: Number(parsed.todayDispatch) || 0
                });
            } catch (e) { }
        } else {
            // Reset if missing
            setGlobalMetrics({ quarterlyTarget: 20000000, todayRevenue: 0, todayPassengers: 0, boxOfficeRevenue: 0, boxOfficePassengers: 0, todayDispatch: 0 });
        }

        const storedDayBefore = localStorage.getItem(`daily_summary_${dayBeforeYesterdayStr}`);
        if (storedDayBefore) {
            try {
                const parsed = JSON.parse(storedDayBefore);
                setDayBeforeGlobal({
                    todayRevenue: Number(parsed.todayRevenue) || 0,
                    todayPassengers: Number(parsed.todayPassengers) || 0,
                    boxOfficeRevenue: Number(parsed.boxOfficeRevenue) || 0,
                    boxOfficePassengers: Number(parsed.boxOfficePassengers) || 0,
                    todayDispatch: Number(parsed.todayDispatch) || 0
                });
            } catch (e) { }
        } else {
            // Reset if missing
            setDayBeforeGlobal({ todayRevenue: 0, todayPassengers: 0, boxOfficeRevenue: 0, boxOfficePassengers: 0, todayDispatch: 0 });
        }
    }, [yesterdayStr, dayBeforeYesterdayStr]);

    const revenueDiff = calculateDiff(globalMetrics.todayRevenue, dayBeforeGlobal.todayRevenue);
    const boxOfficeDiff = calculateDiff(globalMetrics.boxOfficeRevenue, dayBeforeGlobal.boxOfficeRevenue);
    const tripsDiff = calculateDiff(globalMetrics.todayDispatch, dayBeforeGlobal.todayDispatch);
    const paxDiff = calculateDiff(globalMetrics.todayPassengers, dayBeforeGlobal.todayPassengers);
    const boPaxDiff = calculateDiff(globalMetrics.boxOfficePassengers, dayBeforeGlobal.boxOfficePassengers);

    const currentProgress = ytdRevenue;
    const target = globalMetrics.quarterlyTarget;
    const progressPercent = target > 0 ? Math.round((currentProgress / target) * 100) : 0;
    const remaining = Math.max(target - currentProgress, 0);
    const remainingWan = (remaining / 10000).toFixed(1);

    const sparklineData = useMemo(() => {
        const today = new Date();
        const rev: number[] = [];
        const pax: number[] = [];
        const boRev: number[] = [];
        const boPax: number[] = [];
        const dispatch: number[] = [];
        const dates: string[] = [];

        for (let i = 7; i >= 1; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const ds = toDateStr(d);
            dates.push(`${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);

            if (i === 1) {
                rev.push(Number(globalMetrics.todayRevenue) || 0);
                pax.push(Number(globalMetrics.todayPassengers) || 0);
                boRev.push(Number(globalMetrics.boxOfficeRevenue) || 0);
                boPax.push(Number(globalMetrics.boxOfficePassengers) || 0);
                dispatch.push(Number(globalMetrics.todayDispatch) || 0);
                continue;
            }

            const raw = localStorage.getItem(`daily_summary_${ds}`);
            if (raw) {
                try {
                    const p = JSON.parse(raw);
                    rev.push(Number(p.todayRevenue) || 0);
                    pax.push(Number(p.todayPassengers) || 0);
                    boRev.push(Number(p.boxOfficeRevenue) || 0);
                    boPax.push(Number(p.boxOfficePassengers) || 0);
                    dispatch.push(Number(p.todayDispatch) || 0);
                } catch {
                    rev.push(0); pax.push(0); boRev.push(0); boPax.push(0); dispatch.push(0);
                }
            } else {
                rev.push(0); pax.push(0); boRev.push(0); boPax.push(0); dispatch.push(0);
            }
        }

        return { rev, pax, boRev, boPax, dispatch, dates };
    }, [globalMetrics]);

    const createAreaSparkline = (data: number[], dates: string[], colorBase: string, colorRgba: string, unit: string) => ({
        grid: { top: 2, bottom: 2, left: 0, right: 0 },
        xAxis: { type: 'category', show: false, data: dates },
        yAxis: { type: 'value', show: false },
        tooltip: {
            show: true,
            trigger: 'axis',
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            borderWidth: 0,
            textStyle: { color: '#fff', fontSize: 10 },
            padding: [4, 8],
            formatter: (params: any) => {
                if (!params.length) return '';
                const p = params[0];
                return `${p.name}<br/>
                        <span style="display:inline-block;margin-right:4px;border-radius:10px;width:8px;height:8px;background-color:${colorBase};"></span>
                        <span style="font-weight:bold">${p.value.toLocaleString()}</span> ${unit}`;
            },
            axisPointer: { type: 'line', lineStyle: { color: 'rgba(255,255,255,0.2)', width: 1 } }
        },
        animation: true,
        animationDuration: 1500,
        animationEasing: 'cubicOut',
        series: [{
            data,
            type: 'line',
            smooth: true,
            symbol: 'none',
            lineStyle: { width: 2, color: colorBase, shadowColor: colorRgba, shadowBlur: 8 },
            areaStyle: {
                color: {
                    type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                    colorStops: [{ offset: 0, color: colorRgba }, { offset: 1, color: 'rgba(0,0,0,0)' }]
                }
            }
        }]
    });

    const createBarSparkline = (data: number[], dates: string[], colorBase: string, unit: string) => ({
        grid: { top: 2, bottom: 2, left: 10, right: 10 },
        xAxis: { type: 'category', show: false, data: dates },
        yAxis: { type: 'value', show: false },
        tooltip: {
            show: true,
            trigger: 'axis',
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            borderWidth: 0,
            textStyle: { color: '#fff', fontSize: 10 },
            padding: [4, 8],
            formatter: (params: any) => {
                if (!params.length) return '';
                const p = params[0];
                return `${p.name}<br/>
                        <span style="display:inline-block;margin-right:4px;border-radius:10px;width:8px;height:8px;background-color:${colorBase};"></span>
                        <span style="font-weight:bold">${p.value.toLocaleString()}</span> ${unit}`;
            },
            axisPointer: { type: 'line', lineStyle: { color: 'rgba(255,255,255,0.2)', width: 1 } }
        },
        animation: true,
        animationDuration: 1500,
        animationEasing: 'cubicOut',
        series: [{
            data,
            type: 'bar',
            barWidth: '50%',
            itemStyle: { color: colorBase, borderRadius: [2, 2, 0, 0] }
        }]
    });

    const pieOption = useMemo(() => ({
        tooltip: { show: false },
        series: [{
            type: 'pie',
            radius: ['70%', '90%'],
            center: ['50%', '50%'],
            avoidLabelOverlap: false,
            z: 10,
            label: {
                show: true,
                position: 'center',
                formatter: () => `${progressPercent}%`,
                fontSize: 28,
                fontWeight: 'bold',
                color: '#38bdf8',
                textShadowColor: 'rgba(56, 189, 248, 0.5)',
                textShadowBlur: 10,
            },
            data: [
                { value: progressPercent, name: '已完成', itemStyle: { color: 'rgba(56, 189, 248, 0.01)' } },
                { value: 100 - progressPercent, name: '剩余', itemStyle: { color: 'rgba(30, 41, 59, 0.8)' } },
            ],
            animation: true,
            animationDuration: 1500,
        }],
    }), [progressPercent]);

    return (
        <>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 mb-3">
                <div className="group bg-white/5 backdrop-blur-2xl border border-white/10 rounded-xl p-3 flex flex-row items-center gap-3 shadow-lg shadow-black/20 relative overflow-hidden hover:border-cyan-400/40 hover:shadow-[0_0_30px_rgba(56,189,248,0.2)] hover:-translate-y-0.5 transition-all duration-300">
                    <div className="absolute inset-0 rounded-xl animate-pulse bg-gradient-to-r from-cyan-500/5 via-cyan-400/10 to-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    <div className="w-14 h-14 shrink-0 relative">
                        <ReactECharts option={pieOption} style={{ height: '56px', width: '56px' }} />
                        <div className="absolute inset-0 rounded-full bg-gradient-to-r from-cyan-500/20 via-cyan-400/30 to-cyan-500/20 animate-pulse opacity-50"></div>
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="text-gray-400 text-[10px] mb-0.5 font-medium tracking-wide">本年累计营收进度</div>
                        <div className="text-[9px] text-cyan-400 mb-1 font-medium">YTD累计: ¥{ytdRevenue.toLocaleString()}</div>
                        <div className="h-1 bg-gray-800/60 rounded-full w-full mb-0.5 relative overflow-hidden">
                            <div className="absolute inset-0 overflow-hidden">
                                <div className="h-full bg-gradient-to-r from-cyan-500 via-cyan-400 to-cyan-500 rounded-full shadow-[0_0_8px_rgba(6,182,212,0.5)]" style={{ width: `${progressPercent}%` }}></div>
                                <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full animate-[shimmer_2s_infinite]"></div>
                            </div>
                        </div>
                        <div className="text-[9px] text-gray-500">距目标还差：{remainingWan} 万</div>
                    </div>
                </div>

                <div className="group bg-white/5 backdrop-blur-2xl border border-white/10 rounded-xl p-3 shadow-lg shadow-black/20 flex flex-col justify-center relative overflow-hidden hover:border-yellow-400/40 hover:shadow-[0_0_30px_rgba(251,191,36,0.2)] hover:-translate-y-0.5 transition-all duration-300">
                    <div className="absolute -top-8 -right-8 w-24 h-24 bg-yellow-500/10 blur-[30px] rounded-full pointer-events-none transition-all group-hover:bg-yellow-500/25"></div>

                    <div className="relative z-10 w-full cursor-pointer hover:bg-white/5 p-1 -mx-1 rounded-lg transition-colors group-hover:bg-white/5" onClick={() => setActiveModal('revenue')}>
                        <div className="text-gray-400 text-[10px] mb-0.5 font-medium tracking-wide">昨日总营收</div>
                        <div className="flex items-baseline flex-wrap relative z-10 w-[65%] pr-2 pointer-events-none">
                            <div className="text-3xl font-bold bg-gradient-to-b from-yellow-100 via-amber-300 to-yellow-600 bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(251,191,36,0.5)] leading-tight">
                                ¥<AnimatedNumber value={globalMetrics.todayRevenue} />
                            </div>
                            <DiffIndicator diff={revenueDiff.diff} percent={revenueDiff.percent} isUp={revenueDiff.isUp} unit="元" />
                        </div>
                        <div className="absolute right-0 bottom-0 w-[45%] h-10 opacity-80 z-20 pointer-events-none">
                            <ReactECharts option={createAreaSparkline(sparklineData.rev, sparklineData.dates, '#fbbf24', 'rgba(251,191,36,0.4)', '元')} style={{ height: '100%', width: '100%' }} />
                        </div>
                    </div>

                    <div className="relative z-10 mt-1 w-full cursor-pointer hover:bg-white/5 p-1 -mx-1 rounded-lg transition-colors" onClick={() => setActiveModal('passengers')}>
                        <div className="text-gray-400 text-[10px] mt-1 mb-0">昨日总人数</div>
                        <div className="flex items-baseline flex-wrap relative z-10 w-[65%] pr-2 pointer-events-none">
                            <div className="text-lg font-bold text-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.4)] leading-tight">
                                <AnimatedNumber value={globalMetrics.todayPassengers} suffix=" 人" />
                            </div>
                            <DiffIndicator diff={paxDiff.diff} percent={paxDiff.percent} isUp={paxDiff.isUp} unit="人" />
                        </div>
                        <div className="absolute right-0 bottom-0 w-[45%] h-8 opacity-80 z-20 pointer-events-none">
                            <ReactECharts option={createBarSparkline(sparklineData.pax, sparklineData.dates, '#34d399', '人')} style={{ height: '100%', width: '100%' }} />
                        </div>
                    </div>
                </div>

                <div className="group bg-white/5 backdrop-blur-2xl border border-white/10 rounded-xl p-3 shadow-lg shadow-black/20 flex flex-col justify-center relative overflow-hidden hover:border-violet-400/40 hover:shadow-[0_0_30px_rgba(167,139,250,0.2)] hover:-translate-y-0.5 transition-all duration-300">
                    <div className="absolute -top-8 -right-8 w-24 h-24 bg-violet-500/10 blur-[30px] rounded-full pointer-events-none transition-all group-hover:bg-violet-500/25"></div>

                    <div className="relative z-10 w-full cursor-pointer hover:bg-white/5 p-1 -mx-1 rounded-lg transition-colors" onClick={() => setActiveModal('boxOfficeRevenue')}>
                        <div className="text-gray-400 text-[10px] mb-0.5 font-medium tracking-wide">昨日票房营收</div>
                        <div className="flex items-baseline flex-wrap relative z-10 w-[65%] pr-2 pointer-events-none">
                            <div className="text-3xl font-bold bg-gradient-to-b from-violet-100 via-purple-300 to-violet-500 bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(167,139,250,0.5)] leading-tight">
                                ¥<AnimatedNumber value={globalMetrics.boxOfficeRevenue} />
                            </div>
                            <DiffIndicator diff={boxOfficeDiff.diff} percent={boxOfficeDiff.percent} isUp={boxOfficeDiff.isUp} unit="元" />
                        </div>
                        <div className="absolute right-0 bottom-0 w-[45%] h-10 opacity-80 z-20 pointer-events-none">
                            <ReactECharts option={createAreaSparkline(sparklineData.boRev, sparklineData.dates, '#a78bfa', 'rgba(167,139,250,0.4)', '元')} style={{ height: '100%', width: '100%' }} />
                        </div>
                    </div>

                    <div className="relative z-10 mt-1 w-full cursor-pointer hover:bg-white/5 p-1 -mx-1 rounded-lg transition-colors" onClick={() => setActiveModal('boxOfficePassengers')}>
                        <div className="text-gray-400 text-[10px] mt-1 mb-0">昨日票房人数</div>
                        <div className="flex items-baseline flex-wrap relative z-10 w-[65%] pr-2 pointer-events-none">
                            <div className="text-lg font-bold text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.4)] leading-tight">
                                <AnimatedNumber value={globalMetrics.boxOfficePassengers} suffix=" 人" />
                            </div>
                            <DiffIndicator diff={boPaxDiff.diff} percent={boPaxDiff.percent} isUp={boPaxDiff.isUp} unit="人" />
                        </div>
                        <div className="absolute right-0 bottom-0 w-[45%] h-8 opacity-80 z-20 pointer-events-none">
                            <ReactECharts option={createBarSparkline(sparklineData.boPax, sparklineData.dates, '#22d3ee', '人')} style={{ height: '100%', width: '100%' }} />
                        </div>
                    </div>
                </div>

                <div className="group bg-white/5 backdrop-blur-2xl border border-white/10 rounded-xl p-3 shadow-lg shadow-black/20 flex flex-col justify-center relative overflow-hidden hover:border-orange-400/40 hover:shadow-[0_0_30px_rgba(251,146,60,0.2)] hover:-translate-y-0.5 transition-all duration-300">
                    <div className="absolute -top-8 -right-8 w-24 h-24 bg-orange-500/10 blur-[30px] rounded-full pointer-events-none transition-all group-hover:bg-orange-500/25"></div>

                    <div className="relative z-10 flex-1 flex flex-col justify-center w-full cursor-pointer hover:bg-white/5 p-1 -mx-1 rounded-lg transition-colors group-hover:bg-white/5" onClick={() => setActiveModal('dispatch')}>
                        <div className="text-gray-400 text-[10px] mb-0.5 font-medium tracking-wide">昨日总发班数</div>
                        <div className="flex items-baseline flex-wrap relative z-10 w-[65%] pr-2 pointer-events-none">
                            <div className="text-4xl font-bold text-orange-300 drop-shadow-[0_0_12px_rgba(251,146,60,0.5)] leading-tight">
                                <AnimatedNumber value={globalMetrics.todayDispatch} suffix=" 趟" />
                            </div>
                            <DiffIndicator diff={tripsDiff.diff} percent={tripsDiff.percent} isUp={tripsDiff.isUp} unit="趟" />
                        </div>
                        <div className="absolute right-0 bottom-0 w-[45%] h-14 opacity-80 z-20 pointer-events-none">
                            <ReactECharts option={createBarSparkline(sparklineData.dispatch, sparklineData.dates, '#fb923c', '趟')} style={{ height: '100%', width: '100%' }} />
                        </div>
                    </div>
                </div>
            </div>

            <AnimatePresence>
                {activeModal && fullMonthData && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 lg:p-12"
                        onClick={() => setActiveModal(null)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0, y: 20 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.95, opacity: 0, y: 20 }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="bg-[#0b1021]/90 border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.8)] rounded-2xl w-full max-w-5xl h-[70vh] flex flex-col overflow-hidden relative"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex justify-between items-center px-6 py-4 border-b border-white/10 bg-white/5 backdrop-blur-md z-10">
                                <h2 className="text-xl font-bold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent flex items-center gap-2">
                                    {activeModal === 'revenue' && '总营收趋势 (本月至今)'}
                                    {activeModal === 'passengers' && '总人数趋势 (本月至今)'}
                                    {activeModal === 'boxOfficeRevenue' && '系统营收 vs 票房营收占比分析 (本月至今)'}
                                    {activeModal === 'boxOfficePassengers' && '系统人数 vs 票房人数占比分析 (本月至今)'}
                                    {activeModal === 'dispatch' && '发班车次走势 (本月至今)'}
                                </h2>
                                <button
                                    onClick={() => setActiveModal(null)}
                                    className="p-2 rounded-full bg-white/5 hover:bg-red-500/20 text-gray-400 hover:text-red-400 transition-colors"
                                >
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                </button>
                            </div>

                            <div className="flex-1 p-6 w-full h-full min-h-0 relative z-0">
                                <ReactECharts option={getModalChartOption()} style={{ height: '100%', width: '100%' }} />
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
};

// ============================================================
// 1.5 流光播报条 Ticker
// ============================================================
const Ticker = () => {
    const yesterdayStr = getYesterdayStr();
    const routes = useMemo(() => buildRoutesFromConfig(yesterdayStr), [yesterdayStr]);

    const tickerItems = routes
        .filter(r => r.hasSubmitted)
        .map(r => ({
            name: r.name,
            revenue: r.revenue,
            passengers: r.realtimePassengers,
            loadRate: r.totalCapacity > 0 ? Math.round((r.realtimePassengers / r.totalCapacity) * 100) : 0,
            isWarning: r.needExpansion,
        }));

    const duplicatedItems = [...tickerItems, ...tickerItems];

    return (
        <div className="mb-3 overflow-hidden relative h-8">
            <div className="absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[#04060d]/90 to-transparent z-10 pointer-events-none"></div>
            <div className="absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#04060d]/90 to-transparent z-10 pointer-events-none"></div>
            <div className="flex items-center h-full animate-[ticker_30s_linear_infinite]">
                {duplicatedItems.map((item, i) => (
                    <div
                        key={i}
                        className={`flex items-center gap-2 px-3 py-1 mx-1.5 rounded-lg border backdrop-blur-sm whitespace-nowrap ${item.isWarning
                            ? 'bg-amber-500/8 border-amber-500/20'
                            : 'bg-white/3 border-white/8'
                            }`}
                    >
                        <span className="text-gray-300 text-xs font-medium">{item.name}</span>
                        <span className="text-emerald-400 text-[10px]">¥{item.revenue.toLocaleString()}</span>
                        <span className="text-cyan-400 text-[10px]">{item.passengers}人</span>
                        <span className={`text-[10px] font-bold ${item.loadRate > 95 ? 'text-amber-400' : 'text-gray-500'}`}>
                            {item.loadRate}%
                        </span>
                        {item.isWarning && <span className="text-amber-400 text-[10px] animate-pulse">⚠</span>}
                    </div>
                ))}
            </div>
        </div>
    );
};

// ============================================================
// 2. 矩阵路线卡片（断舍离精简版 — 核心三层）
// ============================================================
const RouteCard = ({ route, isAdminMode, onNameChange }: { route: RouteData; isAdminMode: boolean; onNameChange: (id: RouteKey, newName: string) => void }) => {
    const isExpansionWarning = route.needExpansion;
    const borderGlow = isExpansionWarning
        ? 'border-amber-500/40 shadow-[0_0_20px_rgba(251,191,36,0.15)] bg-amber-950/10 hover:shadow-[0_0_30px_rgba(251,191,36,0.3)] hover:border-amber-500/60'
        : 'border-white/10 bg-white/5 hover:border-blue-400/40 hover:shadow-[0_0_25px_rgba(59,130,246,0.25)]';

    const loadRate = route.totalCapacity > 0 ? Math.round((route.realtimePassengers / route.totalCapacity) * 100) : 0;
    const isOverload = loadRate > 100;
    const fuelLabel = route.fuelType === 'electric' ? '电' : '油';

    // 滚动 7 天营收趋势图 — 以昨天为终点向前倒推 6 天
    const rollingBarOption = useMemo(() => {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1); // 终点修正为昨天
        const dates: string[] = [];
        const labels: string[] = [];

        for (let i = 6; i >= 0; i--) {
            const d = new Date(yesterday);
            d.setDate(yesterday.getDate() - i);
            dates.push(toDateStr(d));
            labels.push(`${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
        }

        const weekData: number[] = [];
        try {
            const raw = localStorage.getItem('operation_console_records');
            const all: any[] = raw ? JSON.parse(raw) : [];
            for (const ds of dates) {
                const rec = all.find((r: any) => r.routeKey === route.id && r.date === ds);
                weekData.push(rec ? rec.revenue : 0);
            }
        } catch {
            for (let i = 0; i < 7; i++) weekData.push(0);
        }

        return {
            grid: { left: 0, right: 0, top: 8, bottom: 22 },
            tooltip: {
                show: true, trigger: 'axis',
                backgroundColor: 'rgba(0,0,0,0.75)',
                borderColor: 'rgba(255,255,255,0.1)',
                textStyle: { color: '#fff', fontSize: 11 },
                formatter: (params: any) => {
                    const p = params[0];
                    return `<span style="color:${p.color}">●</span> ${p.name}：<b>¥${p.value.toLocaleString()}</b>`;
                }
            },
            animation: true, animationDuration: 1200, animationEasing: 'cubicOut',
            xAxis: {
                type: 'category',
                data: labels,
                axisLine: { show: false },
                axisTick: { show: true, alignWithLabel: true, lineStyle: { color: '#374151' } },
                axisLabel: {
                    color: '#6b7280',
                    fontSize: 10,
                    interval: 0,
                    align: 'center',
                    margin: 8,
                    formatter: (value: string, index: number) => {
                        // 仅在第1天 (0), 第4天 (3), 第7天 (6) 显示文字，其余显示圆点
                        if (index === 0 || index === 3 || index === 6) {
                            return value;
                        }
                        return '·';
                    },
                    rotate: 0
                },
            },
            yAxis: { type: 'value', show: false },
            series: [{
                type: 'bar',
                data: weekData,
                itemStyle: { color: '#3b82f6', borderRadius: [3, 3, 0, 0] },
                barWidth: '40%',
                emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(59,130,246,0.5)' } },
            }],
        };
    }, [route.id, route.hasSubmitted]);

    return (
        <div className={`backdrop-blur-xl border rounded-xl p-3 flex flex-col transition-all duration-300 relative h-full min-h-[280px] hover:scale-[1.01] cursor-pointer group ${borderGlow}`}>
            <div className="relative z-10 flex flex-col h-full">
                {/* 卡片头部 */}
                <div className="flex items-center justify-between mb-2">
                    {isAdminMode ? (
                        <input
                            type="text" value={route.name}
                            onChange={(e) => onNameChange(route.id, e.target.value)}
                            className="text-sm font-medium bg-transparent border-b border-dashed border-gray-500 focus:outline-none focus:border-blue-400 text-gray-200"
                            onClick={(e) => e.stopPropagation()}
                        />
                    ) : (
                        <h3 className="text-sm font-medium text-gray-200 truncate transition-colors group-hover:text-white">
                            {route.name}
                        </h3>
                    )}
                    <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${route.fuelType === 'electric'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
                        }`}>
                        {route.seats}座 · {fuelLabel}车
                    </span>
                </div>

                {/* 滚动 7 天营收趋势图 */}
                <div className="mb-2">
                    <span className="text-gray-500 text-[9px]">7天营收</span>
                    <ReactECharts option={rollingBarOption} style={{ height: '50px', width: '100%' }} />
                </div>

                {/* ===== 核心三层 ===== */}
                <div className="mt-auto border-t border-white/5 pt-2 flex-1 flex flex-col justify-end">
                    {route.hasSubmitted ? (
                        <>
                            {/* 第一层：昨日总营收 */}
                            <div className="text-center mb-1">
                                <div className="text-[9px] text-gray-500">昨日总营收</div>
                                <div className="text-lg font-bold text-blue-300 font-mono drop-shadow-[0_0_6px_rgba(59,130,246,0.3)]">
                                    ¥{route.revenue.toLocaleString()}
                                </div>
                            </div>

                            {/* 第二层：昨日总人数 */}
                            <div className="text-center mb-1">
                                <div className="text-[9px] text-gray-500">昨日总人数</div>
                                <div className="text-sm font-semibold text-gray-200 font-mono">
                                    {route.realtimePassengers} <span className="text-[9px] text-gray-500 font-normal">人</span>
                                </div>
                                <div className="text-[8px] text-gray-600">
                                    {route.vehicleCount}台/{route.totalCapacity}座
                                </div>
                            </div>

                            {/* 加班/预警标签 */}
                            {route.overtimeTotalVehicles > 0 && (
                                <div className="text-[9px] text-blue-300 bg-blue-500/10 border border-blue-500/20 rounded px-1.5 py-0.5 mb-1 text-center">
                                    加班{route.overtimeTotalVehicles}台
                                </div>
                            )}
                            {isExpansionWarning && (
                                <div className="text-[9px] text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded px-1.5 py-0.5 mb-1 text-center animate-pulse">
                                    ⚠ 建议扩容
                                </div>
                            )}

                            {/* 第三层：实载率 */}
                            <div className="text-center">
                                <div className={`text-[32px] leading-tight font-bold ${isOverload
                                    ? 'text-amber-400 animate-pulse drop-shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                                    : isExpansionWarning
                                        ? 'text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.3)]'
                                        : 'text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.3)]'
                                    }`}>
                                    {loadRate}%
                                </div>
                                <div className={`text-[9px] ${isOverload ? 'text-amber-400/80' : 'text-gray-500'}`}>
                                    实载率
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-3">
                            <div className="text-gray-600 text-[10px] mb-1">暂无填报数据</div>
                            <div className="text-2xl font-bold text-gray-700/50 mb-1">——</div>
                            <div className="text-[9px] text-gray-600">请前往填报台录入</div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// ============================================================
// 3. 「变形金刚」大图表弹出层
// ============================================================
type ChartTab = 'revenue' | 'loadRate' | 'cost';

const ExpandedChart = ({ days, onClose }: { days: number; onClose: () => void }) => {
    const [activeTab, setActiveTab] = useState<ChartTab>('revenue');

    // ESC 键退出
    useEffect(() => {
        const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [onClose]);

    const data = useMemo(() => generateTimeSeriesData(days), [days]);
    const routeNames = Object.values(BUS_LINE_CONFIG).map(c => c.name);

    const chartOption = useMemo(() => {
        const { labels, revenueData, loadRateData, costData } = data;

        if (activeTab === 'revenue') {
            return {
                backgroundColor: 'transparent',
                tooltip: {
                    trigger: 'axis',
                    backgroundColor: 'rgba(6,13,26,0.95)', borderColor: '#1e3a5f',
                    textStyle: { color: '#e2e8f0', fontSize: 12 },
                    formatter: (params: any) => {
                        let html = `<div style="font-weight:600;margin-bottom:4px">${params[0].axisValue}</div>`;
                        params.forEach((p: any) => {
                            html += `<div><span style="color:${p.color}">●</span> ${p.seriesName}：<b>¥${p.value.toLocaleString()}</b></div>`;
                        });
                        return html;
                    }
                },
                legend: { data: routeNames, textStyle: { color: '#94a3b8', fontSize: 11 }, bottom: 0, type: 'scroll' },
                grid: { left: '3%', right: '4%', bottom: '50px', top: '16px', containLabel: true },
                xAxis: { type: 'category', data: labels, axisLabel: { color: '#94a3b8', fontSize: 10 }, axisLine: { lineStyle: { color: '#1e3a5f' } }, axisTick: { show: false } },
                yAxis: { type: 'value', axisLabel: { color: '#475569', fontSize: 10, formatter: (v: number) => `¥${(v / 1000).toFixed(0)}k` }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.06)' } } },
                animation: true, animationDuration: 800,
                series: routeNames.map((name, i) => ({
                    name, type: 'bar',
                    data: revenueData[name],
                    itemStyle: { color: ROUTE_COLORS[i], borderRadius: [3, 3, 0, 0] },
                    barMaxWidth: 16,
                    emphasis: { itemStyle: { shadowBlur: 10, shadowColor: ROUTE_COLORS[i] } },
                })),
            };
        }

        if (activeTab === 'loadRate') {
            return {
                backgroundColor: 'transparent',
                tooltip: {
                    trigger: 'axis',
                    backgroundColor: 'rgba(6,13,26,0.95)', borderColor: '#1e3a5f',
                    textStyle: { color: '#e2e8f0', fontSize: 12 },
                    formatter: (params: any) => {
                        let html = `<div style="font-weight:600;margin-bottom:4px">${params[0].axisValue}</div>`;
                        params.forEach((p: any) => {
                            html += `<div><span style="color:${p.color}">●</span> ${p.seriesName}：<b>${p.value}%</b></div>`;
                        });
                        return html;
                    }
                },
                legend: { data: routeNames, textStyle: { color: '#94a3b8', fontSize: 11 }, bottom: 0, type: 'scroll' },
                grid: { left: '3%', right: '4%', bottom: '50px', top: '16px', containLabel: true },
                xAxis: { type: 'category', data: labels, axisLabel: { color: '#94a3b8', fontSize: 10 }, axisLine: { lineStyle: { color: '#1e3a5f' } }, axisTick: { show: false } },
                yAxis: {
                    type: 'value', max: 120,
                    axisLabel: { color: '#475569', fontSize: 10, formatter: '{value}%' },
                    splitLine: { lineStyle: { color: 'rgba(56,189,248,0.06)' } },
                },
                animation: true, animationDuration: 800,
                series: routeNames.map((name, i) => ({
                    name, type: 'line', smooth: true,
                    data: loadRateData[name],
                    itemStyle: { color: ROUTE_COLORS[i] },
                    lineStyle: { width: 2.5 },
                    symbol: 'circle', symbolSize: 5,
                    emphasis: { focus: 'series' },
                    areaStyle: {
                        color: {
                            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                            colorStops: [
                                { offset: 0, color: hexToRgba(ROUTE_COLORS[i], 0.2) },
                                { offset: 1, color: 'rgba(0,0,0,0)' },
                            ],
                        },
                    },
                })),
            };
        }

        // cost
        const series: any[] = [];
        routeNames.forEach((name, i) => {
            series.push({
                name: `${name} (当前)`, type: 'bar',
                data: costData[name].current,
                itemStyle: { color: ROUTE_COLORS[i], borderRadius: [3, 3, 0, 0] },
                barMaxWidth: 12,
                emphasis: { itemStyle: { shadowBlur: 10, shadowColor: ROUTE_COLORS[i] } },
            });
            series.push({
                name: `${name} (去年)`, type: 'bar',
                data: costData[name].lastYear,
                itemStyle: { color: ROUTE_COLORS[i], opacity: 0.3, borderRadius: [3, 3, 0, 0] },
                barMaxWidth: 12,
            });
        });
        return {
            backgroundColor: 'transparent',
            tooltip: {
                trigger: 'axis',
                backgroundColor: 'rgba(6,13,26,0.95)', borderColor: '#1e3a5f',
                textStyle: { color: '#e2e8f0', fontSize: 12 },
                formatter: (params: any) => {
                    let html = `<div style="font-weight:600;margin-bottom:4px">${params[0].axisValue}</div>`;
                    params.forEach((p: any) => {
                        html += `<div><span style="color:${p.color};opacity:${p.seriesName.includes('去年') ? '0.4' : '1'}">●</span> ${p.seriesName}：<b>¥${p.value}</b></div>`;
                    });
                    return html;
                }
            },
            legend: { data: series.map(s => s.name), textStyle: { color: '#94a3b8', fontSize: 10 }, bottom: 0, type: 'scroll' },
            grid: { left: '3%', right: '4%', bottom: '50px', top: '16px', containLabel: true },
            xAxis: { type: 'category', data: labels, axisLabel: { color: '#94a3b8', fontSize: 10 }, axisLine: { lineStyle: { color: '#1e3a5f' } }, axisTick: { show: false } },
            yAxis: { type: 'value', axisLabel: { color: '#475569', fontSize: 10, formatter: (v: number) => `¥${v}` }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.06)' } } },
            animation: true, animationDuration: 800,
            series,
        };
    }, [data, activeTab, routeNames]);

    const tabs: { key: ChartTab; label: string }[] = [
        { key: 'revenue', label: '营收对比' },
        { key: 'loadRate', label: '实载率对比' },
        { key: 'cost', label: '成本对比' },
    ];

    return (
        <motion.div
            className="fixed inset-0 z-[100] flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
        >
            {/* 遮罩 - 点击关闭 */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} />

            {/* 大图表容器 */}
            <motion.div
                className="relative z-10 w-[90vw] max-w-5xl bg-[#0a1225]/95 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 shadow-2xl shadow-black/50"
                initial={{ scale: 0.85, y: 40, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.85, y: 40, opacity: 0 }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* 顶部标题 + 选项卡 */}
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-1">
                        {tabs.map(tab => (
                            <button
                                key={tab.key}
                                onClick={() => setActiveTab(tab.key)}
                                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${activeTab === tab.key
                                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40 shadow-[0_0_10px_rgba(59,130,246,0.2)]'
                                    : 'text-gray-400 hover:text-gray-200 hover:bg-white/5 border border-transparent'
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="text-gray-500 text-xs">近 {days} 天</span>
                        <button
                            onClick={onClose}
                            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center transition-colors text-lg leading-none"
                        >
                            ×
                        </button>
                    </div>
                </div>

                {/* ECharts 图表 */}
                <AnimatePresence mode="wait">
                    <motion.div
                        key={activeTab}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                    >
                        <ReactECharts
                            option={chartOption}
                            style={{ height: '450px', width: '100%' }}
                            notMerge={true}
                        />
                    </motion.div>
                </AnimatePresence>

                {/* 底部关闭提示 */}
                <div className="text-center mt-4 text-[10px] text-gray-600">
                    点击空白区域或按 ESC 退出
                </div>
            </motion.div>
        </motion.div>
    );
};


// ============================================================
// 4. 右侧时间线
// ============================================================
const Timeline = () => {
    return (
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-xl p-3 h-full flex flex-col shadow-lg shadow-black/20">
            <h2 className="text-gray-200 text-sm font-semibold mb-3">营销业绩大事记</h2>
            <div className="relative flex-1 overflow-y-auto no-scrollbar">
                <div className="flex flex-col relative z-10 w-full">
                    {timelineData.map((item, i) => (
                        <div key={i} className="flex gap-2 relative min-h-[36px]">
                            <div className="w-[35px] text-gray-500 text-[9px] text-right shrink-0 font-mono">
                                {item.time}
                            </div>
                            <div className="relative flex flex-col items-center shrink-0 w-3">
                                <div className="w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,1)] mt-0.5 z-10 relative"></div>
                                {i !== timelineData.length - 1 && (
                                    <div className="w-px h-full bg-blue-500/20 absolute top-2"></div>
                                )}
                            </div>
                            <div className="flex-1 pb-3 w-full">
                                <div className="text-gray-300 text-[10px] font-medium truncate">{item.title}</div>
                                {item.desc && <div className="text-gray-600 text-[8px] truncate">• {item.desc}</div>}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};


// ============================================================
// 5. 左侧边栏导航
// ============================================================
const Sidebar = () => {
    return (
        <div className="w-[60px] shrink-0 bg-[#060c1c]/80 backdrop-blur-2xl border-r border-white/10 flex flex-col items-center py-3 z-50">
            <button className="w-8 h-8 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors mb-4 flex justify-center items-center">
                <div className="space-y-1">
                    <div className="w-4 h-0.5 bg-current"></div>
                    <div className="w-4 h-0.5 bg-current"></div>
                    <div className="w-4 h-0.5 bg-current"></div>
                </div>
            </button>
            <div className="flex flex-col gap-3 flex-1">
                <button className="w-9 h-9 rounded-lg bg-blue-500/20 text-blue-400 flex justify-center items-center shadow-[0_0_10px_rgba(59,130,246,0.3)]">
                    <Home size={16} strokeWidth={2} />
                </button>
                <button className="w-9 h-9 rounded-lg text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <Compass size={16} strokeWidth={2} />
                </button>
                <button className="w-9 h-9 rounded-lg text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <Calendar size={16} strokeWidth={2} />
                </button>
                <button className="w-9 h-9 rounded-lg text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <MessageSquare size={16} strokeWidth={2} />
                </button>
                <button className="w-9 h-9 rounded-lg text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <PieChart size={16} strokeWidth={2} />
                </button>
                <button className="w-9 h-9 rounded-lg text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <Settings size={16} strokeWidth={2} />
                </button>
            </div>
            <button className="w-9 h-9 rounded-lg text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center mt-auto">
                <div className="w-4 h-4 border-2 border-current rounded-sm border-r-0 relative">
                    <div className="absolute right-[-3px] top-1/2 -translate-y-1/2 w-2 h-0.5 bg-current"></div>
                    <div className="absolute right-[-5px] top-1/2 -translate-y-1/2 -translate-x-1 border-y-[3px] border-y-transparent border-l-[3px] border-l-current"></div>
                </div>
            </button>
        </div>
    );
};

// ============================================================
// 6. 主 Dashboard 容器
// ============================================================
export default function Dashboard() {
    const [isAdminMode, setIsAdminMode] = useState(false);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [matrixTitle, setMatrixTitle] = useState("自营干线营收矩阵");
    const [routesData, setRoutesData] = useState<RouteData[]>(initialRoutesData);
    const [expandedDays, setExpandedDays] = useState<number | null>(null);

    // 监听 localStorage 变更，自动重建 routesData (基于昨天)
    useEffect(() => {
        const refresh = () => setRoutesData(buildRoutesFromConfig(getYesterdayStr()));
        window.addEventListener('storage', refresh);
        // 自定义事件（同窗口触发）
        window.addEventListener('console-data-updated', refresh);
        return () => {
            window.removeEventListener('storage', refresh);
            window.removeEventListener('console-data-updated', refresh);
        };
    }, []);

    const handleRouteNameChange = useCallback((id: RouteKey, newName: string) => {
        setRoutesData(prev => prev.map(route => route.id === id ? { ...route, name: newName } : route));
    }, []);

    const timeButtons = [
        { label: '7D', days: 7 },
        { label: '30D', days: 30 },
        { label: '90D', days: 90 },
    ];

    return (
        <div className="bg-[#04060d] text-white h-screen w-full flex font-sans antialiased overflow-hidden">
            <Sidebar />

            <div className="flex-1 bg-gradient-to-br from-[#070b19]/80 via-[#0b1021]/80 to-[#04060d]/80 overflow-y-auto no-scrollbar relative">
                {/* 右上角控件 */}
                <div className="absolute top-3 right-4 flex items-center gap-2 z-50">
                    <button
                        onClick={() => setIsAdminMode(!isAdminMode)}
                        className={`p-2 rounded-full flex items-center justify-center transition-all shadow-lg backdrop-blur-md border ${isAdminMode
                            ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50 hover:bg-cyan-500/30'
                            : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-gray-200'
                            }`}
                        title={isAdminMode ? "关闭监控管理模式" : "开启监控管理模式"}
                    >
                        {isAdminMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    </button>
                    {isAdminMode && (
                        <button
                            onClick={() => setIsAddModalOpen(true)}
                            className="p-2 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-full shadow-lg shadow-blue-900/50 hover:shadow-cyan-500/50 hover:scale-105 transition-all text-xs font-medium animate-in slide-in-from-right-2"
                            title="添加数据板块"
                        >
                            <Plus className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>

                {isAdminMode && (
                    <AddWidgetModal
                        isOpen={isAddModalOpen}
                        onClose={() => setIsAddModalOpen(false)}
                        nextOrder={100}
                    />
                )}

                <div className="max-w-[1920px] mx-auto min-h-full flex flex-col p-4 pt-16 lg:pt-4">
                    <HeaderCards />
                    <Ticker />

                    <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 flex-1 min-h-[400px]">
                        {/* 矩阵区域 */}
                        <div className="xl:col-span-3 bg-white/5 backdrop-blur-xl rounded-xl p-4 border border-white/10 shadow-lg shadow-black/20 flex flex-col transition-all hover:shadow-[0_0_20px_rgba(0,0,0,0.4)]">
                            <div className="flex justify-between items-center mb-3">
                                <div className="flex items-center gap-3">
                                    {isAdminMode ? (
                                        <input
                                            type="text" value={matrixTitle}
                                            onChange={(e) => setMatrixTitle(e.target.value)}
                                            className="text-lg font-semibold tracking-wide bg-transparent border-b border-dashed border-gray-500 focus:outline-none focus:border-blue-400 text-blue-200"
                                        />
                                    ) : (
                                        <h2 className="text-lg font-semibold text-gray-100 tracking-wide">{matrixTitle}</h2>
                                    )}
                                </div>
                                <div className="flex items-center gap-1.5">
                                    {/* 时间筛选器 — 触发变形金刚 */}
                                    {timeButtons.map(tb => (
                                        <button
                                            key={tb.label}
                                            onClick={() => setExpandedDays(tb.days)}
                                            className="px-2 py-1 rounded-md bg-white/5 border border-white/10 text-[10px] text-gray-300 hover:bg-blue-500/15 hover:text-blue-300 hover:border-blue-500/30 transition-all cursor-pointer"
                                        >
                                            {tb.label}
                                        </button>
                                    ))}
                                    <button className="px-3 py-1 rounded-md bg-white/5 border border-white/10 text-[10px] text-gray-300 hover:bg-white/10 hover:text-white hover:border-white/20 transition-colors flex items-center gap-1 cursor-pointer">
                                        全部线路
                                        <span className="opacity-50 text-[8px]">▼</span>
                                    </button>
                                </div>
                            </div>

                            {/* 5 列卡片 */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 flex-1 w-full">
                                {routesData.map(route => (
                                    <RouteCard key={route.id} route={route} isAdminMode={isAdminMode} onNameChange={handleRouteNameChange} />
                                ))}
                            </div>
                        </div>

                        {/* 右侧时间线 */}
                        <div className="xl:col-span-1 h-full">
                            <Timeline />
                        </div>
                    </div>
                </div>
            </div>

            {/* 变形金刚 — 大图表弹出层 */}
            <AnimatePresence>
                {expandedDays !== null && (
                    <ExpandedChart
                        days={expandedDays}
                        onClose={() => setExpandedDays(null)}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
