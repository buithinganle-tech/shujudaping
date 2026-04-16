type RouteFallbackProps = {
    label?: string;
    variant?: 'overlay' | 'panel';
};

export default function RouteFallback({ label = 'Loading...', variant = 'panel' }: RouteFallbackProps) {
    const isOverlay = variant === 'overlay';
    const outerClassName = isOverlay
        ? 'fixed inset-0 z-[100] flex items-center justify-center bg-[#04060d]/90 backdrop-blur-sm'
        : 'flex items-center justify-center py-8';
    const innerClassName = isOverlay
        ? 'rounded-2xl border border-white/10 bg-[#0a1225]/95 px-6 py-4 shadow-2xl shadow-black/40'
        : 'rounded-2xl border border-white/10 bg-white/5 px-4 py-3 shadow-lg shadow-black/20';

    return (
        <div className={outerClassName}>
            <div className={`flex items-center gap-3 text-sm text-gray-300 ${innerClassName}`}>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
                <span>{label}</span>
            </div>
        </div>
    );
}

