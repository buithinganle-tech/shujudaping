import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Link } from 'react-router-dom'
import { Send, CheckCircle, AlertCircle, ArrowLeft, BarChart2, Loader2, Route, Building2, PlusCircle, Trash2 } from 'lucide-react'
import type { Database, JsonObject } from '../types/supabase'

// ── 分公司数据录入（原有功能） ─────────────────────────
const BRANCHES = ['湘潭客运分公司', '易俗河汽车站', '湘乡汽车站', '韶山汽车站', '公交集团']

type ToastState = 'idle' | 'loading' | 'success' | 'error'

interface BranchFormData {
    branch_name: string
    daily_revenue: string
    passenger_flow: string
    charter_revenue: string
    social_engagement: string
    project_progress: number
    safety_days: string
}

const DEFAULT_BRANCH_FORM: BranchFormData = {
    branch_name: BRANCHES[0],
    daily_revenue: '', passenger_flow: '', charter_revenue: '',
    social_engagement: '', project_progress: 50, safety_days: '',
}

// ── 线路每日数据录入（新增功能） ─────────────────────────
interface RouteFormData {
    route_name: string
    record_date: string
    revenue: string
    passenger_count: string
    energy_cost: string
    mileage: string
}

interface GlobalMetricsFormData {
    quarterlyTarget: string
    todayRevenue: string
    todayPassengers: string
    boxOfficeRevenue: string
    boxOfficePassengers: string
    todayDispatch: string
}

type RouteDailyMetricRow = Database['public']['Tables']['route_daily_metrics']['Row']

const today = new Date().toISOString().split('T')[0]

const DEFAULT_ROUTE_FORM: RouteFormData = {
    route_name: '', record_date: today,
    revenue: '', passenger_count: '', energy_cost: '', mileage: '',
}

const DEFAULT_GLOBAL_METRICS: GlobalMetricsFormData = {
    quarterlyTarget: '20000000',
    todayRevenue: '',
    todayPassengers: '',
    boxOfficeRevenue: '',
    boxOfficePassengers: '',
    todayDispatch: '',
}

