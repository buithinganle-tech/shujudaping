import type { ComponentProps } from 'react'
import ReactEChartsCore from 'echarts-for-react/lib/core'
import { echarts } from '../lib/echarts'

type EChartProps = Omit<ComponentProps<typeof ReactEChartsCore>, 'echarts'>

export default function EChart(props: EChartProps) {
  return <ReactEChartsCore echarts={echarts} {...props} />
}
