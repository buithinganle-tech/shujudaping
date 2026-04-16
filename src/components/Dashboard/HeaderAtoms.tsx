import { useEffect, useRef, useState } from 'react';

export const AnimatedNumber = ({ value, prefix = '', suffix = '', duration = 1500 }: { value: number; prefix?: string; suffix?: string; duration?: number }) => {
    const [displayValue, setDisplayValue] = useState(0);
    const ref = useRef<number>(0);

    useEffect(() => {
        const startTime = Date.now();
        const startValue = ref.current;
        const endValue = value;

        const animate = () => {
            const now = Date.now();
            const progress = Math.min((now - startTime) / duration, 1);
            const easeOut = 1 - Math.pow(1 - progress, 3);
            const current = Math.round(startValue + (endValue - startValue) * easeOut);
            ref.current = current;
            setDisplayValue(current);

            if (progress < 1) {
                requestAnimationFrame(animate);
            }
        };

        requestAnimationFrame(animate);
    }, [value, duration]);

    return <span>{prefix}{displayValue.toLocaleString()}{suffix}</span>;
};

export const DiffIndicator = ({ diff, percent, isUp, unit = '元' }: { diff: number; percent: number; isUp: boolean; unit?: string }) => {
    const colorClass = isUp ? 'text-emerald-400' : 'text-rose-400';
    const arrow = isUp ? '↑' : '↓';
    const absPercent = Math.abs(percent).toFixed(1);
    const absDiff = Math.abs(diff).toLocaleString();

    return (
        <div className={`text-[10px] ${colorClass} font-medium flex items-center gap-1 ml-2 saturate-150`}>
            <span>较前一日</span>
            <span className="font-bold">{arrow}</span>
            <span>{absPercent}%</span>
            <span className="text-gray-500 font-normal">({absDiff}{unit})</span>
        </div>
    );
};
