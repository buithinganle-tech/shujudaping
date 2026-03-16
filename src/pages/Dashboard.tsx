import { useMemo, useState, useEffect, useCallback } from 'react';
import { Home, Compass, Calendar, MessageSquare, PieChart, Settings, Lock, Unlock, Plus } from 'lucide-react';
import ReactECharts from 'echarts-for-react';
import { AnimatePresence, motion } from 'framer-motion';
import AddWidgetModal from '../components/AddWidgetModal';

// ============================================================
// 1. 硬核业务配置文件 (Persistent Config) — 刷新不复原
// ============================================================
export const BUS_LINE_CONFIG = {
    huashi: { name: '花石', nameEn: 'Huashi', defaultSeats: 8, seatOptions: [8, 18] as readonly number[], trips: 3, fuelType: 'electric' as const, baseRevenue: 12000, lastYearFuel: 800, dailyEnergyCost: 120 },
    xiangxiang: { name: '湘乡', nameEn: 'Xiangxiang', defaultSeats: 18, seatOptions: null, trips: 3, fuelType: 'electric' as const, baseRevenue: 11000, lastYearFuel: 750, dailyEnergyCost: 150 },
    shigu: { name: '石鼓', nameEn: 'Shigu', defaultSeats: 13, seatOptions: [13, 16] as readonly number[], trips: 2, fuelType: 'diesel' as const, baseRevenue: 9000, lastYearFuel: null, dailyEnergyCost: 280 },
    route201: { name: '201路', nameEn: 'Route 201', defaultSeats: 12, seatOptions: null, trips: 2, fuelType: 'electric' as const, baseRevenue: 8000, lastYearFuel: 600, dailyEnergyCost: 100 },
    huanghua: { name: '黄花机场', nameEn: 'Huanghua Airport', defaultSeats: 6, seatOptions: null, trips: 2, fuelType: 'diesel' as const, baseRevenue: 6000, lastYearFuel: null, dailyEnergyCost: 350 },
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
                revenue: Math.round(submitted.revenue / 1000),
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

const initialRoutesData: RouteData[] = buildRoutesFromConfig(toDateStr(new Date()));

// ============================================================
// 拟真模拟数据生成器（7D / 30D）
// ============================================================
function generateTimeSeriesData(days: number) {
    const routes = Object.entries(BUS_LINE_CONFIG) as [RouteKey, typeof BUS_LINE_CONFIG[RouteKey]][];
    const labels: string[] = [];
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now);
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
// 1. 顶部数据卡片
// ============================================================
const HeaderCards = () => {
    const pieOption = useMemo(() => ({
        tooltip: {
            show: true,
            backgroundColor: 'rgba(0,0,0,0.7)',
            borderColor: 'rgba(255,255,255,0.1)',
            textStyle: { color: '#fff' },
        },
        series: [{
            type: 'pie',
            radius: ['65%', '90%'],
            avoidLabelOverlap: false,
            label: { show: false },
            data: [
                { value: 75, name: '已完成', itemStyle: { color: '#6ee7b7' } },
                { value: 25, name: '剩余', itemStyle: { color: '#3b82f6' } },
            ],
            animation: true,
            animationDuration: 1500,
        }],
    }), []);

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 flex flex-row items-center gap-6 shadow-lg shadow-black/20 relative overflow-hidden">
                <div className="w-20 h-20 shrink-0">
                    <ReactECharts option={pieOption} style={{ height: '100%', width: '100%' }} />
                </div>
                <div className="flex-1">
                    <div className="text-gray-300 text-sm mb-3 font-medium tracking-wide">季度目标进度 (20M)</div>
                    <div className="text-xs text-blue-400 mb-1.5 font-medium">当前进度</div>
                    <div className="h-1.5 bg-gray-700/50 rounded-full w-full mb-1">
                        <div className="h-full bg-blue-500 w-[65%] rounded-full shadow-[0_0_8px_rgba(59,130,246,0.6)]"></div>
                    </div>
                    <div className="text-[10px] text-gray-500 mt-1">达成预期 (20M)</div>
                </div>
            </div>

            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-lg shadow-black/20 flex flex-col justify-center relative overflow-hidden group">
                <div className="absolute -top-10 -right-10 w-40 h-40 bg-yellow-500/10 blur-[50px] rounded-full pointer-events-none transition-all group-hover:bg-yellow-500/20"></div>
                <div className="text-gray-300 text-sm mb-3 relative z-10 font-medium tracking-wide">今日总营收</div>
                <div className="text-5xl font-bold bg-gradient-to-b from-yellow-100 via-amber-300 to-yellow-600 bg-clip-text text-transparent drop-shadow-[0_0_15px_rgba(251,191,36,0.5)] relative z-10">
                    ¥495,000
                </div>
            </div>

            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-lg shadow-black/20 flex flex-col justify-center relative overflow-hidden group">
                <div className="absolute -top-10 -right-10 w-40 h-40 bg-emerald-500/10 blur-[50px] rounded-full pointer-events-none transition-all group-hover:bg-emerald-500/20"></div>
                <div className="text-gray-300 text-sm mb-3 relative z-10 font-medium tracking-wide">实时总人数</div>
                <div className="text-5xl font-bold text-emerald-300 drop-shadow-[0_0_15px_rgba(52,211,153,0.6)] relative z-10">
                    32,500
                </div>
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

    // 周维度营收柱状图 — 从 localStorage 读取本周 7 天真实数据
    const weeklyBarOption = useMemo(() => {
        const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
        const today = new Date();
        const dayOfWeek = today.getDay(); // 0=Sun
        const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        const monday = new Date(today);
        monday.setDate(today.getDate() + mondayOffset);

        // 读取本周每天的营收
        const weekData: (number | null)[] = [];
        let hasAny = false;
        try {
            const raw = localStorage.getItem('operation_console_records');
            const all: any[] = raw ? JSON.parse(raw) : [];
            for (let i = 0; i < 7; i++) {
                const d = new Date(monday);
                d.setDate(monday.getDate() + i);
                const ds = toDateStr(d);
                const rec = all.find((r: any) => r.routeKey === route.id && r.date === ds);
                if (rec) {
                    weekData.push(rec.revenue);
                    hasAny = true;
                } else {
                    weekData.push(null);
                }
            }
        } catch {
            for (let i = 0; i < 7; i++) weekData.push(null);
        }

        if (!hasAny) {
            return null; // 无数据 → 不渲染图表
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
                    return p.value != null
                        ? `<span style="color:${p.color}">●</span> ${p.name}：<b>¥${p.value.toLocaleString()}</b>`
                        : `${p.name}：暂无数据`;
                }
            },
            animation: true, animationDuration: 1200, animationEasing: 'cubicOut',
            xAxis: {
                type: 'category',
                data: weekDays,
                axisLine: { show: false }, axisTick: { show: false },
                axisLabel: { color: '#6b7280', fontSize: 9, interval: 0 },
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
        <div className={`backdrop-blur-xl border rounded-2xl p-5 flex flex-col transition-all duration-300 relative h-full min-h-[380px] hover:scale-[1.02] cursor-pointer group ${borderGlow}`}>
            <div className="relative z-10 flex flex-col h-full">
                {/* 卡片头部 */}
                <div className="flex items-center justify-between mb-4">
                    {isAdminMode ? (
                        <input
                            type="text" value={route.name}
                            onChange={(e) => onNameChange(route.id, e.target.value)}
                            className="text-base font-medium bg-transparent border-b border-dashed border-gray-500 focus:outline-none focus:border-blue-400 text-gray-200"
                            onClick={(e) => e.stopPropagation()}
                        />
                    ) : (
                        <h3 className="text-base font-medium text-gray-200 truncate transition-colors group-hover:text-white">
                            {route.name}
                        </h3>
                    )}
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${route.fuelType === 'electric'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
                        }`}>
                        {route.seats}座 · {fuelLabel}车
                    </span>
                </div>

                {/* 营收趋势（周维度中文） */}
                <div className="mb-3">
                    <span className="text-gray-500 text-[10px]">本周营收趋势</span>
                    {weeklyBarOption ? (
                        <ReactECharts option={weeklyBarOption} style={{ height: '80px', width: '100%' }} />
                    ) : (
                        <div className="h-[80px] flex items-center justify-center text-gray-700 text-[10px]">
                            本周暂无营收数据
                        </div>
                    )}
                </div>

                {/* ===== 核心三层 ===== */}
                <div className="mt-auto border-t border-white/5 pt-4 flex-1 flex flex-col justify-end">
                    {route.hasSubmitted ? (
                        <>
                            {/* 第一层：当日营收 */}
                            <div className="text-center mb-3">
                                <div className="text-[10px] text-gray-500 mb-1">当日总营收</div>
                                <div className="text-2xl font-bold text-blue-300 font-mono drop-shadow-[0_0_8px_rgba(59,130,246,0.3)]">
                                    ¥{(route.revenue * 1000).toLocaleString()}
                                </div>
                            </div>

                            {/* 第二层：总人数 */}
                            <div className="text-center mb-3">
                                <div className="text-[10px] text-gray-500 mb-1">总人数</div>
                                <div className="text-lg font-semibold text-gray-200 font-mono">
                                    {route.realtimePassengers} <span className="text-xs text-gray-500 font-normal">人</span>
                                </div>
                                <div className="text-[10px] text-gray-600">
                                    运力：{route.vehicleCount}台 / {route.totalCapacity}座
                                </div>
                            </div>

                            {/* 加班标签 */}
                            {route.overtimeTotalVehicles > 0 && (
                                <div className="text-[10px] text-blue-300 bg-blue-500/10 border border-blue-500/20 rounded-lg px-2 py-1 mb-2 text-center">
                                    加班：{route.overtimeTotalVehicles}台 (共{route.overtimeTotalSeats}座)
                                </div>
                            )}

                            {/* 扩容预警 */}
                            {isExpansionWarning && (
                                <div className="text-[10px] text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2 py-1 mb-2 text-center animate-pulse">
                                    ⚠ 实载率 &gt;95% · 建议扩容换大车
                                </div>
                            )}

                            {/* 第三层：实载率 — 核心动效保留 */}
                            <div className="text-center">
                                <div className={`text-[40px] leading-tight font-bold mb-0.5 ${isOverload
                                    ? 'text-amber-400 animate-pulse drop-shadow-[0_0_15px_rgba(251,191,36,0.6)]'
                                    : isExpansionWarning
                                        ? 'text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.3)]'
                                        : 'text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.3)]'
                                    }`}>
                                    {loadRate}%
                                </div>
                                <div className={`text-xs ${isOverload ? 'text-amber-400/80' : 'text-gray-500'}`}>
                                    实载率{isOverload && ' · 超员'}
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-6">
                            <div className="text-gray-600 text-xs mb-2">暂无填报数据</div>
                            <div className="text-3xl font-bold text-gray-700/50 mb-2">——</div>
                            <div className="text-[10px] text-gray-600">请前往填报台录入</div>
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
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 h-full flex flex-col shadow-lg shadow-black/20">
            <h2 className="text-gray-200 text-base font-semibold mb-8">营销业绩大事记</h2>
            <div className="relative flex-1 overflow-y-auto no-scrollbar">
                <div className="flex flex-col relative z-10 w-full pl-2">
                    {timelineData.map((item, i) => (
                        <div key={i} className="flex gap-4 relative min-h-[60px]">
                            <div className="w-[45px] text-gray-400 text-xs text-right shrink-0 pt-0.5 font-mono">
                                {item.time}
                            </div>
                            <div className="relative flex flex-col items-center shrink-0 w-4">
                                <div className="w-2 h-2 rounded-full bg-blue-400 shadow-[0_0_10px_rgba(96,165,250,1)] mt-1.5 z-10 relative"></div>
                                {i !== timelineData.length - 1 && (
                                    <div className="w-px h-full bg-blue-500/20 absolute top-3"></div>
                                )}
                            </div>
                            <div className="flex-1 pb-6 w-full pr-2">
                                <div className="text-gray-200 text-sm font-medium mb-1 truncate">{item.title}</div>
                                {item.desc && <div className="text-gray-500 text-[11px] truncate">• {item.desc}</div>}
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
        <div className="w-[80px] shrink-0 bg-[#060c1c]/80 backdrop-blur-2xl border-r border-white/10 flex flex-col items-center py-8 z-50">
            <button className="w-10 h-10 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors mb-12 flex justify-center items-center">
                <div className="space-y-1.5">
                    <div className="w-5 h-0.5 bg-current"></div>
                    <div className="w-5 h-0.5 bg-current"></div>
                    <div className="w-5 h-0.5 bg-current"></div>
                </div>
            </button>
            <div className="flex flex-col gap-6 flex-1">
                <button className="w-12 h-12 rounded-xl bg-blue-500/20 text-blue-400 flex justify-center items-center shadow-[0_0_15px_rgba(59,130,246,0.3)]">
                    <Home size={22} strokeWidth={2} />
                </button>
                <button className="w-12 h-12 rounded-xl text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <Compass size={22} strokeWidth={2} />
                </button>
                <button className="w-12 h-12 rounded-xl text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <Calendar size={22} strokeWidth={2} />
                </button>
                <button className="w-12 h-12 rounded-xl text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <MessageSquare size={22} strokeWidth={2} />
                </button>
                <button className="w-12 h-12 rounded-xl text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <PieChart size={22} strokeWidth={2} />
                </button>
                <button className="w-12 h-12 rounded-xl text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <Settings size={22} strokeWidth={2} />
                </button>
            </div>
            <button className="w-12 h-12 rounded-xl text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center mt-auto">
                <div className="w-5 h-5 border-2 border-current rounded-md border-r-0 relative">
                    <div className="absolute right-[-4px] top-1/2 -translate-y-1/2 w-3 h-0.5 bg-current"></div>
                    <div className="absolute right-[-6px] top-1/2 -translate-y-1/2 -translate-x-1 border-y-[4px] border-y-transparent border-l-[4px] border-l-current"></div>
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

    // 监听 localStorage 变更，自动重建 routesData
    useEffect(() => {
        const refresh = () => setRoutesData(buildRoutesFromConfig(toDateStr(new Date())));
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
                <div className="absolute top-6 right-6 flex items-center gap-3 z-50">
                    <button
                        onClick={() => setIsAdminMode(!isAdminMode)}
                        className={`p-2.5 rounded-full flex items-center justify-center transition-all shadow-lg backdrop-blur-md border ${isAdminMode
                            ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50 hover:bg-cyan-500/30'
                            : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-gray-200'
                            }`}
                        title={isAdminMode ? "关闭监控管理模式" : "开启监控管理模式"}
                    >
                        {isAdminMode ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                    </button>
                    {isAdminMode && (
                        <button
                            onClick={() => setIsAddModalOpen(true)}
                            className="p-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-full shadow-lg shadow-blue-900/50 hover:shadow-cyan-500/50 hover:scale-105 transition-all text-sm font-medium animate-in slide-in-from-right-2"
                            title="添加数据板块"
                        >
                            <Plus className="w-4 h-4" />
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

                <div className="max-w-[1920px] mx-auto min-h-full flex flex-col p-6 pt-20 lg:pt-6">
                    <HeaderCards />

                    <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 flex-1 min-h-[600px] pb-6">
                        {/* 矩阵区域 */}
                        <div className="xl:col-span-3 bg-white/5 backdrop-blur-xl rounded-2xl p-6 border border-white/10 shadow-lg shadow-black/20 flex flex-col transition-all hover:shadow-[0_0_20px_rgba(0,0,0,0.4)]">
                            <div className="flex justify-between items-center mb-6">
                                <div className="flex items-center gap-4">
                                    {isAdminMode ? (
                                        <input
                                            type="text" value={matrixTitle}
                                            onChange={(e) => setMatrixTitle(e.target.value)}
                                            className="text-xl font-semibold tracking-wide bg-transparent border-b border-dashed border-gray-500 focus:outline-none focus:border-blue-400 text-blue-200"
                                        />
                                    ) : (
                                        <h2 className="text-xl font-semibold text-gray-100 tracking-wide">{matrixTitle}</h2>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    {/* 时间筛选器 — 触发变形金刚 */}
                                    {timeButtons.map(tb => (
                                        <button
                                            key={tb.label}
                                            onClick={() => setExpandedDays(tb.days)}
                                            className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300 hover:bg-blue-500/15 hover:text-blue-300 hover:border-blue-500/30 transition-all cursor-pointer"
                                        >
                                            {tb.label}
                                        </button>
                                    ))}
                                    <button className="px-4 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300 hover:bg-white/10 hover:text-white hover:border-white/20 transition-colors flex items-center gap-2 cursor-pointer">
                                        全部线路
                                        <span className="opacity-50 text-[10px]">▼</span>
                                    </button>
                                </div>
                            </div>

                            {/* 5 列卡片 */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5 flex-1 w-full">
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
