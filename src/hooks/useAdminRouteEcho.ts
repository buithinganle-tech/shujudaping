import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { supabase } from '../lib/supabase';
import type { Database, JsonObject } from '../types/supabase';
import type { RouteFormData } from './useAvailableRoutes';

export type CustomMetric = { name: string; value: string };

type RouteDailyMetricRow = Database['public']['Tables']['route_daily_metrics']['Row'];

const isJsonObject = (value: unknown): value is JsonObject => (
    typeof value === 'object' && value !== null && !Array.isArray(value)
);

type UseAdminRouteEchoParams = {
    routeForm: RouteFormData;
    newRouteName: string;
    setRouteForm: Dispatch<SetStateAction<RouteFormData>>;
    setCustomMetrics: Dispatch<SetStateAction<CustomMetric[]>>;
};

export function useAdminRouteEcho({
    routeForm,
    newRouteName,
    setRouteForm,
    setCustomMetrics,
}: UseAdminRouteEchoParams) {
    const [isExistingRecord, setIsExistingRecord] = useState(false);
    const [isEchoLoading, setIsEchoLoading] = useState(false);
    const requestIdRef = useRef(0);

    useEffect(() => {
        const effectiveRoute = newRouteName.trim() || routeForm.route_name;
        if (!effectiveRoute || !routeForm.record_date) return;

        const requestId = requestIdRef.current + 1;
        requestIdRef.current = requestId;
        let cancelled = false;

        const isStale = () => cancelled || requestIdRef.current !== requestId;

        const echoFill = async () => {
            setIsEchoLoading(true);

            const { data: exact } = await supabase
                .from('route_daily_metrics')
                .select('*')
                .eq('route_name', effectiveRoute)
                .eq('record_date', routeForm.record_date)
                .maybeSingle();

            if (isStale()) return;

            const exactRow = exact as RouteDailyMetricRow | null;
            if (exactRow) {
                setRouteForm(prev => ({
                    ...prev,
                    revenue: String(exactRow.revenue ?? ''),
                    passenger_count: String(exactRow.passenger_count ?? ''),
                    energy_cost: String(exactRow.energy_cost ?? ''),
                    mileage: String(exactRow.mileage ?? ''),
                }));

                const customMetrics = exactRow.custom_metrics;
                if (isJsonObject(customMetrics) && Object.keys(customMetrics).length > 0) {
                    setCustomMetrics(Object.entries(customMetrics).map(([name, value]) => ({ name, value: String(value) })));
                } else {
                    setCustomMetrics([]);
                }

                setIsExistingRecord(true);
                setIsEchoLoading(false);
                return;
            }

            setRouteForm(prev => ({
                ...prev,
                revenue: '',
                passenger_count: '',
                energy_cost: '',
                mileage: '',
            }));
            setIsExistingRecord(false);

            const { data: latest } = await supabase
                .from('route_daily_metrics')
                .select('custom_metrics')
                .eq('route_name', effectiveRoute)
                .order('record_date', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (isStale()) return;

            const latestCustomMetrics = (latest as Pick<RouteDailyMetricRow, 'custom_metrics'> | null)?.custom_metrics;
            if (isJsonObject(latestCustomMetrics) && Object.keys(latestCustomMetrics).length > 0) {
                setCustomMetrics(Object.keys(latestCustomMetrics).map(name => ({ name, value: '' })));
            } else {
                setCustomMetrics([]);
            }

            setIsEchoLoading(false);
        };

        void echoFill().finally(() => {
            if (!isStale()) {
                setIsEchoLoading(false);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [newRouteName, routeForm.record_date, routeForm.route_name, setCustomMetrics, setRouteForm]);

    return {
        isExistingRecord,
        isEchoLoading,
    };
}
