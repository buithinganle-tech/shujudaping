import { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle, Save } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { DAILY_SUMMARY_PREFIX, loadMetricsFields } from '../../storage/dailySummaryStorage';
import { toDateStr } from '../../utils/date';

export function GlobalMetricsPanel() {
    const getYesterday = () => {
        const d = new Date();
        d.setDate(d.getDate() - 1);
        return toDateStr(d);
    };
    const [metricsDate, setMetricsDate] = useState(getYesterday);
    const storageKey = `${DAILY_SUMMARY_PREFIX}${metricsDate}`;
    const [fields, setFields] = useState({
        quarterlyTarget: '400',
        boxOfficeRevenue: '',
        boxOfficePassengers: '',
        todayDispatch: '',
    });
    const [saveState, setSaveState] = useState<'idle' | 'saved'>('idle');

    /* eslint-disable react-hooks/set-state-in-effect */
    useEffect(() => {
        setFields(loadMetricsFields(storageKey));
        setSaveState('idle');
    }, [storageKey]);
    /* eslint-enable react-hooks/set-state-in-effect */

    const handleChange = (key: keyof typeof fields) => (e: React.ChangeEvent<HTMLInputElement>) => {
        setFields(prev => ({ ...prev, [key]: e.target.value }));
        if (saveState === 'saved') setSaveState('idle');
    };

    const handleSave = () => {
        let existing: Record<string, number> = {};
        const raw = localStorage.getItem(storageKey);
        if (raw) {
            try {
                existing = JSON.parse(raw);
            } catch (error) {
                console.error('Failed to parse daily summary:', error);
            }
        }

        existing.quarterlyTarget = (parseFloat(fields.quarterlyTarget) || 400) * 10000;
        existing.boxOfficeRevenue = parseFloat(fields.boxOfficeRevenue) || 0;
        existing.boxOfficePassengers = parseInt(fields.boxOfficePassengers) || 0;
        existing.todayDispatch = parseInt(fields.todayDispatch) || 0;

        if (existing.todayRevenue === undefined) existing.todayRevenue = 0;
        if (existing.todayPassengers === undefined) existing.todayPassengers = 0;

        localStorage.setItem(storageKey, JSON.stringify(existing));
        window.dispatchEvent(new Event('console-data-updated'));
        window.dispatchEvent(new Event('storage'));
        setSaveState('saved');
        setTimeout(() => setSaveState('idle'), 2500);
    };

    const inputCls = "w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 focus:bg-white/[0.06] transition-all text-sm [color-scheme:dark]";

    return (
        <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-5"
        >
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-gray-200 tracking-wide flex items-center gap-2">
                    📊 昨日核心指标补录
                    <span className="text-xs text-gray-500 font-normal">（票收 · 发班 · 目标额）</span>
                </h2>
                <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-gray-500" />
                    <input
                        type="date"
                        value={metricsDate}
                        onChange={(e) => setMetricsDate(e.target.value)}
                        className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-gray-300 focus:outline-none focus:border-cyan-500/50 [color-scheme:dark]"
                    />
                </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-gray-400">季度总目标</label>
                    <div className="relative">
                        <input type="number" value={fields.quarterlyTarget} onChange={handleChange('quarterlyTarget')} placeholder="400" className={inputCls} />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">万</span>
                    </div>
                </div>
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-gray-400">昨日票房营收</label>
                    <div className="relative">
                        <input type="number" value={fields.boxOfficeRevenue} onChange={handleChange('boxOfficeRevenue')} placeholder="0" className={inputCls} />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">元</span>
                    </div>
                </div>
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-gray-400">昨日票房人数</label>
                    <div className="relative">
                        <input type="number" value={fields.boxOfficePassengers} onChange={handleChange('boxOfficePassengers')} placeholder="0" className={inputCls} />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">人</span>
                    </div>
                </div>
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-gray-400">昨日发班趟次</label>
                    <div className="relative">
                        <input type="number" value={fields.todayDispatch} onChange={handleChange('todayDispatch')} placeholder="0" className={inputCls} />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">趟</span>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-3">
                <button onClick={handleSave}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-semibold text-sm shadow-lg shadow-cyan-900/30 hover:shadow-cyan-500/30 hover:scale-[1.02] transition-all cursor-pointer"
                >
                    <Save className="w-4 h-4" />
                    保存核心指标
                </button>
                <AnimatePresence>
                    {saveState === 'saved' && (
                        <motion.span initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
                            className="flex items-center gap-1 text-emerald-400 text-xs"
                        >
                            <CheckCircle className="w-3.5 h-3.5" /> 已保存并同步大屏
                        </motion.span>
                    )}
                </AnimatePresence>
            </div>
        </motion.div>
    );
}
