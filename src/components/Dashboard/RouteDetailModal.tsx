import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { buildRouteHeatmapData } from '../../builders/routeHeatmapData';
import { buildRouteMonthSummary } from '../../builders/routeMonthSummary';
import { getYesterdayStr } from '../../utils/date';
import type { RouteData } from '../../types/domain';
import MonthSummaryPanel from './MonthSummaryPanel';
import MonthlyHeatmap from './MonthlyHeatmap';

type Props = {
    route: RouteData | null;
    isOpen: boolean;
    displayMonth?: string;
    onClose: () => void;
};

function formatMonthLabel(monthKey: string): string {
    const [year, month] = monthKey.split('-');
    return `${year}年${Number(month)}月`;
}

function normalizeMonth(monthKey: string): string {
    const [yearStr, monthStr] = monthKey.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);

    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
        return getDefaultMonth();
    }

    return `${year}-${String(month).padStart(2, '0')}`;
}

function getDefaultMonth(displayMonth?: string): string {
    if (displayMonth) {
        return normalizeMonth(displayMonth);
    }

    const [year, month] = getYesterdayStr().split('-');
    return `${year}-${month}`;
}

function shiftMonth(monthKey: string, delta: number): string {
    const [yearStr, monthStr] = monthKey.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const baseDate = Number.isInteger(year) && Number.isInteger(month)
        ? new Date(year, month - 1, 1)
        : new Date();

    baseDate.setMonth(baseDate.getMonth() + delta);
    return `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}`;
}

export default function RouteDetailModal({ route, isOpen, displayMonth, onClose }: Props) {
    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    return (
        <AnimatePresence>
            {isOpen && route && (
                <RouteDetailModalContent
                    key={`${route.id}-${displayMonth ?? 'default'}`}
                    route={route}
                    displayMonth={displayMonth}
                    onClose={onClose}
                />
            )}
        </AnimatePresence>
    );
}

type ContentProps = {
    route: RouteData;
    displayMonth?: string;
    onClose: () => void;
};

function RouteDetailModalContent({ route, displayMonth, onClose }: ContentProps) {
    const [activeTab, setActiveTab] = useState<'heatmap'>('heatmap');
    const [activeMonth, setActiveMonth] = useState(() => getDefaultMonth(displayMonth));
    const yesterdayMonth = getYesterdayStr().slice(0, 7);
    const isNextMonthDisabled = activeMonth >= yesterdayMonth;

    const heatmapCells = useMemo(() => {
        return buildRouteHeatmapData(route.id, route.fuelType, activeMonth);
    }, [route.id, route.fuelType, activeMonth]);

    const monthSummary = useMemo(() => {
        return buildRouteMonthSummary(route.id, route.fuelType, activeMonth);
    }, [route.id, route.fuelType, activeMonth]);

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 backdrop-blur-md lg:p-10"
            onClick={onClose}
        >
            <motion.div
                initial={{ scale: 0.95, opacity: 0, y: 24 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.95, opacity: 0, y: 24 }}
                transition={{ type: 'spring', stiffness: 300, damping: 28 }}
                className="relative flex h-[86vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0a1225]/96 shadow-2xl shadow-black/60"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-4 border-b border-white/10 bg-white/5 px-5 py-4 backdrop-blur-md">
                    <div className="min-w-0">
                        <div className="text-lg font-semibold text-white">{route.name}</div>
                        <div className="mt-1 flex items-center gap-2 text-xs text-gray-400">
                            <button
                                type="button"
                                onClick={() => setActiveMonth(prev => shiftMonth(prev, -1))}
                                className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-gray-300 transition-colors hover:bg-white/10 hover:text-white"
                                aria-label="Previous month"
                            >
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="15 18 9 12 15 6" />
                                </svg>
                            </button>
                            <span className="whitespace-nowrap">
                                {formatMonthLabel(activeMonth)} · 月度热力图
                            </span>
                            <button
                                type="button"
                                onClick={() => {
                                    if (!isNextMonthDisabled) {
                                        setActiveMonth(prev => shiftMonth(prev, 1));
                                    }
                                }}
                                disabled={isNextMonthDisabled}
                                className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-gray-300 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                                aria-label="Next month"
                            >
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="9 18 15 12 9 6" />
                                </svg>
                            </button>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="rounded-full bg-white/5 p-2 text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
                        aria-label="Close route detail"
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                <div className="flex items-center gap-2 border-b border-white/10 px-5 py-3">
                    <button
                        type="button"
                        onClick={() => setActiveTab('heatmap')}
                        className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-all ${
                            activeTab === 'heatmap'
                                ? 'border-cyan-400/40 bg-cyan-400/15 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.15)]'
                                : 'border-transparent bg-white/5 text-gray-400 hover:bg-white/10 hover:text-gray-200'
                        }`}
                    >
                        月度热力图
                    </button>
                </div>

                <div className="flex-1 min-h-0 overflow-hidden p-5">
                    {activeTab === 'heatmap' && (
                        <div className="grid h-full min-h-0 grid-cols-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
                            <div className="min-h-0">
                                <MonthSummaryPanel summary={monthSummary} monthLabel={formatMonthLabel(activeMonth)} />
                            </div>
                            <div className="min-h-0">
                                <MonthlyHeatmap cells={heatmapCells} />
                            </div>
                        </div>
                    )}
                </div>
            </motion.div>
        </motion.div>
    );
}
