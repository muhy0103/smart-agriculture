import { useEffect, useRef, useState } from 'react'
import { init, use, graphic } from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { request, dateTime, time } from './api'

use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])

const series = [
  ['temperature', '空气温度', '°C', '#ff860c'],
  ['humidity', '空气湿度', '%', '#228aff'],
  ['soil', '土壤湿度', '%', '#10a127'],
]

function drawChart(element, data, hours, end) {
  const chart = init(element)
  const small = element.clientWidth < 520
  const axisLabel = { color: '#45505b', fontSize: small ? 11 : 13 }
  const span = hours * 3600000
  chart.setOption({
    animation: false,
    grid: { left: small ? 32 : 40, right: small ? 17 : 24, top: 12, bottom: 27 },
    tooltip: {
      trigger: 'axis', confine: true,
      formatter: points => [
        dateTime(points[0].value[0]),
        ...points.map(p => p.marker + p.seriesName + '　' + p.value[1] + series[p.seriesIndex][2]),
      ].join('<br/>'),
    },
    xAxis: {
      type: 'time', min: end - span, max: end,
      splitNumber: small ? 4 : 10, axisLine: { show: false }, axisTick: { show: false },
      axisLabel: {
        ...axisLabel, hideOverlap: true,
        formatter: ms => hours > 24 ? new Date(ms).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }) : time(ms),
      },
    },
    yAxis: {
      type: 'value', min: data.some(r => r.temperature < 0) ? 'dataMin' : 0, max: 100,
      interval: small ? 20 : 10, axisLabel,
      splitLine: { lineStyle: { color: '#cddadc', type: 'dashed' } },
    },
    series: series.map(([key, name, , color]) => ({
      type: 'line', name, smooth: 0.32, showSymbol: true, symbol: 'circle',
      itemStyle: { color, borderWidth: 1.5, borderColor: 'white' },
      symbolSize: (_, info) => info.dataIndex === data.length - 1 ? 10 : 0,
      lineStyle: { width: 2.3, color },
      areaStyle: { color: new graphic.LinearGradient(0, 0, 0, 1, [
        { offset: 0, color: color + '38' }, { offset: 1, color: color + '03' },
      ]) },
      data: data.map(r => [r.recordedAt, r[key]]),
    })),
  })
  const resize = new ResizeObserver(() => chart.resize())
  resize.observe(element)
  return () => { resize.disconnect(); chart.dispose() }
}

export default function Trend({ fieldId, hours, updated }) {
  const element = useRef(null)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!fieldId) return
    let current = true
    request('/readings?fieldId=' + fieldId + '&hours=' + hours)
      .then(rows => { if (current) { setData(rows); setError('') } })
      .catch(err => { if (current) setError(err.message) })
    return () => { current = false }
  }, [fieldId, hours, updated])
  useEffect(() => {
    if (!data?.length || error) return
    return drawChart(element.current, data, hours, Math.max(Date.now(), data.at(-1).recordedAt))
  }, [data, hours, error])
  return <>
    <div className="legend">{series.map(([key, name, unit, color]) =>
      <span key={key}><i style={{ backgroundColor: color }}/>{name} ({unit})</span>)}</div>
    {fieldId && !error && data?.length
      ? <div ref={element} className="plot" role="img" aria-label={'近' + hours + '小时温度、空气湿度及土壤湿度趋势，共' + data.length + '次采样'}/>
      : <div className="empty plot">{error || (fieldId && !data ? '正在加载趋势…' : '该时段暂无采样数据')}</div>}
  </>
}
