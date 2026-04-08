import type { SubmittedRecord } from '../types/domain';
import { DAILY_SUMMARY_PREFIX } from './dailySummaryStorage';

export const CONSOLE_RECORDS_KEY = 'operation_console_records';

export function loadRecords(): SubmittedRecord[] {
    try {
        const raw = localStorage.getItem(CONSOLE_RECORDS_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (error) {
        console.error('Failed to load console records:', error);
        return [];
    }
}

export function upsertRecord(record: SubmittedRecord) {
    const records = loadRecords();
    const existIdx = records.findIndex(r => r.date === record.date && r.routeKey === record.routeKey);
    if (existIdx >= 0) {
        records[existIdx] = record;
    } else {
        records.unshift(record);
    }
    localStorage.setItem(CONSOLE_RECORDS_KEY, JSON.stringify(records.slice(0, 200)));
    window.dispatchEvent(new Event('console-data-updated'));
}

export function deleteRecord(idx: number) {
    const records = loadRecords();
    records.splice(idx, 1);
    localStorage.setItem(CONSOLE_RECORDS_KEY, JSON.stringify(records));
    window.dispatchEvent(new Event('console-data-updated'));
}

export function purgeDate(dateStr: string) {
    const records = loadRecords();
    const filtered = records.filter(r => r.date !== dateStr);
    localStorage.setItem(CONSOLE_RECORDS_KEY, JSON.stringify(filtered));
    localStorage.removeItem(`${DAILY_SUMMARY_PREFIX}${dateStr}`);
    window.dispatchEvent(new Event('console-data-updated'));
    window.dispatchEvent(new Event('storage'));
}
