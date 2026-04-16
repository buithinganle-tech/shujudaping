import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { AlertTriangle, FileSpreadsheet, Trash2, Upload, X } from 'lucide-react';
import {
    ROUTE_DEFS,
    type ParsedImportDiagnostics,
    type ParsedImportRow,
} from '../../utils/excelImportParser';
import type { ImportHistoryItem } from '../../types/domain';

type ExcelImporterViewProps = {
    isDragging: boolean;
    parsed: ParsedImportRow[] | null;
    diagnostics: ParsedImportDiagnostics | null;
    fileName: string;
    importing: boolean;
    importResult: string | null;
    importHistory: ImportHistoryItem[];
    showClearModal: boolean;
    anomalyCount: number;
    onDownloadTemplate: () => void;
    onClearSelection: () => void;
    onDragOver: (e: React.DragEvent) => void;
    onDragLeave: () => void;
    onDrop: (e: React.DragEvent) => void;
    onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onConfirmImport: () => void;
    onOpenClearModal: () => void;
    onCloseClearModal: () => void;
    onConfirmClearAll: () => void;
    onDeleteDate: (dateStr: string) => void;
};

const PAGE_SIZE = 50;

type PaginationControlsProps = {
    page: number;
    totalPages: number;
    onPageChange: (page: number) => void;
};

