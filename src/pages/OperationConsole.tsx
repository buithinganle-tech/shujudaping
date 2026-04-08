import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Zap, Fuel, Users, Send, CheckCircle, AlertTriangle, Truck, Plus, Trash2, CalendarDays, Upload, FileSpreadsheet, X, Save } from 'lucide-react';
import { BUS_LINE_CONFIG } from '../config/dashboard';
import { toDateStr } from '../utils/date';
import { motion, AnimatePresence } from 'framer-motion';
import * as XLSX from 'xlsx';
import type {
    RouteKey,
    SubmittedRecord,
    RouteFormData as FormData,
    OvertimeEntryForm,
    ParsedRouteData,
    ParsedRow,
    ImportHistoryItem,
} from '../types/domain';

type ParsedImportRow = Omit<ParsedRow, 'date'> & {
    date: string;
    dateStr: string;
};

type MetricsFieldValues = {
    quarterlyTarget: string;
    boxOfficeRevenue: string;
    boxOfficePassengers: string;
    todayDispatch: string;
};

// ============================================================
// 类型定义（导入自 src/types/domain.ts）
// ============================================================
// FormData, SubmittedRecord, OvertimeEntry, ParsedRouteData, ParsedRow, ImportHistoryItem 已统一定义在 domain.ts

const STORAGE_KEY = 'operation_console_records';

function loadRecords(): SubmittedRecord[] {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (error) {
        console.error('Failed to load console records:', error);
        return [];
    }
}

// 同日同线路覆盖（upsert）
function upsertRecord(record: SubmittedRecord) {
    const records = loadRecords();
    const existIdx = records.findIndex(r => r.date === record.date && r.routeKey === record.routeKey);
    if (existIdx >= 0) {
        records[existIdx] = record;   // 覆盖
    } else {
        records.unshift(record);       // 新增到头部
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 200)));
    window.dispatchEvent(new Event('console-data-updated'));
}

function deleteRecord(idx: number) {
    const records = loadRecords();
    records.splice(idx, 1);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    window.dispatchEvent(new Event('console-data-updated'));
}

const INPUT_CLASS = "w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 focus:bg-white/[0.06] transition-all disabled:opacity-40 disabled:cursor-not-allowed text-sm";

// ============================================================
// Excel V2 — 基于『2026公营车营收统计表』一站两列精确解析
// ============================================================

// 严格按照『2026公营车营收统计表』物理列位置
// A=日期(0), B=星期(1, skip), C/D=湘乡, E/F=花石, G/H=石鼓, I/J=201, K/L=黄花
const ROUTE_DEFS: { routeKey: RouteKey; label: string }[] = [
    { routeKey: 'xiangxiang', label: '湘乡' },
    { routeKey: 'huashi', label: '花石' },
    { routeKey: 'shigu', label: '石鼓' },
    { routeKey: 'route201', label: '201路' },
    { routeKey: 'huanghua', label: '黄花机场' },
];

const COL_MAP: { routeKey: RouteKey; paxCol: number; revCol: number }[] = [
    { routeKey: 'xiangxiang', paxCol: 2, revCol: 3 },   // C/D
    { routeKey: 'huashi', paxCol: 4, revCol: 5 },   // E/F
    { routeKey: 'shigu', paxCol: 6, revCol: 7 },   // G/H
    { routeKey: 'route201', paxCol: 8, revCol: 9 },   // I/J
    { routeKey: 'huanghua', paxCol: 10, revCol: 11 },  // K/L
];

const HEADER_SKIP = 3; // 跳过前3行（标题行 + 线路名行 + 人数/营收子表头行）

// ParsedRouteData, ParsedRow 已统一定义在 domain.ts

function parseExcelDate(raw: unknown): string | null {
    // Case 1: Excel serial number (e.g. 46023 = 2026-01-01)
    if (typeof raw === 'number' && raw > 40000 && raw < 60000) {
        // 使用用户指定的公式：(serial - 25569) * 86400 * 1000
        const d = new Date((raw - 25569) * 86400 * 1000);
        // 强制 +8 小时偏移，防止本地时区(或UTC转换)导致的 "退后一天" 错位
        d.setHours(d.getHours() + 8);
        const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
        return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
    // Case 2: JS Date object (fallback)
    if (raw instanceof Date) {
        const d = new Date(raw.getTime());
        d.setHours(d.getHours() + 8);
        const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
        return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
    const s = String(raw ?? '').trim();
    // Case 3: Chinese format "X月Y日"
    const cm = s.match(/(\d{1,2})月(\d{1,2})日?/);
    if (cm) {
        const month = parseInt(cm[1]), day = parseInt(cm[2]);
        const year = new Date().getFullYear();
        if (month >= 1 && month <= 12 && day >= 1 && day <= 31)
            return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
    // Case 4: ISO format YYYY-MM-DD
    const iso = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (iso) return `${iso[1]}-${String(parseInt(iso[2])).padStart(2, '0')}-${String(parseInt(iso[3])).padStart(2, '0')}`;
    return null;
}

function safeNum(v: unknown): { value: number; anomaly: boolean } {
    if (v === null || v === undefined || v === '') return { value: 0, anomaly: false };
    const n = Number(v);
    if (isNaN(n)) return { value: 0, anomaly: true };
    return { value: Math.round(n * 100) / 100, anomaly: false };
}



function parseExcelFile(file: File): Promise<ParsedImportRow[]> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const data = new Uint8Array(evt.target!.result as ArrayBuffer);
                const wb = XLSX.read(data, { type: 'array' }); // 移除 cellDates: true, 确保获取原始 serial num
                const ws = wb.Sheets[wb.SheetNames[0]];
                const raw: unknown[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });

                console.log(`[Excel解析] 总行数: ${raw.length}, 跳过前 ${HEADER_SKIP} 行。`);

                // 增加验证 Log：打印前 3 行的数据
                for (let k = HEADER_SKIP; k < Math.min(raw.length, HEADER_SKIP + 3); k++) {
                    const r = raw[k];
                    if (!r || !r[0]) continue;
                    const dateStr = parseExcelDate(r[0]);
                    const revSum = COL_MAP.map(cfg => safeNum(r[cfg.revCol]).value).reduce((a, b) => a + b, 0);
                    console.log(`[Excel解析验证] 行号 ${k + 1} | 原始日期单元格内容: ${r[0]} | 转换后的日期: ${dateStr} | 该行营收总额: ¥${revSum}`);
                }

                const results: ParsedImportRow[] = [];
                const errors: string[] = [];

                for (let i = HEADER_SKIP; i < raw.length; i++) {
                    const row = raw[i];
                    if (!row || !row[0]) continue;

                    const dateLabel = String(row[0]).trim();
                    if (dateLabel.includes('包车') || dateLabel.includes('合计') || dateLabel.includes('总')
                        || dateLabel.includes('日期') || dateLabel.includes('湘潭')
                        || dateLabel.includes('人数') || dateLabel.includes('营收')
                        || dateLabel.includes('线路')) continue;

                    const dateStr = parseExcelDate(row[0]);
                    if (!dateStr) {
                        console.warn(`[Excel解析] 第${i + 1}行日期无法识别: "${dateLabel}" (type=${typeof row[0]})`);
                        continue;
                    }

                    const routeData: ParsedRouteData[] = COL_MAP.map(cfg => {
                        const pax = safeNum(row[cfg.paxCol]);
                        const rev = safeNum(row[cfg.revCol]);
                        const def = ROUTE_DEFS.find(d => d.routeKey === cfg.routeKey)!;
                        if (pax.anomaly) errors.push(`第${i + 1}行 ${def.label}人数列(${String.fromCharCode(65 + cfg.paxCol)}) 非数字: "${row[cfg.paxCol]}"`);
                        if (rev.anomaly) errors.push(`第${i + 1}行 ${def.label}营收列(${String.fromCharCode(65 + cfg.revCol)}) 非数字: "${row[cfg.revCol]}"`);
                        return {
                            routeKey: cfg.routeKey,
                            label: def.label,
                            passengers: pax.value,
                            revenue: rev.value,
                            hasAnomaly: pax.anomaly || rev.anomaly,
                        };
                    });

                    const totalRevenue = routeData.reduce((s, r) => s + r.revenue, 0);
                    const totalPassengers = routeData.reduce((s, r) => s + r.passengers, 0);
                    // 跳过全0行（未来空白日期）
                    if (totalRevenue === 0 && totalPassengers === 0) continue;
                    results.push({ date: dateStr, dateStr, dateLabel, routes: routeData, totalRevenue, totalPassengers });
                }

                if (errors.length > 0) {
                    console.warn(`[Excel解析] ${errors.length} 处数据异常（已自动置0）:`);
                    errors.forEach(e => console.warn('  ⚠', e));
                }
                console.log(`[Excel解析] 成功解析 ${results.length} 天数据`);

                resolve(results);
            } catch (e) {
                console.error('[Excel解析] 致命错误:', e);
                reject(e);
            }
        };
        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
    });
}

