import { Calendar, Compass, Home, MessageSquare, PieChart, Settings } from 'lucide-react';

export default function Sidebar() {
    return (
        <div className="w-[60px] shrink-0 bg-[#060c1c]/80 backdrop-blur-2xl border-r border-white/10 flex flex-col items-center py-3 z-50">
            <button className="w-8 h-8 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors mb-4 flex justify-center items-center">
                <div className="space-y-1">
                    <div className="w-4 h-0.5 bg-current"></div>
                    <div className="w-4 h-0.5 bg-current"></div>
                    <div className="w-4 h-0.5 bg-current"></div>
                </div>
            </button>
            <div className="flex flex-col gap-3 flex-1">
                <button className="w-9 h-9 rounded-lg bg-blue-500/20 text-blue-400 flex justify-center items-center shadow-[0_0_10px_rgba(59,130,246,0.3)]">
                    <Home size={16} strokeWidth={2} />
                </button>
                <button className="w-9 h-9 rounded-lg text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <Compass size={16} strokeWidth={2} />
                </button>
                <button className="w-9 h-9 rounded-lg text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <Calendar size={16} strokeWidth={2} />
                </button>
                <button className="w-9 h-9 rounded-lg text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <MessageSquare size={16} strokeWidth={2} />
                </button>
                <button className="w-9 h-9 rounded-lg text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <PieChart size={16} strokeWidth={2} />
                </button>
                <button className="w-9 h-9 rounded-lg text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center">
                    <Settings size={16} strokeWidth={2} />
                </button>
            </div>
            <button className="w-9 h-9 rounded-lg text-gray-500 hover:bg-white/5 hover:text-gray-300 transition-colors flex justify-center items-center mt-auto">
                <div className="w-4 h-4 border-2 border-current rounded-sm border-r-0 relative">
                    <div className="absolute right-[-3px] top-1/2 -translate-y-1/2 w-2 h-0.5 bg-current"></div>
                    <div className="absolute right-[-5px] top-1/2 -translate-y-1/2 -translate-x-1 border-y-[3px] border-y-transparent border-l-[3px] border-l-current"></div>
                </div>
            </button>
        </div>
    );
}
