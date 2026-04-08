import { Fuel, Users, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import { BUS_LINE_CONFIG } from '../../config/dashboard';
import type { RouteKey } from '../../types/domain';

type RouteThumbProps = {
    routeKey: RouteKey;
    isActive: boolean;
    onClick: () => void;
};

export function RouteThumb({ routeKey, isActive, onClick }: RouteThumbProps) {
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
}
