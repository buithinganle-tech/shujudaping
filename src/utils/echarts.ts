export type EChartsCallbackParam = {
    name: string;
    value: number;
    seriesName: string;
    color: string | { colorStops: Array<{ color: string }> };
    axisValue?: string;
};

export type EChartsTooltipParams = EChartsCallbackParam | EChartsCallbackParam[];

export function toTooltipArray(params: EChartsTooltipParams): EChartsCallbackParam[] {
    return Array.isArray(params) ? params : [params];
}

export function getTooltipColor(param: EChartsCallbackParam): string {
    return typeof param.color === 'string' ? param.color : param.color.colorStops[0]?.color ?? '#ffffff';
}
