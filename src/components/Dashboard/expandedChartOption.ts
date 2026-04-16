import { buildExpandedCostOption, buildExpandedLoadRateOption, buildExpandedRevenueOption } from './expandedRevenueOption';
import type { DashboardSeriesPayload, DashboardChartTab } from './chartTypes';

export function buildExpandedChartOption(activeTab: DashboardChartTab, data: DashboardSeriesPayload) {
    if (activeTab === 'revenue') return buildExpandedRevenueOption(data.labels, data.revenueData);
    if (activeTab === 'loadRate') return buildExpandedLoadRateOption(data.labels, data.loadRateData);
    return buildExpandedCostOption(data.labels, data.costData);
}
