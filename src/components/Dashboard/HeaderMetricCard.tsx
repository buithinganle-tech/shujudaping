import type { ReactNode } from 'react';
import ReactECharts from 'echarts-for-react';

type Props = {
    title: string;
    titleClassName?: string;
    rowClassName: string;
    valueClassName: string;
    valueNode: ReactNode;
    diffNode: ReactNode;
    sparklineOption: object;
    sparklineContainerClassName: string;
    onClick: () => void;
};

export default function HeaderMetricCard({
    title,
    titleClassName = 'text-gray-400',
    rowClassName,
    valueClassName,
    valueNode,
    diffNode,
    sparklineOption,
    sparklineContainerClassName,
    onClick,
}: Props) {
    return (
        <div
            className={rowClassName}
            onClick={onClick}
        >
            <div className={`${titleClassName} text-[10px] mb-0.5 font-medium tracking-wide`}>{title}</div>
            <div className={`flex items-baseline flex-wrap relative z-10 pr-2 pointer-events-none ${valueClassName}`}>
                {valueNode}
                {diffNode}
            </div>
            <div className={sparklineContainerClassName}>
                <ReactECharts option={sparklineOption} style={{ height: '100%', width: '100%' }} />
            </div>
        </div>
    );
}
