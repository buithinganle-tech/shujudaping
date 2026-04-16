import * as XLSX from 'xlsx';
import type { ParsedRow, ParsedRouteData, RouteKey } from '../types/domain';

export type ParsedImportRow = Omit<ParsedRow, 'date'> & {
    date: string;
    dateStr: string;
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

function parseExcelDate(raw: unknown): string | null {
    if (typeof raw === 'number' && raw > 40000 && raw < 60000) {
        const d = new Date((raw - 25569) * 86400 * 1000);
        d.setHours(d.getHours() + 8);
        const y = d.getFullYear();
        const m = d.getMonth() + 1;
        const day = d.getDate();
        return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }

    if (raw instanceof Date) {
        const d = new Date(raw.getTime());
        d.setHours(d.getHours() + 8);
        const y = d.getFullYear();
        const m = d.getMonth() + 1;
        const day = d.getDate();
        return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }

    const s = String(raw ?? '').trim();
    const chineseDate = s.match(/(\d{1,2})月(\d{1,2})日/);
    if (chineseDate) {
        const month = parseInt(chineseDate[1], 10);
        const day = parseInt(chineseDate[2], 10);
        const year = new Date().getFullYear();
        if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
            return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        }
    }

    const iso = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (iso) {
        return `${iso[1]}-${String(parseInt(iso[2], 10)).padStart(2, '0')}-${String(parseInt(iso[3], 10)).padStart(2, '0')}`;
    }

    return null;
}

function safeNum(v: unknown): { value: number; anomaly: boolean } {
    if (v === null || v === undefined || v === '') return { value: 0, anomaly: false };
    const n = Number(v);
    if (Number.isNaN(n)) return { value: 0, anomaly: true };
    return { value: Math.round(n * 100) / 100, anomaly: false };
}

export async function parseExcelFile(file: File): Promise<ParsedImportRow[]> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const data = new Uint8Array(evt.target!.result as ArrayBuffer);
                const wb = XLSX.read(data, { type: 'array' });
                const ws = wb.Sheets[wb.SheetNames[0]];
                const raw: unknown[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });

                console.log(`[Excel解析] 总行数 ${raw.length}, 跳过前 ${HEADER_SKIP} 行`);

                for (let k = HEADER_SKIP; k < Math.min(raw.length, HEADER_SKIP + 3); k++) {
                    const row = raw[k];
                    if (!row || !row[0]) continue;
                    const dateStr = parseExcelDate(row[0]);
                    const revSum = COL_MAP.map(cfg => safeNum(row[cfg.revCol]).value).reduce((a, b) => a + b, 0);
                    console.log(`[Excel解析验证] 行号 ${k + 1} | 原始日期单元格内容: ${row[0]} | 转换后的日期: ${dateStr} | 该行营收总额: ¥${revSum}`);
                }

                const results: ParsedImportRow[] = [];
                const errors: string[] = [];

                for (let i = HEADER_SKIP; i < raw.length; i++) {
                    const row = raw[i];
                    if (!row || !row[0]) continue;

                    const dateLabel = String(row[0]).trim();
                    if (
                        dateLabel.includes('包车') || dateLabel.includes('合计') || dateLabel.includes('总')
                        || dateLabel.includes('日期') || dateLabel.includes('湘江')
                        || dateLabel.includes('人数') || dateLabel.includes('营收')
                        || dateLabel.includes('线路')
                    ) continue;

                    const dateStr = parseExcelDate(row[0]);
                    if (!dateStr) {
                        console.warn(`[Excel解析] 第 ${i + 1} 行日期无法识别: "${dateLabel}" (type=${typeof row[0]})`);
                        continue;
                    }

                    const routeData: ParsedRouteData[] = COL_MAP.map(cfg => {
                        const pax = safeNum(row[cfg.paxCol]);
                        const rev = safeNum(row[cfg.revCol]);
                        const def = ROUTE_DEFS.find(d => d.routeKey === cfg.routeKey)!;
                        if (pax.anomaly) errors.push(`第 ${i + 1} 行 ${def.label}人数列(${String.fromCharCode(65 + cfg.paxCol)}) 非数字: "${row[cfg.paxCol]}"`);
                        if (rev.anomaly) errors.push(`第 ${i + 1} 行 ${def.label}营收列(${String.fromCharCode(65 + cfg.revCol)}) 非数字: "${row[cfg.revCol]}"`);
                        return {
                            routeKey: cfg.routeKey,
                            label: def.label,
                            passengers: pax.value,
                            revenue: rev.value,
                            hasAnomaly: pax.anomaly || rev.anomaly,
                        };
                    });

                    const totalRevenue = routeData.reduce((sum, item) => sum + item.revenue, 0);
                    const totalPassengers = routeData.reduce((sum, item) => sum + item.passengers, 0);
                    if (totalRevenue === 0 && totalPassengers === 0) continue;

                    results.push({ date: dateStr, dateStr, dateLabel, routes: routeData, totalRevenue, totalPassengers });
                }

                if (errors.length > 0) {
                    console.warn(`[Excel解析] ${errors.length} 处数据异常（已自动置0）`);
                    errors.forEach(e => console.warn('  ⚠', e));
                }
                console.log(`[Excel解析] 成功解析 ${results.length} 天数据`);

                resolve(results);
            } catch (error) {
                console.error('[Excel解析] 致命错误:', error);
                reject(error);
            }
        };
        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
    });
}
