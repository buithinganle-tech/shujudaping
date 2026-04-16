export const DAILY_SUMMARY_PREFIX = 'daily_summary_';

export type MetricsFieldValues = {
    quarterlyTarget: string;
    boxOfficeRevenue: string;
    boxOfficePassengers: string;
    todayDispatch: string;
};

export function writeDailySummary(dateStr: string, totalRev: number, totalPax: number) {
    const key = `${DAILY_SUMMARY_PREFIX}${dateStr}`;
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

export function loadMetricsFields(storageKey: string): MetricsFieldValues {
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