function PaginationControls({ page, totalPages, onPageChange }: PaginationControlsProps) {
    if (totalPages <= 1) return null;

    return (
        <div className="mt-3 flex items-center justify-end gap-2 text-xs text-gray-400">
            <div className="flex items-center gap-2">
                <button
                    onClick={() => onPageChange(page - 1)}
                    disabled={page <= 1}
                    className="px-3 py-1.5 rounded-lg bg-white/5 text-gray-300 hover:text-white hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-white/5 disabled:hover:text-gray-300 transition-all cursor-pointer"
                >
                    &lt;
                </button>
                <span>{page} / {totalPages}</span>
                <button
                    onClick={() => onPageChange(page + 1)}
                    disabled={page >= totalPages}
                    className="px-3 py-1.5 rounded-lg bg-white/5 text-gray-300 hover:text-white hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-white/5 disabled:hover:text-gray-300 transition-all cursor-pointer"
                >
                    &gt;
                </button>
            </div>
        </div>
    );
}
export function ExcelImporterView(props: ExcelImporterViewProps) {
    const {
        isDragging,
        parsed,
        diagnostics,
        fileName,
        importing,
        importResult,
        importHistory,
        showClearModal,
        anomalyCount,
        onDownloadTemplate,
        onClearSelection,
        onDragOver,
        onDragLeave,
        onDrop,
        onFileSelect,
        onConfirmImport,
        onOpenClearModal,
        onCloseClearModal,
        onConfirmClearAll,
        onDeleteDate,
    } = props;

    const [previewPage, setPreviewPage] = useState(1);
    const [historyPage, setHistoryPage] = useState(1);

    const previewTotalPages = Math.max(1, Math.ceil((parsed?.length ?? 0) / PAGE_SIZE));
    const historyTotalPages = Math.max(1, Math.ceil(importHistory.length / PAGE_SIZE));
    const previewCurrentPage = Math.min(previewPage, previewTotalPages);
    const historyCurrentPage = Math.min(historyPage, historyTotalPages);

    const previewRows = useMemo(() => {
        if (!parsed) return [];
        const start = (previewCurrentPage - 1) * PAGE_SIZE;
        return parsed.slice(start, start + PAGE_SIZE);
    }, [parsed, previewCurrentPage]);

    const historyRows = useMemo(() => {
        const start = (historyCurrentPage - 1) * PAGE_SIZE;
        return importHistory.slice(start, start + PAGE_SIZE);
    }, [importHistory, historyCurrentPage]);

    return (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold tracking-wide flex items-center gap-2"><FileSpreadsheet className="w-5 h-5 text-emerald-400" /> Excel 报表导入</h2>
                <div className="flex items-center gap-2">
                    <button onClick={onDownloadTemplate} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-400 text-xs font-medium hover:bg-blue-600/30 transition-all cursor-pointer">📥 下载新版导入模板</button>
                    {parsed && <button onClick={onClearSelection} className="text-gray-500 hover:text-gray-300 transition-colors p-1 cursor-pointer"><X className="w-4 h-4" /></button>}
                </div>
            </div>

            {!parsed && (
                <div onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop} className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${isDragging ? 'border-emerald-400 bg-emerald-500/10 shadow-[0_0_30px_rgba(52,211,153,0.15)]' : 'border-white/10 hover:border-white/20 hover:bg-white/[0.02]'}`}>
                    <input type="file" accept=".xlsx,.xls,.csv" onChange={onFileSelect} className="hidden" id="excel-file-input" />
                    <label htmlFor="excel-file-input" className="cursor-pointer">
                        <Upload className={`w-8 h-8 mx-auto mb-2 ${isDragging ? 'text-emerald-400' : 'text-gray-600'}`} />
                        <p className="text-sm text-gray-400">拖拽 Excel 到此处，或<span className="text-emerald-400 underline">点击选择文件</span></p>
                        <p className="text-[10px] text-gray-600 mt-1">支持 .xlsx / .xls / .csv · 兼容原始统计表和新版模板</p>
                    </label>
                </div>
            )}

            {parsed && parsed.length > 0 && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
                        <span>📋 {fileName}</span>
                        <span>• 解析到 <strong className="text-white">{parsed.length}</strong> 天数据</span>
                        {anomalyCount > 0 && <span className="text-amber-400 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> {anomalyCount} 处异常（已置0）</span>}
                    </div>
                    {diagnostics && (
                        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 px-4 py-3 text-xs text-gray-300">
                                <div className="text-[11px] uppercase tracking-[0.24em] text-cyan-300/80">Import Diagnostics</div>
                                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                                    <div className="rounded-lg border border-white/8 bg-white/[0.03] px-3 py-2">
                                        <div className="text-[11px] text-gray-500">成功解析</div>
                                        <div className="mt-1 text-base font-semibold text-white">{diagnostics.parsedCount} 天</div>
                                    </div>
                                    <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2">
                                        <div className="text-[11px] text-amber-300/80">日期无法识别</div>
                                        <div className="mt-1 text-base font-semibold text-amber-200">{diagnostics.skippedInvalidDateCount} 行</div>
                                    </div>
                                    <div className="rounded-lg border border-slate-500/20 bg-slate-500/5 px-3 py-2">
                                        <div className="text-[11px] text-slate-400">人数和营收都为 0</div>
                                        <div className="mt-1 text-base font-semibold text-slate-200">{diagnostics.skippedEmptyRowCount} 行</div>
                                    </div>
                                </div>
                            </div>
                            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs text-gray-300">
                                <div className="text-[11px] uppercase tracking-[0.24em] text-gray-500">Reimport Guidance</div>
                                <p className="mt-3 leading-relaxed text-gray-300">
                                    导入器现在按纯日期语义解析 Excel 序列日期。若要修正此前缺失或错位的历史数据，请先点击
                                    <span className="px-1 text-red-300">清空所有记录</span>
                                    ，再用完整统计表重新导入。
                                </p>
                                {diagnostics.samples.length > 0 && (
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {diagnostics.samples.map((sample) => (
                                            <span
                                                key={`${sample.reason}-${sample.lineNumber}-${sample.rawDate}`}
                                                className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] text-gray-400"
                                            >
                                                第 {sample.lineNumber} 行 · {sample.rawDate} · {sample.reason === 'invalid-date' ? '日期未识别' : '空行跳过'}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                    <div className="overflow-x-auto rounded-xl border border-white/10 max-h-[300px]">
                        <table className="w-full text-xs">
                            <thead className="sticky top-0 z-10">
                                <tr className="bg-[#0b1021] text-gray-400">
                                    <th className="text-left p-2.5 whitespace-nowrap">日期</th>
                                    {ROUTE_DEFS.map(route => <th key={route.routeKey} className="text-right p-2.5 whitespace-nowrap" colSpan={2}>{route.label}</th>)}
                                    <th className="text-right p-2.5 whitespace-nowrap text-emerald-400">合计</th>
                                </tr>
                                <tr className="bg-[#0b1021] text-gray-500">
                                    <th className="p-2.5" />
                                    {ROUTE_DEFS.map(route => <><th key={`${route.routeKey}_p`} className="text-right p-1 whitespace-nowrap">人数</th><th key={`${route.routeKey}_r`} className="text-right p-1 whitespace-nowrap">营收</th></>)}
                                    <th />
                                </tr>
                            </thead>
                            <tbody>
                                {previewRows.map((row, idx) => (
                                    <tr key={`${row.date}-${idx}`} className="border-t border-white/[0.03]">
                                        <td className="p-2.5 text-gray-300 whitespace-nowrap">{row.dateLabel}</td>
                                        {row.routes.map(route => <><td key={`${route.routeKey}_p`} className={`p-2.5 text-right font-mono whitespace-nowrap ${route.hasAnomaly ? 'text-amber-400' : 'text-gray-400'} ${route.passengers <= 0 ? 'text-gray-700' : ''}`}>{Math.round(route.passengers)}</td><td key={`${route.routeKey}_r`} className={`p-2.5 text-right font-mono whitespace-nowrap ${route.hasAnomaly ? 'text-amber-400 bg-amber-500/5' : 'text-gray-200'} ${route.revenue <= 0 ? 'text-gray-700' : ''}`}>{route.revenue.toLocaleString()}</td></>)}
                                        <td className="p-2.5 text-right font-mono text-emerald-300">{Math.round(row.totalPassengers)} / {row.totalRevenue.toLocaleString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <PaginationControls
                        page={previewCurrentPage}
                        totalPages={previewTotalPages}
                        onPageChange={setPreviewPage}
                    />

                    <div className="mb-4 flex items-start gap-2 bg-blue-500/10 border border-blue-500/20 text-blue-300 px-4 py-3 rounded-xl text-xs">
                        <span className="text-base leading-none">💕</span>
                        <p className="leading-snug">系统已根据预设运力自动补全实载率。<br /><strong className="text-blue-200">注意：本次导入将智能合并/覆盖同一日期的已有数据。</strong></p>
                    </div>

                    <div className="flex items-center gap-3">
                        <button onClick={onConfirmImport} disabled={importing} className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 text-white font-bold text-sm shadow-lg shadow-emerald-900/40 hover:shadow-emerald-500/30 hover:scale-[1.02] transition-all disabled:opacity-50 cursor-pointer">{importing ? '导入中...' : `✅ 确认导入 ${parsed.length} 天数据`}</button>
                        <button onClick={onClearSelection} className="px-4 py-3 rounded-xl bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-all text-sm cursor-pointer">取消</button>
                    </div>
                </div>
            )}

            {parsed && parsed.length === 0 && (
                <div className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
                    <p>⚠️ 未解析到有效数据，请检查日期格式或查看导入诊断。</p>
                    {diagnostics && (
                        <p className="mt-1 text-xs text-amber-200/80">
                            日期无法识别 {diagnostics.skippedInvalidDateCount} 行，人数和营收都为 0 的空行 {diagnostics.skippedEmptyRowCount} 行。
                        </p>
                    )}
                </div>
            )}
            {importResult && <p className={`text-sm mt-3 ${importResult.startsWith('✅') ? 'text-emerald-400' : 'text-amber-400'}`}>{importResult}</p>}

            {importHistory.length > 0 && (
                <div className="mt-6 pt-5 border-t border-white/10">
                    <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-semibold text-gray-300 flex items-center gap-2">📜 历史导入记录 <span className="text-xs text-gray-500 font-normal">（{importHistory.length} 条）</span></h3>
                        <button onClick={onOpenClearModal} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-medium hover:bg-red-500/20 hover:text-red-300 transition-all cursor-pointer"><Trash2 className="w-3.5 h-3.5" /> 清空所有记录</button>
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-white/10 max-h-[200px]">
                        <table className="w-full text-xs">
                            <thead className="sticky top-0 z-10"><tr className="bg-[#0b1021] text-gray-400"><th className="text-left p-2.5">日期</th><th className="text-right p-2.5">总营收</th><th className="text-right p-2.5">总人数</th><th className="text-right p-2.5">导入时间</th><th className="text-right p-2.5">操作</th></tr></thead>
                            <tbody>
                                {historyRows.map((h, i) => (
                                    <tr key={i} className="border-t border-white/5 hover:bg-white/[0.02]">
                                        <td className="p-2.5 text-gray-300">{h.dateStr}</td>
                                        <td className="p-2.5 text-right font-mono text-yellow-300">￥{h.totalRevenue.toLocaleString()}</td>
                                        <td className="p-2.5 text-right font-mono text-emerald-300">{Math.round(h.totalPassengers)} 人</td>
                                        <td className="p-2.5 text-right text-gray-500">{new Date(h.importedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                                        <td className="p-2.5 text-right"><button onClick={() => onDeleteDate(h.dateStr)} className="text-red-400/50 hover:text-red-400 hover:bg-red-500/10 transition-all p-1 rounded-lg cursor-pointer" title={`删除 ${h.dateStr} 的全部数据`}><Trash2 className="w-3.5 h-3.5" /></button></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <PaginationControls
                        page={historyCurrentPage}
                        totalPages={historyTotalPages}
                        onPageChange={setHistoryPage}
                    />
                </div>
            )}

            <AnimatePresence>
                {showClearModal && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-[#0b1021] border border-white/10 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
                            <h4 className="text-lg font-semibold text-white mb-2">清空全部历史？</h4>
                            <p className="text-sm text-gray-400 mb-6">将删除所有导入记录、日汇总和历史索引，此操作不可恢复。</p>
                            <div className="flex items-center justify-end gap-3">
                                <button onClick={onCloseClearModal} className="px-4 py-2 rounded-lg bg-white/5 text-gray-300 hover:text-white hover:bg-white/10 cursor-pointer">取消</button>
                                <button onClick={onConfirmClearAll} className="px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-400 cursor-pointer">确认清空</button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}


