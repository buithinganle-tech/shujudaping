import { Trash2 } from 'lucide-react';
import type { SubmittedRecord } from '../../types/domain';

type OperationFormHistoryProps = {
    history: SubmittedRecord[];
    onDeleteRecord: (idx: number) => void;
};

export function OperationFormHistory({ history, onDeleteRecord }: OperationFormHistoryProps) {
    if (history.length === 0) return null;

    return (
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6">
            <h3 className="text-sm font-semibold text-gray-300 mb-4">最近提交记录</h3>
            <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                    <thead>
                        <tr className="border-b border-white/5 text-gray-500">
                            <th className="pb-3 pr-3 font-medium">日期</th>
                            <th className="pb-3 pr-3 font-medium">线路</th>
                            <th className="pb-3 pr-3 font-medium">出车</th>
                            <th className="pb-3 pr-3 font-medium">座位</th>
                            <th className="pb-3 pr-3 font-medium">人数</th>
                            <th className="pb-3 pr-3 font-medium">运力</th>
                            <th className="pb-3 pr-3 font-medium">实载率</th>
                            <th className="pb-3 pr-3 font-medium">加班</th>
                            <th className="pb-3 pr-3 font-medium">营收</th>
                            <th className="pb-3 pr-3 font-medium">能耗</th>
                            <th className="pb-3 font-medium">操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        {history.slice(0, 15).map((r, i) => (
                            <tr key={`${r.date}-${r.routeKey}-${i}`} className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors">
                                <td className="py-3 pr-3 text-gray-500 font-mono text-[10px]">{r.date}</td>
                                <td className="py-3 pr-3 text-gray-200 font-medium">{r.routeName}</td>
                                <td className="py-3 pr-3 text-gray-400">{r.vehicleCount}辆</td>
                                <td className="py-3 pr-3 text-gray-400">{r.seats}座</td>
                                <td className="py-3 pr-3 text-gray-400">{r.passengerCount}</td>
                                <td className="py-3 pr-3 text-gray-500 font-mono text-[10px]">{r.totalCapacity}座</td>
                                <td className="py-3 pr-3">
                                    <span className={`font-mono font-medium ${r.loadRate > 100 ? 'text-amber-400' : r.loadRate > 80 ? 'text-emerald-400' : 'text-blue-400'}`}>{r.loadRate}%</span>
                                </td>
                                <td className="py-3 pr-3 text-gray-500">
                                    {r.overtimeList && r.overtimeList.length > 0 ? <span className="text-blue-400">{r.overtimeList.length}车</span> : '—'}
                                </td>
                                <td className="py-3 pr-3 text-gray-400">￥{r.revenue.toLocaleString()}</td>
                                <td className="py-3 pr-3 text-gray-400">￥{r.energyCost.toLocaleString()}</td>
                                <td className="py-3">
                                    <button onClick={() => onDeleteRecord(i)} className="text-red-400/40 hover:text-red-400 transition-colors cursor-pointer p-1 rounded-lg hover:bg-red-500/10" title="删除此记录">
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