function downloadTemplate() {
    const header1 = ['日期', '星期', '湘乡线', '', '花石线', '', '石鼓线', '', '201线', '', '黄花机场', ''];
    const header2 = ['', '', '人数', '营收', '人数', '营收', '人数', '营收', '人数', '营收', '人数', '营收'];
    const sample1 = ['3月1日', '星期六', 174, 2385, 193, 3810, 185, 4585, 0, 1727, 55, 3272];
    const sample2 = ['3月2日', '星期日', 195, 2767, 189, 3710, 277, 6665, 0, 1962, 66, 3982];
    const ws = XLSX.utils.aoa_to_sheet([header1, header2, sample1, sample2]);
    ws['!merges'] = [
        { s: { r: 0, c: 2 }, e: { r: 0, c: 3 } },
        { s: { r: 0, c: 4 }, e: { r: 0, c: 5 } },
        { s: { r: 0, c: 6 }, e: { r: 0, c: 7 } },
        { s: { r: 0, c: 8 }, e: { r: 0, c: 9 } },
        { s: { r: 0, c: 10 }, e: { r: 0, c: 11 } },
    ];
    ws['!cols'] = [{ wch: 10 }, { wch: 8 }, ...Array(10).fill({ wch: 8 })];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '导入模板');
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'binary' });
    // Convert binary string to ArrayBuffer
    const buf = new ArrayBuffer(wbout.length);
    const view = new Uint8Array(buf);
    for (let i = 0; i < wbout.length; i++) view[i] = wbout.charCodeAt(i) & 0xFF;
    const blob = new Blob([buf], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '公营车营收导入模板.xlsx';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
}

/** 写入 daily_summary 供 Dashboard 全局指标卡片读取 */
function writeDailySummary(dateStr: string, totalRev: number, totalPax: number) {
    const key = `daily_summary_${dateStr}`;
    const existing = localStorage.getItem(key);
    let obj: Record<string, number> = {};
    if (existing) {
        try {
            obj = JSON.parse(existing);
        } catch (error) {
            console.error('Failed to parse daily summary:', error);
        }
    }
    obj.todayRevenue = totalRev;
    obj.todayPassengers = totalPax;
    if (!obj.quarterlyTarget) obj.quarterlyTarget = 20000000;
    if (!obj.boxOfficeRevenue) obj.boxOfficeRevenue = 0;
    if (!obj.boxOfficePassengers) obj.boxOfficePassengers = 0;
    if (!obj.todayDispatch) obj.todayDispatch = 0;
    localStorage.setItem(key, JSON.stringify(obj));
}

/** 删除某日期的全部数据（线路记录 + 全局汇总） */
function purgeDate(dateStr: string) {
    // 1. 从 operation_console_records 中移除该日期所有记录
    const records = loadRecords();
    const filtered = records.filter(r => r.date !== dateStr);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    // 2. 删除 daily_summary
    localStorage.removeItem(`daily_summary_${dateStr}`);
    // 3. 触发 Dashboard 刷新
    window.dispatchEvent(new Event('console-data-updated'));
    window.dispatchEvent(new Event('storage'));
}

// 导入历史追踪键
const IMPORT_HISTORY_KEY = 'excel_import_history';
// ImportHistoryItem 已统一定义在 domain.ts
function loadImportHistory(): ImportHistoryItem[] {
    try {
        const r = localStorage.getItem(IMPORT_HISTORY_KEY);
        return r ? JSON.parse(r) : [];
    } catch (error) {
        console.error('Failed to load import history:', error);
        return [];
    }
}
function saveImportHistory(items: ImportHistoryItem[]) {
    localStorage.setItem(IMPORT_HISTORY_KEY, JSON.stringify(items.slice(0, 500)));
}

