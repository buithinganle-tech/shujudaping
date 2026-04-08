import { AnimatePresence, motion } from 'framer-motion';
import ReactECharts from 'echarts-for-react';
import { buildHeaderModalOption, type HeaderModalData, type HeaderModalKey } from './options';

type Props = {
    activeModal: HeaderModalKey;
    fullMonthData: HeaderModalData;
    onClose: () => void;
};

export default function HeaderModalDialog({ activeModal, fullMonthData, onClose }: Props) {
    const modalChartOption = buildHeaderModalOption(activeModal, fullMonthData);

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 lg:p-12"
                onClick={onClose}
            >
                <motion.div
                    initial={{ scale: 0.95, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.95, opacity: 0, y: 20 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    className="bg-[#0b1021]/90 border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.8)] rounded-2xl w-full max-w-5xl h-[70vh] flex flex-col overflow-hidden relative"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="flex justify-between items-center px-6 py-4 border-b border-white/10 bg-white/5 backdrop-blur-md z-10">
                        <h2 className="text-xl font-bold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent flex items-center gap-2">
                            {activeModal === 'revenue' && '总营收趋势 (本月至今)'}
                            {activeModal === 'passengers' && '总人数趋势 (本月至今)'}
                            {activeModal === 'boxOfficeRevenue' && '系统营收 vs 票房营收占比分析 (本月至今)'}
                            {activeModal === 'boxOfficePassengers' && '系统人数 vs 票房人数占比分析 (本月至今)'}
                            {activeModal === 'dispatch' && '发班车次走势 (本月至今)'}
                        </h2>
                        <button
                            onClick={onClose}
                            className="p-2 rounded-full bg-white/5 hover:bg-red-500/20 text-gray-400 hover:text-red-400 transition-colors"
                        >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                    </div>

                    <div className="flex-1 p-6 w-full h-full min-h-0 relative z-0">
                        <ReactECharts option={modalChartOption} style={{ height: '100%', width: '100%' }} />
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
}
