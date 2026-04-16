import { getTooltipColor, toTooltipArray } from '../../utils/echarts';
import type { EChartsTooltipParams } from './chartTypes';
import type { RouteKey } from '../../types/domain';

export function buildRouteRollingOption(routeId: RouteKey) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dates: string[] = [];
    const labels: string[] = [];

    for (let i = 6; i >= 0; i--) {
        const d = new Date(yesterday);
        d.setDate(yesterday.getDate() - i);
        dates.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
        labels.push(`${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    }

    const weekData: number[] = [];
    try {
        const raw = localStorage.getItem('operation_console_records');
        const all = raw ? JSON.parse(raw) : [];
        for (const ds of dates) {
            const rec = all.find((r: { routeKey: RouteKey; date: string; revenue: number }) => r.routeKey === routeId && r.date === ds);
            weekData.push(rec ? rec.revenue : 0);
        }
    } catch (error) {
        console.error('Failed to load console records:', error);
        for (let i = 0; i < 7; i += 1) weekData.push(0);
    }

    return {
        grid: { left: 0, right: 0, top: 8, bottom: 22 },
        tooltip: {
            show: true,
            trigger: 'axis',
            backgroundColor: 'rgba(0,0,0,0.75)',
            borderColor: 'rgba(255,255,255,0.1)',
            textStyle: { color: '#fff', fontSize: 11 },
            formatter: (params: EChartsTooltipParams) => {
                const p = toTooltipArray(params)[0];
                if (!p) return '';
                return `<span style="color:${getTooltipColor(p)}">●</span> ${p.name}：<b>¥${p.value.toLocaleString()}</b>`;
            }
        },
        animation: true,
        animationDuration: 1200,
        animationEasing: 'cubicOut',
        xAxis: {
            type: 'category',
            data: labels,
            axisLine: { show: false },
            axisTick: { show: true, alignWithLabel: true, lineStyle: { color: '#374151' } },
            axisLabel: {
                color: '#6b7280',
                fontSize: 10,
                interval: 0,
                align: 'center',
                margin: 8,
                formatter: (value: string, index: number) => (index === 0 || index === 3 || index === 6 ? value : '·'),
                rotate: 0,
            },
        },
        yAxis: { type: 'value', show: false },
        series: [{
            type: 'bar',
            data: weekData,
            itemStyle: { color: '#3b82f6', borderRadius: [3, 3, 0, 0] },
            barWidth: '40%',
            emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(59,130,246,0.5)' } },
        }],
    };
}
