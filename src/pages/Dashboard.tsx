import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Lock, Unlock, Plus } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import HeaderCards from '../components/Dashboard/HeaderCards';
import Ticker from '../components/Dashboard/Ticker';
import RouteCard from '../components/Dashboard/RouteCard';
import RouteDetailModal from '../components/Dashboard/RouteDetailModal';
import Timeline from '../components/Dashboard/Timeline';
import Sidebar from '../components/Dashboard/Sidebar';
import RouteFallback from '../components/RouteFallback';
import { buildRoutesFromConfig } from '../builders/dashboardData';
import { getYesterdayStr } from '../utils/date';
import type { RouteData, RouteKey } from '../types/domain';

const ExpandedChart = lazy(() => import('../components/Dashboard/ExpandedChart'));
const AddWidgetModal = lazy(() => import('../components/AddWidgetModal'));

export default function Dashboard() {
    const [isAdminMode, setIsAdminMode] = useState(false);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [matrixTitle, setMatrixTitle] = useState('自营干线营收矩阵');
    const [routesData, setRoutesData] = useState<RouteData[]>(() => buildRoutesFromConfig(getYesterdayStr()));
    const [expandedDays, setExpandedDays] = useState<number | null>(null);
    const [selectedRouteKey, setSelectedRouteKey] = useState<RouteKey | null>(null);
    const [detailMonth] = useState(() => getYesterdayStr().slice(0, 7));

    useEffect(() => {
        const refresh = () => setRoutesData(buildRoutesFromConfig(getYesterdayStr()));
        window.addEventListener('storage', refresh);
        window.addEventListener('console-data-updated', refresh);
        return () => {
            window.removeEventListener('storage', refresh);
            window.removeEventListener('console-data-updated', refresh);
        };
    }, []);

    const handleRouteNameChange = useCallback((id: RouteKey, newName: string) => {
        setRoutesData(prev => prev.map(route => route.id === id ? { ...route, name: newName } : route));
    }, []);

    const handleOpenRouteDetail = useCallback((route: RouteData) => {
        setSelectedRouteKey(route.id);
    }, []);

    const selectedRouteForDetail = selectedRouteKey
        ? routesData.find(route => route.id === selectedRouteKey) ?? null
        : null;

    const timeButtons = [
        { label: '7D', days: 7 },
        { label: '30D', days: 30 },
        { label: '90D', days: 90 },
    ];

    return (
        <div className="bg-[#04060d] text-white h-screen w-full flex font-sans antialiased overflow-hidden">
            <Sidebar />

            <div className="flex-1 bg-gradient-to-br from-[#070b19]/80 via-[#0b1021]/80 to-[#04060d]/80 overflow-y-auto no-scrollbar relative">
                <div className="absolute top-3 right-4 flex items-center gap-2 z-50">
                    <button
                        onClick={() => setIsAdminMode(!isAdminMode)}
                        className={`p-2 rounded-full flex items-center justify-center transition-all shadow-lg backdrop-blur-md border ${isAdminMode
                            ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50 hover:bg-cyan-500/30'
                            : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-gray-200'
                            }`}
                        title={isAdminMode ? '关闭监控管理模式' : '开启监控管理模式'}
                    >
                        {isAdminMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    </button>
                    {isAdminMode && (
                        <button
                            onClick={() => setIsAddModalOpen(true)}
                            className="p-2 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-full shadow-lg shadow-blue-900/50 hover:shadow-cyan-500/50 hover:scale-105 transition-all text-xs font-medium animate-in slide-in-from-right-2"
                            title="添加数据板块"
                        >
                            <Plus className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>

                {isAdminMode && (
                    <Suspense fallback={<RouteFallback label="Loading admin tools..." variant="overlay" />}>
                        <AddWidgetModal
                            isOpen={isAddModalOpen}
                            onClose={() => setIsAddModalOpen(false)}
                            nextOrder={100}
                        />
                    </Suspense>
                )}

                <div className="max-w-[1920px] mx-auto min-h-full flex flex-col p-4 pt-16 lg:pt-4">
                    <HeaderCards />
                    <Ticker />

                    <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 flex-1 min-h-[400px]">
                        <div className="xl:col-span-3 bg-white/5 backdrop-blur-xl rounded-xl p-4 border border-white/10 shadow-lg shadow-black/20 flex flex-col transition-all hover:shadow-[0_0_20px_rgba(0,0,0,0.4)]">
                            <div className="flex justify-between items-center mb-3">
                                <div className="flex items-center gap-3">
                                    {isAdminMode ? (
                                        <input
                                            type="text"
                                            value={matrixTitle}
                                            onChange={(e) => setMatrixTitle(e.target.value)}
                                            className="text-lg font-semibold tracking-wide bg-transparent border-b border-dashed border-gray-500 focus:outline-none focus:border-blue-400 text-blue-200"
                                        />
                                    ) : (
                                        <h2 className="text-lg font-semibold text-gray-100 tracking-wide">{matrixTitle}</h2>
                                    )}
                                </div>
                                <div className="flex items-center gap-1.5">
                                    {timeButtons.map(tb => (
                                        <button
                                            key={tb.label}
                                            onClick={() => setExpandedDays(tb.days)}
                                            className="px-2 py-1 rounded-md bg-white/5 border border-white/10 text-[10px] text-gray-300 hover:bg-blue-500/15 hover:text-blue-300 hover:border-blue-500/30 transition-all cursor-pointer"
                                        >
                                            {tb.label}
                                        </button>
                                    ))}
                                    <button className="px-3 py-1 rounded-md bg-white/5 border border-white/10 text-[10px] text-gray-300 hover:bg-white/10 hover:text-white hover:border-white/20 transition-colors flex items-center gap-1 cursor-pointer">
                                        全部线路
                                        <span className="opacity-50 text-[8px]">▼</span>
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 flex-1 w-full">
                                {routesData.map(route => (
                                    <RouteCard
                                        key={route.id}
                                        route={route}
                                        isAdminMode={isAdminMode}
                                        onNameChange={handleRouteNameChange}
                                        onOpenDetail={handleOpenRouteDetail}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="xl:col-span-1 h-full">
                            <Timeline />
                        </div>
                    </div>
                </div>
            </div>

            <AnimatePresence>
                {expandedDays !== null && (
                    <Suspense fallback={<RouteFallback label="Loading chart..." variant="overlay" />}>
                        <ExpandedChart
                            days={expandedDays}
                            onClose={() => setExpandedDays(null)}
                        />
                    </Suspense>
                )}
            </AnimatePresence>

            <RouteDetailModal
                route={selectedRouteForDetail}
                isOpen={selectedRouteForDetail !== null}
                displayMonth={detailMonth}
                onClose={() => setSelectedRouteKey(null)}
            />
        </div>
    );
}
