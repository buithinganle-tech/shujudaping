import { useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { supabase } from '../lib/supabase';

export type RouteFormData = {
    route_name: string;
    record_date: string;
    revenue: string;
    passenger_count: string;
    energy_cost: string;
    mileage: string;
};

export function useAvailableRoutes(setRouteForm: Dispatch<SetStateAction<RouteFormData>>) {
    const [availableRoutes, setAvailableRoutes] = useState<string[]>([]);

    useEffect(() => {
        let cancelled = false;

        const fetchRoutes = async () => {
            const { data } = await supabase.from('route_daily_metrics').select('route_name');
            if (cancelled || !data) return;

            const unique = [...new Set((data as Array<{ route_name: string }>).map(route => route.route_name))];
            setAvailableRoutes(unique);
            if (unique.length > 0) {
                setRouteForm(prev => (prev.route_name ? prev : { ...prev, route_name: unique[0] }));
            }
        };

        void fetchRoutes();

        return () => {
            cancelled = true;
        };
    }, [setRouteForm]);

    return { availableRoutes, setAvailableRoutes };
}