function loadMetricsFields(storageKey: string): MetricsFieldValues {
    const defaults: MetricsFieldValues = {
        quarterlyTarget: '400',
        boxOfficeRevenue: '',
        boxOfficePassengers: '',
        todayDispatch: '',
    };

    const raw = localStorage.getItem(storageKey);
    if (!raw) return defaults;

    try {
        const obj = JSON.parse(raw);
        return {
            quarterlyTarget: obj.quarterlyTarget ? String(Math.round(Number(obj.quarterlyTarget) / 10000)) : '400',
            boxOfficeRevenue: obj.boxOfficeRevenue ? String(obj.boxOfficeRevenue) : '',
            boxOfficePassengers: obj.boxOfficePassengers ? String(obj.boxOfficePassengers) : '',
            todayDispatch: obj.todayDispatch ? String(obj.todayDispatch) : '',
        };
    } catch (error) {
        console.error('Failed to parse daily summary:', error);
        return defaults;
    }
}

function ExcelImporter({ onImportDone }: { onImportDone: () => void }) {
    const [isDragging, setIsDragging] = useState(false);
    const [parsed, setParsed] = useState<ParsedImportRow[] | null>(null);
    const [fileName, setFileName] = useState('');
    const [importing, setImporting] = useState(false);
    const [importResult, setImportResult] = useState<string | null>(null);
    const [importHistory, setImportHistory] = useState<ImportHistoryItem[]>(() => loadImportHistory());
    const [showClearModal, setShowClearModal] = useState(false);

    const refreshImportHistory = useCallback(() => setImportHistory(loadImportHistory()), []);

    const handleClearAllHistory = useCallback(() => {
        const keys = Object.keys(localStorage);
        keys.forEach(k => {
            if (k.startsWith('daily_summary_') || k === STORAGE_KEY || k === IMPORT_HISTORY_KEY) {
                localStorage.removeItem(k);
            }
        });
        refreshImportHistory();
        setShowClearModal(false);
        setImportResult('✅ 历史数据已全部清空！');
        onImportDone();
        window.dispatchEvent(new Event('console-data-updated'));
        window.dispatchEvent(new Event('storage'));
    }, [refreshImportHistory, onImportDone]);

    const handleFile = useCallback(async (file: File) => {
        setFileName(file.name);
        setImportResult(null);
        try {
            const data = await parseExcelFile(file);
            setParsed(data);
        } catch (error) {
            console.error('Failed to parse uploaded Excel file:', error);
            setParsed(null);
            setImportResult('⚠️ 文件解析失败，请检查文件格式');
        }
    }, []);

    const onDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault(); setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) handleFile(file);
    }, [handleFile]);

    const onFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) handleFile(file);
    }, [handleFile]);

    const handleConfirmImport = useCallback(() => {
        if (!parsed || parsed.length === 0) return;
        setImporting(true);

        let routeCount = 0;
        const historyItems: ImportHistoryItem[] = [];

        for (const row of parsed) {
            // 写入各线路到 operation_console_records
            for (const rd of row.routes) {
                const cfg = BUS_LINE_CONFIG[rd.routeKey];
                const vCount = cfg.defaultVehicles;
                const regularCap = vCount * cfg.defaultSeats * cfg.trips * 2;
                const ot = cfg.overtimeVehicles;
                const overtimeCap = ot ? ot.count * ot.seats * ot.trips * 2 : 0;
                const totalCap = regularCap + overtimeCap;
                const pax = Math.round(rd.passengers);
                const lr = totalCap > 0 ? Math.round((pax / totalCap) * 100) : 0;
                const overtimeList = ot
                    ? Array.from({ length: ot.count }, () => ({ seats: ot.seats, trips: ot.trips }))
                    : [];
                const record: SubmittedRecord = {
                    routeKey: rd.routeKey,
                    routeName: cfg.name,
                    date: row.date,
                    passengerCount: pax,
                    vehicleCount: vCount,
                    seats: cfg.defaultSeats,
                    trips: cfg.trips,
                    totalCapacity: totalCap,
                    revenue: rd.revenue,
                    energyCost: 0,
                    loadRate: lr,
                    overtimeList,
                    notes: 'Excel导入',
                    timestamp: new Date().toISOString(),
                };
                upsertRecord(record);
                routeCount++;
            }

            // 写入 daily_summary 供 Dashboard 大卡片使用
            writeDailySummary(row.dateStr, row.totalRevenue, row.totalPassengers);

            historyItems.push({
                dateStr: row.dateStr,
                totalRevenue: row.totalRevenue,
                totalPassengers: row.totalPassengers,
                importedAt: new Date().toISOString(),
            });
        }

        // 保存导入历史
        const existing = loadImportHistory();
        const merged = [...historyItems, ...existing.filter(h => !historyItems.some(n => n.dateStr === h.dateStr))];
        saveImportHistory(merged);
        refreshImportHistory();

        setImporting(false);
        setImportResult(`✅ 成功导入 ${parsed.length} 天 × ${routeCount} 条记录，大屏已同步！`);
        onImportDone();
    }, [parsed, onImportDone, refreshImportHistory]);

    const handleDeleteDate = useCallback((dateStr: string) => {
        if (!confirm(`确定要删除 ${dateStr} 的全部数据吗？\n此操作不可恢复！`)) return;
        purgeDate(dateStr);
        const hist = loadImportHistory().filter(h => h.dateStr !== dateStr);
        saveImportHistory(hist);
        refreshImportHistory();
        onImportDone();
    }, [onImportDone, refreshImportHistory]);

    const anomalyCount = parsed?.reduce((s, r) => s + r.routes.filter(x => x.hasAnomaly).length, 0) ?? 0;

    return (
        <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 mb-6"
        >
            {/* 头部 */}
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold tracking-wide flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                    Excel 报表导入
                </h2>
                <div className="flex items-center gap-2">
                    <button onClick={downloadTemplate}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-400 text-xs font-medium hover:bg-blue-600/30 transition-all cursor-pointer">
                        ⬇ 下载新版导入模板
                    </button>
                    {parsed && (
                        <button onClick={() => { setParsed(null); setFileName(''); setImportResult(null); }}
                            className="text-gray-500 hover:text-gray-300 transition-colors p-1 cursor-pointer">
                            <X className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* 拖拽上传区 */}
            {!parsed && (
                <div
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={onDrop}
                    className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer
                        ${isDragging
                            ? 'border-emerald-400 bg-emerald-500/10 shadow-[0_0_30px_rgba(52,211,153,0.15)]'
                            : 'border-white/10 hover:border-white/20 hover:bg-white/[0.02]'
                        }`}
                >
                    <input type="file" accept=".xlsx,.xls,.csv" onChange={onFileSelect}
                        className="hidden" id="excel-file-input" />
                    <label htmlFor="excel-file-input" className="cursor-pointer">
                        <Upload className={`w-8 h-8 mx-auto mb-2 ${isDragging ? 'text-emerald-400' : 'text-gray-600'}`} />
                        <p className="text-sm text-gray-400">
                            拖拽 Excel 到此处，或 <span className="text-emerald-400 underline">点击选择文件</span>
                        </p>
                        <p className="text-[10px] text-gray-600 mt-1">支持 .xlsx / .xls / .csv · 兼容原始统计表和新版模板</p>
                    </label>
                </div>
            )}

            {/* 解析预览表 */}
            {parsed && parsed.length > 0 && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
                        <span>📄 {fileName}</span>
                        <span>• 解析到 <strong className="text-white">{parsed.length}</strong> 天数据</span>
                        {anomalyCount > 0 && (
                            <span className="text-amber-400 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> {anomalyCount} 处异常（已置0）
                            </span>
                        )}
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-white/10 max-h-[300px]">
                        <table className="w-full text-xs">
                            <thead className="sticky top-0 z-10">
                                <tr className="bg-[#0b1021] text-gray-400">
                                    <th className="text-left p-2.5 whitespace-nowrap">日期</th>
                                    {ROUTE_DEFS.map(r => (
                                        <th key={r.routeKey} className="text-right p-2.5 whitespace-nowrap" colSpan={2}>{r.label}</th>
                                    ))}
                                    <th className="text-right p-2.5 whitespace-nowrap text-emerald-400">合计</th>
                                </tr>
                                <tr className="bg-[#0b1021]/80 text-gray-500 text-[10px]">
                                    <th></th>
                                    {ROUTE_DEFS.map(r => (<>
                                        <th key={r.routeKey + '_p'} className="text-right p-1 whitespace-nowrap">人数</th>
                                        <th key={r.routeKey + '_r'} className="text-right p-1 whitespace-nowrap">营收</th>
                                    </>))}
                                    <th className="text-right p-1 whitespace-nowrap">营收</th>
                                </tr>
                            </thead>
                            <tbody>
                                {parsed.map((row, i) => (
                                    <tr key={i} className="border-t border-white/5 hover:bg-white/[0.02]">
                                        <td className="p-2.5 text-gray-300 whitespace-nowrap">{row.dateStr}</td>
                                        {row.routes.map(r => (<>
                                            <td key={r.routeKey + '_p'} className={`p-2.5 text-right font-mono whitespace-nowrap ${r.hasAnomaly ? 'text-amber-400' : 'text-gray-400'} ${r.passengers <= 0 ? 'text-gray-700' : ''}`}>
                                                {Math.round(r.passengers)}
                                            </td>
                                            <td key={r.routeKey + '_r'} className={`p-2.5 text-right font-mono whitespace-nowrap ${r.hasAnomaly ? 'text-amber-400 bg-amber-500/5' : 'text-gray-200'} ${r.revenue <= 0 ? 'text-gray-700' : ''}`}>
                                                ¥{r.revenue.toLocaleString()}
                                            </td>
                                        </>))}
                                        <td className="p-2.5 text-right font-mono whitespace-nowrap text-emerald-300 font-semibold">
                                            ¥{row.totalRevenue.toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="mb-4 flex items-start gap-2 bg-blue-500/10 border border-blue-500/20 text-blue-300 px-4 py-3 rounded-xl text-xs">
                        <span className="text-base leading-none">💡</span>
                        <p className="leading-snug">
                            系统已根据预设运力自动补全实载率。<br />
                            <strong className="text-blue-200">注意：本次导入将智能合并/覆盖同一日期的已有数据。</strong>
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={handleConfirmImport} disabled={importing}
                            className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 text-white font-bold text-sm shadow-lg shadow-emerald-900/40 hover:shadow-emerald-500/30 hover:scale-[1.02] transition-all disabled:opacity-50 cursor-pointer">
                            {importing ? '导入中...' : `✅ 确认导入 ${parsed.length} 天数据`}
                        </button>
                        <button onClick={() => { setParsed(null); setFileName(''); }}
                            className="px-4 py-3 rounded-xl bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-all text-sm cursor-pointer">
                            取消
                        </button>
                    </div>
                </div>
            )}

            {parsed && parsed.length === 0 && (
                <p className="text-amber-400 text-sm mt-2">⚠️ 未解析到有效数据，请检查日期格式（如"3月1日"）</p>
            )}

            {importResult && (
                <p className={`text-sm mt-3 ${importResult.startsWith('✅') ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {importResult}
                </p>
            )}

            {/* 后悔药：历史导入记录 */}
            {importHistory.length > 0 && (
                <div className="mt-6 pt-5 border-t border-white/10">
                    <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-semibold text-gray-300 flex items-center gap-2">
                            📋 历史导入记录
                            <span className="text-xs text-gray-500 font-normal">（{importHistory.length} 条）</span>
                        </h3>
                        <button onClick={() => setShowClearModal(true)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-medium hover:bg-red-500/20 hover:text-red-300 transition-all cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                            清空所有记录
                        </button>
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-white/10 max-h-[200px]">
                        <table className="w-full text-xs">
                            <thead className="sticky top-0 z-10">
                                <tr className="bg-[#0b1021] text-gray-400">
                                    <th className="text-left p-2.5">日期</th>
                                    <th className="text-right p-2.5">总营收</th>
                                    <th className="text-right p-2.5">总人数</th>
                                    <th className="text-right p-2.5">导入时间</th>
                                    <th className="text-right p-2.5">操作</th>
                                </tr>
                            </thead>
                            <tbody>
                                {importHistory.map((h, i) => (
                                    <tr key={i} className="border-t border-white/5 hover:bg-white/[0.02]">
                                        <td className="p-2.5 text-gray-300">{h.dateStr}</td>
                                        <td className="p-2.5 text-right font-mono text-yellow-300">¥{h.totalRevenue.toLocaleString()}</td>
                                        <td className="p-2.5 text-right font-mono text-emerald-300">{Math.round(h.totalPassengers)} 人</td>
                                        <td className="p-2.5 text-right text-gray-500">{new Date(h.importedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                                        <td className="p-2.5 text-right">
                                            <button onClick={() => handleDeleteDate(h.dateStr)}
                                                className="text-red-400/50 hover:text-red-400 hover:bg-red-500/10 transition-all p-1 rounded-lg cursor-pointer"
                                                title={`删除 ${h.dateStr} 的全部数据`}>
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* 一键清空二次确认弹窗 */}
            <AnimatePresence>
                {showClearModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowClearModal(false)}
                            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="relative w-full max-w-sm bg-[#0b1021] border border-red-500/30 rounded-2xl shadow-[0_0_50px_rgba(239,68,68,0.15)] overflow-hidden"
                        >
                            <div className="p-6">
                                <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center mb-4 mx-auto text-red-500">
                                    <AlertTriangle className="w-6 h-6" />
                                </div>
                                <h3 className="text-lg font-bold text-center text-white mb-2">警告：危险操作</h3>
                                <p className="text-sm text-gray-400 text-center mb-6 leading-relaxed">
                                    此操作将<strong className="text-red-400">永久彻底物理删除</strong>系统中所有的报表数据、手动填报数据及导入历史。大屏也将随之全局清零。
                                    <br /><br />
                                    您确定要继续吗？
                                </p>
                                <div className="flex gap-3">
                                    <button
                                        onClick={() => setShowClearModal(false)}
                                        className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 text-sm font-medium transition-colors cursor-pointer"
                                    >
                                        取消，点错了
                                    </button>
                                    <button
                                        onClick={handleClearAllHistory}
                                        className="flex-1 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/40 border border-red-500/30 text-red-400 font-bold text-sm transition-all shadow-[0_0_15px_rgba(239,68,68,0.2)] cursor-pointer"
                                    >
                                        我已知晓风险并清空
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}

// ============================================================
// 昨日核心指标补录面板
// ============================================================
function GlobalMetricsPanel() {
    const getYesterday = () => {
        const d = new Date();
        d.setDate(d.getDate() - 1);
        return toDateStr(d);
    };
    const [metricsDate, setMetricsDate] = useState(getYesterday);
    const storageKey = `daily_summary_${metricsDate}`;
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
                    <span className="text-xs text-gray-500 font-normal">（票房 · 发班 · 目标额）</span>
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

// ============================================================
// 左侧线路缩略卡片
// ============================================================
const RouteThumb = ({ routeKey, isActive, onClick }: {
    routeKey: RouteKey; isActive: boolean; onClick: () => void;
}) => {
    const cfg = BUS_LINE_CONFIG[routeKey];
    const isElectric = cfg.fuelType === 'electric';

    return (
        <motion.button
            onClick={onClick}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className={`w-full text-left rounded-2xl p-4 border backdrop-blur-xl transition-all duration-300 cursor-pointer group ${isActive
                ? 'bg-blue-500/15 border-blue-500/40 shadow-[0_0_20px_rgba(59,130,246,0.2)]'
                : 'bg-white/5 border-white/10 hover:border-white/25 hover:bg-white/[0.07]'
                }`}
        >
            <div className="flex items-center justify-between mb-2">
                <span className={`text-sm font-semibold ${isActive ? 'text-blue-300' : 'text-gray-200 group-hover:text-white'} transition-colors`}>
                    {cfg.name}
                </span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${isElectric
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
                    }`}>
                    {isElectric ? <Zap className="w-3 h-3 inline -mt-0.5 mr-0.5" /> : <Fuel className="w-3 h-3 inline -mt-0.5 mr-0.5" />}
                    {isElectric ? '电车' : '油车'}
                </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-400">
                <span className="flex items-center gap-1">
                    <Users className="w-3 h-3" /> {cfg.defaultSeats}座(默认)
                </span>
                <span>{cfg.trips}趟/日</span>
            </div>
            {isActive && (
                <motion.div
                    layoutId="activeIndicator"
                    className="h-0.5 bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full mt-3"
                    initial={false}
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
            )}
        </motion.button>
    );
};

// ============================================================
// 实时联动面板（1趟=来回 ×2 + 加班列表）
// ============================================================
const LivePanel = ({ routeKey, passengerCount, vehicleCount, seats, overtimeList }: {
    routeKey: RouteKey | ''; passengerCount: string; vehicleCount: string; seats: string;
    overtimeList: OvertimeEntryForm[];
}) => {
    if (!routeKey) {
        return (
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 text-center text-gray-500 text-sm">
                请先选择线路查看实时数据
            </div>
        );
    }

    const cfg = BUS_LINE_CONFIG[routeKey];
    const v = parseInt(vehicleCount) || 0;
    const s = parseInt(seats) || cfg.defaultSeats;
    const count = parseInt(passengerCount) || 0;

    const regularCapacity = v * s * cfg.trips * 2;
    const overtimeCapacity = overtimeList.reduce((sum, e) => {
        const otS = parseInt(e.seats) || 0;
        const otT = parseInt(e.trips) || 1;
        return sum + otS * otT * 2;
    }, 0);
    const totalCapacity = regularCapacity + overtimeCapacity;
    const loadRate = totalCapacity > 0 ? Math.round((count / totalCapacity) * 100) : 0;
    const isOverload = loadRate > 100;
    const isElectric = cfg.fuelType === 'electric';
    const otVehicleCount = overtimeList.filter(e => (parseInt(e.seats) || 0) > 0).length;
    const estimatedEnergy = (v + otVehicleCount) * cfg.dailyEnergyCost;

    return (
        <motion.div
            key={`${routeKey}-${s}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6"
        >
            <h3 className="text-sm font-semibold text-gray-300 mb-4 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] animate-pulse" />
                实时联动计算
            </h3>
            <div className="space-y-4">
                <div className="bg-white/[0.03] rounded-xl border border-white/5 p-3 space-y-1">
                    <div className="text-[10px] text-gray-500">今日总供应座位 (1趟=来回)</div>
                    <div className="text-2xl font-bold text-blue-300 font-mono">{totalCapacity}</div>
                    <div className="text-[10px] text-gray-600">
                        常规 {regularCapacity} ({v}×{s}座×{cfg.trips}趟×2)
                        {overtimeCapacity > 0 && <> + 加班 {overtimeCapacity} ({otVehicleCount}车)</>}
                    </div>
                </div>

                <div className="text-center py-3 bg-white/[0.03] rounded-xl border border-white/5">
                    <div className={`text-5xl font-bold mb-1 ${isOverload
                        ? 'text-amber-400 animate-pulse drop-shadow-[0_0_15px_rgba(251,191,36,0.6)]'
                        : loadRate > 80
                            ? 'text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.4)]'
                            : 'text-blue-400 drop-shadow-[0_0_10px_rgba(59,130,246,0.3)]'
                        }`}>
                        {loadRate}%
                    </div>
                    <div className={`text-xs ${isOverload ? 'text-amber-400/80' : 'text-gray-500'}`}>
                        实载率{isOverload && ' · ⚠ 超员'}
                    </div>
                    <div className="text-[10px] text-gray-600 mt-1 font-mono">{count}人 / {totalCapacity}座</div>
                </div>

                <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <motion.div
                        className={`h-full rounded-full ${isOverload
                            ? 'bg-gradient-to-r from-amber-500 to-red-500'
                            : loadRate > 80
                                ? 'bg-gradient-to-r from-emerald-500 to-emerald-400'
                                : 'bg-gradient-to-r from-blue-600 to-blue-400'
                            }`}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(loadRate, 100)}%` }}
                        transition={{ type: 'spring', stiffness: 100, damping: 20 }}
                    />
                </div>

                <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg ${isElectric
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-orange-500/10 text-orange-400 border border-orange-500/20'
                    }`}>
                    {isElectric ? <Zap className="w-3.5 h-3.5" /> : <Fuel className="w-3.5 h-3.5" />}
                    <span>{isElectric ? '电车' : '油车'} · 预估能耗 ¥{estimatedEnergy}</span>
                </div>
            </div>
        </motion.div>
    );
};


// ============================================================
// 主页面
// ============================================================
export default function OperationConsole() {
    const navigate = useNavigate();
    const routeKeys = Object.keys(BUS_LINE_CONFIG) as RouteKey[];

    const [form, setForm] = useState<FormData>({
        routeKey: '',
        date: toDateStr(new Date()),
        passengerCount: '',
        vehicleCount: '',
        seats: '',
        trips: '',
        revenue: '',
        energyCost: '',
        notes: '',
        overtimeList: [],
    });
    const [submitState, setSubmitState] = useState<'idle' | 'success'>('idle');
    const [history, setHistory] = useState<SubmittedRecord[]>(() => loadRecords());
    const [showImporter, setShowImporter] = useState(false);

    const refreshHistory = () => setHistory(loadRecords());

    const updateField = <K extends keyof FormData>(key: K, value: FormData[K]) => {
        setForm(prev => ({ ...prev, [key]: value }));
        if (submitState === 'success') setSubmitState('idle');
    };

    const selectRoute = (key: RouteKey) => {
        const cfg = BUS_LINE_CONFIG[key];
        setForm(prev => ({
            ...prev,
            routeKey: key,
            seats: String(cfg.defaultSeats),
            trips: '',
            overtimeList: [],
        }));
        if (submitState === 'success') setSubmitState('idle');
    };

    // 加班车列表操作
    const addOvertime = () => {
        setForm(prev => ({
            ...prev,
            overtimeList: [...prev.overtimeList, { seats: selectedCfg ? String(selectedCfg.defaultSeats) : '', trips: '1' } as OvertimeEntryForm],
        }));
    };
    const removeOvertime = (idx: number) => {
        setForm(prev => ({
            ...prev,
            overtimeList: prev.overtimeList.filter((_, i) => i !== idx),
        }));
    };
    const updateOvertime = (idx: number, field: keyof OvertimeEntryForm, value: string) => {
        setForm(prev => ({
            ...prev,
            overtimeList: prev.overtimeList.map((e, i) => i === idx ? { ...e, [field]: value } : e),
        }));
    };

    const selectedCfg = form.routeKey ? BUS_LINE_CONFIG[form.routeKey] : null;

    const currentSeats = parseInt(form.seats) || (selectedCfg?.defaultSeats ?? 0);
    const vehicles = parseInt(form.vehicleCount) || 0;

    // 1趟=来回 ×2
    const regularCapacity = currentSeats * vehicles * (selectedCfg?.trips ?? 0) * 2;
    const overtimeCapacity = form.overtimeList.reduce((sum, e) => {
        const s = parseInt(e.seats) || 0;
        const t = parseInt(e.trips) || 1;
        return sum + s * t * 2;
    }, 0);
    const totalCapacity = regularCapacity + overtimeCapacity;
    const otValidCount = form.overtimeList.filter(e => (parseInt(e.seats) || 0) > 0).length;
    const estimatedEnergy = (vehicles + otValidCount) * (selectedCfg?.dailyEnergyCost ?? 0);

    const canSubmit = form.routeKey && form.passengerCount && form.vehicleCount && form.revenue;

    // 检查是否存在同日同线路记录
    const existingRecord = useMemo(() => {
        if (!form.routeKey || !form.date) return null;
        return history.find(r => r.date === form.date && r.routeKey === form.routeKey) ?? null;
    }, [form.routeKey, form.date, history]);

    const handleSubmit = () => {
        if (!canSubmit || !form.routeKey) return;
        const cfg = BUS_LINE_CONFIG[form.routeKey];
        const count = parseInt(form.passengerCount) || 0;
        const vCount = parseInt(form.vehicleCount) || 0;
        const cap = totalCapacity;
        const energyCost = form.energyCost ? parseFloat(form.energyCost) : estimatedEnergy;
        const overtimeListParsed = form.overtimeList
            .map(e => ({ seats: parseInt(e.seats) || 0, trips: parseInt(e.trips) || 1 }))
            .filter(e => e.seats > 0);
        const record: SubmittedRecord = {
            routeKey: form.routeKey,
            routeName: cfg.name,
            date: form.date,
            passengerCount: count,
            vehicleCount: vCount,
            seats: parseInt(form.seats) || cfg.defaultSeats,
            trips: cfg.trips,
            totalCapacity: cap,
            revenue: parseFloat(form.revenue) || 0,
            energyCost,
            loadRate: cap > 0 ? Math.round((count / cap) * 100) : 0,
            overtimeList: overtimeListParsed,
            notes: form.notes,
            timestamp: new Date().toISOString(),
        };
        upsertRecord(record);     // 同日同线路覆盖
        refreshHistory();
        setSubmitState('success');
        setTimeout(() => {
            setForm(prev => ({
                ...prev,
                routeKey: '',
                passengerCount: '', vehicleCount: '', seats: '',
                trips: '',
                revenue: '', energyCost: '', notes: '',
                overtimeList: [],
            }));
            setSubmitState('idle');
        }, 2000);
    };

    const handleDeleteRecord = (idx: number) => {
        deleteRecord(idx);
        refreshHistory();
    };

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
                            返回指挥大屏
                        </button>
                        <div className="hidden md:block h-6 w-px bg-white/10" />
                        <h1 className="hidden md:block text-lg font-bold tracking-wide bg-gradient-to-r from-gray-100 to-gray-400 bg-clip-text text-transparent">
                            运营数据填报台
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
                {/* 昨日核心指标补录 */}
                <GlobalMetricsPanel />

                <div className="flex items-center justify-between mb-6">
                    <h1 className="md:hidden text-xl font-bold tracking-wide bg-gradient-to-r from-gray-100 to-gray-400 bg-clip-text text-transparent">
                        运营数据填报台
                    </h1>
                    {!showImporter && (
                        <button
                            onClick={() => setShowImporter(true)}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-emerald-400 text-sm font-medium hover:bg-emerald-600/30 hover:scale-[1.02] transition-all cursor-pointer"
                        >
                            <FileSpreadsheet className="w-4 h-4" />
                            Excel 报表导入
                        </button>
                    )}
                </div>

                <AnimatePresence>
                    {showImporter && (
                        <ExcelImporter onImportDone={() => { refreshHistory(); }} />
                    )}
                </AnimatePresence>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                    {/* 左侧 */}
                    <div className="md:col-span-4 lg:col-span-3 space-y-4">
                        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-5">
                            <h2 className="text-sm font-semibold text-gray-300 mb-4 tracking-wide">选择填报线路</h2>
                            <div className="space-y-3">
                                {routeKeys.map(key => (
                                    <RouteThumb key={key} routeKey={key} isActive={form.routeKey === key} onClick={() => selectRoute(key)} />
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

                    {/* 右侧 */}
                    <div className="md:col-span-8 lg:col-span-9 space-y-6">
                        <div className="md:hidden">
                            <LivePanel
                                routeKey={form.routeKey as RouteKey | ''}
                                passengerCount={form.passengerCount}
                                vehicleCount={form.vehicleCount}
                                seats={form.seats}
                                overtimeList={form.overtimeList}
                            />
                        </div>

                        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 md:p-8 shadow-lg shadow-black/20">
                            <div className="flex items-center justify-between mb-2">
                                <h2 className="text-lg font-semibold text-gray-100 tracking-wide">今日运营数据</h2>
                                <div className="text-xs text-gray-500 font-mono">
                                    {form.date === toDateStr(new Date()) ? '今天' : form.date}
                                </div>
                            </div>

                            {/* 同日覆盖提示 */}
                            {existingRecord && (
                                <div className="mb-4 text-[11px] text-amber-400/80 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2 flex items-center gap-2">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    已有 {existingRecord.routeName} {existingRecord.date} 的记录，再次提交将覆盖原数据
                                </div>
                            )}

                            <p className="text-xs text-gray-500 mb-6">
                                {selectedCfg
                                    ? <>正在填报：<span className="text-blue-400 font-medium">{selectedCfg.name}</span> (默认{selectedCfg.defaultSeats}座 · {selectedCfg.fuelType === 'electric' ? '电车' : '油车'} · {selectedCfg.trips}趟/日 · <span className="text-yellow-500">1趟=来回</span>)</>
                                    : '请在左侧选择需要填报的线路'
                                }
                            </p>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <label className="text-xs text-gray-400 font-medium flex items-center gap-2">
                                        <Truck className="w-3.5 h-3.5 text-cyan-400" />
                                        今日出车数 <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        type="number" inputMode="numeric"
                                        value={form.vehicleCount}
                                        onChange={(e) => updateField('vehicleCount', e.target.value)}
                                        placeholder="如：3"
                                        disabled={!form.routeKey}
                                        className={INPUT_CLASS}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs text-gray-400 font-medium flex items-center gap-2">
                                        <Users className="w-3.5 h-3.5 text-purple-400" />
                                        单车座位数 <span className="text-gray-600 text-[10px]">(可改)</span>
                                    </label>
                                    <input
                                        type="number" inputMode="numeric"
                                        value={form.seats}
                                        onChange={(e) => updateField('seats', e.target.value)}
                                        placeholder={selectedCfg ? `默认 ${selectedCfg.defaultSeats}` : '—'}
                                        disabled={!form.routeKey}
                                        className={INPUT_CLASS}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs text-gray-400 font-medium flex items-center gap-2">
                                        <Users className="w-3.5 h-3.5 text-blue-400" />
                                        今日载客人数 <span className="text-red-400">*</span>
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="number" inputMode="numeric"
                                            value={form.passengerCount}
                                            onChange={(e) => updateField('passengerCount', e.target.value)}
                                            placeholder={totalCapacity > 0 ? `总运力 ${totalCapacity}` : '—'}
                                            disabled={!form.routeKey}
                                            className={INPUT_CLASS}
                                        />
                                        {totalCapacity > 0 && form.passengerCount && (
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-gray-500">
                                                {Math.round((parseInt(form.passengerCount) || 0) / totalCapacity * 100)}%
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs text-gray-400 font-medium">
                                        💰 今日营收 (元) <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        type="number" inputMode="decimal"
                                        value={form.revenue}
                                        onChange={(e) => updateField('revenue', e.target.value)}
                                        placeholder={selectedCfg ? `基准 ¥${selectedCfg.baseRevenue.toLocaleString()}` : '—'}
                                        disabled={!form.routeKey}
                                        className={INPUT_CLASS}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs text-gray-400 font-medium flex items-center gap-2">
                                        {selectedCfg?.fuelType === 'electric'
                                            ? <><Zap className="w-3.5 h-3.5 text-emerald-400" /> 能耗成本 (电费)</>
                                            : <><Fuel className="w-3.5 h-3.5 text-orange-400" /> 能耗成本 (油费)</>
                                        }
                                    </label>
                                    <input
                                        type="number" inputMode="decimal"
                                        value={form.energyCost}
                                        onChange={(e) => updateField('energyCost', e.target.value)}
                                        placeholder={estimatedEnergy > 0 ? `不填预估 ¥${estimatedEnergy}` : '—'}
                                        disabled={!form.routeKey}
                                        className={INPUT_CLASS}
                                    />
                                    {form.routeKey && !form.energyCost && estimatedEnergy > 0 && (
                                        <div className="text-[10px] text-yellow-500/70 flex items-center gap-1">
                                            <AlertTriangle className="w-3 h-3" />
                                            自动预估 ¥{estimatedEnergy} (¥{selectedCfg?.dailyEnergyCost}×{vehicles + otValidCount}车)
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs text-gray-400 font-medium">📝 备注</label>
                                    <input
                                        type="text"
                                        value={form.notes}
                                        onChange={(e) => updateField('notes', e.target.value)}
                                        placeholder="如：今日检修停运2班次"
                                        disabled={!form.routeKey}
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </div>

                            {/* 运力汇总行 */}
                            {form.routeKey && vehicles > 0 && (
                                <div className="mt-4 text-[11px] text-cyan-400/80 bg-cyan-500/5 border border-cyan-500/15 rounded-xl px-4 py-2.5 font-mono">
                                    常规运力：{regularCapacity}座 ({vehicles}车×{currentSeats}座×{selectedCfg?.trips}趟×2来回)
                                    {overtimeCapacity > 0 && <> ｜ 加班运力：{overtimeCapacity}座 ({otValidCount}车)</>}
                                    ｜ <span className="text-white font-semibold">总计 {totalCapacity}座</span>
                                </div>
                            )}

                            {/* 加班/增开模块（列表模式） */}
                            {form.routeKey && (
                                <div className="mt-6">
                                    <div className="flex items-center justify-between mb-3">
                                        <span className="text-xs text-gray-400 font-medium">加班/增开车辆</span>
                                        <button
                                            onClick={addOvertime}
                                            className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors cursor-pointer px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20 hover:bg-blue-500/15"
                                        >
                                            <Plus className="w-3.5 h-3.5" />
                                            增加加班车
                                        </button>
                                    </div>

                                    <AnimatePresence>
                                        {form.overtimeList.map((entry, idx) => (
                                            <motion.div
                                                key={idx}
                                                initial={{ opacity: 0, height: 0 }}
                                                animate={{ opacity: 1, height: 'auto' }}
                                                exit={{ opacity: 0, height: 0 }}
                                                className="overflow-hidden"
                                            >
                                                <div className="flex items-center gap-3 p-3 mb-2 rounded-xl bg-blue-500/5 border border-blue-500/15">
                                                    <span className="text-[10px] text-blue-400 font-mono w-8 shrink-0">#{idx + 1}</span>
                                                    <div className="flex-1 space-y-1">
                                                        <label className="text-[10px] text-blue-300">座位数</label>
                                                        <input
                                                            type="number" inputMode="numeric"
                                                            value={entry.seats}
                                                            onChange={(e) => updateOvertime(idx, 'seats', e.target.value)}
                                                            placeholder={selectedCfg ? String(selectedCfg.defaultSeats) : '—'}
                                                            className={INPUT_CLASS + ' !py-2.5'}
                                                        />
                                                    </div>
                                                    <div className="flex-1 space-y-1">
                                                        <label className="text-[10px] text-blue-300">趟数</label>
                                                        <input
                                                            type="number" inputMode="numeric"
                                                            value={entry.trips}
                                                            onChange={(e) => updateOvertime(idx, 'trips', e.target.value)}
                                                            placeholder="1"
                                                            className={INPUT_CLASS + ' !py-2.5'}
                                                        />
                                                    </div>
                                                    <button
                                                        onClick={() => removeOvertime(idx)}
                                                        className="text-red-400/60 hover:text-red-400 transition-colors cursor-pointer mt-4"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </motion.div>
                                        ))}
                                    </AnimatePresence>

                                    {form.overtimeList.length === 0 && (
                                        <div className="text-[10px] text-gray-600 text-center py-2">
                                            暂无加班车 · 点击上方按钮添加
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* 提交按钮 */}
                            <div className="mt-8 flex items-center gap-4">
                                <AnimatePresence mode="wait">
                                    {submitState === 'success' ? (
                                        <motion.div
                                            key="success"
                                            initial={{ opacity: 0, scale: 0.9 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.9 }}
                                            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-sm font-medium"
                                        >
                                            <CheckCircle className="w-4 h-4" />
                                            {existingRecord ? '覆盖成功' : '提交成功'} · 已存入 {form.date}
                                        </motion.div>
                                    ) : (
                                        <motion.button
                                            key="submit"
                                            initial={{ opacity: 0, scale: 0.9 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.9 }}
                                            onClick={handleSubmit}
                                            disabled={!canSubmit}
                                            whileHover={canSubmit ? { scale: 1.03 } : {}}
                                            whileTap={canSubmit ? { scale: 0.97 } : {}}
                                            className={`flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-medium transition-all shadow-lg cursor-pointer ${canSubmit
                                                ? existingRecord
                                                    ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-amber-900/40 hover:shadow-orange-500/30'
                                                    : 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-blue-900/40 hover:shadow-cyan-500/30'
                                                : 'bg-white/5 text-gray-600 border border-white/10 cursor-not-allowed shadow-none'
                                                }`}
                                        >
                                            <Send className="w-4 h-4" />
                                            {existingRecord ? `覆盖更新 (${form.date})` : `提交数据 (${form.date})`}
                                        </motion.button>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>

                        {/* 最近提交记录 */}
                        {history.length > 0 && (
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
                                                    <td className="py-3 pr-3 text-gray-400">{r.vehicleCount}台</td>
                                                    <td className="py-3 pr-3 text-gray-400">{r.seats}座</td>
                                                    <td className="py-3 pr-3 text-gray-400">{r.passengerCount}</td>
                                                    <td className="py-3 pr-3 text-gray-500 font-mono text-[10px]">{r.totalCapacity}座</td>
                                                    <td className="py-3 pr-3">
                                                        <span className={`font-mono font-medium ${r.loadRate > 100 ? 'text-amber-400' : r.loadRate > 80 ? 'text-emerald-400' : 'text-blue-400'}`}>
                                                            {r.loadRate}%
                                                        </span>
                                                    </td>
                                                    <td className="py-3 pr-3 text-gray-500">
                                                        {r.overtimeList && r.overtimeList.length > 0
                                                            ? <span className="text-blue-400">{r.overtimeList.length}车</span>
                                                            : '—'
                                                        }
                                                    </td>
                                                    <td className="py-3 pr-3 text-gray-400">¥{r.revenue.toLocaleString()}</td>
                                                    <td className="py-3 pr-3 text-gray-400">¥{r.energyCost.toLocaleString()}</td>
                                                    <td className="py-3">
                                                        <button
                                                            onClick={() => handleDeleteRecord(i)}
                                                            className="text-red-400/40 hover:text-red-400 transition-colors cursor-pointer p-1 rounded-lg hover:bg-red-500/10"
                                                            title="删除此记录"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}
