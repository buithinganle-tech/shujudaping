import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Zap, Fuel, Users, Send, CheckCircle, AlertTriangle, Truck, Plus, Trash2, CalendarDays } from 'lucide-react';
import { BUS_LINE_CONFIG, type RouteKey, toDateStr } from './Dashboard';
import { motion, AnimatePresence } from 'framer-motion';

// ============================================================
// 类型
// ============================================================
interface OvertimeEntry {
    seats: string;
    trips: string;
}

interface FormData {
    routeKey: RouteKey | '';
    date: string;
    passengerCount: string;
    vehicleCount: string;
    seats: string;
    revenue: string;
    energyCost: string;
    notes: string;
    overtimeList: OvertimeEntry[];
}

interface SubmittedRecord {
    routeKey: RouteKey;
    routeName: string;
    date: string;
    passengerCount: number;
    vehicleCount: number;
    seats: number;
    trips: number;
    totalCapacity: number;
    revenue: number;
    energyCost: number;
    loadRate: number;
    overtimeList: { seats: number; trips: number }[];
    notes: string;
    timestamp: string;
}

const STORAGE_KEY = 'operation_console_records';

function loadRecords(): SubmittedRecord[] {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch { return []; }
}

// 同日同线路覆盖（upsert）
function upsertRecord(record: SubmittedRecord) {
    const records = loadRecords();
    const existIdx = records.findIndex(r => r.date === record.date && r.routeKey === record.routeKey);
    if (existIdx >= 0) {
        records[existIdx] = record;   // 覆盖
    } else {
        records.unshift(record);       // 新增到头部
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 200)));
    window.dispatchEvent(new Event('console-data-updated'));
}

function deleteRecord(idx: number) {
    const records = loadRecords();
    records.splice(idx, 1);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    window.dispatchEvent(new Event('console-data-updated'));
}

const INPUT_CLASS = "w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 focus:bg-white/[0.06] transition-all disabled:opacity-40 disabled:cursor-not-allowed text-sm";

