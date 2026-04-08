import { useCallback, useState } from 'react';
import { BUS_LINE_CONFIG } from '../../config/dashboard';
import { CONSOLE_RECORDS_KEY, upsertRecord, purgeDate } from '../../storage/consoleStorage';
import { DAILY_SUMMARY_PREFIX, writeDailySummary } from '../../storage/dailySummaryStorage';
import { IMPORT_HISTORY_KEY, loadImportHistory, saveImportHistory } from '../../storage/importHistoryStorage';
import { downloadTemplate } from '../../utils/excelTemplate';
import { parseExcelFile, type ParsedImportRow } from '../../utils/excelParser';
import type { ImportHistoryItem, SubmittedRecord } from '../../types/domain';
import { ExcelImporterView } from './ExcelImporterView';

type ExcelImporterProps = { onImportDone: () => void };

export function ExcelImporter({ onImportDone }: ExcelImporterProps) {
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
    keys.forEach(k => { if (k.startsWith(DAILY_SUMMARY_PREFIX) || k === CONSOLE_RECORDS_KEY || k === IMPORT_HISTORY_KEY) localStorage.removeItem(k); });
    refreshImportHistory();
    setShowClearModal(false);
    setImportResult('? ??????????');
    onImportDone();
    window.dispatchEvent(new Event('console-data-updated'));
    window.dispatchEvent(new Event('storage'));
  }, [refreshImportHistory, onImportDone]);

  const handleFile = useCallback(async (file: File) => {
    setFileName(file.name);
    setImportResult(null);
    try { setParsed(await parseExcelFile(file)); }
    catch (error) {
      console.error('Failed to parse uploaded Excel file:', error);
      setParsed(null);
      setImportResult('?? ??????????????');
    }
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); const file = e.dataTransfer.files[0]; if (file) handleFile(file); }, [handleFile]);
  const onFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) handleFile(file); }, [handleFile]);

  const handleConfirmImport = useCallback(() => {
    if (!parsed || parsed.length === 0) return;
    setImporting(true);
    let routeCount = 0;
    const historyItems: ImportHistoryItem[] = [];
    for (const row of parsed) {
      for (const rd of row.routes) {
        const cfg = BUS_LINE_CONFIG[rd.routeKey];
        const vCount = cfg.defaultVehicles;
        const regularCap = vCount * cfg.defaultSeats * cfg.trips * 2;
        const ot = cfg.overtimeVehicles;
        const overtimeCap = ot ? ot.count * ot.seats * ot.trips * 2 : 0;
        const totalCap = regularCap + overtimeCap;
        const pax = Math.round(rd.passengers);
        const lr = totalCap > 0 ? Math.round((pax / totalCap) * 100) : 0;
        const overtimeList = ot ? Array.from({ length: ot.count }, () => ({ seats: ot.seats, trips: ot.trips })) : [];
        const record: SubmittedRecord = { routeKey: rd.routeKey, routeName: cfg.name, date: row.date, passengerCount: pax, vehicleCount: vCount, seats: cfg.defaultSeats, trips: cfg.trips, totalCapacity: totalCap, revenue: rd.revenue, energyCost: 0, loadRate: lr, overtimeList, notes: 'Excel??', timestamp: new Date().toISOString() };
        upsertRecord(record);
        writeDailySummary(row.dateStr, row.totalRevenue, row.totalPassengers);
        routeCount++;
      }
      historyItems.push({ dateStr: row.dateStr, totalRevenue: row.totalRevenue, totalPassengers: row.totalPassengers, importedAt: new Date().toISOString() });
    }
    const existing = loadImportHistory();
    saveImportHistory([...historyItems, ...existing.filter(h => !historyItems.some(n => n.dateStr === h.dateStr))]);
    refreshImportHistory();
    setImporting(false);
    setImportResult(`? ???? ${parsed.length} ? ? ${routeCount} ??????????`);
    onImportDone();
  }, [parsed, onImportDone, refreshImportHistory]);

  const handleDeleteDate = useCallback((dateStr: string) => {
    if (!confirm(`????? ${dateStr} ???????
????????`)) return;
    purgeDate(dateStr);
    saveImportHistory(loadImportHistory().filter(h => h.dateStr !== dateStr));
    refreshImportHistory();
    onImportDone();
  }, [onImportDone, refreshImportHistory]);

  const anomalyCount = parsed?.reduce((sum, row) => sum + row.routes.filter(route => route.hasAnomaly).length, 0) ?? 0;

  return <ExcelImporterView isDragging={isDragging} parsed={parsed} fileName={fileName} importing={importing} importResult={importResult} importHistory={importHistory} showClearModal={showClearModal} anomalyCount={anomalyCount} onDownloadTemplate={downloadTemplate} onClearSelection={() => { setParsed(null); setFileName(''); setImportResult(null); }} onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }} onDragLeave={() => setIsDragging(false)} onDrop={onDrop} onFileSelect={onFileSelect} onConfirmImport={handleConfirmImport} onOpenClearModal={() => setShowClearModal(true)} onCloseClearModal={() => setShowClearModal(false)} onConfirmClearAll={handleClearAllHistory} onDeleteDate={handleDeleteDate} />;
}
