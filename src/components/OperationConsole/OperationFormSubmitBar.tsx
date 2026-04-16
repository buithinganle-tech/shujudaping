import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle, Send } from 'lucide-react';
import type { SubmittedRecord } from '../../types/domain';

type OperationFormSubmitBarProps = {
  submitState: 'idle' | 'success';
  existingRecord: SubmittedRecord | null;
  date: string;
  canSubmit: boolean;
  handleSubmit: () => void;
};

export function OperationFormSubmitBar({
  submitState,
  existingRecord,
  date,
  canSubmit,
  handleSubmit,
}: OperationFormSubmitBarProps) {
  return (
    <div className="mt-8 flex items-center gap-4">
      <AnimatePresence mode="wait">
        {submitState === 'success' ? (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-sm font-medium"
          >
            <CheckCircle className="w-4 h-4" />
            {existingRecord ? '覆盖成功' : '提交成功'} · 已存入 {date}
          </motion.div>
        ) : (
          <motion.button
            key="submit"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            onClick={handleSubmit}
            disabled={!canSubmit}
            whileHover={canSubmit ? { scale: 1.03 } : {}}
            whileTap={canSubmit ? { scale: 0.97 } : {}}
            className={`flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-medium transition-all shadow-lg cursor-pointer ${canSubmit
              ? existingRecord
                ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-amber-900/40 hover:shadow-orange-500/30'
                : 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-blue-900/40 hover:shadow-cyan-500/30'
              : 'bg-white/5 text-gray-600 border border-white/10 cursor-not-allowed shadow-none'
              }`}
          >
            <Send className="w-4 h-4" />
            {existingRecord ? `覆盖更新 (${date})` : `提交数据 (${date})`}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
