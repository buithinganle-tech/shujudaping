import type { ImportHistoryItem } from '../types/domain';

export const IMPORT_HISTORY_KEY = 'excel_import_history';

export function loadImportHistory(): ImportHistoryItem[] {
    try {
        const raw = localStorage.getItem(IMPORT_HISTORY_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (error) {
        console.error('Failed to load import history:', error);
        return [];
    }
}

export function saveImportHistory(items: ImportHistoryItem[]) {
    localStorage.setItem(IMPORT_HISTORY_KEY, JSON.stringify(items.slice(0, 500)));
}
