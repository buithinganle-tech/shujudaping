import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { WidgetConfig, Json, JsonObject } from '../types/supabase'

export interface RouteMetricRow {
    id: string
    route_name: string
    record_date: string
    revenue: number
    passenger_count: number
    energy_cost: number
    mileage: number
    custom_metrics?: JsonObject | null
    [key: string]: Json | number | string | null | undefined // allow dynamic metric access
}

type DateRangeConfig = {
    type: 'last_7_days' | 'last_30_days' | 'this_month' | 'last_month' | 'custom' | 'last_month_same_period'
    start?: string
    end?: string
}

export interface WidgetDataResult {
    primary: RouteMetricRow[]
    compare: RouteMetricRow[]
    isLoading: boolean
    error: string | null
}

const WIDGET_KEY_DELIM = '\u0001'

function encodeList(items?: string[]): string {
    return items && items.length > 0 ? items.join(WIDGET_KEY_DELIM) : ''
}

function decodeList(value: string): string[] {
    return value ? value.split(WIDGET_KEY_DELIM) : []
}

function encodeDateRange(range?: DateRangeConfig): string {
    if (!range) return ''
    return [range.type, range.start ?? '', range.end ?? ''].join('|')
}

function decodeDateRange(value: string): DateRangeConfig | undefined {
    if (!value) return undefined

    const [type, start, end] = value.split('|')
    if (!type) return undefined

    return {
        type: type as DateRangeConfig['type'],
        start: start || undefined,
        end: end || undefined,
    }
}

function buildWidgetDataKey(config: WidgetConfig | undefined): string {
    if (!config) return ''

    return [
        encodeList(config.routes),
        encodeList(config.compare_routes),
        encodeDateRange(config.date_range),
        encodeDateRange(config.compare_date_range),
    ].join('::')
}

function decodeWidgetDataKey(key: string): {
    routes: string[]
    compareRoutes: string[]
    dateRange?: DateRangeConfig
    compareDateRange?: DateRangeConfig
} {
    const [routesRaw = '', compareRoutesRaw = '', dateRangeRaw = '', compareDateRangeRaw = ''] = key.split('::')

    return {
        routes: decodeList(routesRaw),
        compareRoutes: decodeList(compareRoutesRaw),
        dateRange: decodeDateRange(dateRangeRaw),
        compareDateRange: decodeDateRange(compareDateRangeRaw),
    }
}

/**
 * 根据 WidgetConfig 中的线路、时间、对比等配置，
 * 从 route_daily_metrics 表中精准查询数据。
 */
export function useWidgetData(config: WidgetConfig | undefined): WidgetDataResult {
    const [primary, setPrimary] = useState<RouteMetricRow[]>([])
    const [compare, setCompare] = useState<RouteMetricRow[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const widgetDataKey = buildWidgetDataKey(config)

    useEffect(() => {
        const { routes, compareRoutes, dateRange, compareDateRange } = decodeWidgetDataKey(widgetDataKey)

        if (routes.length === 0) {
            setIsLoading(false)
            return
        }

        let cancelled = false

        const fetchData = async () => {
            setIsLoading(true)
            setError(null)

            try {
                // ── 计算日期范围 ──
                const { start, end } = resolveDateRange(dateRange)

                // ── 主数据查询 ──
                let primaryQuery = supabase
                    .from('route_daily_metrics')
                    .select('*')
                    .in('route_name', routes)
                    .order('record_date', { ascending: true })

                if (start) primaryQuery = primaryQuery.gte('record_date', start)
                if (end) primaryQuery = primaryQuery.lte('record_date', end)

                const { data: primaryData, error: primaryError } = await primaryQuery

                if (cancelled) return

                if (primaryError) {
                    setError(`主数据查询失败: ${primaryError.message}`)
                    return
                }
                setPrimary(flattenCustomMetrics((primaryData as RouteMetricRow[]) || []))

                // ── 对比数据查询（如果有） ──
                if (compareRoutes.length > 0) {
                    const compareRange = compareDateRange
                        ? resolveDateRange(compareDateRange)
                        : { start, end } // 默认用同一时间段

                    let compareQuery = supabase
                        .from('route_daily_metrics')
                        .select('*')
                        .in('route_name', compareRoutes)
                        .order('record_date', { ascending: true })

                    if (compareRange.start) compareQuery = compareQuery.gte('record_date', compareRange.start)
                    if (compareRange.end) compareQuery = compareQuery.lte('record_date', compareRange.end)

                    const { data: compareData, error: compareError } = await compareQuery

                    if (cancelled) return

                    if (compareError) {
                        setError(`对比数据查询失败: ${compareError.message}`)
                    } else {
                        setCompare(flattenCustomMetrics((compareData as RouteMetricRow[]) || []))
                    }
                } else {
                    setCompare([])
                }
            } catch (err: unknown) {
                if (cancelled) return
                const message = err instanceof Error ? err.message : '未知查询错误';
                setError(message)
            } finally {
                if (!cancelled) {
                    setIsLoading(false)
                }
            }
        }

        void fetchData()

        return () => {
            cancelled = true
        }
    }, [widgetDataKey])

    return { primary, compare, isLoading, error }
}

// ── 工具函数：将 date_range 配置解析为起止日期字符串 ──
function resolveDateRange(
    range?: DateRangeConfig
): { start: string | null; end: string | null } {
    if (!range) return { start: null, end: null }

    const today = new Date()
    const fmt = (d: Date) => d.toISOString().split('T')[0]

    switch (range.type) {
        case 'last_7_days': {
            const s = new Date(today)
            s.setDate(s.getDate() - 6)
            return { start: fmt(s), end: fmt(today) }
        }
        case 'last_30_days': {
            const s = new Date(today)
            s.setDate(s.getDate() - 29)
            return { start: fmt(s), end: fmt(today) }
        }
        case 'this_month': {
            const s = new Date(today.getFullYear(), today.getMonth(), 1)
            return { start: fmt(s), end: fmt(today) }
        }
        case 'last_month': {
            const s = new Date(today.getFullYear(), today.getMonth() - 1, 1)
            const e = new Date(today.getFullYear(), today.getMonth(), 0) // last day of prev month
            return { start: fmt(s), end: fmt(e) }
        }
        case 'last_month_same_period': {
            const s = new Date(today)
            s.setMonth(s.getMonth() - 1)
            s.setDate(1)
            const e = new Date(today)
            e.setMonth(e.getMonth() - 1)
            return { start: fmt(s), end: fmt(e) }
        }
        case 'custom':
            return { start: range.start || null, end: range.end || null }
        default:
            return { start: null, end: null }
    }
}

/**
 * 将每行的 custom_metrics JSONB 字段平铺到行对象上，
 * 使自定义指标的 key（如 maintenance_fee）可以像 revenue 一样直接通过 row[key] 访问。
 */
function flattenCustomMetrics(rows: RouteMetricRow[]): RouteMetricRow[] {
    return rows.map(row => {
        if (!row.custom_metrics || typeof row.custom_metrics !== 'object' || Array.isArray(row.custom_metrics)) return row
        return { ...row, ...row.custom_metrics }
    })
}
