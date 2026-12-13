import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtNum } from '../../lib/format'

export interface ChartPoint {
  label: string
  current: number | null
  previous?: number | null
}

interface ConsumptionChartProps {
  data: ChartPoint[]
  currentLabel: string
  previousLabel?: string
  /** Index of the bar to emphasise (e.g. the selected month). */
  highlight?: number
  height?: number
}

const COLORS = { current: '#2563EB', currentMuted: '#93B4F5', previous: '#CBD5E1' }

export function ConsumptionChart({ data, currentLabel, previousLabel, highlight, height = 280 }: ConsumptionChartProps) {
  const showPrevious = !!previousLabel && data.some((d) => d.previous !== null && d.previous !== undefined)

  return (
    <div style={{ height }} role="img" aria-label={`Grafik pemakaian air bulanan ${currentLabel}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -12, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 3" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 12 }} interval={0} />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#64748B', fontSize: 12 }}
            allowDecimals={false}
            tickFormatter={(v: number) => fmtNum(v)}
            width={48}
          />
          <Tooltip
            cursor={{ fill: 'rgb(148 163 184 / 0.12)' }}
            formatter={(value, name) => [value === null || value === undefined ? '—' : `${fmtNum(Number(value))} m³`, name]}
            contentStyle={{
              borderRadius: 10,
              border: '1px solid #E2E8F0',
              boxShadow: '0 8px 24px -8px rgb(15 23 42 / 0.2)',
              fontSize: 13,
            }}
            labelStyle={{ color: '#0F172A', fontWeight: 600, marginBottom: 4 }}
          />
          {showPrevious && (
            <Legend
              verticalAlign="top"
              align="right"
              height={28}
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: 12, color: '#64748B' }}
            />
          )}
          {showPrevious && (
            <Bar dataKey="previous" name={previousLabel} fill={COLORS.previous} radius={[4, 4, 0, 0]} maxBarSize={18} />
          )}
          <Bar
            dataKey="current"
            name={currentLabel}
            radius={[4, 4, 0, 0]}
            maxBarSize={showPrevious ? 18 : 32}
            fill={COLORS.current}
            shape={(props: unknown) => {
              const { x, y, width, height: h, index } = props as { x: number; y: number; width: number; height: number; index: number }
              if (!h || h <= 0) return <g />
              const r = Math.min(4, width / 2, h)
              const fill = highlight === undefined || highlight === index ? COLORS.current : COLORS.currentMuted
              return (
                <path
                  d={`M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + h}Z`}
                  fill={fill}
                />
              )
            }}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
