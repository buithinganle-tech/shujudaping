import { useMemo, useState } from 'react';
import { Home, Compass, Calendar, MessageSquare, PieChart, Settings, Lock, Unlock, Plus } from 'lucide-react';
import ReactECharts from 'echarts-for-react';
import AddWidgetModal from '../components/AddWidgetModal';

// --- 类型定义 ---
interface RouteData {
    id: string;
    name: string;
    nameEn: string;
    revenue: number;
    revenueTrend: number; // 1 为正，-1 为负
    variance: number;
    vacancyRate: number;
    isHighVacancy?: boolean;
}

// --- Mock 数据准备 ---
const initialRoutesData: RouteData[] = [
    { id: '1', name: '花石', nameEn: 'Huashi', revenue: 20, revenueTrend: 1, variance: -2.3, vacancyRate: 50 },
    { id: '2', name: '湘乡', nameEn: 'Xiangxiang', revenue: 35, revenueTrend: 1, variance: -12.7, vacancyRate: 30 },
    { id: '3', name: '长沙', nameEn: 'Changsha', revenue: -65, revenueTrend: -1, variance: -6.5, vacancyRate: 65, isHighVacancy: true },
    { id: '4', name: '青山桥', nameEn: 'Qingshanqiao', revenue: 36, revenueTrend: 1, variance: -13.1, vacancyRate: 45 },
    { id: '5', name: '黄花机场', nameEn: 'Huanghua Airport', revenue: 30, revenueTrend: 1, variance: -13.1, vacancyRate: 30 },
];

const timelineData = [
    { time: '10:00', title: '营销启动会', desc: '内容规划' },
    { time: '14:00', title: '营销启动会', desc: '方案提升' },
    { time: '14:00', title: '包车合同签订', desc: '' },
    { time: '09:30', title: '车队安全简报', desc: '' },
    { time: '07:30', title: '车队安全简报', desc: '' },
    { time: '16:00', title: '车队安全简报', desc: '' },
    { time: '09:30', title: '绩效考核会议', desc: '' },
];


