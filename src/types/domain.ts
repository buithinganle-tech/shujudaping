/**
 * 涓氬姟绫诲瀷瀹氫箟锛堢粺涓€绠＄悊锛? *
 * 姝ゆ枃浠跺畾涔夐」鐩腑鐨勬牳蹇冧笟鍔＄被鍨嬶紝纭繚璺ㄦ枃浠剁被鍨嬩竴鑷存€с€? */

// ============================================================
// 绾胯矾閰嶇疆绫诲瀷
// ============================================================

/** 鐕冩枡绫诲瀷 */
export type FuelType = 'electric' | 'diesel';

/** 绾胯矾閰嶇疆椤癸紙鏉ヨ嚜 BUS_LINE_CONFIG 鐨勫€肩被鍨嬶級 */
export type BusLineConfig = {
    name: string;
    nameEn: string;
    defaultSeats: number;
    seatOptions: readonly number[] | null;
    defaultVehicles: number;
    trips: number;
    overtimeVehicles: { count: number; seats: number; trips: number } | null;
    fuelType: FuelType;
    baseRevenue: number;
    lastYearFuel: number | null;
    dailyEnergyCost: number;
};

/** 绾胯矾閿紙5 鏉¤繍钀ョ嚎璺級 */
export type RouteKey = 'huashi' | 'xiangxiang' | 'shigu' | 'route201' | 'huanghua';

// ============================================================
// 鏁版嵁璁板綍绫诲瀷
// ============================================================

/** 鍔犵彮杞﹁締閰嶇疆锛坣umber 绫诲瀷锛?*/
export interface OvertimeEntry {
    seats: number;
    trips: number;
}

/** 绾胯矾鏃ユ暟鎹紙灞曠ず灞傦紝鐢ㄤ簬 Dashboard锛?*/
export interface RouteData {
    id: RouteKey;
    name: string;
    nameEn: string;
    seats: number;
    fuelType: FuelType;
    baseRevenue: number;
    currentEnergy: number;
    lastYearFuel: number | null;
    realtimePassengers: number;
    revenueTrend: number;
    revenue: number;
    variance: number;
    isWarning: boolean;
    trips: number;
    vehicleCount: number;
    totalCapacity: number;
    needExpansion: boolean;
    overtimeList: OvertimeEntry[];
    overtimeTotalVehicles: number;
    overtimeTotalSeats: number;
    hasSubmitted: boolean;
    energyMetrics: import('./energy').EnergyMetrics;
}

/** 鎺у埗鍙版彁浜ょ殑璁板綍锛堝瓨鍌ㄥ眰锛岀敤浜?localStorage锛?*/
export interface SubmittedRecord {
    routeKey: RouteKey;
    routeName: string;
    date: string;              // YYYY-MM-DD
    passengerCount: number;
    vehicleCount: number;
    seats: number;
    trips: number;
    totalCapacity: number;
    revenue: number;
    energyCost: number;
    loadRate: number;
    overtimeList: OvertimeEntry[];
    notes: string;
    timestamp: string;
}

/** Dashboard 璇诲彇鐨勬帶鍒跺彴璁板綍锛堝悜鍚庡吋瀹瑰埆鍚嶏級 */
export type ConsoleRecord = SubmittedRecord;

/** 琛ㄥ崟鏁版嵁锛堝瓧绗︿覆绫诲瀷锛岀敤浜庤緭鍏ユ锛?*/
export interface RouteFormData {
    routeKey: RouteKey | '';
    date: string;
    passengerCount: string;
    vehicleCount: string;
    seats: string;
    trips: string;
    revenue: string;
    energyCost: string;
    notes: string;
    overtimeList: OvertimeEntryForm[];
}

/** 琛ㄥ崟鍔犵彮杞﹁締杈撳叆锛堝瓧绗︿覆绫诲瀷锛?*/
export interface OvertimeEntryForm {
    seats: string;
    trips: string;
}

// ============================================================
// Excel 瑙ｆ瀽绫诲瀷
// ============================================================

/** Excel 瑙ｆ瀽鍚庣殑绾胯矾鏁版嵁 */
export interface ParsedRouteData {
    routeKey: RouteKey;
    label: string;
    passengers: number;
    revenue: number;
    vehicles?: number;
    hasAnomaly?: boolean;
}

/** Excel 瑙ｆ瀽鍚庣殑琛屾暟鎹?*/
export interface ParsedRow {
    date: string;
    dateStr: string;
    dateLabel: string;
    routes: ParsedRouteData[];
    totalRevenue: number;
    totalPassengers: number;
}

/** 瀵煎叆鍘嗗彶璁板綍椤?*/
export interface ImportHistoryItem {
    dateStr: string;
    totalRevenue: number;
    totalPassengers: number;
    importedAt: string;
}

// ============================================================
// 鍏ㄥ眬鎸囨爣绫诲瀷
// ============================================================

/** 鏃ユ眹鎬绘暟鎹紙瀛樺偍鍦?daily_summary_${date}锛?*/
export interface DailySummary {
    todayRevenue: number;
    todayPassengers: number;
    yesterdayRevenue: number;
    yesterdayPassengers: number;
    monthRevenue: number;
    monthPassengers: number;
    ytdRevenue: number;
    ytdPassengers: number;
    ytdProgress: number;
    targetRevenue: number;
}

/** 鍏ㄥ眬鎸囨爣閰嶇疆锛堝瓨鍌ㄥ湪 global_metrics_config锛?*/
export interface GlobalMetricsConfig {
    quarterlyTarget: number;
    targetRevenue: number;
}

// ============================================================
// 鍥捐〃绫诲瀷
// ============================================================

/** 鎵╁睍鍥捐〃鐨勬爣绛鹃〉 */
export type ChartTab = 'revenue' | 'loadRate' | 'cost';

/** 杩蜂綘鍥炬暟鎹偣 */
export interface SparklineDataPoint {
    date: string;
    value: number;
}

/** 杩蜂綘鍥炬暟鎹?*/
export interface SparklineData {
    dates: string[];
    values: number[];
}

