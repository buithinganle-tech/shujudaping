import { hexToRgba } from '../../utils/color';
import type { EChartsCallbackParam } from './chartTypes';

export function buildAreaSparklineOption(data: number[], dates: string[], colorBase: string, colorRgba: string, unit: string) {
    return {
        grid: { top: 2, bottom: 2, left: 0, right: 0 },
        xAxis: { type: 'category', show: false, data: dates },
        yAxis: { type: 'value', show: false },
        tooltip: {
            show: true,
            trigger: 'axis',
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            borderWidth: 0,
            textStyle: { color: '#fff', fontSize: 10 },
            padding: [4, 8],
            formatter: (params: EChartsCallbackParam[]) => {
                if (!params.length) return '';
                const p = params[0];
                return `${p.name}<br/>
                        <span style="display:inline-block;margin-right:4px;border-radius:10px;width:8px;height:8px;background-color:${colorBase};"></span>
                        <span style="font-weight:bold">${p.value.toLocaleString()}</span> ${unit}`;
            },
            axisPointer: { type: 'line', lineStyle: { color: 'rgba(255,255,255,0.2)', width: 1 } }
        },
        animation: true,
        animationDuration: 1500,
        animationEasing: 'cubicOut',
        series: [{
            data,
            type: 'line',
            smooth: true,
            symbol: 'none',
            lineStyle: { width: 2, color: colorBase, shadowColor: colorRgba, shadowBlur: 8 },
            areaStyle: {
                color: {
                    type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                    colorStops: [{ offset: 0, color: colorRgba }, { offset: 1, color: 'rgba(0,0,0,0)' }]
                }
            }
        }]
    };
}

export function buildBarSparklineOption(data: number[], dates: string[], colorBase: string, unit: string) {
    return {
        grid: { top: 2, bottom: 2, left: 10, right: 10 },
        xAxis: { type: 'category', show: false, data: dates },
        yAxis: { type: 'value', show: false },
        tooltip: {
            show: true,
            trigger: 'axis',
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            borderWidth: 0,
            textStyle: { color: '#fff', fontSize: 10 },
            padding: [4, 8],
            formatter: (params: EChartsCallbackParam[]) => {
                if (!params.length) return '';
                const p = params[0];
                return `${p.name}<br/>
                        <span style="display:inline-block;margin-right:4px;border-radius:10px;width:8px;height:8px;background-color:${colorBase};"></span>
                        <span style="font-weight:bold">${p.value.toLocaleString()}</span> ${unit}`;
            },
            axisPointer: { type: 'line', lineStyle: { color: 'rgba(255,255,255,0.2)', width: 1 } }
        },
        animation: true,
        animationDuration: 1500,
        animationEasing: 'cubicOut',
        series: [{
            data,
            type: 'bar',
            barWidth: '50%',
            itemStyle: { color: colorBase, borderRadius: [2, 2, 0, 0] }
        }]
    };
}

export { hexToRgba };
