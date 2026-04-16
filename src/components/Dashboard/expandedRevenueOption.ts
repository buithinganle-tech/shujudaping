import { BUS_LINE_CONFIG, ROUTE_COLORS } from '../../config/dashboard';
import { hexToRgba } from '../../utils/color';
import { getTooltipColor, toTooltipArray } from '../../utils/echarts';
import type { EChartsTooltipParams } from './chartTypes';

export function buildExpandedRevenueOption(labels: string[], revenueData: Record<string, number[]>) {
    const routeNames = Object.values(BUS_LINE_CONFIG).map(c => c.name);

    return {
        backgroundColor: 'transparent',
        tooltip: {
            trigger: 'axis',
            backgroundColor: 'rgba(6,13,26,0.95)',
            borderColor: '#1e3a5f',
            textStyle: { color: '#e2e8f0', fontSize: 12 },
            formatter: (params: EChartsTooltipParams) => {
                const paramArray = toTooltipArray(params);
                if (!paramArray.length) return '';
                let html = `<div style="font-weight:600;margin-bottom:4px">${paramArray[0].axisValue ?? paramArray[0].name}</div>`;
                paramArray.forEach((p) => {
                    html += `<div><span style="color:${getTooltipColor(p)}">●</span> ${p.seriesName}：<b>¥${p.value.toLocaleString()}</b></div>`;
                });
                return html;
            }
        },
        legend: { data: routeNames, textStyle: { color: '#94a3b8', fontSize: 11 }, bottom: 0, type: 'scroll' },
        grid: { left: '3%', right: '4%', bottom: '50px', top: '16px', containLabel: true },
        xAxis: { type: 'category', data: labels, axisLabel: { color: '#94a3b8', fontSize: 10 }, axisLine: { lineStyle: { color: '#1e3a5f' } }, axisTick: { show: false } },
        yAxis: { type: 'value', axisLabel: { color: '#475569', fontSize: 10, formatter: (v: number) => `¥${(v / 1000).toFixed(0)}k` }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.06)' } } },
        animation: true,
        animationDuration: 800,
        series: routeNames.map((name, i) => ({
            name,
            type: 'bar',
            data: revenueData[name],
            itemStyle: { color: ROUTE_COLORS[i], borderRadius: [3, 3, 0, 0] },
            barMaxWidth: 16,
            emphasis: { itemStyle: { shadowBlur: 10, shadowColor: ROUTE_COLORS[i] } },
        })),
    };
}

export function buildExpandedLoadRateOption(labels: string[], loadRateData: Record<string, number[]>) {
    const routeNames = Object.values(BUS_LINE_CONFIG).map(c => c.name);

    return {
        backgroundColor: 'transparent',
        tooltip: {
            trigger: 'axis',
            backgroundColor: 'rgba(6,13,26,0.95)',
            borderColor: '#1e3a5f',
            textStyle: { color: '#e2e8f0', fontSize: 12 },
            formatter: (params: EChartsTooltipParams) => {
                const paramArray = toTooltipArray(params);
                if (!paramArray.length) return '';
                let html = `<div style="font-weight:600;margin-bottom:4px">${paramArray[0].axisValue ?? paramArray[0].name}</div>`;
                paramArray.forEach((p) => {
                    html += `<div><span style="color:${getTooltipColor(p)}">●</span> ${p.seriesName}：<b>${p.value}%</b></div>`;
                });
                return html;
            }
        },
        legend: { data: routeNames, textStyle: { color: '#94a3b8', fontSize: 11 }, bottom: 0, type: 'scroll' },
        grid: { left: '3%', right: '4%', bottom: '50px', top: '16px', containLabel: true },
        xAxis: { type: 'category', data: labels, axisLabel: { color: '#94a3b8', fontSize: 10 }, axisLine: { lineStyle: { color: '#1e3a5f' } }, axisTick: { show: false } },
        yAxis: {
            type: 'value',
            max: 120,
            axisLabel: { color: '#475569', fontSize: 10, formatter: '{value}%' },
            splitLine: { lineStyle: { color: 'rgba(56,189,248,0.06)' } },
        },
        animation: true,
        animationDuration: 800,
        series: routeNames.map((name, i) => ({
            name,
            type: 'line',
            smooth: true,
            data: loadRateData[name],
            itemStyle: { color: ROUTE_COLORS[i] },
            lineStyle: { width: 2.5 },
            symbol: 'circle',
            symbolSize: 5,
            emphasis: { focus: 'series' },
            areaStyle: {
                color: {
                    type: 'linear',
                    x: 0,
                    y: 0,
                    x2: 0,
                    y2: 1,
                    colorStops: [
                        { offset: 0, color: hexToRgba(ROUTE_COLORS[i], 0.2) },
                        { offset: 1, color: 'rgba(0,0,0,0)' },
                    ],
                },
            },
        })),
    };
}

export function buildExpandedCostOption(labels: string[], costData: Record<string, { current: number[]; lastYear: number[] }>) {
    const routeNames = Object.values(BUS_LINE_CONFIG).map(c => c.name);
    const series = [] as Array<Record<string, unknown>>;

    routeNames.forEach((name, i) => {
        series.push({
            name: `${name} (当前)`,
            type: 'bar',
            data: costData[name].current,
            itemStyle: { color: ROUTE_COLORS[i], borderRadius: [3, 3, 0, 0] },
            barMaxWidth: 12,
            emphasis: { itemStyle: { shadowBlur: 10, shadowColor: ROUTE_COLORS[i] } },
        });
        series.push({
            name: `${name} (去年)`,
            type: 'bar',
            data: costData[name].lastYear,
            itemStyle: { color: ROUTE_COLORS[i], opacity: 0.3, borderRadius: [3, 3, 0, 0] },
            barMaxWidth: 12,
        });
    });

    return {
        backgroundColor: 'transparent',
        tooltip: {
            trigger: 'axis',
            backgroundColor: 'rgba(6,13,26,0.95)',
            borderColor: '#1e3a5f',
            textStyle: { color: '#e2e8f0', fontSize: 12 },
            formatter: (params: EChartsTooltipParams) => {
                const paramArray = toTooltipArray(params);
                if (!paramArray.length) return '';
                let html = `<div style="font-weight:600;margin-bottom:4px">${paramArray[0].axisValue ?? paramArray[0].name}</div>`;
                paramArray.forEach((p) => {
                    html += `<div><span style="color:${getTooltipColor(p)};opacity:${p.seriesName.includes('去年') ? '0.4' : '1'}">●</span> ${p.seriesName}：<b>¥${p.value}</b></div>`;
                });
                return html;
            }
        },
        legend: { data: series.map(s => String(s.name)), textStyle: { color: '#94a3b8', fontSize: 10 }, bottom: 0, type: 'scroll' },
        grid: { left: '3%', right: '4%', bottom: '50px', top: '16px', containLabel: true },
        xAxis: { type: 'category', data: labels, axisLabel: { color: '#94a3b8', fontSize: 10 }, axisLine: { lineStyle: { color: '#1e3a5f' } }, axisTick: { show: false } },
        yAxis: { type: 'value', axisLabel: { color: '#475569', fontSize: 10, formatter: (v: number) => `¥${v}` }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.06)' } } },
        animation: true,
        animationDuration: 800,
        series,
    };
}
