import { motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { HeatmapCell, HeatmapDayCell } from '../../types/heatmap';
import MonthlyHeatmapTooltip from './MonthlyHeatmapTooltip';

type Props = {
    cells: HeatmapCell[];
};

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日'];
const COMPACT_CURRENCY_FORMATTER = new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    notation: 'compact',
    maximumFractionDigits: 1,
});
const SMALL_SCREEN_GAP = 8;
const LARGE_SCREEN_GAP = 12;
const MIN_CELL_SIZE = 56;
const DEFAULT_CELL_SIZE = 120;

function getToneClass(loadRate: number | null, hasData: boolean): string {
    if (!hasData) {
        return 'bg-cyan-400/[0.06] border-white/5 text-gray-500';
    }

    if (loadRate === null || !Number.isFinite(loadRate)) {
        return 'bg-cyan-400/10 border-cyan-300/10 text-cyan-100';
    }

    if (loadRate >= 95) return 'bg-cyan-400/70 border-cyan-200/70 text-white';
    if (loadRate >= 80) return 'bg-cyan-400/52 border-cyan-200/40 text-white';
    if (loadRate >= 60) return 'bg-cyan-400/38 border-cyan-200/30 text-cyan-50';
    if (loadRate >= 40) return 'bg-cyan-400/24 border-cyan-300/20 text-cyan-50';
    return 'bg-cyan-400/14 border-cyan-300/10 text-cyan-100';
}

function formatLoadRate(loadRate: number | null, hasData: boolean): string {
    if (!hasData || loadRate === null || !Number.isFinite(loadRate)) {
        return '--';
    }

    return `${Math.round(loadRate)}%`;
}

function formatRevenue(value: number | null): string {
    if (value === null || !Number.isFinite(value)) {
        return '--';
    }

    return COMPACT_CURRENCY_FORMATTER.format(value);
}

function formatPassengers(value: number | null, hasData: boolean): string {
    if (!hasData || value === null || !Number.isFinite(value)) {
        return '--';
    }

    return `${Math.round(value)}人`;
}

