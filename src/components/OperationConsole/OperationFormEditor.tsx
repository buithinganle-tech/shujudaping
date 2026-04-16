import { AlertTriangle } from 'lucide-react';
import { toDateStr } from '../../utils/date';
import type { OvertimeEntryForm, RouteFormData as FormData, SubmittedRecord } from '../../types/domain';
import { OperationFormBasicFields } from './OperationFormBasicFields';
import { OperationFormOvertimeSection } from './OperationFormOvertimeSection';
import { OperationFormSubmitBar } from './OperationFormSubmitBar';

type OperationFormEditorProps = {
  form: FormData;
  submitState: 'idle' | 'success';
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
  canSubmit: boolean;
  existingRecord: SubmittedRecord | null;
  updateField: <K extends keyof FormData>(key: K, value: FormData[K]) => void;
  addOvertime: () => void;
  removeOvertime: (idx: number) => void;
  updateOvertime: (idx: number, field: keyof OvertimeEntryForm, value: string) => void;
  handleSubmit: () => void;
};

export function OperationFormEditor(props: OperationFormEditorProps) {
  const {
    form,
    submitState,
    selectedCfg,
    currentSeats,
    vehicles,
    regularCapacity,
    overtimeCapacity,
    totalCapacity,
    otValidCount,
    estimatedEnergy,
    canSubmit,
    existingRecord,
    updateField,
    addOvertime,
    removeOvertime,
    updateOvertime,
    handleSubmit,
  } = props;

  return (
    <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 md:p-8 shadow-lg shadow-black/20">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-semibold text-gray-100 tracking-wide">今日运营数据</h2>
        <div className="text-xs text-gray-500 font-mono">
          {form.date === toDateStr(new Date()) ? '今天' : form.date}
        </div>
      </div>

      {existingRecord && (
        <div className="mb-4 text-[11px] text-amber-400/80 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          已有 {existingRecord.routeName} {existingRecord.date} 的记录，再次提交将覆盖原数据
        </div>
      )}

      <p className="text-xs text-gray-500 mb-6">
        {selectedCfg ? (
          <>
            正在填报，<span className="text-blue-400 font-medium">{selectedCfg.name}</span>
            {' '}
            ({selectedCfg.defaultSeats}座 · {selectedCfg.fuelType === 'electric' ? '电车' : '油车'} · {selectedCfg.trips}趟/日 ·
            <span className="text-yellow-500">1趟=来回</span>)
          </>
        ) : '请在左侧选择需要填报的线路'}
      </p>

      <OperationFormBasicFields
        form={form}
        selectedCfg={selectedCfg}
        currentSeats={currentSeats}
        vehicles={vehicles}
        regularCapacity={regularCapacity}
        overtimeCapacity={overtimeCapacity}
        totalCapacity={totalCapacity}
        otValidCount={otValidCount}
        estimatedEnergy={estimatedEnergy}
        updateField={updateField}
      />

      {form.routeKey && (
        <OperationFormOvertimeSection
          form={form}
          selectedCfg={selectedCfg ? { defaultSeats: selectedCfg.defaultSeats } : null}
          addOvertime={addOvertime}
          removeOvertime={removeOvertime}
          updateOvertime={updateOvertime}
        />
      )}

      <OperationFormSubmitBar
        submitState={submitState}
        existingRecord={existingRecord}
        date={form.date}
        canSubmit={canSubmit}
        handleSubmit={handleSubmit}
      />
    </div>
  );
}
