import { useCallback, useMemo, useState } from 'react';
import { BUS_LINE_CONFIG } from '../config/dashboard';
import { toDateStr } from '../utils/date';
import { deleteRecord, loadRecords, upsertRecord } from '../storage/consoleStorage';
import type {
    OvertimeEntryForm,
    RouteKey,
    RouteFormData as FormData,
    SubmittedRecord,
} from '../types/domain';

export function useOperationForm() {
    const routeKeys = useMemo(() => Object.keys(BUS_LINE_CONFIG) as RouteKey[], []);

    const [form, setForm] = useState<FormData>({
        routeKey: '',
        date: toDateStr(new Date()),
        passengerCount: '',
        vehicleCount: '',
        seats: '',
        trips: '',
        revenue: '',
        energyCost: '',
        notes: '',
        overtimeList: [],
    });
    const [submitState, setSubmitState] = useState<'idle' | 'success'>('idle');
    const [history, setHistory] = useState<SubmittedRecord[]>(() => loadRecords());

    const refreshHistory = useCallback(() => setHistory(loadRecords()), []);

    const updateField = useCallback(<K extends keyof FormData>(key: K, value: FormData[K]) => {
        setForm(prev => ({ ...prev, [key]: value }));
        if (submitState === 'success') setSubmitState('idle');
    }, [submitState]);

    const selectedCfg = form.routeKey ? BUS_LINE_CONFIG[form.routeKey] : null;

    const selectRoute = useCallback((key: RouteKey) => {
        const cfg = BUS_LINE_CONFIG[key];
        setForm(prev => ({
            ...prev,
            routeKey: key,
            seats: String(cfg.defaultSeats),
            trips: '',
            overtimeList: [],
        }));
        if (submitState === 'success') setSubmitState('idle');
    }, [submitState]);

    const addOvertime = useCallback(() => {
        setForm(prev => ({
            ...prev,
            overtimeList: [
                ...prev.overtimeList,
                { seats: selectedCfg ? String(selectedCfg.defaultSeats) : '', trips: '1' } as OvertimeEntryForm,
            ],
        }));
    }, [selectedCfg]);

    const removeOvertime = useCallback((idx: number) => {
        setForm(prev => ({
            ...prev,
            overtimeList: prev.overtimeList.filter((_, i) => i !== idx),
        }));
    }, []);

    const updateOvertime = useCallback((idx: number, field: keyof OvertimeEntryForm, value: string) => {
        setForm(prev => ({
            ...prev,
            overtimeList: prev.overtimeList.map((entry, i) => (i === idx ? { ...entry, [field]: value } : entry)),
        }));
    }, []);

    const currentSeats = parseInt(form.seats) || (selectedCfg?.defaultSeats ?? 0);
    const vehicles = parseInt(form.vehicleCount) || 0;
    const regularCapacity = currentSeats * vehicles * (selectedCfg?.trips ?? 0) * 2;
    const overtimeCapacity = form.overtimeList.reduce((sum, entry) => {
        const seats = parseInt(entry.seats) || 0;
        const trips = parseInt(entry.trips) || 1;
        return sum + seats * trips * 2;
    }, 0);
    const totalCapacity = regularCapacity + overtimeCapacity;
    const otValidCount = form.overtimeList.filter(entry => (parseInt(entry.seats) || 0) > 0).length;
    const estimatedEnergy = (vehicles + otValidCount) * (selectedCfg?.dailyEnergyCost ?? 0);

    const canSubmit = Boolean(form.routeKey && form.passengerCount && form.vehicleCount && form.revenue);

    const existingRecord = useMemo(() => {
        if (!form.routeKey || !form.date) return null;
        return history.find(record => record.date === form.date && record.routeKey === form.routeKey) ?? null;
    }, [form.routeKey, form.date, history]);

    const handleSubmit = useCallback(() => {
        if (!canSubmit || !form.routeKey) return;
        const cfg = BUS_LINE_CONFIG[form.routeKey];
        const count = parseInt(form.passengerCount) || 0;
        const vCount = parseInt(form.vehicleCount) || 0;
        const cap = totalCapacity;
        const energyCost = form.energyCost ? parseFloat(form.energyCost) : estimatedEnergy;
        const overtimeListParsed = form.overtimeList
            .map(entry => ({ seats: parseInt(entry.seats) || 0, trips: parseInt(entry.trips) || 1 }))
            .filter(entry => entry.seats > 0);

        const record: SubmittedRecord = {
            routeKey: form.routeKey,
            routeName: cfg.name,
            date: form.date,
            passengerCount: count,
            vehicleCount: vCount,
            seats: parseInt(form.seats) || cfg.defaultSeats,
            trips: cfg.trips,
            totalCapacity: cap,
            revenue: parseFloat(form.revenue) || 0,
            energyCost,
            loadRate: cap > 0 ? Math.round((count / cap) * 100) : 0,
            overtimeList: overtimeListParsed,
            notes: form.notes,
            timestamp: new Date().toISOString(),
        };

        upsertRecord(record);
        refreshHistory();
        setSubmitState('success');
        setTimeout(() => {
            setForm(prev => ({
                ...prev,
                routeKey: '',
                passengerCount: '',
                vehicleCount: '',
                seats: '',
                trips: '',
                revenue: '',
                energyCost: '',
                notes: '',
                overtimeList: [],
            }));
            setSubmitState('idle');
        }, 2000);
    }, [canSubmit, estimatedEnergy, form, refreshHistory, totalCapacity]);

    const handleDeleteRecord = useCallback((idx: number) => {
        deleteRecord(idx);
        refreshHistory();
    }, [refreshHistory]);

    return {
        routeKeys,
        form,
        submitState,
        history,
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
        selectRoute,
        addOvertime,
        removeOvertime,
        updateOvertime,
        handleSubmit,
        handleDeleteRecord,
        refreshHistory,
        setSubmitState,
    };
}