export default function MonthlyHeatmap({ cells }: Props) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const headerRef = useRef<HTMLDivElement | null>(null);
    const [hoveredDay, setHoveredDay] = useState<HeatmapDayCell | null>(null);
    const [activeDateStr, setActiveDateStr] = useState<string | null>(null);
    const [cellSize, setCellSize] = useState(DEFAULT_CELL_SIZE);

    const visibleDateStr = activeDateStr ?? hoveredDay?.dateStr ?? null;
    const rowCount = Math.max(1, Math.ceil(cells.length / 7));
    const rowIndexByDate = useMemo(() => {
        const map = new Map<string, number>();
        cells.forEach((cell, index) => {
            if (cell.kind === 'day') {
                map.set(cell.dateStr, Math.floor(index / 7));
            }
        });
        return map;
    }, [cells]);
    const gapSize = cellSize >= 112 ? LARGE_SCREEN_GAP : SMALL_SCREEN_GAP;
    const gridWidth = cellSize * 7 + gapSize * 6;
    const isCompact = cellSize < 104;
    const isDense = cellSize < 88;

    const visibleCell = useMemo<HeatmapDayCell | null>(() => {
        if (activeDateStr) {
            const found = cells.find((cell) => cell.kind === 'day' && cell.dateStr === activeDateStr);
            return found && found.kind === 'day' ? found : null;
        }

        if (!hoveredDay) {
            return null;
        }

        const found = cells.find((cell) => cell.kind === 'day' && cell.dateStr === hoveredDay.dateStr);
        return found && found.kind === 'day' ? found : hoveredDay;
    }, [activeDateStr, cells, hoveredDay]);

    const visibleIndex = useMemo(() => {
        if (!visibleCell) {
            return -1;
        }

        return cells.findIndex((cell) => cell.kind === 'day' && cell.dateStr === visibleCell.dateStr);
    }, [cells, visibleCell]);

    const visibleRowIndex = visibleCell ? (rowIndexByDate.get(visibleCell.dateStr) ?? 0) : 0;
    const placement = visibleIndex >= 0 && visibleRowIndex <= 1 ? 'bottom' : 'top';
    const alignment = visibleIndex >= 0 && visibleIndex % 7 <= 1 ? 'left' : visibleIndex >= 0 && visibleIndex % 7 >= 5 ? 'right' : 'center';

    useEffect(() => {
        const container = containerRef.current;
        if (!container) {
            return undefined;
        }

        const recalc = () => {
            const nextGap = window.innerWidth >= 768 ? LARGE_SCREEN_GAP : SMALL_SCREEN_GAP;
            const containerWidth = container.clientWidth;
            const containerHeight = container.clientHeight;
            const headerHeight = headerRef.current?.offsetHeight ?? 0;
            const availableHeight = Math.max(containerHeight - headerHeight - 12, 0);
            const widthBound = (containerWidth - nextGap * 6) / 7;
            const heightBound = (availableHeight - nextGap * (rowCount - 1)) / rowCount;
            const nextCellSize = Math.max(MIN_CELL_SIZE, Math.floor(Math.min(widthBound, heightBound)));

            if (Number.isFinite(nextCellSize) && nextCellSize > 0) {
                setCellSize(nextCellSize);
            }
        };

        recalc();

        const observer = new ResizeObserver(recalc);
        observer.observe(container);
        if (headerRef.current) {
            observer.observe(headerRef.current);
        }

        window.addEventListener('resize', recalc);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', recalc);
        };
    }, [rowCount]);

    return (
        <div ref={containerRef} className="relative flex h-full min-h-0 flex-col overflow-visible">
            <div
                ref={headerRef}
                className="mx-auto mb-3 grid text-[10px] font-medium text-gray-500"
                style={{
                    width: `${gridWidth}px`,
                    gridTemplateColumns: `repeat(7, minmax(0, ${cellSize}px))`,
                    columnGap: `${gapSize}px`,
                }}
            >
                {WEEK_LABELS.map(label => (
                    <div key={label} className="text-center">
                        {label}
                    </div>
                ))}
            </div>

            <div
                className="mx-auto grid content-start justify-center overflow-visible"
                style={{
                    width: `${gridWidth}px`,
                    gridTemplateColumns: `repeat(7, minmax(0, ${cellSize}px))`,
                    gap: `${gapSize}px`,
                }}
            >
                {cells.map((cell) => {
                    if (cell.kind === 'placeholder') {
                        return (
                            <div
                                key={cell.key}
                                className="aspect-square rounded-2xl border border-white/5 bg-white/[0.02]"
                            />
                        );
                    }

                    const isVisible = visibleDateStr === cell.dateStr;
                    const toneClass = getToneClass(cell.loadRate, cell.hasData);

                    return (
                        <div key={cell.key} className={`relative overflow-visible ${isVisible ? 'z-[70]' : 'z-0'}`}>
                            <motion.button
                                type="button"
                                whileHover={{ scale: 1.04, zIndex: 50 }}
                                whileTap={{ scale: 0.98 }}
                                onPointerEnter={() => setHoveredDay(cell)}
                                onPointerLeave={() =>
                                    setHoveredDay((current) => (current?.dateStr === cell.dateStr ? null : current))
                                }
                                onClick={() => setActiveDateStr((current) => (current === cell.dateStr ? null : cell.dateStr))}
                                className={`aspect-square relative w-full overflow-hidden rounded-2xl border p-1.5 text-left transition-all duration-200 ${toneClass} ${
                                    isVisible
                                        ? 'ring-2 ring-cyan-300/40 shadow-[0_0_20px_rgba(34,211,238,0.18)]'
                                        : 'shadow-[0_0_0_rgba(0,0,0,0)]'
                                }`}
                            >
                                <div className="flex h-full min-h-0 flex-col justify-between">
                                    <div className="flex items-start justify-between gap-2">
                                        <span className={`${isDense ? 'text-[10px]' : 'text-[11px]'} font-semibold leading-none text-white/65`}>
                                            {cell.day}
                                        </span>
                                        <span className={`${isDense ? 'text-[13px]' : isCompact ? 'text-[16px]' : 'text-[18px]'} font-black leading-none tracking-tight text-white drop-shadow-[0_1px_6px_rgba(8,47,73,0.4)]`}>
                                            {formatLoadRate(cell.loadRate, cell.hasData)}
                                        </span>
                                    </div>

                                    <div className="mt-auto">
                                        {cell.hasData ? (
                                            <div className="rounded-[1rem] border border-white/8 bg-black/10 px-2 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-[2px]">
                                                <div className="truncate text-[11px] font-semibold leading-none text-white/92">
                                                    {formatRevenue(cell.revenue)}
                                                </div>
                                                <div className="mt-1 flex items-center gap-1.5 text-[9px] leading-none text-white/50">
                                                    <span className="inline-block h-1 w-1 rounded-full bg-white/35" />
                                                    <span className="truncate">{formatPassengers(cell.passengers, cell.hasData)}</span>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="rounded-[1rem] border border-dashed border-white/8 bg-black/10 px-2 py-1.5 text-center text-[10px] font-medium leading-none text-white/35 backdrop-blur-[2px]">
                                                未填报
                                            </div>
                                        )}
                                    </div>
                                </div>

                            </motion.button>

                            {isVisible && (
                                <MonthlyHeatmapTooltip
                                    cell={cell}
                                    placement={placement}
                                    alignment={alignment}
                                />
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
