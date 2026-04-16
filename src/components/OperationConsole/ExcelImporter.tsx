import { useCallback, useState } from 'react';
import { BUS_LINE_CONFIG } from '../../config/dashboard';
import { CONSOLE_RECORDS_KEY, purgeDate, upsertRecord } from '../../storage/consoleStorage';
import { DAILY_SUMMARY_PREFIX, writeDailySummary } from '../../storage/dailySummaryStorage';
import { IMPORT_HISTORY_KEY, loadImportHistory, saveImportHistory } from '../../storage/importHistoryStorage';
import { downloadTemplate } from '../../utils/excelTemplate';
import {
  parseExcelFile,
  type ParsedImportDiagnostics,
  type ParsedImportRow,
} from '../../utils/excelImportParser';
import type { ImportHistoryItem, SubmittedRecord } from '../../types/domain';
import { ExcelImporterView } from './ExcelImporterView';

type ExcelImporterProps = { onImportDone: () => void };

export function ExcelImporter({ onImportDone }: ExcelImporterProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [parsed, setParsed] = useState<ParsedImportRow[] | null>(null);
  const [diagnostics, setDiagnostics] = useState<ParsedImportDiagnostics | null>(null);
  const [fileName, setFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);
  const [importHistory, setImportHistory] = useState<ImportHistoryItem[]>(() => loadImportHistory());
  const [showClearModal, setShowClearModal] = useState(false);

  const refreshImportHistory = useCallback(() => setImportHistory(loadImportHistory()), []);

  const handleClearAllHistory = useCallback(() => {
    const keys = Object.keys(localStorage);
    keys.forEach((key) => {
      if (key.startsWith(DAILY_SUMMARY_PREFIX) || key === CONSOLE_RECORDS_KEY || key === IMPORT_HISTORY_KEY) {
        localStorage.removeItem(key);
      }
    });
    refreshImportHistory();
    setShowClearModal(false);
    setImportResult('✅ 已清空全部导入记录，请重新导入完整 Excel。');
    onImportDone();
    window.dispatchEvent(new Event('console-data-updated'));
    window.dispatchEvent(new Event('storage'));
  }, [refreshImportHistory, onImportDone]);

  const handleFile = useCallback(async (file: File) => {
    setFileName(file.name);
    setImportResult(null);

    try {
      const result = await parseExcelFile(file);
      setParsed(result.rows);
      setDiagnostics(result.diagnostics);
    } catch (error) {
      console.error('Failed to parse uploaded Excel file:', error);
      setParsed(null);
      setDiagnostics(null);
      setImportResult('⚠️ Excel 解析失败，请检查文件格式后重试。');
    }
  }, []);

  const onDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) {
      void handleFile(file);
    }
  }, [handleFile]);

  const onFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
  }, [handleFile]);

  const handleConfirmImport = useCallback(() => {
    if (!parsed || parsed.length === 0) {
      return;
    }

    setImporting(true);
    let routeCount = 0;
    const historyItems: ImportHistoryItem[] = [];

    for (const row of parsed) {
      for (const route of row.routes) {
        const config = BUS_LINE_CONFIG[route.routeKey];
        const vehicleCount = config.defaultVehicles;
        const regularCapacity = vehicleCount * config.defaultSeats * config.trips * 2;
        const overtime = config.overtimeVehicles;
        const overtimeCapacity = overtime ? overtime.count * overtime.seats * overtime.trips * 2 : 0;
        const totalCapacity = regularCapacity + overtimeCapacity;
        const passengerCount = Math.round(route.passengers);
        const loadRate = totalCapacity > 0 ? Math.round((passengerCount / totalCapacity) * 100) : 0;
        const overtimeList = overtime
          ? Array.from({ length: overtime.count }, () => ({ seats: overtime.seats, trips: overtime.trips }))
          : [];

        const record: SubmittedRecord = {
          routeKey: route.routeKey,
          routeName: config.name,
          date: row.date,
          passengerCount,
          vehicleCount,
          seats: config.defaultSeats,
          trips: config.trips,
          totalCapacity,
          revenue: route.revenue,
          energyCost: 0,
          loadRate,
          overtimeList,
          notes: 'Excel导入',
          timestamp: new Date().toISOString(),
        };

        upsertRecord(record);
        routeCount += 1;
      }

      writeDailySummary(row.dateStr, row.totalRevenue, row.totalPassengers);
      historyItems.push({
        dateStr: row.dateStr,
        totalRevenue: row.totalRevenue,
        totalPassengers: row.totalPassengers,
        importedAt: new Date().toISOString(),
      });
    }

    const existing = loadImportHistory();
    saveImportHistory([
      ...historyItems,
      ...existing.filter((item) => !historyItems.some((next) => next.dateStr === item.dateStr)),
    ]);
    refreshImportHistory();
    setImporting(false);
    setImportResult(`✅ 已导入 ${parsed.length} 天、共 ${routeCount} 条线路数据。`);
    onImportDone();
  }, [parsed, onImportDone, refreshImportHistory]);

  const handleDeleteDate = useCallback((dateStr: string) => {
    if (!confirm(`确定要删除 ${dateStr} 的全部导入数据吗？\n该操作不可恢复。`)) {
      return;
    }

    purgeDate(dateStr);
    saveImportHistory(loadImportHistory().filter((item) => item.dateStr !== dateStr));
    refreshImportHistory();
    onImportDone();
  }, [onImportDone, refreshImportHistory]);

  const anomalyCount = parsed?.reduce((sum, row) => sum + row.routes.filter((route) => route.hasAnomaly).length, 0) ?? 0;

  return (
    <ExcelImporterView
      isDragging={isDragging}
      parsed={parsed}
      diagnostics={diagnostics}
      fileName={fileName}
      importing={importing}
      importResult={importResult}
      importHistory={importHistory}
      showClearModal={showClearModal}
      anomalyCount={anomalyCount}
      onDownloadTemplate={downloadTemplate}
      onClearSelection={() => {
        setParsed(null);
        setDiagnostics(null);
        setFileName('');
        setImportResult(null);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={onDrop}
      onFileSelect={onFileSelect}
      onConfirmImport={handleConfirmImport}
      onOpenClearModal={() => setShowClearModal(true)}
      onCloseClearModal={() => setShowClearModal(false)}
      onConfirmClearAll={handleClearAllHistory}
      onDeleteDate={handleDeleteDate}
    />
  );
}
