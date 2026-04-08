export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[]

export type JsonObject = { [key: string]: Json | undefined }

export type WidgetDateRangeType =
    | 'last_7_days'
    | 'last_30_days'
    | 'this_month'
    | 'last_month'
    | 'custom'

export type CompareDateRangeType = 'last_month_same_period' | 'custom'

export interface WidgetDateRange<TType extends string = WidgetDateRangeType> {
    type: TType
    start?: string
    end?: string
}

export interface MetricConfig {
    key: string
    label: string
}

export interface WidgetConfig {
    routes?: string[]
    compare_routes?: string[]
    date_range?: WidgetDateRange
    compare_date_range?: WidgetDateRange<CompareDateRangeType>
    metrics?: MetricConfig[]
    view_mode?: 'daily' | 'monthly'
    isHidden?: boolean
}

export interface Database {
    public: {
        Tables: {
            dashboard_configs: {
                Row: {
                    id: string
                    title: string
                    chart_type: string
                    data_source: string
                    order: number
                    config: WidgetConfig
                    created_at: string | null
                }
                Insert: {
                    id?: string
                    title: string
                    chart_type: string
                    data_source: string
                    order?: number
                    config?: WidgetConfig
                    created_at?: string | null
                }
                Update: {
                    id?: string
                    title?: string
                    chart_type?: string
                    data_source?: string
                    order?: number
                    config?: WidgetConfig
                    created_at?: string | null
                }
                Relationships: []
            }
            route_daily_metrics: {
                Row: {
                    id: string
                    route_name: string
                    record_date: string
                    revenue: number
                    passenger_count: number
                    energy_cost: number
                    mileage: number
                    custom_metrics: JsonObject | null
                    created_at: string | null
                }
                Insert: {
                    id?: string
                    route_name: string
                    record_date: string
                    revenue?: number
                    passenger_count?: number
                    energy_cost?: number
                    mileage?: number
                    custom_metrics?: JsonObject | null
                    created_at?: string | null
                }
                Update: {
                    id?: string
                    route_name?: string
                    record_date?: string
                    revenue?: number
                    passenger_count?: number
                    energy_cost?: number
                    mileage?: number
                    custom_metrics?: JsonObject | null
                    created_at?: string | null
                }
                Relationships: []
            }
            company_metrics: {
                Row: {
                    id: string
                    branch_name: string
                    daily_revenue: number
                    project_progress: number
                    passenger_flow: number
                    charter_revenue: number
                    social_engagement: number
                    safety_days: number
                    is_active: boolean
                    updated_at: string
                }
                Insert: {
                    id?: string
                    branch_name: string
                    daily_revenue?: number
                    project_progress?: number
                    passenger_flow?: number
                    charter_revenue?: number
                    social_engagement?: number
                    safety_days?: number
                    is_active?: boolean
                    updated_at?: string
                }
                Update: {
                    id?: string
                    branch_name?: string
                    daily_revenue?: number
                    project_progress?: number
                    passenger_flow?: number
                    charter_revenue?: number
                    social_engagement?: number
                    safety_days?: number
                    is_active?: boolean
                    updated_at?: string
                }
                Relationships: []
            }
        }
        Views: {
            [_ in never]: never
        }
        Functions: {
            [_ in never]: never
        }
        Enums: {
            [_ in never]: never
        }
        CompositeTypes: {
            [_ in never]: never
        }
    }
}
