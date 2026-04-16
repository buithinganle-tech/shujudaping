import * as XLSX from 'xlsx';
import type { ParsedRow, ParsedRouteData, RouteKey } from '../types/domain';

export type ParsedImportRow = Omit<ParsedRow, 'date'> & {
    date: string;
    dateStr: string;
};

export type ParsedImportDiagnosticReason = 'invalid-date' | 'empty-values';

export type ParsedImportDiagnosticSample = {
    lineNumber: number;
    rawDate: string;
    reason: ParsedImportDiagnosticReason;
};

export type ParsedImportDiagnostics = {
    parsedCount: number;
    skippedInvalidDateCount: number;
    skippedEmptyRowCount: number;
    samples: ParsedImportDiagnosticSample[];
};

export type ParsedImportResult = {
    rows: ParsedImportRow[];
    diagnostics: ParsedImportDiagnostics;
};

type ParsedDateValue = {
    dateStr: string;
    year: number;
};

export const ROUTE_DEFS: { routeKey: RouteKey; label: string }[] = [
    { routeKey: 'xiangxiang', label: '湘乡' },
    { routeKey: 'huashi', label: '花石' },
    { routeKey: 'shigu', label: '石鼓' },
    { routeKey: 'route201', label: '201路' },
    { routeKey: 'huanghua', label: '黄花机场' },
];

const COL_MAP: { routeKey: RouteKey; paxCol: number; revCol: number }[] = [
    { routeKey: 'xiangxiang', paxCol: 2, revCol: 3 },
    { routeKey: 'huashi', paxCol: 4, revCol: 5 },
    { routeKey: 'shigu', paxCol: 6, revCol: 7 },
    { routeKey: 'route201', paxCol: 8, revCol: 9 },
    { routeKey: 'huanghua', paxCol: 10, revCol: 11 },
];

const HEADER_SKIP = 3;
const DIAGNOSTIC_SAMPLE_LIMIT = 5;
const NON_DATA_LABELS = ['包车', '合计', '总', '日期', '人数', '营收', '线路'];

