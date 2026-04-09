import { useState } from 'react'
import type { ChangeEvent } from 'react'

export type GlobalMetricsFormData = {
    quarterlyTarget: string
    todayRevenue: string
    todayPassengers: string
    boxOfficeRevenue: string
    boxOfficePassengers: string
    todayDispatch: string
}

type GlobalMetricsToastState = 'idle' | 'loading' | 'success'

const TODAY = new Date().toISOString().split('T')[0]

const DEFAULT_GLOBAL_METRICS: GlobalMetricsFormData = {
    quarterlyTarget: '20000000',
    todayRevenue: '',
    todayPassengers: '',
    boxOfficeRevenue: '',
    boxOfficePassengers: '',
    todayDispatch: '',
}

const isJsonObject = (value: unknown): value is Record<string, unknown> => (
    typeof value === 'object' && value !== null && !Array.isArray(value)
)

function loadGlobalMetrics(dateKey: string): GlobalMetricsFormData {
    const stored = localStorage.getItem(`daily_summary_${dateKey}`)
    if (!stored) return DEFAULT_GLOBAL_METRICS

    try {
        const parsed: unknown = JSON.parse(stored)
        if (isJsonObject(parsed)) {
            return {
                quarterlyTarget: String(parsed.quarterlyTarget ?? DEFAULT_GLOBAL_METRICS.quarterlyTarget),
                todayRevenue: String(parsed.todayRevenue ?? DEFAULT_GLOBAL_METRICS.todayRevenue),
                todayPassengers: String(parsed.todayPassengers ?? DEFAULT_GLOBAL_METRICS.todayPassengers),
                boxOfficeRevenue: String(parsed.boxOfficeRevenue ?? DEFAULT_GLOBAL_METRICS.boxOfficeRevenue),
                boxOfficePassengers: String(parsed.boxOfficePassengers ?? DEFAULT_GLOBAL_METRICS.boxOfficePassengers),
                todayDispatch: String(parsed.todayDispatch ?? DEFAULT_GLOBAL_METRICS.todayDispatch),
            }
        }
    } catch (error) {
        console.error('Failed to parse daily summary', error)
    }

    return DEFAULT_GLOBAL_METRICS
}

export function useGlobalMetrics() {
    const [globalDate, setGlobalDate] = useState(TODAY)
    const [globalMetrics, setGlobalMetrics] = useState<GlobalMetricsFormData>(() => loadGlobalMetrics(TODAY))
    const [globalToast, setGlobalToast] = useState<GlobalMetricsToastState>('idle')

    const globalStorageKey = `daily_summary_${globalDate}`

    const handleGlobalChange = (e: ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target
        setGlobalMetrics(prev => ({ ...prev, [name]: value }))
    }

    const handleGlobalDateChange = (e: ChangeEvent<HTMLInputElement>) => {
        const nextDate = e.target.value || TODAY
        setGlobalDate(nextDate)
        setGlobalMetrics(loadGlobalMetrics(nextDate))
    }

    const saveGlobalMetrics = () => {
        setGlobalToast('loading')
        localStorage.setItem(globalStorageKey, JSON.stringify(globalMetrics))
        setTimeout(() => {
            setGlobalToast('success')
            setTimeout(() => setGlobalToast('idle'), 2000)
        }, 500)
    }

    const resetGlobalMetrics = () => {
        if (!window.confirm(`确定要清空 ${globalDate} 的全局核心指标吗？`)) return
        setGlobalMetrics(DEFAULT_GLOBAL_METRICS)
        localStorage.removeItem(globalStorageKey)
    }

    return {
        globalDate,
        globalMetrics,
        globalToast,
        handleGlobalChange,
        handleGlobalDateChange,
        saveGlobalMetrics,
        resetGlobalMetrics,
    }
}