// --- 1. 顶部数据卡片 ---
const HeaderCards = () => {
    const pieOption = useMemo(() => ({
        series: [
            {
                type: 'pie',
                radius: ['65%', '90%'],
                avoidLabelOverlap: false,
                label: { show: false },
                data: [
                    { value: 75, itemStyle: { color: '#6ee7b7' } }, // 薄荷绿
                    { value: 25, itemStyle: { color: '#3b82f6' } }  // 深蓝
                ],
                silent: false,
                animation: true,
                animationDuration: 1500
            }
        ]
    }), []);

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            {/* 季度目标卡片 */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 flex flex-row items-center gap-6 shadow-lg shadow-black/20 relative overflow-hidden">
                <div className="w-20 h-20 shrink-0">
                    <ReactECharts option={pieOption} style={{ height: '100%', width: '100%' }} />
                </div>
                <div className="flex-1">
                    <div className="text-gray-300 text-sm mb-3 font-medium tracking-wide">季度目标进度 (20M)</div>
                    <div className="text-xs text-blue-400 mb-1.5 font-medium">当前进度</div>
                    <div className="h-1.5 bg-gray-700/50 rounded-full w-full mb-1">
                        <div className="h-full bg-blue-500 w-[65%] rounded-full shadow-[0_0_8px_rgba(59,130,246,0.6)]"></div>
                    </div>
                    <div className="text-[10px] text-gray-500 mt-1">达成预期 (20M)</div>
                </div>
            </div>

            {/* 日结流水 - 金色渐变吸睛 */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-lg shadow-black/20 flex flex-col justify-center relative overflow-hidden group">
                <div className="absolute -top-10 -right-10 w-40 h-40 bg-yellow-500/10 blur-[50px] rounded-full pointer-events-none transition-all group-hover:bg-yellow-500/20"></div>
                <div className="text-gray-300 text-sm mb-3 relative z-10 font-medium tracking-wide">今日总营收</div>
                <div className="text-5xl font-bold bg-gradient-to-b from-yellow-100 via-amber-300 to-yellow-600 bg-clip-text text-transparent drop-shadow-[0_0_15px_rgba(251,191,36,0.5)] relative z-10">
                    ¥495,000
                </div>
            </div>

            {/* 乘客总数 - 薄荷绿发光 */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-lg shadow-black/20 flex flex-col justify-center relative overflow-hidden group">
                <div className="absolute -top-10 -right-10 w-40 h-40 bg-emerald-500/10 blur-[50px] rounded-full pointer-events-none transition-all group-hover:bg-emerald-500/20"></div>
                <div className="text-gray-300 text-sm mb-3 relative z-10 font-medium tracking-wide">实时总人数</div>
                <div className="text-5xl font-bold text-emerald-300 drop-shadow-[0_0_15px_rgba(52,211,153,0.6)] relative z-10">
                    32,500
                </div>
            </div>
        </div>
    );
};

// --- 2. 矩阵路线卡片 ---
const RouteCard = ({ route, isAdminMode, onNameChange }: { route: RouteData, isAdminMode: boolean, onNameChange: (id: string, newName: string) => void }) => {
    const isRed = route.isHighVacancy;
    const borderGlow = isRed ? 'border-red-500/40 shadow-[0_0_20px_rgba(239,68,68,0.15)] bg-red-950/10 hover:shadow-[0_0_30px_rgba(239,68,68,0.3)] hover:border-red-500/60' : 'border-white/10 bg-white/5 hover:border-white/30 hover:shadow-[0_0_20px_rgba(255,255,255,0.1)]';

    // 营收柱状图配置
    const barOption = useMemo(() => ({
        grid: { left: 0, right: 0, top: 10, bottom: 20 },
        tooltip: {
            show: true,
            trigger: 'axis',
            backgroundColor: 'rgba(0,0,0,0.7)',
            borderColor: 'rgba(255,255,255,0.1)',
            textStyle: { color: '#fff' }
        },
        animation: true,
        animationDuration: 1500,
        animationEasing: 'cubicOut',
        xAxis: {
            type: 'category',
            data: ['Jan', 'Tue', 'May', 'Jul', 'Sat', 'Sep'],
            axisLine: { show: false },
            axisTick: { show: false },
            axisLabel: { color: '#6b7280', fontSize: 10, interval: 0 }
        },
        yAxis: { type: 'value', show: false },
        series: [{
            type: 'bar',
            data: isRed ? [14, 20, 16, 28, 22, 17] : [10, 20, 15, 30, 22, 18],
            itemStyle: {
                color: isRed ? '#ef4444' : '#3b82f6',
                borderRadius: [2, 2, 0, 0]
            },
            barWidth: '35%'
        }]
    }), [isRed]);

    // 能耗折线图配置
    const lineOption = useMemo(() => ({
        grid: { left: 0, right: 0, top: 10, bottom: 20 },
        tooltip: {
            show: true,
            trigger: 'axis',
            backgroundColor: 'rgba(0,0,0,0.7)',
            borderColor: 'rgba(255,255,255,0.1)',
            textStyle: { color: '#fff' }
        },
        animation: true,
        animationDuration: 1500,
        animationEasing: 'cubicOut',
        xAxis: {
            type: 'category',
            data: ['9:00', '12:00', '15:00', '15:30'],
            axisLine: { show: false },
            axisTick: { show: false },
            axisLabel: { color: '#6b7280', fontSize: 10 }
        },
        yAxis: { type: 'value', show: false, min: 0, max: 300 },
        series: [{
            type: 'line',
            smooth: true,
            symbol: 'none',
            data: isRed ? [90, 110, 180, 260] : [90, 150, 80, 200],
            itemStyle: { color: isRed ? '#ef4444' : '#059669' },
            lineStyle: {
                width: 3,
                shadowColor: isRed ? 'rgba(239,68,68,0.6)' : 'rgba(5,150,105,0.6)',
                shadowBlur: 8
            },
            areaStyle: {
                color: {
                    type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                    colorStops: [
                        { offset: 0, color: isRed ? 'rgba(239,68,68,0.25)' : 'rgba(5,150,105,0.3)' },
                        { offset: 1, color: isRed ? 'rgba(239,68,68,0)' : 'rgba(5,150,105,0)' }
                    ]
                }
            }
        }]
    }), [isRed]);

    return (
        <div className={`backdrop-blur-xl border rounded-2xl p-5 flex flex-col transition-all duration-300 relative h-full min-h-[440px] hover:scale-[1.02] cursor-pointer group ${borderGlow}`}>
            {/* 针对高空置率网格的红色呼吸光晕效 */}
            {isRed && (
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-red-500/10 to-transparent pointer-events-none animate-pulse"></div>
            )}

            <div className="relative z-10 flex flex-col h-full">
                {/* 卡片头部 */}
                {isAdminMode ? (
                    <input
                        type="text"
                        value={route.name}
                        onChange={(e) => onNameChange(route.id, e.target.value)}
                        className={`text-base font-medium mb-6 bg-transparent border-b border-dashed border-gray-500 focus:outline-none focus:border-blue-400 ${isRed ? 'text-red-200' : 'text-gray-200'}`}
                        onClick={(e) => e.stopPropagation()}
                    />
                ) : (
                    <h3 className={`text-base font-medium mb-6 ${isRed ? 'text-red-200' : 'text-gray-200'} truncate transition-colors group-hover:text-white`}>
                        {route.name}
                    </h3>
                )}

                {/* 营收趋势 */}
                <div className="mb-6">
                    <div className="flex justify-between items-center mb-1">
                        <span className="text-gray-400 text-xs">营收趋势</span>
                        <span className={`text-xs font-semibold ${route.revenueTrend > 0 ? 'text-emerald-400' : 'text-red-500'}`}>
                            {route.revenueTrend > 0 ? '▲' : '▼'} {Math.abs(route.revenue)}{route.revenueTrend > 0 ? 'M' : '%'}
                        </span>
                    </div>
                    <ReactECharts option={barOption} style={{ height: '90px', width: '100%' }} />
                </div>

                {/* 能耗趋势 */}
                <div className="mb-6 flex-1">
                    <span className="text-gray-400 text-xs mb-1 block">实时能耗</span>
                    <ReactECharts option={lineOption} style={{ height: '90px', width: '100%' }} />
                </div>

                {/* 方差与空置率 */}
                <div className="mt-auto border-t border-white/5 pt-4">
                    <div className="flex items-center text-xs text-gray-400 mb-4">
                        数据变动 <span className={`ml-2 font-medium ${route.variance > -10 && !isRed ? 'text-emerald-400' : 'text-red-500'}`}>
                            {route.variance > -10 && !isRed ? '▲' : '▼'} {Math.abs(route.variance)}%
                        </span>
                    </div>
                    <div className="text-center">
                        <div className={`text-[40px] leading-tight font-bold mb-0.5 ${isRed ? 'text-red-500 drop-shadow-[0_0_10px_rgba(239,68,68,0.4)]' : 'text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.3)]'}`}>
                            {route.vacancyRate}%
                        </div>
                        <div className={`text-xs ${isRed ? 'text-red-400/80' : 'text-gray-500'}`}>空置率</div>
                    </div>
                </div>
            </div>
        </div>
    );
};


// --- 3. 右侧时间线 ---
const Timeline = () => {
    return (
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 h-full flex flex-col shadow-lg shadow-black/20">
            <h2 className="text-gray-200 text-base font-semibold mb-8">营销业绩大事记</h2>
            <div className="relative flex-1 overflow-y-auto no-scrollbar">
                <div className="flex flex-col relative z-10 w-full pl-2">
                    {timelineData.map((item, i) => (
                        <div key={i} className="flex gap-4 relative min-h-[60px]">
                            {/* 左侧时间 */}
                            <div className="w-[45px] text-gray-400 text-xs text-right shrink-0 pt-0.5 font-mono">
                                {item.time}
                            </div>

                            {/* 中间发光点与连接线 */}
                            <div className="relative flex flex-col items-center shrink-0 w-4">
                                <div className="w-2 h-2 rounded-full bg-blue-400 shadow-[0_0_10px_rgba(96,165,250,1)] mt-1.5 z-10 relative"></div>
                                {/* 连接线 */}
                                {i !== timelineData.length - 1 && (
                                    <div className="w-px h-full bg-blue-500/20 absolute top-3"></div>
                                )}
                            </div>

                            {/* 右侧内容 */}
                            <div className="flex-1 pb-6 w-full pr-2">
                                <div className="text-gray-200 text-sm font-medium mb-1 truncate">{item.title}</div>
                                {item.desc && <div className="text-gray-500 text-[11px] truncate">• {item.desc}</div>}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};


// --- 4. 左侧边栏导航 ---
const Sidebar = () => {
    return (
        <div className="w-[80px] shrink-0 bg-[#060c1c]/80 backdrop-blur-2xl border-r border-white/10 flex flex-col items-center py-8 z-50">
            {/* Logo/汉堡菜单占位 */}
            <button className="w-10 h-10 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors mb-12 flex justify-center items-center">
                <div className="space-y-1.5">
                    <div className="w-5 h-0.5 bg-current"></div>
                    <div className="w-5 h-0.5 bg-current"></div>
                    <div className="w-5 h-0.5 bg-current"></div>
                </div>
            </button>

            {/* 导航图标 */}
            <div className="flex flex-col gap-6 flex-1">
                <button className="w-12 h-12 rounded-xl bg-blue-500/20 text-blue-400 flex justify-center items-center shadow-[0_0_15px_rgba(59,130,246,0.3)]">
                    <Home size={22} strokeWidth={2} />
                </button>
                <button className="w-12 h-12 rounded-xl text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <Compass size={22} strokeWidth={2} />
                </button>
                <button className="w-12 h-12 rounded-xl text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <Calendar size={22} strokeWidth={2} />
                </button>
                <button className="w-12 h-12 rounded-xl text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <MessageSquare size={22} strokeWidth={2} />
                </button>
                <button className="w-12 h-12 rounded-xl text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <PieChart size={22} strokeWidth={2} />
                </button>
                <button className="w-12 h-12 rounded-xl text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <Settings size={22} strokeWidth={2} />
                </button>
            </div>

            {/* 底部退出/用户 */}
            <button className="w-12 h-12 rounded-xl text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center mt-auto">
                <div className="w-5 h-5 border-2 border-current rounded-md border-r-0 relative">
                    <div className="absolute right-[-4px] top-1/2 -translate-y-1/2 w-3 h-0.5 bg-current"></div>
                    <div className="absolute right-[-6px] top-1/2 -translate-y-1/2 -translate-x-1 border-y-[4px] border-y-transparent border-l-[4px] border-l-current"></div>
                </div>
            </button>
        </div>
    );
};

// --- 5. 汇总大屏父容器 ---
export default function Dashboard() {
    const [isAdminMode, setIsAdminMode] = useState(false);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);

    // Editable State
    const [matrixTitle, setMatrixTitle] = useState("自营干线营收矩阵");
    const [routesData, setRoutesData] = useState<RouteData[]>(initialRoutesData);

    const handleRouteNameChange = (id: string, newName: string) => {
        setRoutesData(prev => prev.map(route => route.id === id ? { ...route, name: newName } : route));
    };

    return (
        <div className="bg-[#04060d] text-white h-screen w-full flex font-sans antialiased overflow-hidden">

            {/* 固定的左侧导航栏 */}
            <Sidebar />

            <div className="flex-1 bg-gradient-to-br from-[#070b19]/80 via-[#0b1021]/80 to-[#04060d]/80 overflow-y-auto no-scrollbar relative">

                {/* 右上角原生功能控件 */}
                <div className="absolute top-6 right-6 flex items-center gap-3 z-50">
                    <button
                        onClick={() => setIsAdminMode(!isAdminMode)}
                        className={`p-2.5 rounded-full flex items-center justify-center transition-all shadow-lg backdrop-blur-md border ${isAdminMode
                            ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50 hover:bg-cyan-500/30'
                            : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-gray-200'
                            }`}
                        title={isAdminMode ? "关闭监控管理模式" : "开启监控管理模式"}
                    >
                        {isAdminMode ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                    </button>

                    {isAdminMode && (
                        <button
                            onClick={() => setIsAddModalOpen(true)}
                            className="p-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-full shadow-lg shadow-blue-900/50 hover:shadow-cyan-500/50 hover:scale-105 transition-all text-sm font-medium animate-in slide-in-from-right-2"
                            title="添加数据板块"
                        >
                            <Plus className="w-4 h-4" />
                        </button>
                    )}
                </div>

                {/* 增加右侧弹窗 */}
                {isAdminMode && (
                    <AddWidgetModal
                        isOpen={isAddModalOpen}
                        onClose={() => setIsAddModalOpen(false)}
                        nextOrder={100} // Mock next order
                    />
                )}

                <div className="max-w-[1920px] mx-auto min-h-full flex flex-col p-6 pt-20 lg:pt-6">
                    {/* 顶部三张关键指标卡片 */}
                    <HeaderCards />

                    {/* 中间矩阵 & 右侧时间线布局 */}
                    <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 flex-1 min-h-[600px] pb-6">

                        {/* 左侧 5列 Route Cards */}
                        <div className="xl:col-span-3 bg-white/5 backdrop-blur-xl rounded-2xl p-6 border border-white/10 shadow-lg shadow-black/20 flex flex-col transition-all hover:shadow-[0_0_20px_rgba(0,0,0,0.4)]">
                            <div className="flex justify-between items-center mb-6">
                                {isAdminMode ? (
                                    <input
                                        type="text"
                                        value={matrixTitle}
                                        onChange={(e) => setMatrixTitle(e.target.value)}
                                        className="text-xl font-semibold tracking-wide bg-transparent border-b border-dashed border-gray-500 focus:outline-none focus:border-blue-400 text-blue-200"
                                    />
                                ) : (
                                    <h2 className="text-xl font-semibold text-gray-100 tracking-wide">{matrixTitle}</h2>
                                )}
                                <button className="px-4 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300 hover:bg-white/10 hover:text-white hover:border-white/20 transition-colors flex items-center gap-2 cursor-pointer">
                                    全部线路
                                    <span className="opacity-50 text-[10px]">▼</span>
                                </button>
                            </div>
                            {/* 5 列布局核心区域 */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5 flex-1 w-full">
                                {routesData.map(route => <RouteCard key={route.id} route={route} isAdminMode={isAdminMode} onNameChange={handleRouteNameChange} />)}
                            </div>
                        </div>

                        {/* 右侧 1列 Timeline */}
                        <div className="xl:col-span-1 h-full">
                            <Timeline />
                        </div>

                    </div>
                </div>
            </div>
        </div>
    );
}
