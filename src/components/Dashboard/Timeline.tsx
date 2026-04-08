import { TIMELINE_DATA } from '../../config/dashboard';

export default function Timeline() {
    return (
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-xl p-3 h-full flex flex-col shadow-lg shadow-black/20">
            <h2 className="text-gray-200 text-sm font-semibold mb-3">营销业绩大事记</h2>
            <div className="relative flex-1 overflow-y-auto no-scrollbar">
                <div className="flex flex-col relative z-10 w-full">
                    {TIMELINE_DATA.map((item, i) => (
                        <div key={i} className="flex gap-2 relative min-h-[36px]">
                            <div className="w-[35px] text-gray-500 text-[9px] text-right shrink-0 font-mono">
                                {item.time}
                            </div>
                            <div className="relative flex flex-col items-center shrink-0 w-3">
                                <div className="w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,1)] mt-0.5 z-10 relative"></div>
                                {i !== TIMELINE_DATA.length - 1 && (
                                    <div className="w-px h-full bg-blue-500/20 absolute top-2"></div>
                                )}
                            </div>
                            <div className="flex-1 pb-3 w-full">
                                <div className="text-gray-300 text-[10px] font-medium truncate">{item.title}</div>
                                {item.desc && <div className="text-gray-600 text-[8px] truncate">• {item.desc}</div>}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
