import ReactECharts from 'echarts-for-react';

type Props = {
    progressPercent: number;
    ytdRevenue: number;
    remainingWan: string;
};

export default function HeaderProgressCard({ progressPercent, ytdRevenue, remainingWan }: Props) {
    return (
        <div className="group bg-white/5 backdrop-blur-2xl border border-white/10 rounded-xl p-3 flex flex-row items-center gap-3 shadow-lg shadow-black/20 relative overflow-hidden hover:border-cyan-400/40 hover:shadow-[0_0_30px_rgba(56,189,248,0.2)] hover:-translate-y-0.5 transition-all duration-300">
            <div className="absolute inset-0 rounded-xl animate-pulse bg-gradient-to-r from-cyan-500/5 via-cyan-400/10 to-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div className="w-14 h-14 shrink-0 relative">
                <ReactECharts option={{
                    tooltip: { show: false },
                    series: [{
                        type: 'pie',
                        radius: ['70%', '90%'],
                        center: ['50%', '50%'],
                        avoidLabelOverlap: false,
                        z: 10,
                        label: {
                            show: true,
                            position: 'center',
                            formatter: () => `${progressPercent}%`,
                            fontSize: 28,
                            fontWeight: 'bold',
                            color: '#38bdf8',
                            textShadowColor: 'rgba(56, 189, 248, 0.5)',
                            textShadowBlur: 10,
                        },
                        data: [
                            { value: progressPercent, name: '已完成', itemStyle: { color: 'rgba(56, 189, 248, 0.01)' } },
                            { value: 100 - progressPercent, name: '剩余', itemStyle: { color: 'rgba(30, 41, 59, 0.8)' } },
                        ],
                        animation: true,
                        animationDuration: 1500,
                    }],
                }} style={{ height: '56px', width: '56px' }} />
                <div className="absolute inset-0 rounded-full bg-gradient-to-r from-cyan-500/20 via-cyan-400/30 to-cyan-500/20 animate-pulse opacity-50"></div>
            </div>
            <div className="flex-1 min-w-0">
                <div className="text-gray-400 text-[10px] mb-0.5 font-medium tracking-wide">本年累计营收进度</div>
                <div className="text-[9px] text-cyan-400 mb-1 font-medium">YTD累计: ¥{ytdRevenue.toLocaleString()}</div>
                <div className="h-1 bg-gray-800/60 rounded-full w-full mb-0.5 relative overflow-hidden">
                    <div className="absolute inset-0 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-cyan-500 via-cyan-400 to-cyan-500 rounded-full shadow-[0_0_8px_rgba(6,182,212,0.5)]" style={{ width: `${progressPercent}%` }}></div>
                        <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full animate-[shimmer_2s_infinite]"></div>
                    </div>
                </div>
                <div className="text-[9px] text-gray-500">距目标还差：{remainingWan} 万</div>
            </div>
        </div>
    );
}