const isJsonObject = (value: unknown): value is JsonObject => (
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

// ── 通用输入组件 ──
function InputField({ label, name, value, onChange, placeholder, unit, type = 'number' }: {
    label: string; name: string; value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    placeholder?: string; unit?: string; type?: string;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-300">{label}</label>
            <div className="flex items-center gap-2 bg-slate-900/60 border border-slate-700/60 rounded-lg overflow-hidden focus-within:border-cyan-500/70 transition-colors">
                <input
                    type={type} name={name} value={value} onChange={onChange}
                    placeholder={placeholder ?? '请输入数值'} min="0"
                    className="flex-1 bg-transparent px-4 py-3 text-white placeholder-slate-600 outline-none text-base"
                />
                {unit && <span className="pr-4 text-sm text-slate-500 shrink-0">{unit}</span>}
            </div>
        </div>
    )
}

export default function AdminPage() {
    const [activeTab, setActiveTab] = useState<'branch' | 'route'>('route')

    // ── 分公司表单状态 ──
    const [branchForm, setBranchForm] = useState<BranchFormData>(DEFAULT_BRANCH_FORM)
    const [branchToast, setBranchToast] = useState<ToastState>('idle')
    const [branchErr, setBranchErr] = useState('')

    // ── 线路表单状态 ──
    const [routeForm, setRouteForm] = useState<RouteFormData>(DEFAULT_ROUTE_FORM)
    const [routeToast, setRouteToast] = useState<ToastState>('idle')
    const [routeErr, setRouteErr] = useState('')
    const [availableRoutes, setAvailableRoutes] = useState<string[]>([])
    const [newRouteName, setNewRouteName] = useState('')
    // ── 自定义指标 ──
    const [customMetrics, setCustomMetrics] = useState<{ name: string; value: string }[]>([])
    // ── 回显状态 ──
    const [isExistingRecord, setIsExistingRecord] = useState(false)
    const [isEchoLoading, setIsEchoLoading] = useState(false)

    // ── 全局核心指标状态 ──
    const [globalDate, setGlobalDate] = useState(today)
    const globalStorageKey = `daily_summary_${globalDate}`
    const [globalMetrics, setGlobalMetrics] = useState<GlobalMetricsFormData>(() => loadGlobalMetrics(today))
    const [globalToast, setGlobalToast] = useState<'idle' | 'loading' | 'success'>('idle')

    // 页面加载时自动从 LocalStorage 回显
    useEffect(() => {
        const nextMetrics = loadGlobalMetrics(globalDate)
        void Promise.resolve().then(() => setGlobalMetrics(nextMetrics))
    }, [globalDate])

    const handleGlobalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target
        setGlobalMetrics(prev => ({ ...prev, [name]: value }))
    }

    const handleGlobalDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const nextDate = e.target.value || today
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
        if (!window.confirm(`确定要清空 ${globalDate} 的全局核心指标吗？`)) return;
        setGlobalMetrics(DEFAULT_GLOBAL_METRICS)
        localStorage.removeItem(globalStorageKey)
    }

    // 加载已有线路列表
    useEffect(() => {
        const fetchRoutes = async () => {
            const { data } = await supabase.from('route_daily_metrics').select('route_name')
            if (data) {
                const unique = [...new Set((data as Pick<RouteDailyMetricRow, 'route_name'>[]).map(r => r.route_name))]
                setAvailableRoutes(unique)
                if (unique.length > 0) {
                    setRouteForm(prev => prev.route_name ? prev : { ...prev, route_name: unique[0] })
                }
            }
        }
        fetchRoutes()
    }, [])

    // ── 核心：选择线路+日期后自动回显已有数据 / 智能模板 ──
    useEffect(() => {
        const effectiveRoute = newRouteName.trim() || routeForm.route_name
        if (!effectiveRoute || !routeForm.record_date) return

        const echoFill = async () => {
            setIsEchoLoading(true)

            // 1️⃣ 尝试加载当天的记录
            const { data: exact } = await supabase
                .from('route_daily_metrics')
                .select('*')
                .eq('route_name', effectiveRoute)
                .eq('record_date', routeForm.record_date)
                .maybeSingle()

            const exactRow = exact as RouteDailyMetricRow | null
            if (exactRow) {
                // ✅ 找到已有记录 → 回填所有字段
                setRouteForm(prev => ({
                    ...prev,
                    revenue: String(exactRow.revenue ?? ''),
                    passenger_count: String(exactRow.passenger_count ?? ''),
                    energy_cost: String(exactRow.energy_cost ?? ''),
                    mileage: String(exactRow.mileage ?? ''),
                }))
                // 回填自定义指标
                const cm = exactRow.custom_metrics
                if (isJsonObject(cm) && Object.keys(cm).length > 0) {
                    setCustomMetrics(Object.entries(cm).map(([name, value]) => ({ name, value: String(value) })))
                } else {
                    setCustomMetrics([])
                }
                setIsExistingRecord(true)
            } else {
                // ❌ 当天无数据 → 清空数值，但智能加载模板
                setRouteForm(prev => ({
                    ...prev,
                    revenue: '', passenger_count: '', energy_cost: '', mileage: '',
                }))
                setIsExistingRecord(false)

                // 2️⃣ 智能模板：从该线路最近一次的记录中提取自定义指标名称
                const { data: latest } = await supabase
                    .from('route_daily_metrics')
                    .select('custom_metrics')
                    .eq('route_name', effectiveRoute)
                    .order('record_date', { ascending: false })
                    .limit(1)
                    .maybeSingle()

                const latestCm = (latest as Pick<RouteDailyMetricRow, 'custom_metrics'> | null)?.custom_metrics
                if (isJsonObject(latestCm) && Object.keys(latestCm).length > 0) {
                    // 只复用指标名称，数值留空
                    setCustomMetrics(Object.keys(latestCm).map(name => ({ name, value: '' })))
                } else {
                    setCustomMetrics([])
                }
            }
            setIsEchoLoading(false)
        }

        echoFill()
    }, [routeForm.route_name, routeForm.record_date, newRouteName])

    // ── 分公司提交 ──
    const handleBranchSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setBranchToast('loading'); setBranchErr('')
        const payload = {
            branch_name: branchForm.branch_name,
            daily_revenue: Number(branchForm.daily_revenue) || 0,
            passenger_flow: Number(branchForm.passenger_flow) || 0,
            charter_revenue: Number(branchForm.charter_revenue) || 0,
            social_engagement: Number(branchForm.social_engagement) || 0,
            project_progress: branchForm.project_progress,
            safety_days: Number(branchForm.safety_days) || 0,
            is_active: true, updated_at: new Date().toISOString(),
        }
        const { error } = await supabase.from('company_metrics').upsert(payload, { onConflict: 'branch_name' })
        if (error) { setBranchErr(error.message); setBranchToast('error') }
        else { setBranchToast('success'); setTimeout(() => setBranchToast('idle'), 3000) }
    }

    // ── 线路提交（upsert） ──
    const handleRouteSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const routeName = newRouteName.trim() || routeForm.route_name
        if (!routeName) { setRouteErr('请选择或输入线路名'); setRouteToast('error'); return }
        if (!routeForm.record_date) { setRouteErr('请选择日期'); setRouteToast('error'); return }

        setRouteToast('loading'); setRouteErr('')
        const payload = {
            route_name: routeName,
            record_date: routeForm.record_date,
            revenue: Number(routeForm.revenue) || 0,
            passenger_count: Number(routeForm.passenger_count) || 0,
            energy_cost: Number(routeForm.energy_cost) || 0,
            mileage: Number(routeForm.mileage) || 0,
            custom_metrics: customMetrics.reduce((acc, cm) => {
                const k = cm.name.trim()
                if (k) acc[k] = Number(cm.value) || 0
                return acc
            }, {} as Record<string, number>),
        }
        const { error } = await supabase
            .from('route_daily_metrics')
            .upsert(payload, { onConflict: 'route_name,record_date' })

        if (error) { setRouteErr(error.message); setRouteToast('error') }
        else {
            setRouteToast('success')
            // 新线路加入列表
            if (!availableRoutes.includes(routeName)) {
                setAvailableRoutes(prev => [...prev, routeName])
            }
            setNewRouteName('')
            setTimeout(() => setRouteToast('idle'), 3000)
        }
    }

    const handleBranchChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target
        setBranchForm(prev => ({ ...prev, [name]: name === 'project_progress' ? Number(value) : value }))
    }

    const handleRouteChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target
        setRouteForm(prev => ({ ...prev, [name]: value }))
    }

    const tabCls = (active: boolean) =>
        `flex-1 py-3 text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-2 ${active ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30' : 'text-slate-500 hover:text-slate-300 border border-transparent'}`

    return (
        <div className="min-h-screen bg-[#0b1120] text-slate-200 flex flex-col items-center py-8 px-4">
            {/* Header */}
            <div className="w-full max-w-md mb-6">
                <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-cyan-400 transition-colors mb-4">
                    <ArrowLeft className="w-3.5 h-3.5" /> 返回大屏监控
                </Link>
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-cyan-500/10 rounded-lg border border-cyan-500/20">
                        <BarChart2 className="w-5 h-5 text-cyan-400" />
                    </div>
                    <div>
                        <h1 className="text-lg font-bold text-white">湘潭交运集团</h1>
                        <p className="text-xs text-slate-500 tracking-wider">数据填报端 · 各分公司使用</p>
                    </div>
                </div>
            </div>

            {/* ════════ 全局核心指标填报区 ════════ */}
            <div className="w-full max-w-3xl bg-slate-800/40 backdrop-blur-md rounded-2xl border border-slate-700/50 p-6 mb-6 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-5">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <BarChart2 className="w-5 h-5 text-cyan-400" /> 指标中心填报
                    </h2>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex items-center gap-2 bg-slate-900/40 p-1.5 rounded-lg border border-slate-700/50">
                            <span className="text-xs text-slate-400 pl-2">正在编辑数据：</span>
                            <input
                                type="date"
                                value={globalDate}
                                onChange={handleGlobalDateChange}
                                className="bg-slate-900/80 border border-slate-700/60 rounded-md px-3 py-1.5 text-sm font-medium text-cyan-400 text-center outline-none focus:border-cyan-500/70 shadow-[0_0_10px_rgba(6,182,212,0.1)] focus:shadow-[0_0_15px_rgba(6,182,212,0.3)] transition-all cursor-pointer"
                            />
                        </div>
                        <button type="button" onClick={resetGlobalMetrics} className="text-xs text-slate-400 hover:text-rose-400 transition-colors flex items-center justify-center gap-1 bg-slate-800/50 px-3 py-2 rounded-lg shrink-0">
                            <Trash2 className="w-3.5 h-3.5" /> 重置当日数据
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
                    <InputField label="季度总目标" name="quarterlyTarget" value={globalMetrics.quarterlyTarget} onChange={handleGlobalChange} placeholder="如：20000000" unit="元" />
                    <InputField label="今日总营收" name="todayRevenue" value={globalMetrics.todayRevenue} onChange={handleGlobalChange} placeholder="如：150000" unit="元" />
                    <InputField label="今日总人数" name="todayPassengers" value={globalMetrics.todayPassengers} onChange={handleGlobalChange} placeholder="如：5200" unit="人" />
                    <InputField label="当日票房营收" name="boxOfficeRevenue" value={globalMetrics.boxOfficeRevenue} onChange={handleGlobalChange} placeholder="如：85000" unit="元" />
                    <InputField label="当日票房人数" name="boxOfficePassengers" value={globalMetrics.boxOfficePassengers} onChange={handleGlobalChange} placeholder="如：3100" unit="人" />
                    <InputField label="今日总发班数" name="todayDispatch" value={globalMetrics.todayDispatch} onChange={handleGlobalChange} placeholder="如：120" unit="趟" />
                </div>

                <div className="mt-6 flex justify-end">
                    <button type="button" onClick={saveGlobalMetrics} disabled={globalToast === 'loading'}
                        className="flex items-center gap-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 text-white font-bold px-6 py-2.5 rounded-xl transition-all duration-200 text-sm active:scale-95 shadow-lg shadow-cyan-900/20">
                        {globalToast === 'loading' ? (<><Loader2 className="w-4 h-4 animate-spin" /> 保存中...</>) : globalToast === 'success' ? (<><CheckCircle className="w-4 h-4" /> 已存入本地</>) : (<><Send className="w-4 h-4" /> 保存全局指标</>)}
                    </button>
                </div>
            </div>

            {/* Tab Switcher */}
            <div className="w-full max-w-md flex gap-2 mb-4">
                <button onClick={() => setActiveTab('route')} className={tabCls(activeTab === 'route')}>
                    <Route className="w-4 h-4" /> 线路每日数据
                </button>
                <button onClick={() => setActiveTab('branch')} className={tabCls(activeTab === 'branch')}>
                    <Building2 className="w-4 h-4" /> 分公司总览
                </button>
            </div>

            {/* ════════ 线路每日数据录入 ════════ */}
            {activeTab === 'route' && (
                <form onSubmit={handleRouteSubmit}
                    className="w-full max-w-md bg-slate-800/40 backdrop-blur-md rounded-2xl border border-slate-700/50 p-6 flex flex-col gap-5 shadow-xl">

                    {/* 线路选择 / 新增 */}
                    <div className="flex flex-col gap-1.5">
                        <label className="text-sm font-medium text-slate-300">线路名称</label>
                        {availableRoutes.length > 0 ? (
                            <select name="route_name" value={routeForm.route_name} onChange={handleRouteChange}
                                className="bg-slate-900/60 border border-slate-700/60 rounded-lg px-4 py-3 text-white outline-none focus:border-cyan-500/70 transition-colors appearance-none text-base">
                                {availableRoutes.map(r => <option key={r} value={r}>{r}</option>)}
                            </select>
                        ) : (
                            <p className="text-xs text-slate-500">暂无线路，请在下方输入新线路名</p>
                        )}
                        <input type="text" value={newRouteName} onChange={e => setNewRouteName(e.target.value)}
                            placeholder="或输入新线路名，如：湘潭-韶山"
                            className="bg-slate-900/60 border border-slate-700/60 rounded-lg px-4 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-cyan-500/70 transition-colors" />
                    </div>

                    {/* 日期选择 */}
                    <div className="flex flex-col gap-1.5">
                        <label className="text-sm font-medium text-slate-300">数据日期</label>
                        <input type="date" name="record_date" value={routeForm.record_date} onChange={handleRouteChange}
                            className="bg-slate-900/60 border border-slate-700/60 rounded-lg px-4 py-3 text-white outline-none focus:border-cyan-500/70 transition-colors text-base" />
                    </div>

                    {/* 状态提示条 */}
                    {isEchoLoading ? (
                        <div className="flex items-center gap-2 text-xs text-slate-500 py-1">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" /> 正在查询已有数据...
                        </div>
                    ) : isExistingRecord ? (
                        <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-lg px-3 py-2 text-xs">
                            <CheckCircle className="w-3.5 h-3.5 shrink-0" /> 已找到记录，修改后点击提交即可更新
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 text-xs text-slate-600 py-1">
                            ⚪ 新记录（将创建）
                        </div>
                    )}

                    <div className="h-px bg-slate-700/40" />

                    <InputField label="当日营收" name="revenue" value={routeForm.revenue} onChange={handleRouteChange} placeholder="如：5000" unit="元" />
                    <InputField label="当日人数" name="passenger_count" value={routeForm.passenger_count} onChange={handleRouteChange} placeholder="如：200" unit="人" />
                    <InputField label="当日能耗" name="energy_cost" value={routeForm.energy_cost} onChange={handleRouteChange} placeholder="如：800" unit="元" />
                    <InputField label="当日里程" name="mileage" value={routeForm.mileage} onChange={handleRouteChange} placeholder="如：350" unit="km" />

                    {/* ── 自定义指标动态列表 ── */}
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                            <label className="text-sm font-medium text-slate-300">自定义指标</label>
                            <button type="button" onClick={() => setCustomMetrics(prev => [...prev, { name: '', value: '' }])}
                                className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 transition-colors">
                                <PlusCircle className="w-3.5 h-3.5" /> 添加指标
                            </button>
                        </div>
                        {customMetrics.length === 0 && (
                            <p className="text-xs text-slate-600">点击上方“添加指标”可自由扩展，如：维修费、油耗义等</p>
                        )}
                        {customMetrics.map((cm, idx) => (
                            <div key={idx} className="flex gap-2 items-center">
                                <input type="text" value={cm.name}
                                    onChange={e => {
                                        const updated = [...customMetrics]
                                        updated[idx].name = e.target.value
                                        setCustomMetrics(updated)
                                    }}
                                    placeholder="指标名，如：维修费"
                                    className="flex-1 bg-slate-900/60 border border-slate-700/60 rounded-lg px-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-cyan-500/70 transition-colors" />
                                <input type="number" value={cm.value}
                                    onChange={e => {
                                        const updated = [...customMetrics]
                                        updated[idx].value = e.target.value
                                        setCustomMetrics(updated)
                                    }}
                                    placeholder="数值"
                                    className="w-28 bg-slate-900/60 border border-slate-700/60 rounded-lg px-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-cyan-500/70 transition-colors" />
                                <button type="button" onClick={() => setCustomMetrics(prev => prev.filter((_, i) => i !== idx))}
                                    className="p-2 text-slate-500 hover:text-red-400 rounded-lg transition-colors">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        ))}
                    </div>

                    <button type="submit" disabled={routeToast === 'loading'}
                        className="mt-2 flex items-center justify-center gap-2 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-700 disabled:text-slate-500 text-slate-900 font-bold py-4 rounded-xl transition-all duration-200 text-base active:scale-95">
                        {routeToast === 'loading' ? (<><Loader2 className="w-5 h-5 animate-spin" /> 提交中...</>) : (<><Send className="w-5 h-5" /> 提交线路数据</>)}
                    </button>

                    {routeToast === 'success' && (
                        <div className="flex items-center gap-2 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 rounded-lg px-4 py-3 text-sm">
                            <CheckCircle className="w-4 h-4 shrink-0" /> 线路数据已保存，大屏将实时更新！
                        </div>
                    )}
                    {routeToast === 'error' && (
                        <div className="flex items-start gap-2 bg-rose-500/15 border border-rose-500/30 text-rose-400 rounded-lg px-4 py-3 text-sm">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> <span>提交失败：{routeErr}</span>
                        </div>
                    )}
                </form>
            )}

            {/* ════════ 分公司总览录入（原有） ════════ */}
            {activeTab === 'branch' && (
                <form onSubmit={handleBranchSubmit}
                    className="w-full max-w-md bg-slate-800/40 backdrop-blur-md rounded-2xl border border-slate-700/50 p-6 flex flex-col gap-5 shadow-xl">

                    <div className="flex flex-col gap-1.5">
                        <label className="text-sm font-medium text-slate-300">分公司 / 站点</label>
                        <select name="branch_name" value={branchForm.branch_name} onChange={handleBranchChange}
                            className="bg-slate-900/60 border border-slate-700/60 rounded-lg px-4 py-3 text-white outline-none focus:border-cyan-500/70 transition-colors appearance-none text-base">
                            {BRANCHES.map(b => <option key={b} value={b}>{b}</option>)}
                        </select>
                    </div>

                    <div className="h-px bg-slate-700/40" />

                    <InputField label="今日营收" name="daily_revenue" value={branchForm.daily_revenue} onChange={handleBranchChange} placeholder="如：125000" unit="元" />
                    <InputField label="今日客流量" name="passenger_flow" value={branchForm.passenger_flow} onChange={handleBranchChange} placeholder="如：6800" unit="人次" />
                    <InputField label="包车业务营收" name="charter_revenue" value={branchForm.charter_revenue} onChange={handleBranchChange} placeholder="如：38000" unit="元" />
                    <InputField label="抖音互动量" name="social_engagement" value={branchForm.social_engagement} onChange={handleBranchChange} placeholder="如：52000" unit="次" />
                    <InputField label="安全运行天数" name="safety_days" value={branchForm.safety_days} onChange={handleBranchChange} placeholder="如：1825" unit="天" />

                    <div className="flex flex-col gap-2">
                        <div className="flex justify-between items-center">
                            <label className="text-sm font-medium text-slate-300">重点项目完成进度</label>
                            <span className="text-2xl font-mono font-bold text-cyan-400">{branchForm.project_progress}%</span>
                        </div>
                        <input type="range" name="project_progress" min={0} max={100} value={branchForm.project_progress} onChange={handleBranchChange}
                            className="w-full h-2 rounded-full appearance-none cursor-pointer accent-cyan-400 bg-slate-700" />
                        <div className="flex justify-between text-xs text-slate-600">
                            <span>0%</span><span>50%</span><span>100%</span>
                        </div>
                    </div>

                    <button type="submit" disabled={branchToast === 'loading'}
                        className="mt-2 flex items-center justify-center gap-2 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-700 disabled:text-slate-500 text-slate-900 font-bold py-4 rounded-xl transition-all duration-200 text-base active:scale-95">
                        {branchToast === 'loading' ? (<><Loader2 className="w-5 h-5 animate-spin" /> 提交中...</>) : (<><Send className="w-5 h-5" /> 提交数据至大屏</>)}
                    </button>

                    {branchToast === 'success' && (
                        <div className="flex items-center gap-2 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 rounded-lg px-4 py-3 text-sm">
                            <CheckCircle className="w-4 h-4 shrink-0" /> 提交成功，数据已实时同步至监控大屏！
                        </div>
                    )}
                    {branchToast === 'error' && (
                        <div className="flex items-start gap-2 bg-rose-500/15 border border-rose-500/30 text-rose-400 rounded-lg px-4 py-3 text-sm">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> <span>提交失败：{branchErr}</span>
                        </div>
                    )}
                </form>
            )}

            <p className="mt-6 text-xs text-slate-700 text-center">
                仅供内部各站点管理员使用 · 数据提交后立即写入数据库
            </p>
        </div>
    )
}
