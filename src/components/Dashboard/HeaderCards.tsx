import { useEffect, useMemo, useState } from 'react';
import HeaderProgressCard from './HeaderProgressCard';
import HeaderMetricCard from './HeaderMetricCard';
import HeaderModalDialog from './HeaderModalDialog';
import { buildAreaSparklineOption, buildBarSparklineOption, type HeaderModalKey } from './options';
import { AnimatedNumber, DiffIndicator } from './HeaderAtoms';
import { calculateDiff, calculateYtdRevenue, readSummaryMetrics } from '../../utils/dashboardMetrics';
import { toDateStr } from '../../utils/date';

export default function HeaderCards() {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const dayBeforeYesterday = new Date(today);
    dayBeforeYesterday.setDate(dayBeforeYesterday.getDate() - 2);

    const yesterdayStr = toDateStr(yesterday);
    const dayBeforeYesterdayStr = toDateStr(dayBeforeYesterday);

    const [storageVersion, setStorageVersion] = useState(0);
    const [activeModal, setActiveModal] = useState<HeaderModalKey | null>(null);

    const fullMonthData = useMemo(() => {
        if (!activeModal) return null;
        void storageVersion;

        const d = new Date();
        const year = d.getFullYear();
        const month = d.getMonth();
        const currentDate = d.getDate();

        const dates: string[] = [];
        const series1: number[] = [];
        const series2: number[] = [];

        for (let day = 1; day <= currentDate; day += 1) {
            const dateObj = new Date(year, month, day);
            const ds = toDateStr(dateObj);
            dates.push(`${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`);

            const raw = localStorage.getItem(`daily_summary_${ds}`);
            let parsed = null;
            if (raw) {
                try {
                    parsed = JSON.parse(raw);
                } catch (error) {
                    console.error('Failed to parse daily summary:', error);
                }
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
    }, [activeModal, storageVersion]);

    const globalMetrics = useMemo(() => readSummaryMetrics(yesterdayStr, storageVersion), [yesterdayStr, storageVersion]);
    const dayBeforeGlobal = useMemo(() => readSummaryMetrics(dayBeforeYesterdayStr, storageVersion), [dayBeforeYesterdayStr, storageVersion]);
    const ytdRevenue = useMemo(() => calculateYtdRevenue(yesterdayStr, storageVersion), [yesterdayStr, storageVersion]);

    useEffect(() => {
        const handleSync = () => setStorageVersion((v) => v + 1);
        window.addEventListener('storage', handleSync);
        window.addEventListener('console-data-updated', handleSync);
        return () => {
            window.removeEventListener('storage', handleSync);
            window.removeEventListener('console-data-updated', handleSync);
        };
    }, []);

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

        for (let i = 7; i >= 1; i -= 1) {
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
                } catch (error) {
                    console.error('Failed to parse daily summary:', error);
                    rev.push(0); pax.push(0); boRev.push(0); boPax.push(0); dispatch.push(0);
                }
            } else {
                rev.push(0); pax.push(0); boRev.push(0); boPax.push(0); dispatch.push(0);
            }
        }

        return { rev, pax, boRev, boPax, dispatch, dates };
    }, [globalMetrics]);

    const progressCard = useMemo(() => (
        <HeaderProgressCard progressPercent={progressPercent} ytdRevenue={ytdRevenue} remainingWan={remainingWan} />
    ), [progressPercent, ytdRevenue, remainingWan]);

    const metricRowClass = 'relative z-10 w-full cursor-pointer hover:bg-white/5 p-1 -mx-1 rounded-lg transition-colors group-hover:bg-white/5';
    const metricValueClass = 'w-[65%] pr-2 pointer-events-none';

    return (
        <>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 mb-3">
                {progressCard}

                <div className="group bg-white/5 backdrop-blur-2xl border border-white/10 rounded-xl p-3 shadow-lg shadow-black/20 flex flex-col justify-center relative overflow-hidden hover:border-yellow-400/40 hover:shadow-[0_0_30px_rgba(251,191,36,0.2)] hover:-translate-y-0.5 transition-all duration-300">
                    <div className="absolute -top-8 -right-8 w-24 h-24 bg-yellow-500/10 blur-[30px] rounded-full pointer-events-none transition-all group-hover:bg-yellow-500/25"></div>
                    <HeaderMetricCard
                        title="昨日总营收"
                        rowClassName={metricRowClass}
                        valueClassName={metricValueClass}
                        valueNode={<div className="text-3xl font-bold bg-gradient-to-b from-yellow-100 via-amber-300 to-yellow-600 bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(251,191,36,0.5)] leading-tight">¥<AnimatedNumber value={globalMetrics.todayRevenue} /></div>}
                        diffNode={<DiffIndicator diff={revenueDiff.diff} percent={revenueDiff.percent} isUp={revenueDiff.isUp} unit="元" />}
                        sparklineOption={buildAreaSparklineOption(sparklineData.rev, sparklineData.dates, '#fbbf24', 'rgba(251,191,36,0.4)', '元')}
                        sparklineContainerClassName="absolute right-0 bottom-0 w-[45%] h-10 opacity-80 z-20 pointer-events-none"
                        onClick={() => setActiveModal('revenue')}
                    />
                    <HeaderMetricCard
                        title="昨日总人数"
                        rowClassName="relative z-10 mt-1 w-full cursor-pointer hover:bg-white/5 p-1 -mx-1 rounded-lg transition-colors"
                        valueClassName={metricValueClass}
                        valueNode={<div className="text-lg font-bold text-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.4)] leading-tight"><AnimatedNumber value={globalMetrics.todayPassengers} suffix=" 人" /></div>}
                        diffNode={<DiffIndicator diff={paxDiff.diff} percent={paxDiff.percent} isUp={paxDiff.isUp} unit="人" />}
                        sparklineOption={buildBarSparklineOption(sparklineData.pax, sparklineData.dates, '#34d399', '人')}
                        sparklineContainerClassName="absolute right-0 bottom-0 w-[45%] h-8 opacity-80 z-20 pointer-events-none"
                        onClick={() => setActiveModal('passengers')}
                    />
                </div>

                <div className="group bg-white/5 backdrop-blur-2xl border border-white/10 rounded-xl p-3 shadow-lg shadow-black/20 flex flex-col justify-center relative overflow-hidden hover:border-violet-400/40 hover:shadow-[0_0_30px_rgba(167,139,250,0.2)] hover:-translate-y-0.5 transition-all duration-300">
                    <div className="absolute -top-8 -right-8 w-24 h-24 bg-violet-500/10 blur-[30px] rounded-full pointer-events-none transition-all group-hover:bg-violet-500/25"></div>
                    <HeaderMetricCard
                        title="昨日票房营收"
                        rowClassName={metricRowClass}
                        valueClassName={metricValueClass}
                        valueNode={<div className="text-3xl font-bold bg-gradient-to-b from-violet-100 via-purple-300 to-violet-500 bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(167,139,250,0.5)] leading-tight">¥<AnimatedNumber value={globalMetrics.boxOfficeRevenue} /></div>}
                        diffNode={<DiffIndicator diff={boxOfficeDiff.diff} percent={boxOfficeDiff.percent} isUp={boxOfficeDiff.isUp} unit="元" />}
                        sparklineOption={buildAreaSparklineOption(sparklineData.boRev, sparklineData.dates, '#a78bfa', 'rgba(167,139,250,0.4)', '元')}
                        sparklineContainerClassName="absolute right-0 bottom-0 w-[45%] h-10 opacity-80 z-20 pointer-events-none"
                        onClick={() => setActiveModal('boxOfficeRevenue')}
                    />
                    <HeaderMetricCard
                        title="昨日票房人数"
                        rowClassName="relative z-10 mt-1 w-full cursor-pointer hover:bg-white/5 p-1 -mx-1 rounded-lg transition-colors"
                        valueClassName={metricValueClass}
                        valueNode={<div className="text-lg font-bold text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.4)] leading-tight"><AnimatedNumber value={globalMetrics.boxOfficePassengers} suffix=" 人" /></div>}
                        diffNode={<DiffIndicator diff={boPaxDiff.diff} percent={boPaxDiff.percent} isUp={boPaxDiff.isUp} unit="人" />}
                        sparklineOption={buildBarSparklineOption(sparklineData.boPax, sparklineData.dates, '#22d3ee', '人')}
                        sparklineContainerClassName="absolute right-0 bottom-0 w-[45%] h-8 opacity-80 z-20 pointer-events-none"
                        onClick={() => setActiveModal('boxOfficePassengers')}
                    />
                </div>

                <div className="group bg-white/5 backdrop-blur-2xl border border-white/10 rounded-xl p-3 shadow-lg shadow-black/20 flex flex-col justify-center relative overflow-hidden hover:border-orange-400/40 hover:shadow-[0_0_30px_rgba(251,146,60,0.2)] hover:-translate-y-0.5 transition-all duration-300">
                    <div className="absolute -top-8 -right-8 w-24 h-24 bg-orange-500/10 blur-[30px] rounded-full pointer-events-none transition-all group-hover:bg-orange-500/25"></div>
                    <HeaderMetricCard
                        title="昨日总发班数"
                        rowClassName="relative z-10 flex-1 flex flex-col justify-center w-full cursor-pointer hover:bg-white/5 p-1 -mx-1 rounded-lg transition-colors group-hover:bg-white/5"
                        valueClassName={metricValueClass}
                        valueNode={<div className="text-4xl font-bold text-orange-300 drop-shadow-[0_0_12px_rgba(251,146,60,0.5)] leading-tight"><AnimatedNumber value={globalMetrics.todayDispatch} suffix=" 趟" /></div>}
                        diffNode={<DiffIndicator diff={tripsDiff.diff} percent={tripsDiff.percent} isUp={tripsDiff.isUp} unit="趟" />}
                        sparklineOption={buildBarSparklineOption(sparklineData.dispatch, sparklineData.dates, '#fb923c', '趟')}
                        sparklineContainerClassName="absolute right-0 bottom-0 w-[45%] h-14 opacity-80 z-20 pointer-events-none"
                        onClick={() => setActiveModal('dispatch')}
                    />
                </div>
            </div>

            {activeModal && fullMonthData && (
                <HeaderModalDialog
                    activeModal={activeModal}
                    fullMonthData={fullMonthData}
                    onClose={() => setActiveModal(null)}
                />
            )}
        </>
    );
}