// ============================================================
// 左侧线路缩略卡片
// ============================================================
const RouteThumb = ({ routeKey, isActive, onClick }: {
    routeKey: RouteKey; isActive: boolean; onClick: () => void;
}) => {
    const cfg = BUS_LINE_CONFIG[routeKey];
    const isElectric = cfg.fuelType === 'electric';

    return (
        <motion.button
            onClick={onClick}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className={`w-full text-left rounded-2xl p-4 border backdrop-blur-xl transition-all duration-300 cursor-pointer group ${isActive
                ? 'bg-blue-500/15 border-blue-500/40 shadow-[0_0_20px_rgba(59,130,246,0.2)]'
                : 'bg-white/5 border-white/10 hover:border-white/25 hover:bg-white/[0.07]'
                }`}
        >
            <div className="flex items-center justify-between mb-2">
                <span className={`text-sm font-semibold ${isActive ? 'text-blue-300' : 'text-gray-200 group-hover:text-white'} transition-colors`}>
                    {cfg.name}
                </span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${isElectric
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
                    }`}>
                    {isElectric ? <Zap className="w-3 h-3 inline -mt-0.5 mr-0.5" /> : <Fuel className="w-3 h-3 inline -mt-0.5 mr-0.5" />}
                    {isElectric ? '电车' : '油车'}
                </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-400">
                <span className="flex items-center gap-1">
                    <Users className="w-3 h-3" /> {cfg.defaultSeats}座(默认)
                </span>
                <span>{cfg.trips}趟/日</span>
            </div>
            {isActive && (
                <motion.div
                    layoutId="activeIndicator"
                    className="h-0.5 bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full mt-3"
                    initial={false}
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
            )}
        </motion.button>
    );
};

// ============================================================
// 实时联动面板（1趟=来回 ×2 + 加班列表）
// ============================================================
const LivePanel = ({ routeKey, passengerCount, vehicleCount, seats, overtimeList }: {
    routeKey: RouteKey | ''; passengerCount: string; vehicleCount: string; seats: string;
    overtimeList: OvertimeEntry[];
}) => {
    if (!routeKey) {
        return (
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 text-center text-gray-500 text-sm">
                请先选择线路查看实时数据
            </div>
        );
    }

    const cfg = BUS_LINE_CONFIG[routeKey];
    const v = parseInt(vehicleCount) || 0;
    const s = parseInt(seats) || cfg.defaultSeats;
    const count = parseInt(passengerCount) || 0;

    const regularCapacity = v * s * cfg.trips * 2;
    const overtimeCapacity = overtimeList.reduce((sum, e) => {
        const otS = parseInt(e.seats) || 0;
        const otT = parseInt(e.trips) || 1;
        return sum + otS * otT * 2;
    }, 0);
    const totalCapacity = regularCapacity + overtimeCapacity;
    const loadRate = totalCapacity > 0 ? Math.round((count / totalCapacity) * 100) : 0;
    const isOverload = loadRate > 100;
    const isElectric = cfg.fuelType === 'electric';
    const otVehicleCount = overtimeList.filter(e => (parseInt(e.seats) || 0) > 0).length;
    const estimatedEnergy = (v + otVehicleCount) * cfg.dailyEnergyCost;

    return (
        <motion.div
            key={`${routeKey}-${s}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6"
        >
            <h3 className="text-sm font-semibold text-gray-300 mb-4 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] animate-pulse" />
                实时联动计算
            </h3>
            <div className="space-y-4">
                <div className="bg-white/[0.03] rounded-xl border border-white/5 p-3 space-y-1">
                    <div className="text-[10px] text-gray-500">今日总供应座位 (1趟=来回)</div>
                    <div className="text-2xl font-bold text-blue-300 font-mono">{totalCapacity}</div>
                    <div className="text-[10px] text-gray-600">
                        常规 {regularCapacity} ({v}×{s}座×{cfg.trips}趟×2)
                        {overtimeCapacity > 0 && <> + 加班 {overtimeCapacity} ({otVehicleCount}车)</>}
                    </div>
                </div>

                <div className="text-center py-3 bg-white/[0.03] rounded-xl border border-white/5">
                    <div className={`text-5xl font-bold mb-1 ${isOverload
                        ? 'text-amber-400 animate-pulse drop-shadow-[0_0_15px_rgba(251,191,36,0.6)]'
                        : loadRate > 80
                            ? 'text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.4)]'
                            : 'text-blue-400 drop-shadow-[0_0_10px_rgba(59,130,246,0.3)]'
                        }`}>
                        {loadRate}%
                    </div>
                    <div className={`text-xs ${isOverload ? 'text-amber-400/80' : 'text-gray-500'}`}>
                        实载率{isOverload && ' · ⚠ 超员'}
                    </div>
                    <div className="text-[10px] text-gray-600 mt-1 font-mono">{count}人 / {totalCapacity}座</div>
                </div>

                <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <motion.div
                        className={`h-full rounded-full ${isOverload
                            ? 'bg-gradient-to-r from-amber-500 to-red-500'
                            : loadRate > 80
                                ? 'bg-gradient-to-r from-emerald-500 to-emerald-400'
                                : 'bg-gradient-to-r from-blue-600 to-blue-400'
                            }`}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(loadRate, 100)}%` }}
                        transition={{ type: 'spring', stiffness: 100, damping: 20 }}
                    />
                </div>

                <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg ${isElectric
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-orange-500/10 text-orange-400 border border-orange-500/20'
                    }`}>
                    {isElectric ? <Zap className="w-3.5 h-3.5" /> : <Fuel className="w-3.5 h-3.5" />}
                    <span>{isElectric ? '电车' : '油车'} · 预估能耗 ¥{estimatedEnergy}</span>
                </div>
            </div>
        </motion.div>
    );
};


