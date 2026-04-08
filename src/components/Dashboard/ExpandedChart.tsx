import { useEffect, useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { AnimatePresence, motion } from 'framer-motion';
import { generateTimeSeriesData } from '../../builders/dashboardData';
import type { ChartTab } from '../../types/domain';
import { buildExpandedChartOption } from './options';

type Props = {
    days: number;
    onClose: () => void;
};

export default function ExpandedChart({ days, onClose }: Props) {
    const [activeTab, setActiveTab] = useState<ChartTab>('revenue');

    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [onClose]);

    const data = useMemo(() => generateTimeSeriesData(days), [days]);
    const chartOption = useMemo(() => buildExpandedChartOption(activeTab, data), [activeTab, data]);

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
            <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} />

            <motion.div
                className="relative z-10 w-[90vw] max-w-5xl bg-[#0a1225]/95 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 shadow-2xl shadow-black/50"
                initial={{ scale: 0.85, y: 40, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.85, y: 40, opacity: 0 }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                onClick={(e) => e.stopPropagation()}
            >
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

                <AnimatePresence mode="wait">
                    <motion.div
                        key={activeTab}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                    >
                        <ReactECharts option={chartOption} style={{ height: '450px', width: '100%' }} notMerge={true} />
                    </motion.div>
                </AnimatePresence>

                <div className="text-center mt-4 text-[10px] text-gray-600">
                    点击空白区域或按 ESC 退出
                </div>
            </motion.div>
        </motion.div>
    );
}
