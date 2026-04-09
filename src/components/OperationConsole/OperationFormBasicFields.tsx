import { AlertTriangle, Fuel, Truck, Users, Zap } from 'lucide-react';
import type { RouteFormData as FormData } from '../../types/domain';

type OperationFormBasicFieldsProps = {
  form: FormData;
  selectedCfg: {
    name: string;
    defaultSeats: number;
    trips: number;
    fuelType: 'electric' | 'diesel';
    baseRevenue: number;
    dailyEnergyCost: number;
  } | null;
  currentSeats: number;
  vehicles: number;
  regularCapacity: number;
  overtimeCapacity: number;
  totalCapacity?: number;
  otValidCount: number;
  estimatedEnergy: number;
  updateField: <K extends keyof FormData>(key: K, value: FormData[K]) => void;
};

const INPUT_CLASS =
  'w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-600 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 focus:bg-white/[0.06] transition-all disabled:opacity-40 disabled:cursor-not-allowed text-sm';

export function OperationFormBasicFields({
  form,
  selectedCfg,
  currentSeats,
  vehicles,
  regularCapacity,
  overtimeCapacity,
  totalCapacity = 0,
  otValidCount,
  estimatedEnergy,
  updateField,
}: OperationFormBasicFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="space-y-2">
          <label className="text-xs text-gray-400 font-medium flex items-center gap-2">
            <Truck className="w-3.5 h-3.5 text-cyan-400" />
            今日出车数 <span className="text-red-400">*</span>
          </label>
          <input
            type="number"
            inputMode="numeric"
            value={form.vehicleCount}
            onChange={(e) => updateField('vehicleCount', e.target.value)}
            placeholder="如：3"
            disabled={!form.routeKey}
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs text-gray-400 font-medium flex items-center gap-2">
            <Users className="w-3.5 h-3.5 text-purple-400" />
            单车座位数<span className="text-gray-600 text-[10px]">(可改)</span>
          </label>
          <input
            type="number"
            inputMode="numeric"
            value={form.seats}
            onChange={(e) => updateField('seats', e.target.value)}
            placeholder={selectedCfg ? `默认 ${selectedCfg.defaultSeats}` : '—'}
            disabled={!form.routeKey}
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs text-gray-400 font-medium flex items-center gap-2">
            <Users className="w-3.5 h-3.5 text-blue-400" />
            今日载客人数 <span className="text-red-400">*</span>
          </label>
          <div className="relative">
          <input
            type="number"
            inputMode="numeric"
            value={form.passengerCount}
            onChange={(e) => updateField('passengerCount', e.target.value)}
            placeholder={totalCapacity > 0 ? `总运力${totalCapacity}` : '—'}
            disabled={!form.routeKey}
            className={INPUT_CLASS}
          />
            {totalCapacity > 0 && form.passengerCount && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-gray-500">
                {Math.round((parseInt(form.passengerCount) || 0) / totalCapacity * 100)}%
              </span>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-gray-400 font-medium">
            💵 今日营收 (元) <span className="text-red-400">*</span>
          </label>
          <input
            type="number"
            inputMode="decimal"
            value={form.revenue}
            onChange={(e) => updateField('revenue', e.target.value)}
            placeholder={selectedCfg ? `基准 ¥${selectedCfg.baseRevenue.toLocaleString()}` : '—'}
            disabled={!form.routeKey}
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs text-gray-400 font-medium flex items-center gap-2">
            {selectedCfg?.fuelType === 'electric' ? (
              <>
                <Zap className="w-3.5 h-3.5 text-emerald-400" /> 能耗成本(电费)
              </>
            ) : (
              <>
                <Fuel className="w-3.5 h-3.5 text-orange-400" /> 能耗成本(油费)
              </>
            )}
          </label>
          <input
            type="number"
            inputMode="decimal"
            value={form.energyCost}
            onChange={(e) => updateField('energyCost', e.target.value)}
            placeholder={estimatedEnergy > 0 ? `不填预估 ¥${estimatedEnergy}` : '—'}
            disabled={!form.routeKey}
            className={INPUT_CLASS}
          />
          {form.routeKey && !form.energyCost && estimatedEnergy > 0 && (
            <div className="text-[10px] text-yellow-500/70 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              自动预估 ¥{estimatedEnergy} (¥{selectedCfg?.dailyEnergyCost}×{vehicles + otValidCount}车)
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="text-xs text-gray-400 font-medium">📝 备注</label>
          <input
            type="text"
            value={form.notes}
            onChange={(e) => updateField('notes', e.target.value)}
            placeholder="如：今日检修停班"
            disabled={!form.routeKey}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {form.routeKey && vehicles > 0 && (
        <div className="mt-4 text-[11px] text-cyan-400/80 bg-cyan-500/5 border border-cyan-500/15 rounded-xl px-4 py-2.5 font-mono">
          常规运力：{regularCapacity}座 ({vehicles}辆×{currentSeats}座×{selectedCfg?.trips}趟×2回)
          {overtimeCapacity > 0 && <> + 加班运力：{overtimeCapacity}座 ({otValidCount}车)</>}
          + <span className="text-white font-semibold">总计 {totalCapacity}座</span>
        </div>
      )}
    </>
  );
}
