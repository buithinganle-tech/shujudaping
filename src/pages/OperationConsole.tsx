import { Suspense, lazy, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CalendarDays, FileSpreadsheet } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import RouteFallback from '../components/RouteFallback';
import { GlobalMetricsPanel } from '../components/OperationConsole/GlobalMetricsPanel';
import { LivePanel } from '../components/OperationConsole/LivePanel';
import { OperationFormPanel } from '../components/OperationConsole/OperationFormPanel';
import { RouteThumb } from '../components/OperationConsole/RouteThumb';
import { useOperationForm } from '../hooks/useOperationForm';
import type { RouteKey } from '../types/domain';

const ExcelImporter = lazy(() => import('../components/OperationConsole/ExcelImporter').then((module) => ({ default: module.ExcelImporter })));

export default function OperationConsole() {
    const navigate = useNavigate();
    const [showImporter, setShowImporter] = useState(false);
    const {
        routeKeys,
        form,
        submitState,
        history,
        selectedCfg,
        currentSeats,
        vehicles,
        regularCapacity,
        overtimeCapacity,
        totalCapacity,
        otValidCount,
        estimatedEnergy,
        canSubmit,
        existingRecord,
        updateField,
        selectRoute,
        addOvertime,
        removeOvertime,
        updateOvertime,
        handleSubmit,
        handleDeleteRecord,
        refreshHistory,
    } = useOperationForm();

    return (
        <div className="bg-[#04060d] text-white min-h-screen font-sans antialiased">
            <header className="sticky top-0 z-50 bg-[#060c1c]/90 backdrop-blur-2xl border-b border-white/10">
                <div className="max-w-7xl mx-auto px-4 md:px-8 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => navigate('/')}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600/80 to-cyan-600/80 text-white text-sm font-medium shadow-lg shadow-blue-900/30 hover:shadow-cyan-500/30 hover:scale-105 transition-all cursor-pointer"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            回到数据大屏
                        </button>
                        <div className="hidden md:block h-6 w-px bg-white/10" />
                        <h1 className="hidden md:block text-lg font-bold tracking-wide bg-gradient-to-r from-gray-100 to-gray-400 bg-clip-text text-transparent">
                            填报操作台
                        </h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <CalendarDays className="w-4 h-4 text-gray-500" />
                        <input
                            type="date"
                            value={form.date}
                            onChange={(e) => updateField('date', e.target.value)}
                            className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-sm text-gray-300 focus:outline-none focus:border-blue-500/50 [color-scheme:dark]"
                        />
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 md:px-8 py-6 md:py-10">
                <GlobalMetricsPanel />

                <div className="flex items-center justify-between mb-6">
                    <h1 className="md:hidden text-xl font-bold tracking-wide bg-gradient-to-r from-gray-100 to-gray-400 bg-clip-text text-transparent">
                        填报操作台
                    </h1>
                    {!showImporter && (
                        <button
                            onClick={() => setShowImporter(true)}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-emerald-400 text-sm font-medium hover:bg-emerald-600/30 hover:scale-[1.02] transition-all cursor-pointer"
                        >
                            <FileSpreadsheet className="w-4 h-4" />
                            Excel导入
                        </button>
                    )}
                </div>

                <AnimatePresence>
                    {showImporter && (
                        <Suspense fallback={<RouteFallback label="Loading importer..." variant="panel" />}>
                            <ExcelImporter onImportDone={refreshHistory} />
                        </Suspense>
                    )}
                </AnimatePresence>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                    <div className="md:col-span-4 lg:col-span-3 space-y-4">
                        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-5">
                            <h2 className="text-sm font-semibold text-gray-300 mb-4 tracking-wide">公营线路</h2>
                            <div className="space-y-3">
                                {routeKeys.map(routeKey => (
                                    <RouteThumb
                                        key={routeKey}
                                        routeKey={routeKey}
                                        isActive={form.routeKey === routeKey}
                                        onClick={() => selectRoute(routeKey)}
                                    />
                                ))}
                            </div>
                        </div>
                        <div className="hidden md:block">
                            <LivePanel
                                routeKey={form.routeKey as RouteKey | ''}
                                passengerCount={form.passengerCount}
                                vehicleCount={form.vehicleCount}
                                seats={form.seats}
                                overtimeList={form.overtimeList}
                            />
                        </div>
                    </div>

                    <OperationFormPanel
                        form={form}
                        submitState={submitState}
                        selectedCfg={selectedCfg}
                        currentSeats={currentSeats}
                        vehicles={vehicles}
                        regularCapacity={regularCapacity}
                        overtimeCapacity={overtimeCapacity}
                        totalCapacity={totalCapacity}
                        otValidCount={otValidCount}
                        estimatedEnergy={estimatedEnergy}
                        canSubmit={canSubmit}
                        existingRecord={existingRecord}
                        history={history}
                        updateField={updateField}
                        addOvertime={addOvertime}
                        removeOvertime={removeOvertime}
                        updateOvertime={updateOvertime}
                        handleSubmit={handleSubmit}
                        handleDeleteRecord={handleDeleteRecord}
                    />
                </div>
            </main>
        </div>
    );
}

