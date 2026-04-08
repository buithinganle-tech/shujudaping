import { useMemo } from 'react';
import { buildRoutesFromConfig } from '../../builders/dashboardData';
import { getYesterdayStr } from '../../utils/date';

export default function Ticker() {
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
}
