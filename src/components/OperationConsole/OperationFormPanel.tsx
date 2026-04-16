import type { OvertimeEntryForm, RouteFormData as FormData, SubmittedRecord } from '../../types/domain';
import { OperationFormEditor } from './OperationFormEditor';
import { OperationFormHistory } from './OperationFormHistory';

type OperationFormPanelProps = {
  form: FormData;
  submitState: 'idle' | 'success';
  selectedCfg: { name: string; defaultSeats: number; trips: number; fuelType: 'electric' | 'diesel'; baseRevenue: number; dailyEnergyCost: number; } | null;
  currentSeats: number;
  vehicles: number;
  regularCapacity: number;
  overtimeCapacity: number;
  totalCapacity: number;
  otValidCount: number;
  estimatedEnergy: number;
  canSubmit: boolean;
  existingRecord: SubmittedRecord | null;
  history: SubmittedRecord[];
  updateField: <K extends keyof FormData>(key: K, value: FormData[K]) => void;
  addOvertime: () => void;
  removeOvertime: (idx: number) => void;
  updateOvertime: (idx: number, field: keyof OvertimeEntryForm, value: string) => void;
  handleSubmit: () => void;
  handleDeleteRecord: (idx: number) => void;
};

export function OperationFormPanel(props: OperationFormPanelProps) {
  const { history, handleDeleteRecord, ...editorProps } = props;
  return <div className="md:col-span-8 lg:col-span-9 space-y-6"><OperationFormEditor {...editorProps} /><OperationFormHistory history={history} onDeleteRecord={handleDeleteRecord} /></div>;
}
