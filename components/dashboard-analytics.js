'use client'

import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LabelList,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from './ui/chart'
import { kz } from '../lib/niches'
import { countryByCode } from '../lib/countries'

const periods = [7, 30, 90]
const chartColors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)']

function formatDate(date, period, locale) {
  if (period === 7) return date.toLocaleDateString(locale, { weekday: 'short' }).replace(/\.$/, '').slice(0, 3)
  return date.toLocaleDateString(locale, { day: '2-digit', month: 'short' })
}

export default function DashboardAnalytics({ bookings, businessType, completedStatus, currency = 'AOA', country }) {
  const locale = countryByCode[country]?.locale || 'en-US'
  const displayCurrency = currency === 'AOA' && country !== 'AO' ? (countryByCode[country]?.currency || 'USD') : currency
  const formatCurrency = value => kz(value, displayCurrency, country)
  const currencyDisplay = ['ARS', 'COP', 'CAD'].includes(displayCurrency) ? 'code' : 'symbol'
  const compactCurrency = value => new Intl.NumberFormat(locale, { style: 'currency', currency: displayCurrency, currencyDisplay, notation: 'compact', maximumFractionDigits: 1 }).format(value)
  const [period, setPeriod] = useState(7)
  const analytics = useMemo(() => {
    const today = new Date()
    today.setHours(23, 59, 59, 999)
    const start = new Date(today)
    start.setDate(start.getDate() - period + 1)
    start.setHours(0, 0, 0, 0)

    const inRange = bookings.filter(booking => {
      const date = new Date(booking.scheduled_at)
      return !Number.isNaN(date.getTime()) && date >= start && date <= today
    })
    const completed = inRange.filter(booking => booking.status === completedStatus)
    const interval = period === 90 ? 7 : 1
    const bucketCount = Math.ceil(period / interval)
    const trend = Array.from({ length: bucketCount }, (_, index) => {
      const date = new Date(start)
      date.setDate(start.getDate() + index * interval)
      return { label: formatDate(date, period, locale), revenue: 0, completed: 0 }
    })

    for (const booking of completed) {
      const daysFromStart = Math.floor((new Date(booking.scheduled_at) - start) / 86_400_000)
      const index = Math.min(bucketCount - 1, Math.floor(daysFromStart / interval))
      trend[index].revenue += Number(booking.price) || 0
      trend[index].completed += 1
    }

    const byService = new Map()
    for (const booking of completed) {
      const name = booking.service?.trim() || (businessType === 'ecommerce' ? 'Pedido' : 'Serviço sem nome')
      const entry = byService.get(name) || { name, revenue: 0, completed: 0 }
      entry.revenue += Number(booking.price) || 0
      entry.completed += 1
      byService.set(name, entry)
    }

    const statuses = [...new Set(inRange.map(booking => booking.status))]
      .map(status => ({ status, value: inRange.filter(booking => booking.status === status).length }))
      .filter(item => item.value > 0)
      .map((item, index) => ({ ...item, key: `status${index}`, fill: chartColors[index % chartColors.length] }))
    const revenue = completed.reduce((total, booking) => total + (Number(booking.price) || 0), 0)

    return {
      trend,
      services: [...byService.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
      statuses,
      totalBookings: inRange.length,
      completedBookings: completed.length,
      revenue,
      averageTicket: completed.length ? revenue / completed.length : 0,
    }
  }, [bookings, businessType, completedStatus, period])

  const statusConfig = Object.fromEntries(analytics.statuses.map(item => [item.key, {
    label: item.status,
    color: item.fill,
  }]))
  const isStore = businessType === 'hamburgueria' || businessType === 'ecommerce'
  const noun = businessType === 'ecommerce' ? 'pedidos' : businessType === 'hamburgueria' ? 'vendas' : 'serviços'

  return (
    <section className="analytics-section" aria-labelledby="analytics-title" style={{
      '--chart-1': 'var(--ac)',
      '--chart-2': '#397c67',
      '--chart-3': '#d18a42',
      '--chart-4': '#6581a6',
      '--chart-5': '#9980a9',
    }}>
      <div className="analytics-heading">
        <div>
          <h3 id="analytics-title">Análise de desempenho</h3>
          <p>Vendas, serviços e atividade do negócio</p>
        </div>
        <div className="analytics-period" role="group" aria-label="Período das análises">
          {periods.map(days => (
            <button
              type="button"
              key={days}
              aria-pressed={period === days}
              className={period === days ? 'is-active' : ''}
              onClick={() => setPeriod(days)}
            >
              {days} dias
            </button>
          ))}
        </div>
      </div>

      <div className="analytics-metrics">
        <article className="analytics-metric">
          <span>Faturação concluída</span>
          <strong>{formatCurrency(analytics.revenue)}</strong>
          <small>no período selecionado</small>
        </article>
        <article className="analytics-metric">
          <span>{isStore ? 'Vendas e pedidos' : 'Marcações e serviços'}</span>
          <strong>{analytics.totalBookings}</strong>
          <small>registos no período</small>
        </article>
        <article className="analytics-metric">
          <span>Taxa de conclusão</span>
          <strong>{analytics.totalBookings ? `${Math.round(analytics.completedBookings / analytics.totalBookings * 100)}%` : '0%'}</strong>
          <small>{analytics.completedBookings} concluídos</small>
        </article>
        <article className="analytics-metric">
          <span>Valor médio</span>
          <strong>{formatCurrency(analytics.averageTicket)}</strong>
          <small>por conclusão</small>
        </article>
      </div>

      <div className="analytics-grid">
        <article className="card analytics-card analytics-trend">
          <div className="analytics-card-heading">
            <div>
              <h4>Faturação e conclusões</h4>
              <p>Comparação diária no período</p>
            </div>
          </div>
          <ChartContainer config={{
            revenue: { label: 'Faturação', color: 'var(--chart-1)' },
            completed: { label: 'Concluídos', color: 'var(--chart-2)' },
          }} className="analytics-chart">
            <AreaChart data={analytics.trend} margin={{ left: 0, right: 4, top: 8, bottom: 0 }} accessibilityLayer>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-revenue)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--color-revenue)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="4 4" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval={period === 7 ? 0 : period === 30 ? 4 : 1} />
              <YAxis yAxisId="revenue" tickLine={false} axisLine={false} width={42} tickFormatter={compactCurrency} />
              <YAxis yAxisId="completed" orientation="right" tickLine={false} axisLine={false} width={26} allowDecimals={false} />
              <ChartTooltip content={<ChartTooltipContent formatter={(value, name) => (
                <span>{name === 'revenue' ? formatCurrency(Number(value)) : `${value} ${noun} concluídos`}</span>
              )} />} />
              <Area yAxisId="revenue" type="monotone" dataKey="revenue" stroke="var(--color-revenue)" strokeWidth={2.5} fill="url(#revenueFill)" />
              <Line yAxisId="completed" type="monotone" dataKey="completed" stroke="var(--color-completed)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
            </AreaChart>
          </ChartContainer>
          {!analytics.completedBookings && <p className="analytics-empty">Ainda não há vendas ou serviços concluídos neste período.</p>}
        </article>

        <article className="card analytics-card">
          <div className="analytics-card-heading">
            <div>
              <h4>{businessType === 'ecommerce' ? 'Pedidos com maior faturação' : businessType === 'hamburgueria' ? 'Itens com maior faturação' : 'Serviços com maior faturação'}</h4>
              <p>Faturação ({displayCurrency}) por serviço ou pedido concluído</p>
            </div>
          </div>
          {analytics.services.length ? (
            <ChartContainer config={{ revenue: { label: 'Faturação', color: 'var(--chart-1)' } }} className="analytics-chart analytics-service-chart">
              <BarChart data={analytics.services} layout="vertical" margin={{ left: 0, right: 12, top: 4, bottom: 4 }} accessibilityLayer>
                <CartesianGrid horizontal={false} strokeDasharray="4 4" />
                <XAxis type="number" domain={[0, Math.max(1, ...analytics.services.map(item => item.revenue)) * 1.35]} hide />
                <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={110} tickFormatter={value => value.length > 16 ? `${value.slice(0, 15)}…` : value} />
                <ChartTooltip content={<ChartTooltipContent formatter={value => <span>{formatCurrency(Number(value))}</span>} />} />
                <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[0, 5, 5, 0]} maxBarSize={28}>
                  <LabelList dataKey="revenue" position="right" formatter={compactCurrency} fontSize={10} />
                </Bar>
              </BarChart>
            </ChartContainer>
          ) : <p className="analytics-empty">Os serviços e vendas concluídos vão aparecer aqui.</p>}
        </article>

        <article className="card analytics-card">
          <div className="analytics-card-heading">
            <div>
              <h4>Estado das marcações e vendas</h4>
              <p>Distribuição de atividade no período</p>
            </div>
          </div>
          {analytics.statuses.length ? (
            <>
              <ChartContainer config={statusConfig} className="analytics-chart analytics-status-chart">
                <PieChart accessibilityLayer>
                  <ChartTooltip content={<ChartTooltipContent nameKey="key" formatter={value => <span>{value} registos</span>} />} />
                  <Pie data={analytics.statuses} dataKey="value" nameKey="key" innerRadius="58%" outerRadius="82%" paddingAngle={3} strokeWidth={2}>
                    {analytics.statuses.map(item => <Cell key={item.key} fill={`var(--color-${item.key})`} />)}
                  </Pie>
                </PieChart>
              </ChartContainer>
              <ul className="analytics-status-list">
                {analytics.statuses.map(item => (
                  <li key={item.key}>
                    <span className="analytics-status-dot" style={{ background: item.fill }} />
                    <span>{item.status}</span>
                    <strong>{item.value}</strong>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="analytics-empty">Ainda não há atividade registada neste período.</p>}
        </article>
      </div>
    </section>
  )
}
