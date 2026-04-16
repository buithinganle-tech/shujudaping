import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Trash2 } from 'lucide-react';
import type { OvertimeEntryForm, RouteFormData as FormData } from '../../types/domain';

type OperationFormOvertimeSectionProps = {
  form: FormData;
  selectedCfg: {
    defaultSeats: number;
  } | null;
  addOvertime: () => void;
  removeOvertime: (idx: number) => void;
  updateOvertime: (idx: number, field: keyof OvertimeEntryForm, value: string) => void;
};

const INPUT_CLASS =
  'w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 focus:bg-white/[0.06] transition-all disabled:opacity-40 disabled:cursor-not-allowed text-sm';

export function OperationFormOvertimeSection({
  form,
  selectedCfg,
  addOvertime,
  removeOvertime,
  updateOvertime,
}: OperationFormOvertimeSectionProps) {
  return (
    <div className="mt-6">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-gray-400 font-medium">加班/增开车辆</span>
        <button
          onClick={addOvertime}
          className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors cursor-pointer px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20 hover:bg-blue-500/15"
        >
          <Plus className="w-3.5 h-3.5" />
          增加加班车
        </button>
      </div>

      <AnimatePresence>
        {form.overtimeList.map((entry, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-3 p-3 mb-2 rounded-xl bg-blue-500/5 border border-blue-500/15">
              <span className="text-[10px] text-blue-400 font-mono w-8 shrink-0">#{idx + 1}</span>
              <div className="flex-1 space-y-1">
                <label className="text-[10px] text-blue-300">座位数</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={entry.seats}
                  onChange={(e) => updateOvertime(idx, 'seats', e.target.value)}
                  placeholder={selectedCfg ? String(selectedCfg.defaultSeats) : '—'}
                  className={INPUT_CLASS + ' !py-2.5'}
                />
              </div>
              <div className="flex-1 space-y-1">
                <label className="text-[10px] text-blue-300">趟数</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={entry.trips}
                  onChange={(e) => updateOvertime(idx, 'trips', e.target.value)}
                  placeholder="1"
                  className={INPUT_CLASS + ' !py-2.5'}
                />
              </div>
              <button
                onClick={() => removeOvertime(idx)}
                className="text-red-400/60 hover:text-red-400 transition-colors cursor-pointer mt-4"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {form.overtimeList.length === 0 && (
        <div className="text-[10px] text-gray-600 text-center py-2">暂无加班车 · 点击上方按钮添加</div>
      )}
    </div>
  );
}