// ============================================================
// 主页面
// ============================================================
export default function OperationConsole() {
    const navigate = useNavigate();
    const routeKeys = Object.keys(BUS_LINE_CONFIG) as RouteKey[];

    const [form, setForm] = useState<FormData>({
        routeKey: '',
        date: toDateStr(new Date()),
        passengerCount: '',
        vehicleCount: '',
        seats: '',
        revenue: '',
        energyCost: '',
        notes: '',
        overtimeList: [],
    });
    const [submitState, setSubmitState] = useState<'idle' | 'success'>('idle');
    const [history, setHistory] = useState<SubmittedRecord[]>(() => loadRecords());

    const refreshHistory = () => setHistory(loadRecords());

    const updateField = <K extends keyof FormData>(key: K, value: FormData[K]) => {
        setForm(prev => ({ ...prev, [key]: value }));
        if (submitState === 'success') setSubmitState('idle');
    };

    const selectRoute = (key: RouteKey) => {
        const cfg = BUS_LINE_CONFIG[key];
        setForm(prev => ({
            ...prev,
            routeKey: key,
            seats: String(cfg.defaultSeats),
            overtimeList: [],
        }));
        if (submitState === 'success') setSubmitState('idle');
    };

    // 加班车列表操作
    const addOvertime = () => {
        setForm(prev => ({
            ...prev,
            overtimeList: [...prev.overtimeList, { seats: selectedCfg ? String(selectedCfg.defaultSeats) : '', trips: '1' }],
        }));
    };
    const removeOvertime = (idx: number) => {
        setForm(prev => ({
            ...prev,
            overtimeList: prev.overtimeList.filter((_, i) => i !== idx),
        }));
    };
    const updateOvertime = (idx: number, field: keyof OvertimeEntry, value: string) => {
        setForm(prev => ({
            ...prev,
            overtimeList: prev.overtimeList.map((e, i) => i === idx ? { ...e, [field]: value } : e),
        }));
    };

    const selectedCfg = useMemo(() => {
        if (!form.routeKey) return null;
        return BUS_LINE_CONFIG[form.routeKey];
    }, [form.routeKey]);

    const currentSeats = parseInt(form.seats) || (selectedCfg?.defaultSeats ?? 0);
    const vehicles = parseInt(form.vehicleCount) || 0;

    // 1趟=来回 ×2
    const regularCapacity = currentSeats * vehicles * (selectedCfg?.trips ?? 0) * 2;
    const overtimeCapacity = form.overtimeList.reduce((sum, e) => {
        const s = parseInt(e.seats) || 0;
        const t = parseInt(e.trips) || 1;
        return sum + s * t * 2;
    }, 0);
    const totalCapacity = regularCapacity + overtimeCapacity;
    const otValidCount = form.overtimeList.filter(e => (parseInt(e.seats) || 0) > 0).length;
    const estimatedEnergy = (vehicles + otValidCount) * (selectedCfg?.dailyEnergyCost ?? 0);

    const canSubmit = form.routeKey && form.passengerCount && form.vehicleCount && form.revenue;

    // 检查是否存在同日同线路记录
    const existingRecord = useMemo(() => {
        if (!form.routeKey || !form.date) return null;
        return history.find(r => r.date === form.date && r.routeKey === form.routeKey) ?? null;
    }, [form.routeKey, form.date, history]);

    const handleSubmit = () => {
        if (!canSubmit || !form.routeKey) return;
        const cfg = BUS_LINE_CONFIG[form.routeKey];
        const count = parseInt(form.passengerCount) || 0;
        const vCount = parseInt(form.vehicleCount) || 0;
        const cap = totalCapacity;
        const energyCost = form.energyCost ? parseFloat(form.energyCost) : estimatedEnergy;
        const overtimeListParsed = form.overtimeList
            .map(e => ({ seats: parseInt(e.seats) || 0, trips: parseInt(e.trips) || 1 }))
            .filter(e => e.seats > 0);
        const record: SubmittedRecord = {
            routeKey: form.routeKey,
            routeName: cfg.name,
            date: form.date,
            passengerCount: count,
            vehicleCount: vCount,
            seats: parseInt(form.seats) || cfg.defaultSeats,
            trips: cfg.trips,
            totalCapacity: cap,
            revenue: parseFloat(form.revenue) || 0,
            energyCost,
            loadRate: cap > 0 ? Math.round((count / cap) * 100) : 0,
            overtimeList: overtimeListParsed,
            notes: form.notes,
            timestamp: new Date().toISOString(),
        };
        upsertRecord(record);     // 同日同线路覆盖
        refreshHistory();
        setSubmitState('success');
        setTimeout(() => {
            setForm(prev => ({
                ...prev,
                routeKey: '',
                passengerCount: '', vehicleCount: '', seats: '',
                revenue: '', energyCost: '', notes: '',
                overtimeList: [],
            }));
            setSubmitState('idle');
        }, 2000);
    };

    const handleDeleteRecord = (idx: number) => {
        deleteRecord(idx);
        refreshHistory();
    };

    return (
        <div className="bg-[#04060d] text-white min-h-screen font-sans antialiased">
            <header className="sticky top-0 z-50 bg-[#060c1c]/90 backdrop-blur-2xl border-b border-white/10">
                <div className="max-w-7xl mx-auto px-4 md:px-8 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => navigate('/')}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600/80 to-cyan-600/80 text-white text-sm font-medium shadow-lg shadow-blue-900/30 hover:shadow-cyan-500/30 hover:scale-105 transition-all cursor-pointer"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            返回指挥大屏
                        </button>
                        <div className="hidden md:block h-6 w-px bg-white/10" />
                        <h1 className="hidden md:block text-lg font-bold tracking-wide bg-gradient-to-r from-gray-100 to-gray-400 bg-clip-text text-transparent">
                            运营数据填报台
                        </h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <CalendarDays className="w-4 h-4 text-gray-500" />
                        <input
                            type="date"
                            value={form.date}
                            onChange={(e) => updateField('date', e.target.value)}
                            className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-sm text-gray-300 focus:outline-none focus:border-blue-500/50 [color-scheme:dark]"
                        />
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 md:px-8 py-6 md:py-10">
                <h1 className="md:hidden text-xl font-bold mb-6 tracking-wide bg-gradient-to-r from-gray-100 to-gray-400 bg-clip-text text-transparent">
                    运营数据填报台
                </h1>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                    {/* 左侧 */}
                    <div className="md:col-span-4 lg:col-span-3 space-y-4">
                        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-5">
                            <h2 className="text-sm font-semibold text-gray-300 mb-4 tracking-wide">选择填报线路</h2>
                            <div className="space-y-3">
                                {routeKeys.map(key => (
                                    <RouteThumb key={key} routeKey={key} isActive={form.routeKey === key} onClick={() => selectRoute(key)} />
                                ))}
                            </div>
                        </div>
                        <div className="hidden md:block">
                            <LivePanel
                                routeKey={form.routeKey as RouteKey | ''}
                                passengerCount={form.passengerCount}
                                vehicleCount={form.vehicleCount}
                                seats={form.seats}
                                overtimeList={form.overtimeList}
                            />
                        </div>
                    </div>

                    {/* 右侧 */}
                    <div className="md:col-span-8 lg:col-span-9 space-y-6">
                        <div className="md:hidden">
                            <LivePanel
                                routeKey={form.routeKey as RouteKey | ''}
                                passengerCount={form.passengerCount}
                                vehicleCount={form.vehicleCount}
                                seats={form.seats}
                                overtimeList={form.overtimeList}
                            />
                        </div>

                        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 md:p-8 shadow-lg shadow-black/20">
                            <div className="flex items-center justify-between mb-2">
                                <h2 className="text-lg font-semibold text-gray-100 tracking-wide">今日运营数据</h2>
                                <div className="text-xs text-gray-500 font-mono">
                                    {form.date === toDateStr(new Date()) ? '今天' : form.date}
                                </div>
                            </div>

                            {/* 同日覆盖提示 */}
                            {existingRecord && (
                                <div className="mb-4 text-[11px] text-amber-400/80 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2 flex items-center gap-2">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    已有 {existingRecord.routeName} {existingRecord.date} 的记录，再次提交将覆盖原数据
                                </div>
                            )}

                            <p className="text-xs text-gray-500 mb-6">
                                {selectedCfg
                                    ? <>正在填报：<span className="text-blue-400 font-medium">{selectedCfg.name}</span> (默认{selectedCfg.defaultSeats}座 · {selectedCfg.fuelType === 'electric' ? '电车' : '油车'} · {selectedCfg.trips}趟/日 · <span className="text-yellow-500">1趟=来回</span>)</>
                                    : '请在左侧选择需要填报的线路'
                                }
                            </p>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <label className="text-xs text-gray-400 font-medium flex items-center gap-2">
                                        <Truck className="w-3.5 h-3.5 text-cyan-400" />
                                        今日出车数 <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        type="number" inputMode="numeric"
                                        value={form.vehicleCount}
                                        onChange={(e) => updateField('vehicleCount', e.target.value)}
                                        placeholder="如：3"
                                        disabled={!form.routeKey}
                                        className={INPUT_CLASS}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs text-gray-400 font-medium flex items-center gap-2">
                                        <Users className="w-3.5 h-3.5 text-purple-400" />
                                        单车座位数 <span className="text-gray-600 text-[10px]">(可改)</span>
                                    </label>
                                    <input
                                        type="number" inputMode="numeric"
                                        value={form.seats}
                                        onChange={(e) => updateField('seats', e.target.value)}
                                        placeholder={selectedCfg ? `默认 ${selectedCfg.defaultSeats}` : '—'}
                                        disabled={!form.routeKey}
                                        className={INPUT_CLASS}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs text-gray-400 font-medium flex items-center gap-2">
                                        <Users className="w-3.5 h-3.5 text-blue-400" />
                                        今日载客人数 <span className="text-red-400">*</span>
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="number" inputMode="numeric"
                                            value={form.passengerCount}
                                            onChange={(e) => updateField('passengerCount', e.target.value)}
                                            placeholder={totalCapacity > 0 ? `总运力 ${totalCapacity}` : '—'}
                                            disabled={!form.routeKey}
                                            className={INPUT_CLASS}
                                        />
                                        {totalCapacity > 0 && form.passengerCount && (
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-gray-500">
                                                {Math.round((parseInt(form.passengerCount) || 0) / totalCapacity * 100)}%
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs text-gray-400 font-medium">
                                        💰 今日营收 (元) <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        type="number" inputMode="decimal"
                                        value={form.revenue}
                                        onChange={(e) => updateField('revenue', e.target.value)}
                                        placeholder={selectedCfg ? `基准 ¥${selectedCfg.baseRevenue.toLocaleString()}` : '—'}
                                        disabled={!form.routeKey}
                                        className={INPUT_CLASS}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs text-gray-400 font-medium flex items-center gap-2">
                                        {selectedCfg?.fuelType === 'electric'
                                            ? <><Zap className="w-3.5 h-3.5 text-emerald-400" /> 能耗成本 (电费)</>
                                            : <><Fuel className="w-3.5 h-3.5 text-orange-400" /> 能耗成本 (油费)</>
                                        }
                                    </label>
                                    <input
                                        type="number" inputMode="decimal"
                                        value={form.energyCost}
                                        onChange={(e) => updateField('energyCost', e.target.value)}
                                        placeholder={estimatedEnergy > 0 ? `不填预估 ¥${estimatedEnergy}` : '—'}
                                        disabled={!form.routeKey}
                                        className={INPUT_CLASS}
                                    />
                                    {form.routeKey && !form.energyCost && estimatedEnergy > 0 && (
                                        <div className="text-[10px] text-yellow-500/70 flex items-center gap-1">
                                            <AlertTriangle className="w-3 h-3" />
                                            自动预估 ¥{estimatedEnergy} (¥{selectedCfg?.dailyEnergyCost}×{vehicles + otValidCount}车)
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs text-gray-400 font-medium">📝 备注</label>
                                    <input
                                        type="text"
                                        value={form.notes}
                                        onChange={(e) => updateField('notes', e.target.value)}
                                        placeholder="如：今日检修停运2班次"
                                        disabled={!form.routeKey}
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </div>

                            {/* 运力汇总行 */}
                            {form.routeKey && vehicles > 0 && (
                                <div className="mt-4 text-[11px] text-cyan-400/80 bg-cyan-500/5 border border-cyan-500/15 rounded-xl px-4 py-2.5 font-mono">
                                    常规运力：{regularCapacity}座 ({vehicles}车×{currentSeats}座×{selectedCfg?.trips}趟×2来回)
                                    {overtimeCapacity > 0 && <> ｜ 加班运力：{overtimeCapacity}座 ({otValidCount}车)</>}
                                    ｜ <span className="text-white font-semibold">总计 {totalCapacity}座</span>
                                </div>
                            )}

                            {/* 加班/增开模块（列表模式） */}
                            {form.routeKey && (
                                <div className="mt-6">
                                    <div className="flex items-center justify-between mb-3">
                                        <span className="text-xs text-gray-400 font-medium">加班/增开车辆</span>
                                        <button
                                            onClick={addOvertime}
                                            className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors cursor-pointer px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20 hover:bg-blue-500/15"
                                        >
                                            <Plus className="w-3.5 h-3.5" />
                                            增加加班车
                                        </button>
                                    </div>

                                    <AnimatePresence>
                                        {form.overtimeList.map((entry, idx) => (
                                            <motion.div
                                                key={idx}
                                                initial={{ opacity: 0, height: 0 }}
                                                animate={{ opacity: 1, height: 'auto' }}
                                                exit={{ opacity: 0, height: 0 }}
                                                className="overflow-hidden"
                                            >
                                                <div className="flex items-center gap-3 p-3 mb-2 rounded-xl bg-blue-500/5 border border-blue-500/15">
                                                    <span className="text-[10px] text-blue-400 font-mono w-8 shrink-0">#{idx + 1}</span>
                                                    <div className="flex-1 space-y-1">
                                                        <label className="text-[10px] text-blue-300">座位数</label>
                                                        <input
                                                            type="number" inputMode="numeric"
                                                            value={entry.seats}
                                                            onChange={(e) => updateOvertime(idx, 'seats', e.target.value)}
                                                            placeholder={selectedCfg ? String(selectedCfg.defaultSeats) : '—'}
                                                            className={INPUT_CLASS + ' !py-2.5'}
                                                        />
                                                    </div>
                                                    <div className="flex-1 space-y-1">
                                                        <label className="text-[10px] text-blue-300">趟数</label>
                                                        <input
                                                            type="number" inputMode="numeric"
                                                            value={entry.trips}
                                                            onChange={(e) => updateOvertime(idx, 'trips', e.target.value)}
                                                            placeholder="1"
                                                            className={INPUT_CLASS + ' !py-2.5'}
                                                        />
                                                    </div>
                                                    <button
                                                        onClick={() => removeOvertime(idx)}
                                                        className="text-red-400/60 hover:text-red-400 transition-colors cursor-pointer mt-4"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </motion.div>
                                        ))}
                                    </AnimatePresence>

                                    {form.overtimeList.length === 0 && (
                                        <div className="text-[10px] text-gray-600 text-center py-2">
                                            暂无加班车 · 点击上方按钮添加
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* 提交按钮 */}
                            <div className="mt-8 flex items-center gap-4">
                                <AnimatePresence mode="wait">
                                    {submitState === 'success' ? (
                                        <motion.div
                                            key="success"
                                            initial={{ opacity: 0, scale: 0.9 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.9 }}
                                            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-sm font-medium"
                                        >
                                            <CheckCircle className="w-4 h-4" />
                                            {existingRecord ? '覆盖成功' : '提交成功'} · 已存入 {form.date}
                                        </motion.div>
                                    ) : (
                                        <motion.button
                                            key="submit"
                                            initial={{ opacity: 0, scale: 0.9 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.9 }}
                                            onClick={handleSubmit}
                                            disabled={!canSubmit}
                                            whileHover={canSubmit ? { scale: 1.03 } : {}}
                                            whileTap={canSubmit ? { scale: 0.97 } : {}}
                                            className={`flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-medium transition-all shadow-lg cursor-pointer ${canSubmit
                                                ? existingRecord
                                                    ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-amber-900/40 hover:shadow-orange-500/30'
                                                    : 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-blue-900/40 hover:shadow-cyan-500/30'
                                                : 'bg-white/5 text-gray-600 border border-white/10 cursor-not-allowed shadow-none'
                                                }`}
                                        >
                                            <Send className="w-4 h-4" />
                                            {existingRecord ? `覆盖更新 (${form.date})` : `提交数据 (${form.date})`}
                                        </motion.button>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>

                        {/* 最近提交记录 */}
                        {history.length > 0 && (
                            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6">
                                <h3 className="text-sm font-semibold text-gray-300 mb-4">最近提交记录</h3>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-xs text-left">
                                        <thead>
                                            <tr className="border-b border-white/5 text-gray-500">
                                                <th className="pb-3 pr-3 font-medium">日期</th>
                                                <th className="pb-3 pr-3 font-medium">线路</th>
                                                <th className="pb-3 pr-3 font-medium">出车</th>
                                                <th className="pb-3 pr-3 font-medium">座位</th>
                                                <th className="pb-3 pr-3 font-medium">人数</th>
                                                <th className="pb-3 pr-3 font-medium">运力</th>
                                                <th className="pb-3 pr-3 font-medium">实载率</th>
                                                <th className="pb-3 pr-3 font-medium">加班</th>
                                                <th className="pb-3 pr-3 font-medium">营收</th>
                                                <th className="pb-3 pr-3 font-medium">能耗</th>
                                                <th className="pb-3 font-medium">操作</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {history.slice(0, 15).map((r, i) => (
                                                <tr key={`${r.date}-${r.routeKey}-${i}`} className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors">
                                                    <td className="py-3 pr-3 text-gray-500 font-mono text-[10px]">{r.date}</td>
                                                    <td className="py-3 pr-3 text-gray-200 font-medium">{r.routeName}</td>
                                                    <td className="py-3 pr-3 text-gray-400">{r.vehicleCount}台</td>
                                                    <td className="py-3 pr-3 text-gray-400">{r.seats}座</td>
                                                    <td className="py-3 pr-3 text-gray-400">{r.passengerCount}</td>
                                                    <td className="py-3 pr-3 text-gray-500 font-mono text-[10px]">{r.totalCapacity}座</td>
                                                    <td className="py-3 pr-3">
                                                        <span className={`font-mono font-medium ${r.loadRate > 100 ? 'text-amber-400' : r.loadRate > 80 ? 'text-emerald-400' : 'text-blue-400'}`}>
                                                            {r.loadRate}%
                                                        </span>
                                                    </td>
                                                    <td className="py-3 pr-3 text-gray-500">
                                                        {r.overtimeList && r.overtimeList.length > 0
                                                            ? <span className="text-blue-400">{r.overtimeList.length}车</span>
                                                            : '—'
                                                        }
                                                    </td>
                                                    <td className="py-3 pr-3 text-gray-400">¥{r.revenue.toLocaleString()}</td>
                                                    <td className="py-3 pr-3 text-gray-400">¥{r.energyCost.toLocaleString()}</td>
                                                    <td className="py-3">
                                                        <button
                                                            onClick={() => handleDeleteRecord(i)}
                                                            className="text-red-400/40 hover:text-red-400 transition-colors cursor-pointer p-1 rounded-lg hover:bg-red-500/10"
                                                            title="删除此记录"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}
