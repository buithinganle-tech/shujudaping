import { hexToRgba } from '../../utils/color';
import { getTooltipColor, toTooltipArray } from '../../utils/echarts';
import type { HeaderModalData, HeaderModalKey } from './chartTypes';
import type { EChartsTooltipParams } from './chartTypes';

export function buildHeaderModalOption(activeModal: HeaderModalKey, fullMonthData: HeaderModalData) {
    let colorMain = '#fbbf24';
    let colorSub = '#fbbf24';
    let nameMain = '';
    let nameSub = '';
    let type = 'line';
    let unit = '';

    if (activeModal === 'revenue') { colorMain = '#fbbf24'; nameMain = '总营收'; type = 'line'; unit = '元'; }
    else if (activeModal === 'passengers') { colorMain = '#34d399'; nameMain = '总人数'; type = 'bar'; unit = '人'; }
    else if (activeModal === 'dispatch') { colorMain = '#fb923c'; nameMain = '总发班数'; type = 'bar'; unit = '趟'; }
    else if (activeModal === 'boxOfficeRevenue') { colorMain = '#fbbf24'; colorSub = '#a78bfa'; nameMain = '总营收'; nameSub = '票房营收'; type = 'line'; unit = '元'; }
    else if (activeModal === 'boxOfficePassengers') { colorMain = '#34d399'; colorSub = '#22d3ee'; nameMain = '总人数'; nameSub = '票房人数'; type = 'bar'; unit = '人'; }

    const series: Array<Record<string, unknown>> = [];
    const markLine = {
        data: [{ type: 'average', name: '平均值' }],
        lineStyle: { color: 'rgba(255,255,255,0.3)', type: 'dashed' },
        label: { formatter: 'Avg: {c}', color: '#fff', position: 'insideEndTop' },
    };

    if (type === 'line') {
        series.push({
            name: nameMain,
            data: fullMonthData.series1,
            type: 'line',
            smooth: true,
            symbol: 'circle',
            symbolSize: 6,
            itemStyle: { color: colorMain },
            areaStyle: {
                color: {
                    type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                    colorStops: [{ offset: 0, color: hexToRgba(colorMain, 0.4) }, { offset: 1, color: 'rgba(0,0,0,0)' }],
                },
            },
            markLine,
        });
        if (activeModal === 'boxOfficeRevenue') {
            series.push({
                name: nameSub,
                data: fullMonthData.series2,
                type: 'line',
                smooth: true,
                symbol: 'circle',
                symbolSize: 6,
                itemStyle: { color: colorSub },
                areaStyle: {
                    color: {
                        type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                        colorStops: [{ offset: 0, color: hexToRgba(colorSub, 0.4) }, { offset: 1, color: 'rgba(0,0,0,0)' }],
                    },
                },
            });
        }
    } else {
        series.push({
            name: nameMain,
            data: fullMonthData.series1,
            type: 'bar',
            barWidth: '40%',
            itemStyle: { color: colorMain, borderRadius: [4, 4, 0, 0] },
            markLine,
        });
        if (activeModal === 'boxOfficePassengers') {
            series.push({
                name: nameSub,
                data: fullMonthData.series2,
                type: 'bar',
                barWidth: '40%',
                itemStyle: { color: colorSub, borderRadius: [4, 4, 0, 0] },
            });
        }
    }

    return {
        backgroundColor: 'transparent',
        tooltip: {
            trigger: 'axis',
            backgroundColor: 'rgba(15, 23, 42, 0.95)',
            borderColor: 'rgba(255,255,255,0.1)',
            textStyle: { color: '#fff' },
            axisPointer: { type: 'shadow' },
            formatter: (params: EChartsTooltipParams) => {
                const paramArray = toTooltipArray(params);
                if (!paramArray.length) return '';
                let result = `<div style="font-weight:bold;margin-bottom:6px;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:4px;">${paramArray[0].name}</div>`;
                paramArray.forEach((p) => {
                    const color = getTooltipColor(p);
                    const marker = `<span style="display:inline-block;margin-right:6px;border-radius:50%;width:8px;height:8px;background-color:${color};"></span>`;
                    result += `<div style="display:flex;justify-content:space-between;align-items:center;min-width:120px;margin-top:4px;">
                                  <span>${marker}${p.seriesName}</span>
                                  <span style="font-weight:bold;margin-left:12px;">${Number(p.value).toLocaleString()} <span style="font-size:10px;color:#9ca3af">${unit}</span></span>
                               </div>`;
                });
                return result;
            },
        },
        legend: {
            show: !!nameSub,
            top: 0,
            textStyle: { color: '#9ca3af' },
        },
        grid: { top: 40, bottom: 30, left: 50, right: 30 },
        xAxis: {
            type: 'category',
            data: fullMonthData.dates,
            axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
            axisLabel: { color: '#9ca3af', fontSize: 11, interval: 0, rotate: 45 },
        },
        yAxis: {
            type: 'value',
            splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
            axisLabel: { color: '#9ca3af', formatter: `{value}` },
        },
        series,
    };
}
