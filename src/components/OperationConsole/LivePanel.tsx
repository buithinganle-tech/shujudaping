import { Fuel, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import { BUS_LINE_CONFIG } from '../../config/dashboard';
import type { OvertimeEntryForm, RouteKey } from '../../types/domain';

type LivePanelProps = {
    routeKey: RouteKey | '';
    passengerCount: string;
    vehicleCount: string;
    seats: string;
    overtimeList: OvertimeEntryForm[];
};

export function LivePanel({ routeKey, passengerCount, vehicleCount, seats, overtimeList }: LivePanelProps) {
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
    const overtimeCapacity = overtimeList.reduce((sum, entry) => {
        const otS = parseInt(entry.seats) || 0;
        const otT = parseInt(entry.trips) || 1;
        return sum + otS * otT * 2;
    }, 0);
    const totalCapacity = regularCapacity + overtimeCapacity;
    const loadRate = totalCapacity > 0 ? Math.round((count / totalCapacity) * 100) : 0;
    const isOverload = loadRate > 100;
    const isElectric = cfg.fuelType === 'electric';
    const otVehicleCount = overtimeList.filter(entry => (parseInt(entry.seats) || 0) > 0).length;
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
                    <div className="text-[10px] text-gray-500">今日总供应座位(1趟=来回)</div>
                    <div className="text-2xl font-bold text-blue-300 font-mono">{totalCapacity}</div>
                    <div className="text-[10px] text-gray-600">
                        常规 {regularCapacity} ({v}×{s}座×{cfg.trips}趟)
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
                        实载率{isOverload && ' · 超员'}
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
                    <span>{isElectric ? '电车' : '油车'} · 预估能耗 {estimatedEnergy}</span>
                </div>
            </div>
        </motion.div>
    );
}