function formatDate(year: number, month: number, day: number): string | null {
    if (
        !Number.isInteger(year) ||
        !Number.isInteger(month) ||
        !Number.isInteger(day) ||
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > 31
    ) {
        return null;
    }

    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseExcelSerialDate(raw: number): ParsedDateValue | null {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (!parsed) {
        return null;
    }

    const dateStr = formatDate(parsed.y, parsed.m, parsed.d);
    if (!dateStr) {
        return null;
    }

    return {
        dateStr,
        year: parsed.y,
    };
}

function parseDateObject(raw: Date): ParsedDateValue | null {
    const year = raw.getFullYear();
    const month = raw.getMonth() + 1;
    const day = raw.getDate();
    const dateStr = formatDate(year, month, day);

    if (!dateStr) {
        return null;
    }

    return {
        dateStr,
        year,
    };
}

function parseStringDate(raw: string, fallbackYear: number): ParsedDateValue | null {
    const trimmed = raw.trim();
    if (!trimmed) {
        return null;
    }

    const chineseWithYear = trimmed.match(/^(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?$/);
    if (chineseWithYear) {
        const year = Number(chineseWithYear[1]);
        const month = Number(chineseWithYear[2]);
        const day = Number(chineseWithYear[3]);
        const dateStr = formatDate(year, month, day);
        return dateStr ? { dateStr, year } : null;
    }

    const isoLike = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (isoLike) {
        const year = Number(isoLike[1]);
        const month = Number(isoLike[2]);
        const day = Number(isoLike[3]);
        const dateStr = formatDate(year, month, day);
        return dateStr ? { dateStr, year } : null;
    }

    const chineseMonthDay = trimmed.match(/^(\d{1,2})\s*月\s*(\d{1,2})\s*日?$/);
    if (chineseMonthDay && Number.isInteger(fallbackYear) && fallbackYear > 0) {
        const month = Number(chineseMonthDay[1]);
        const day = Number(chineseMonthDay[2]);
        const dateStr = formatDate(fallbackYear, month, day);
        return dateStr ? { dateStr, year: fallbackYear } : null;
    }

    return null;
}

function parseExcelDate(raw: unknown, fallbackYear: number): ParsedDateValue | null {
    if (typeof raw === 'number' && raw > 0) {
        return parseExcelSerialDate(raw);
    }

    if (raw instanceof Date) {
        return parseDateObject(raw);
    }

    return parseStringDate(String(raw ?? ''), fallbackYear);
}

function detectImportYear(raw: unknown[][]): number {
    for (let i = HEADER_SKIP; i < raw.length; i += 1) {
        const row = raw[i];
        if (!row || row[0] === null || row[0] === undefined || row[0] === '') {
            continue;
        }

        const parsed = parseExcelDate(row[0], 0);
        if (parsed) {
            return parsed.year;
        }
    }

    return new Date().getFullYear();
}

function isSkippableNonDataLabel(label: string): boolean {
    return NON_DATA_LABELS.some(keyword => label.includes(keyword));
}

function safeNum(value: unknown): { value: number; anomaly: boolean } {
    if (value === null || value === undefined || value === '') {
        return { value: 0, anomaly: false };
    }

    const numberValue = Number(value);
    if (Number.isNaN(numberValue)) {
        return { value: 0, anomaly: true };
    }

    return {
        value: Math.round(numberValue * 100) / 100,
        anomaly: false,
    };
}

function pushDiagnosticSample(
    diagnostics: ParsedImportDiagnostics,
    sample: ParsedImportDiagnosticSample,
) {
    if (diagnostics.samples.length < DIAGNOSTIC_SAMPLE_LIMIT) {
        diagnostics.samples.push(sample);
    }
}

export async function parseExcelFile(file: File): Promise<ParsedImportResult> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const data = new Uint8Array(event.target?.result as ArrayBuffer);
                const workbook = XLSX.read(data, { type: 'array' });
                const worksheet = workbook.Sheets[workbook.SheetNames[0]];
                const raw: unknown[][] = XLSX.utils.sheet_to_json(worksheet, {
                    header: 1,
                    defval: '',
                    raw: true,
                });

                const diagnostics: ParsedImportDiagnostics = {
                    parsedCount: 0,
                    skippedInvalidDateCount: 0,
                    skippedEmptyRowCount: 0,
                    samples: [],
                };
                const results: ParsedImportRow[] = [];
                const errors: string[] = [];
                const defaultYear = detectImportYear(raw);
                let currentYear = defaultYear;

                for (let i = HEADER_SKIP; i < raw.length; i += 1) {
                    const row = raw[i];
                    if (!row || row[0] === null || row[0] === undefined || row[0] === '') {
                        continue;
                    }

                    const dateLabel = String(row[0]).trim();
                    if (!dateLabel || isSkippableNonDataLabel(dateLabel)) {
                        continue;
                    }

                    const parsedDate = parseExcelDate(row[0], currentYear);
                    if (!parsedDate) {
                        diagnostics.skippedInvalidDateCount += 1;
                        pushDiagnosticSample(diagnostics, {
                            lineNumber: i + 1,
                            rawDate: dateLabel,
                            reason: 'invalid-date',
                        });
                        continue;
                    }

                    currentYear = parsedDate.year;
                    const routeData: ParsedRouteData[] = COL_MAP.map((config) => {
                        const passengers = safeNum(row[config.paxCol]);
                        const revenue = safeNum(row[config.revCol]);
                        const routeDef = ROUTE_DEFS.find(def => def.routeKey === config.routeKey)!;

                        if (passengers.anomaly) {
                            errors.push(`第 ${i + 1} 行 ${routeDef.label} 人数字段不是有效数字：${String(row[config.paxCol])}`);
                        }

                        if (revenue.anomaly) {
                            errors.push(`第 ${i + 1} 行 ${routeDef.label} 营收字段不是有效数字：${String(row[config.revCol])}`);
                        }

                        return {
                            routeKey: config.routeKey,
                            label: routeDef.label,
                            passengers: passengers.value,
                            revenue: revenue.value,
                            hasAnomaly: passengers.anomaly || revenue.anomaly,
                        };
                    });

                    const totalRevenue = routeData.reduce((sum, item) => sum + item.revenue, 0);
                    const totalPassengers = routeData.reduce((sum, item) => sum + item.passengers, 0);

                    if (totalRevenue === 0 && totalPassengers === 0) {
                        diagnostics.skippedEmptyRowCount += 1;
                        pushDiagnosticSample(diagnostics, {
                            lineNumber: i + 1,
                            rawDate: dateLabel,
                            reason: 'empty-values',
                        });
                        continue;
                    }

                    results.push({
                        date: parsedDate.dateStr,
                        dateStr: parsedDate.dateStr,
                        dateLabel,
                        routes: routeData,
                        totalRevenue,
                        totalPassengers,
                    });
                }

                diagnostics.parsedCount = results.length;

                if (errors.length > 0) {
                    console.warn(`[Excel解析] 发现 ${errors.length} 处数字异常，系统已按 0 处理。`);
                    errors.forEach(error => console.warn(`  - ${error}`));
                }

                resolve({
                    rows: results,
                    diagnostics,
                });
            } catch (error) {
                console.error('[Excel解析] 读取失败:', error);
                reject(error);
            }
        };

        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
    });
}
